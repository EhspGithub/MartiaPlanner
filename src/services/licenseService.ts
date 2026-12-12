/**
 * MartiaPlanner — Offline Device-Bound License Service (Martia License Manager v1 Compatible)
 *
 * Exact cryptographic compatibility with Martia License Manager:
 * - Algorithm: Ed25519 (RFC 8032)
 * - Public Key: 32-byte raw Ed25519 public key encoded as Base64URL without padding (43 chars)
 * - Device ID: `MP1-` + 43 Base64URL chars (32 raw bytes), Regex: /^MP1-[A-Za-z0-9_-]{43}$/
 * - License file (`.lic`): JSON `{"payload":"<base64url>","signature":"<base64url>"}`
 * - Signed bytes: UTF-8 bytes of `"Martia-v1." + payload`
 * - Signature: 64-byte raw Ed25519 signature encoded as Base64URL without padding
 * - Payload JSON:
 *   {"version":1,"order":"<uuid>","license":"<uuid>","product":"martia-planner",
 *    "role":"student|parent|advisor|user","device":"MP1-...","issued":<ms>,"expires":<0|ms>}
 */

import { safeGetItem, safeSetItem, safeRemoveItem } from '../utils/safeStorage.ts';
import { sha512, verifyEd25519Signature } from '../utils/ed25519Verify.ts';
import {
  LICENSE_PRODUCT_ID,
  LICENSE_SIGNING_DOMAIN,
  LICENSE_DEVICE_ID_PREFIX,
  LICENSE_DEVICE_ID_REGEX,
  LICENSE_TIER_LABELS,
  LICENSE_ROLE_LABELS,
  DEMO_LIMITS,
  getActiveLicensePublicKeyB64,
  getBuildAppEdition,
  type AppEdition,
  type LicenseTierId,
  type LicensedDeviceRole,
} from '../config/licenseConfig.ts';

const STORAGE_KEY_LICENSE_RAW = 'martia_license_key_v2';
const STORAGE_KEY_DEVICE_SEED = 'martia_device_seed_v1';
const STORAGE_KEY_DEVICE_ID_CACHE = 'martia_device_id_mp1_v2';
const STORAGE_KEY_DEMO_ACK = 'martia_demo_mode_ack_v1';
const STORAGE_KEY_LAST_SEEN_MS = 'martia_license_last_seen_ms_v1';
const STORAGE_KEY_DEMO_PREVIEW = 'martia_demo_preview_v1';

export const LICENSE_CHANGED_EVENT = 'martia:license-changed';

/**
 * Exact Martia License Manager payload schema (with friendly normalized display fields).
 */
export interface MartiaLicensePayload {
  version: 1;
  order: string;
  license: string;
  product: string;
  role: LicensedDeviceRole;
  device: string;
  issued: number;
  expires: number; // 0 = perpetual, >0 = epoch ms
  // Normalized display fields derived from payload (or optional extensions)
  licenseId: string;
  orderId: string;
  customerName: string;
  tier: Exclude<LicenseTierId, 'demo'>;
  maxDevices: number;
  issuedAt: string;
  expiresAt: string | null;
}

export type LicenseValidationErrorCode =
  | 'EMPTY_INPUT'
  | 'INVALID_FORMAT'
  | 'INVALID_BASE64'
  | 'INVALID_JSON'
  | 'INVALID_SIGNATURE'
  | 'WRONG_PRODUCT'
  | 'DEVICE_MISMATCH'
  | 'EXPIRED'
  | 'CLOCK_ROLLBACK';

export interface LicenseVerificationResult {
  valid: boolean;
  errorCode?: LicenseValidationErrorCode;
  errorMessage?: string;
  payload?: MartiaLicensePayload;
  normalizedKey?: string;
  verifiedBy?: 'tauri-rust' | 'web-ed25519';
}

export interface ActiveLicenseState {
  appEdition: AppEdition;
  isLicensed: boolean;
  /** True ONLY in `full` edition when developer manually toggles Demo Preview on localhost */
  isDemoPreview: boolean;
  /** True whenever Demo restrictions & gates must be enforced */
  isDemoEnforced: boolean;
  mode: 'licensed' | 'demo' | 'full_owner';
  tier: LicenseTierId;
  tierLabel: string;
  roleLabel: string;
  deviceId: string;
  deviceIdSource: 'tauri-rust' | 'browser-local';
  payload: MartiaLicensePayload | null;
  daysRemaining: number | null; // null = perpetual or demo
  isPerpetual: boolean;
  verifiedBy: 'tauri-rust' | 'web-ed25519' | 'none';
  storedError: string | null;
  demoAcknowledged: boolean;
}

const VALID_TIERS = new Set<string>(['student', 'family', 'family_plus', 'professional']);
const VALID_ROLES = new Set<string>(['student', 'parent', 'advisor', 'user']);
const CLOCK_ROLLBACK_TOLERANCE_MS = 24 * 60 * 60 * 1000;

// ── Base64 & Base64URL Helpers (Browser + Node.js safe) ──────────────────────

export function decodeBase64Flexible(input: string): Uint8Array | null {
  try {
    const cleaned = input.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!cleaned) return null;
    const padLen = (4 - (cleaned.length % 4)) % 4;
    const padded = cleaned + '='.repeat(padLen);

    if (typeof atob === 'function') {
      const bin = atob(padded);
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        out[i] = bin.charCodeAt(i);
      }
      return out;
    }
    if (typeof Buffer !== 'undefined') {
      return new Uint8Array(Buffer.from(padded, 'base64'));
    }
    return null;
  } catch {
    return null;
  }
}

export function encodeBase64Url(bytes: Uint8Array): string {
  let b64 = '';
  if (typeof btoa === 'function') {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    b64 = btoa(bin);
  } else if (typeof Buffer !== 'undefined') {
    b64 = Buffer.from(bytes).toString('base64');
  }
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function utf8Encode(str: string): Uint8Array {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str);
  }
  return new Uint8Array(Buffer.from(str, 'utf8'));
}

function utf8Decode(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder().decode(bytes);
  }
  return Buffer.from(bytes).toString('utf8');
}

// ── Tauri Runtime Bridge (Safe Optional Invoke) ──────────────────────────────

function getTauriInvoke(): ((cmd: string, args?: Record<string, unknown>) => Promise<any>) | null {
  try {
    const w = typeof window !== 'undefined' ? (window as any) : null;
    const invokeFn = w?.__TAURI__?.core?.invoke || w?.__TAURI_INTERNALS__?.invoke;
    return typeof invokeFn === 'function' ? invokeFn : null;
  } catch {
    return null;
  }
}

// ── Stable Device ID (`MP1-<43 Base64URL chars>`, 32 raw bytes) ──────────────

/**
 * Preserves exact Base64URL case sensitivity! Only trims surrounding whitespace.
 */
export function normalizeDeviceId(raw: string): string {
  return String(raw || '').trim().replace(/\s+/g, '');
}

export function isValidDeviceId(id: string): boolean {
  return LICENSE_DEVICE_ID_REGEX.test(normalizeDeviceId(id));
}

function formatHashAsDeviceId(hashBytes: Uint8Array): string {
  // First 32 bytes -> Base64URL without padding = exactly 43 chars
  const bytes32 = hashBytes.subarray(0, 32);
  return `${LICENSE_DEVICE_ID_PREFIX}${encodeBase64Url(bytes32)}`;
}

function getOrCreateBrowserDeviceId(): string {
  const cached = safeGetItem(STORAGE_KEY_DEVICE_ID_CACHE);
  if (cached && LICENSE_DEVICE_ID_REGEX.test(cached)) {
    return cached;
  }

  let seed = safeGetItem(STORAGE_KEY_DEVICE_SEED);
  if (!seed || seed.length < 16) {
    const randomBytes = new Uint8Array(32);
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      crypto.getRandomValues(randomBytes);
    } else {
      for (let i = 0; i < randomBytes.length; i++) {
        randomBytes[i] = Math.floor(Math.random() * 256);
      }
    }
    seed = Array.from(randomBytes)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    safeSetItem(STORAGE_KEY_DEVICE_SEED, seed);
  }

  const nav = typeof navigator !== 'undefined' ? navigator : null;
  const scr = typeof screen !== 'undefined' ? screen : null;
  const fingerprintMaterial = [
    LICENSE_PRODUCT_ID,
    seed,
    nav?.platform || 'unknown',
    String(nav?.hardwareConcurrency || 0),
    `${scr?.width || 0}x${scr?.height || 0}`,
  ].join('|');

  const digest = sha512(utf8Encode(fingerprintMaterial));
  const formatted = formatHashAsDeviceId(digest);
  safeSetItem(STORAGE_KEY_DEVICE_ID_CACHE, formatted);
  return formatted;
}

let cachedNativeDeviceId: string | null = null;
let cachedDeviceIdSource: 'tauri-rust' | 'browser-local' = 'browser-local';

export function getDeviceIdSync(): string {
  if (cachedNativeDeviceId) return cachedNativeDeviceId;
  return getOrCreateBrowserDeviceId();
}

export async function resolveDeviceId(): Promise<{
  deviceId: string;
  source: 'tauri-rust' | 'browser-local';
}> {
  if (cachedNativeDeviceId) {
    return { deviceId: cachedNativeDeviceId, source: cachedDeviceIdSource };
  }
  const invoke = getTauriInvoke();
  if (invoke) {
    try {
      const nativeId = await invoke('get_martia_device_id');
      const normalized = normalizeDeviceId(String(nativeId || ''));
      if (LICENSE_DEVICE_ID_REGEX.test(normalized)) {
        cachedNativeDeviceId = normalized;
        cachedDeviceIdSource = 'tauri-rust';
        safeSetItem(STORAGE_KEY_DEVICE_ID_CACHE, normalized);
        return { deviceId: normalized, source: 'tauri-rust' };
      }
    } catch {
      // Fallback safely to browser-local deterministic ID
    }
  }
  const fallback = getOrCreateBrowserDeviceId();
  cachedDeviceIdSource = 'browser-local';
  return { deviceId: fallback, source: 'browser-local' };
}

// ── License Parsing & Cryptographic Verification ─────────────────────────────

/**
 * Extracts `{ payloadB64, signatureB64 }` from:
 * 1. Official Martia License Manager `.lic` JSON: `{"payload":"<base64url>","signature":"<base64url>"}`
 * 2. Compact pasted string: `Martia-v1.<payload>.<signature>` or `MP1.<payload>.<signature>`
 */
export function extractLicenseEnvelope(rawInput: string): {
  canonicalJson: string;
  payloadB64: string;
  signatureB64: string;
} | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  // 1. Official `.lic` JSON format: {"payload":"<base64url>","signature":"<base64url>"}
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed?.payload === 'string' && typeof parsed?.signature === 'string') {
        const payloadB64 = parsed.payload.trim().replace(/\s+/g, '');
        const signatureB64 = parsed.signature.trim().replace(/\s+/g, '');
        if (!payloadB64 || !signatureB64) return null;
        return {
          canonicalJson: JSON.stringify({ payload: payloadB64, signature: signatureB64 }),
          payloadB64,
          signatureB64,
        };
      }
      if (typeof parsed?.licenseKey === 'string') {
        return extractLicenseEnvelope(parsed.licenseKey);
      }
    } catch {
      return null;
    }
    return null;
  }

  // 2. Compact pasted string fallback: Martia-v1.<payload>.<signature> or MP1.<payload>.<signature>
  const compact = trimmed.replace(/\s+/g, '');
  const parts = compact.split('.');
  if (parts.length === 3 && (parts[0] === 'Martia-v1' || parts[0].toUpperCase() === 'MP1')) {
    const payloadB64 = parts[1];
    const signatureB64 = parts[2];
    if (!payloadB64 || !signatureB64) return null;
    return {
      canonicalJson: JSON.stringify({ payload: payloadB64, signature: signatureB64 }),
      payloadB64,
      signatureB64,
    };
  }

  return null;
}

function updateAndCheckClockRollback(nowMs: number): boolean {
  const prevRaw = safeGetItem(STORAGE_KEY_LAST_SEEN_MS);
  const prevMs = prevRaw ? Number(prevRaw) : 0;
  if (Number.isFinite(prevMs) && prevMs > 0) {
    if (nowMs + CLOCK_ROLLBACK_TOLERANCE_MS < prevMs) {
      return true;
    }
  }
  if (!Number.isFinite(prevMs) || nowMs > prevMs) {
    safeSetItem(STORAGE_KEY_LAST_SEEN_MS, String(nowMs));
  }
  return false;
}

export async function verifyLicenseString(
  rawInput: string,
  options?: {
    expectedDeviceId?: string;
    publicKeyB64?: string;
    nowMs?: number;
    skipClockGuard?: boolean;
  }
): Promise<LicenseVerificationResult> {
  if (!String(rawInput || '').trim()) {
    return {
      valid: false,
      errorCode: 'EMPTY_INPUT',
      errorMessage: 'لطفاً فایل لایسنس (.lic) را انتخاب کنید یا محتوای آن را در کادر وارد نمایید.',
    };
  }

  const parsedEnvelope = extractLicenseEnvelope(rawInput);
  if (!parsedEnvelope) {
    return {
      valid: false,
      errorCode: 'INVALID_FORMAT',
      errorMessage:
        'ساختار فایل یا کد لایسنس معتبر نیست. فایل استاندارد .lic باید دارای فیلدهای payload و signature باشد.',
    };
  }

  const { canonicalJson, payloadB64, signatureB64 } = parsedEnvelope;
  const payloadBytes = decodeBase64Flexible(payloadB64);
  const signatureBytes = decodeBase64Flexible(signatureB64);
  const pubKeyB64 = options?.publicKeyB64 || getActiveLicensePublicKeyB64();
  const publicKeyBytes = decodeBase64Flexible(pubKeyB64);

  if (
    !payloadBytes ||
    !signatureBytes ||
    !publicKeyBytes ||
    signatureBytes.length !== 64 ||
    publicKeyBytes.length !== 32
  ) {
    return {
      valid: false,
      errorCode: 'INVALID_BASE64',
      errorMessage: 'کد یا فایل لایسنس ناقص یا آسیب‌دیده است. لطفاً فایل .lic اصلی را بدون تغییر وارد کنید.',
    };
  }

  // Exact Martia License Manager signing string: UTF-8 bytes of "Martia-v1." + payload
  const signingMessage = utf8Encode(`${LICENSE_SIGNING_DOMAIN}${payloadB64}`);
  let signatureOk = false;
  let verifiedBy: 'tauri-rust' | 'web-ed25519' = 'web-ed25519';

  const invoke = getTauriInvoke();
  if (invoke && !options?.publicKeyB64) {
    try {
      const rustResult = await invoke('verify_martia_license_signature', {
        payloadB64,
        signatureB64,
        publicKeyB64: pubKeyB64,
      });
      if (typeof rustResult === 'boolean') {
        signatureOk = rustResult;
        verifiedBy = 'tauri-rust';
      }
    } catch {
      signatureOk = verifyEd25519Signature(signatureBytes, signingMessage, publicKeyBytes);
      verifiedBy = 'web-ed25519';
    }
  } else {
    signatureOk = verifyEd25519Signature(signatureBytes, signingMessage, publicKeyBytes);
    verifiedBy = 'web-ed25519';
  }

  if (!signatureOk) {
    return {
      valid: false,
      errorCode: 'INVALID_SIGNATURE',
      errorMessage:
        'امضای دیجیتال Ed25519 لایسنس نامعتبر است. احتمالاً فایل دستکاری شده یا توسط Martia License Manager رسمی صادر نشده است.',
    };
  }

  let payloadObj: any;
  try {
    payloadObj = JSON.parse(utf8Decode(payloadBytes));
  } catch {
    return {
      valid: false,
      errorCode: 'INVALID_JSON',
      errorMessage: 'محتوای JSON داخل لایسنس قابل خواندن نیست.',
    };
  }

  if (Number(payloadObj?.version) !== 1) {
    return {
      valid: false,
      errorCode: 'INVALID_FORMAT',
      errorMessage: 'نسخه ساختار لایسنس پشتیبانی نمی‌شود (version باید 1 باشد).',
    };
  }

  const product = String(payloadObj?.product || '').trim().toLowerCase();
  if (product !== LICENSE_PRODUCT_ID) {
    return {
      valid: false,
      errorCode: 'WRONG_PRODUCT',
      errorMessage: 'این لایسنس متعلق به محصول دیگری است و برای MartiaPlanner معتبر نیست.',
    };
  }

  const targetDeviceId = normalizeDeviceId(
    options?.expectedDeviceId || (await resolveDeviceId()).deviceId
  );
  const payloadDeviceId = normalizeDeviceId(String(payloadObj?.device || ''));
  if (!LICENSE_DEVICE_ID_REGEX.test(payloadDeviceId) || payloadDeviceId !== targetDeviceId) {
    return {
      valid: false,
      errorCode: 'DEVICE_MISMATCH',
      errorMessage:
        'این لایسنس برای دستگاه دیگری صادر شده است و روی این دستگاه قابل فعال‌سازی نیست.',
    };
  }

  const roleRaw = String(payloadObj?.role || 'student').trim().toLowerCase();
  const role: LicensedDeviceRole = VALID_ROLES.has(roleRaw)
    ? (roleRaw as LicensedDeviceRole)
    : 'user';

  const issuedMs = Number(payloadObj?.issued);
  const expiresMs = Number(payloadObj?.expires ?? 0);
  if (!Number.isFinite(issuedMs) || issuedMs <= 0 || !Number.isFinite(expiresMs) || expiresMs < 0) {
    return {
      valid: false,
      errorCode: 'INVALID_JSON',
      errorMessage: 'تاریخ صدور یا انقضای ثبت‌شده در لایسنس معتبر نیست.',
    };
  }

  const nowMs = typeof options?.nowMs === 'number' ? options.nowMs : Date.now();
  if (expiresMs > 0) {
    if (!options?.skipClockGuard && updateAndCheckClockRollback(nowMs)) {
      return {
        valid: false,
        errorCode: 'CLOCK_ROLLBACK',
        errorMessage:
          'تغییر غیرعادی تاریخ/ساعت دستگاه تشخیص داده شد. لطفاً ساعت دستگاه را به زمان واقعی تنظیم کنید.',
      };
    }
    if (nowMs > expiresMs) {
      return {
        valid: false,
        errorCode: 'EXPIRED',
        errorMessage:
          'مدت اعتبار این لایسنس به پایان رسیده است. لطفاً برای تمدید با پشتیبانی تماس بگیرید.',
      };
    }
  }

  const tierRaw = String(payloadObj?.tier || '').trim().toLowerCase();
  const inferredTier: Exclude<LicenseTierId, 'demo'> = VALID_TIERS.has(tierRaw)
    ? (tierRaw as Exclude<LicenseTierId, 'demo'>)
    : role === 'parent'
    ? 'family'
    : role === 'advisor'
    ? 'family_plus'
    : 'student';

  const orderId = String(payloadObj?.order || '').trim();
  const licenseId = String(payloadObj?.license || '').trim();

  const normalizedPayload: MartiaLicensePayload = {
    version: 1,
    order: orderId,
    license: licenseId,
    product: LICENSE_PRODUCT_ID,
    role,
    device: payloadDeviceId,
    issued: issuedMs,
    expires: expiresMs,
    licenseId: licenseId || 'LIC-MARTIA',
    orderId: orderId || 'ORD-MARTIA',
    customerName:
      typeof payloadObj?.customerName === 'string' && payloadObj.customerName.trim()
        ? payloadObj.customerName.trim()
        : `دارنده مجوز ${LICENSE_ROLE_LABELS[role]}`,
    tier: inferredTier,
    maxDevices: Math.max(1, Number(payloadObj?.maxDevices) || (inferredTier === 'family' ? 2 : inferredTier === 'family_plus' ? 3 : inferredTier === 'professional' ? 4 : 1)),
    issuedAt: new Date(issuedMs).toISOString(),
    expiresAt: expiresMs > 0 ? new Date(expiresMs).toISOString() : null,
  };

  return {
    valid: true,
    payload: normalizedPayload,
    normalizedKey: canonicalJson,
    verifiedBy,
  };
}

// ── State Persistence & Reactive Event Emitter ───────────────────────────────

let currentLicenseState: ActiveLicenseState | null = null;

function isDemoPreviewStored(edition: AppEdition): boolean {
  if (edition !== 'full') return false;
  return safeGetItem(STORAGE_KEY_DEMO_PREVIEW) === '1';
}

function buildUnlicensedState(
  deviceId: string,
  deviceIdSource: 'tauri-rust' | 'browser-local',
  storedError: string | null = null,
  editionOverride?: AppEdition
): ActiveLicenseState {
  const appEdition = editionOverride || getBuildAppEdition();
  const isDemoPreview = isDemoPreviewStored(appEdition);
  const isDemoEnforced = appEdition === 'demo' || isDemoPreview;

  return {
    appEdition,
    isLicensed: false,
    isDemoPreview,
    isDemoEnforced,
    mode: isDemoEnforced ? 'demo' : 'full_owner',
    tier: 'demo',
    tierLabel: isDemoEnforced ? LICENSE_TIER_LABELS.demo : 'نسخه اصلی (Full — بدون محدودیت)',
    roleLabel: isDemoEnforced ? 'آزمایشی' : 'مالک / توسعه‌دهنده',
    deviceId,
    deviceIdSource,
    payload: null,
    daysRemaining: null,
    isPerpetual: !isDemoEnforced,
    verifiedBy: 'none',
    storedError,
    demoAcknowledged: safeGetItem(STORAGE_KEY_DEMO_ACK) === '1',
  };
}

function buildLicensedState(
  deviceId: string,
  deviceIdSource: 'tauri-rust' | 'browser-local',
  payload: MartiaLicensePayload,
  verifiedBy: 'tauri-rust' | 'web-ed25519',
  editionOverride?: AppEdition
): ActiveLicenseState {
  const appEdition = editionOverride || getBuildAppEdition();
  let daysRemaining: number | null = null;
  if (payload.expires > 0) {
    const diffMs = payload.expires - Date.now();
    daysRemaining = Math.max(0, Math.ceil(diffMs / (24 * 60 * 60 * 1000)));
  }
  return {
    appEdition,
    isLicensed: true,
    isDemoPreview: false,
    isDemoEnforced: false,
    mode: 'licensed',
    tier: payload.tier,
    tierLabel: LICENSE_TIER_LABELS[payload.tier],
    roleLabel: LICENSE_ROLE_LABELS[payload.role],
    deviceId,
    deviceIdSource,
    payload,
    daysRemaining,
    isPerpetual: payload.expires === 0,
    verifiedBy,
    storedError: null,
    demoAcknowledged: true,
  };
}

function notifyLicenseChanged(state: ActiveLicenseState): void {
  currentLicenseState = state;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<ActiveLicenseState>(LICENSE_CHANGED_EVENT, { detail: state }));
  }
}

export function getLicenseStateSync(editionOverride?: AppEdition): ActiveLicenseState {
  if (currentLicenseState && !editionOverride) return currentLicenseState;
  const deviceId = getDeviceIdSync();
  return buildUnlicensedState(deviceId, cachedDeviceIdSource, null, editionOverride);
}

export async function refreshLicenseState(): Promise<ActiveLicenseState> {
  const { deviceId, source } = await resolveDeviceId();
  const storedRaw = safeGetItem(STORAGE_KEY_LICENSE_RAW);
  if (!storedRaw) {
    const state = buildUnlicensedState(deviceId, source, null);
    notifyLicenseChanged(state);
    return state;
  }

  const verification = await verifyLicenseString(storedRaw, { expectedDeviceId: deviceId });
  if (verification.valid && verification.payload) {
    const nextState = buildLicensedState(
      deviceId,
      source,
      verification.payload,
      verification.verifiedBy || 'web-ed25519'
    );
    notifyLicenseChanged(nextState);
    return nextState;
  }

  const state = buildUnlicensedState(
    deviceId,
    source,
    verification.errorMessage || 'لایسنس ذخیره شده دیگر معتبر نیست.'
  );
  notifyLicenseChanged(state);
  return state;
}

export async function activateLicenseKey(rawInput: string): Promise<LicenseVerificationResult> {
  const { deviceId, source } = await resolveDeviceId();
  const result = await verifyLicenseString(rawInput, { expectedDeviceId: deviceId });
  if (result.valid && result.payload && result.normalizedKey) {
    safeSetItem(STORAGE_KEY_LICENSE_RAW, result.normalizedKey);
    safeSetItem(STORAGE_KEY_DEMO_ACK, '1');
    safeRemoveItem(STORAGE_KEY_DEMO_PREVIEW);
    const nextState = buildLicensedState(
      deviceId,
      source,
      result.payload,
      result.verifiedBy || 'web-ed25519'
    );
    notifyLicenseChanged(nextState);
  }
  return result;
}

export function acknowledgeDemoMode(): ActiveLicenseState {
  safeSetItem(STORAGE_KEY_DEMO_ACK, '1');
  const cur = getLicenseStateSync();
  const next: ActiveLicenseState = { ...cur, demoAcknowledged: true };
  notifyLicenseChanged(next);
  return next;
}

export function setDemoPreviewMode(enabled: boolean, showWelcomeGate: boolean = false): ActiveLicenseState {
  const edition = getBuildAppEdition();
  const cur = getLicenseStateSync();
  if (edition !== 'full') {
    return cur;
  }
  if (enabled) {
    safeSetItem(STORAGE_KEY_DEMO_PREVIEW, '1');
    if (showWelcomeGate) {
      safeRemoveItem(STORAGE_KEY_DEMO_ACK);
    } else {
      safeSetItem(STORAGE_KEY_DEMO_ACK, '1');
    }
  } else {
    safeRemoveItem(STORAGE_KEY_DEMO_PREVIEW);
  }
  const next = buildUnlicensedState(cur.deviceId, cur.deviceIdSource, cur.storedError, 'full');
  notifyLicenseChanged(next);
  return next;
}

export function clearStoredLicense(): ActiveLicenseState {
  safeRemoveItem(STORAGE_KEY_LICENSE_RAW);
  const cur = getLicenseStateSync();
  const next = buildUnlicensedState(cur.deviceId, cur.deviceIdSource, null);
  notifyLicenseChanged(next);
  return next;
}

// ── Feature Gating Helpers ───────────────────────────────────────────────────

export function isCloudSyncAllowedByLicense(state: ActiveLicenseState = getLicenseStateSync()): boolean {
  return !state.isDemoEnforced || DEMO_LIMITS.allowCloudSync;
}

export function isSmsAllowedByLicense(state: ActiveLicenseState = getLicenseStateSync()): boolean {
  return !state.isDemoEnforced || DEMO_LIMITS.allowSmsReports;
}

export function isBackupExportAllowedByLicense(state: ActiveLicenseState = getLicenseStateSync()): boolean {
  return !state.isDemoEnforced || DEMO_LIMITS.allowBackupExport;
}

export function canCreateMoreSubjectsByLicense(
  activeSubjectsCount: number,
  state: ActiveLicenseState = getLicenseStateSync()
): boolean {
  if (!state.isDemoEnforced) return true;
  return activeSubjectsCount < DEMO_LIMITS.maxActiveSubjects;
}

export function buildOrderMessageForSupport(deviceId: string, tierId: Exclude<LicenseTierId, 'demo'>): string {
  const tierName = LICENSE_TIER_LABELS[tierId];
  return [
    'سلام، درخواست فعال‌سازی لایسنس MartiaPlanner را دارم:',
    `• بسته انتخابی: ${tierName}`,
    `• شناسه اختصاصی دستگاه: ${deviceId}`,
    '• (تصویر رسید واریز پیوست می‌شود)',
  ].join('\n');
}
