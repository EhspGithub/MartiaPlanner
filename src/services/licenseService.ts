/**
 * MartiaPlanner — Offline Device-Bound License Service
 *
 * Implements:
 * 1. Persistent Device Fingerprint (`MP-XXXX-XXXX-XXXX`):
 *    - On Tauri (Windows & Android): invokes native Rust `get_martia_device_id`
 *    - On Web / PWA / Single-File HTML: deterministic SHA-512 over persistent device seed + platform salt
 * 2. Offline Ed25519 License Verification (`MP1.<base64urlPayload>.<base64urlSignature>` or `.mplic` JSON):
 *    - On Tauri (Windows & Android): invokes native Rust `verify_martia_license_signature` (ed25519-dalek)
 *      with pure-TS RFC 8032 verification parity
 *    - On Web / PWA / Single-File HTML: pure-TS RFC 8032 Ed25519 verifier
 * 3. Anti-Clock-Rollback Guard (`lastSeenUtcMs`) for time-limited licenses
 * 4. Demo Mode Acknowledgment & Reactive Event Bus (`martia:license-changed`)
 */

import { safeGetItem, safeSetItem, safeRemoveItem } from '../utils/safeStorage.ts';
import { sha512, verifyEd25519Signature } from '../utils/ed25519Verify.ts';
import {
  LICENSE_PRODUCT_ID,
  LICENSE_ENVELOPE_PREFIX,
  LICENSE_DEVICE_ID_PREFIX,
  LICENSE_TIER_LABELS,
  LICENSE_ROLE_LABELS,
  DEMO_LIMITS,
  getActiveLicensePublicKeyB64,
  getBuildAppEdition,
  type AppEdition,
  type LicenseTierId,
  type LicensedDeviceRole,
} from '../config/licenseConfig.ts';

const STORAGE_KEY_LICENSE_RAW = 'martia_license_key_v1';
const STORAGE_KEY_DEVICE_SEED = 'martia_device_seed_v1';
const STORAGE_KEY_DEVICE_ID_CACHE = 'martia_device_id_cache_v1';
const STORAGE_KEY_DEMO_ACK = 'martia_demo_mode_ack_v1';
const STORAGE_KEY_LAST_SEEN_MS = 'martia_license_last_seen_ms_v1';
const STORAGE_KEY_DEMO_PREVIEW = 'martia_demo_preview_v1';

export const LICENSE_CHANGED_EVENT = 'martia:license-changed';

export interface MartiaLicensePayload {
  v: 1;
  productId: string;
  licenseId: string;
  customerName: string;
  customerPhone?: string;
  tier: Exclude<LicenseTierId, 'demo'>;
  role: LicensedDeviceRole;
  maxDevices: number;
  deviceId: string;
  issuedAt: string;
  expiresAt: string | null;
  notes?: string;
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
  /** True whenever Demo restrictions & gates must be enforced (either `demo` build without license, or `full` build with Demo Preview ON) */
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
const VALID_ROLES = new Set<string>(['student', 'parent', 'counselor', 'admin']);
const CLOCK_ROLLBACK_TOLERANCE_MS = 24 * 60 * 60 * 1000; // 24 hours tolerance for timezone/NTP drift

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

// ── Stable Device ID Generation (`MP-XXXX-XXXX-XXXX`) ────────────────────────

export function normalizeDeviceId(raw: string): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (/^[A-Z]{2}-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(cleaned)) {
    return cleaned;
  }
  const hexOnly = cleaned.replace(/^MP-?/, '').replace(/[^A-F0-9]/g, '');
  if (hexOnly.length === 12) {
    return `${LICENSE_DEVICE_ID_PREFIX}-${hexOnly.slice(0, 4)}-${hexOnly.slice(4, 8)}-${hexOnly.slice(8, 12)}`;
  }
  return cleaned;
}

function formatHashAsDeviceId(hashBytes: Uint8Array): string {
  const hex = Array.from(hashBytes.subarray(0, 6))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join('');
  return `${LICENSE_DEVICE_ID_PREFIX}-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

function getOrCreateBrowserDeviceId(): string {
  const cached = safeGetItem(STORAGE_KEY_DEVICE_ID_CACHE);
  if (cached && /^MP-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(cached)) {
    return cached;
  }

  let seed = safeGetItem(STORAGE_KEY_DEVICE_SEED);
  if (!seed || seed.length < 16) {
    const randomBytes = new Uint8Array(24);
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
      if (/^MP-[A-F0-9]{4}-[A-F0-9]{4}-[A-F0-9]{4}$/.test(normalized)) {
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
 * Extracts `MP1.<payloadB64>.<sigB64>` from either:
 * - Raw license text string (`MP1.xxx.yyy`)
 * - Multi-line text containing the key
 * - `.mplic` / `.json` license file `{ licenseKey: "MP1..." }` or `{ payloadB64, signatureB64 }`
 */
export function extractLicenseEnvelope(rawInput: string): {
  envelope: string;
  payloadB64: string;
  signatureB64: string;
} | null {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (typeof parsed?.licenseKey === 'string') {
        candidate = parsed.licenseKey.trim();
      } else if (typeof parsed?.key === 'string') {
        candidate = parsed.key.trim();
      } else if (typeof parsed?.payloadB64 === 'string' && typeof parsed?.signatureB64 === 'string') {
        candidate = `${LICENSE_ENVELOPE_PREFIX}.${parsed.payloadB64.trim()}.${parsed.signatureB64.trim()}`;
      }
    } catch {
      return null;
    }
  }

  // Strip whitespace/line breaks inside pasted codes (common in Telegram/WhatsApp wrapping)
  const compact = candidate.replace(/\s+/g, '');
  const parts = compact.split('.');
  if (parts.length !== 3 || parts[0].toUpperCase() !== LICENSE_ENVELOPE_PREFIX) {
    return null;
  }
  const payloadB64 = parts[1];
  const signatureB64 = parts[2];
  if (!payloadB64 || !signatureB64) return null;

  return {
    envelope: `${LICENSE_ENVELOPE_PREFIX}.${payloadB64}.${signatureB64}`,
    payloadB64,
    signatureB64,
  };
}

function updateAndCheckClockRollback(nowMs: number): boolean {
  const prevRaw = safeGetItem(STORAGE_KEY_LAST_SEEN_MS);
  const prevMs = prevRaw ? Number(prevRaw) : 0;
  if (Number.isFinite(prevMs) && prevMs > 0) {
    if (nowMs + CLOCK_ROLLBACK_TOLERANCE_MS < prevMs) {
      return true; // Clock rolled back significantly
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
      errorMessage: 'لطفاً کد فعال‌سازی را وارد کنید یا فایل لایسنس (.mplic) را انتخاب نمایید.',
    };
  }

  const parsedEnvelope = extractLicenseEnvelope(rawInput);
  if (!parsedEnvelope) {
    return {
      valid: false,
      errorCode: 'INVALID_FORMAT',
      errorMessage:
        'ساختار کد لایسنس معتبر نیست. کد باید با MP1. شروع شود یا یک فایل استاندارد .mplic باشد.',
    };
  }

  const { envelope, payloadB64, signatureB64 } = parsedEnvelope;
  const payloadBytes = decodeBase64Flexible(payloadB64);
  const signatureBytes = decodeBase64Flexible(signatureB64);
  const pubKeyB64 = options?.publicKeyB64 || getActiveLicensePublicKeyB64();
  const publicKeyBytes = decodeBase64Flexible(pubKeyB64);

  if (!payloadBytes || !signatureBytes || !publicKeyBytes || signatureBytes.length !== 64 || publicKeyBytes.length !== 32) {
    return {
      valid: false,
      errorCode: 'INVALID_BASE64',
      errorMessage: 'کد لایسنس ناقص یا آسیب‌دیده است. لطفاً کل کد را بدون کم و کاست کپی کنید.',
    };
  }

  // Verify Ed25519 signature over the exact Base64URL payload string UTF-8 bytes
  const signingMessage = utf8Encode(payloadB64);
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
      // Fallback to pure-TS RFC 8032 Ed25519 verifier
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
        'امضای دیجیتال لایسنس نامعتبر است. احتمالاً کد دستکاری شده یا توسط نرم‌افزار رسمی مدیریت لایسنس صادر نشده است.',
    };
  }

  let payloadObj: any;
  try {
    payloadObj = JSON.parse(utf8Decode(payloadBytes));
  } catch {
    return {
      valid: false,
      errorCode: 'INVALID_JSON',
      errorMessage: 'محتوای داخلی لایسنس قابل خواندن نیست.',
    };
  }

  const productId = String(payloadObj?.productId || '').trim().toLowerCase();
  if (productId !== LICENSE_PRODUCT_ID) {
    return {
      valid: false,
      errorCode: 'WRONG_PRODUCT',
      errorMessage: 'این لایسنس متعلق به محصول دیگری است و برای MartiaPlanner معتبر نیست.',
    };
  }

  const targetDeviceId =
    options?.expectedDeviceId || (await resolveDeviceId()).deviceId;
  const payloadDeviceId = normalizeDeviceId(String(payloadObj?.deviceId || ''));
  if (!payloadDeviceId || payloadDeviceId !== normalizeDeviceId(targetDeviceId)) {
    return {
      valid: false,
      errorCode: 'DEVICE_MISMATCH',
      errorMessage: `این لایسنس برای دستگاه دیگری (${payloadDeviceId || 'نامشخص'}) صادر شده است و روی این دستگاه (${targetDeviceId}) قابل فعال‌سازی نیست.`,
    };
  }

  const tierRaw = String(payloadObj?.tier || 'student').toLowerCase();
  const tier: Exclude<LicenseTierId, 'demo'> = VALID_TIERS.has(tierRaw)
    ? (tierRaw as Exclude<LicenseTierId, 'demo'>)
    : 'student';
  const roleRaw = String(payloadObj?.role || 'student').toLowerCase();
  const role: LicensedDeviceRole = VALID_ROLES.has(roleRaw)
    ? (roleRaw as LicensedDeviceRole)
    : 'student';

  const expiresAt =
    typeof payloadObj?.expiresAt === 'string' && payloadObj.expiresAt.trim()
      ? payloadObj.expiresAt.trim()
      : null;

  const nowMs = typeof options?.nowMs === 'number' ? options.nowMs : Date.now();
  if (expiresAt) {
    const expMs = Date.parse(expiresAt);
    if (!Number.isFinite(expMs)) {
      return {
        valid: false,
        errorCode: 'INVALID_JSON',
        errorMessage: 'تاریخ انقضای ثبت‌شده در لایسنس معتبر نیست.',
      };
    }
    if (!options?.skipClockGuard && updateAndCheckClockRollback(nowMs)) {
      return {
        valid: false,
        errorCode: 'CLOCK_ROLLBACK',
        errorMessage:
          'تغییر غیرعادی تاریخ/ساعت دستگاه تشخیص داده شد. لطفاً ساعت دستگاه را به زمان واقعی تنظیم کنید.',
      };
    }
    if (nowMs > expMs) {
      return {
        valid: false,
        errorCode: 'EXPIRED',
        errorMessage:
          'مدت اعتبار این لایسنس به پایان رسیده است. لطفاً برای تمدید با پشتیبانی تماس بگیرید.',
      };
    }
  }

  const normalizedPayload: MartiaLicensePayload = {
    v: 1,
    productId: LICENSE_PRODUCT_ID,
    licenseId: String(payloadObj?.licenseId || 'LIC-MARTIA'),
    customerName: String(payloadObj?.customerName || 'کاربر گرامی').trim(),
    customerPhone: typeof payloadObj?.customerPhone === 'string' ? payloadObj.customerPhone.trim() : undefined,
    tier,
    role,
    maxDevices: Math.max(1, Number(payloadObj?.maxDevices) || 1),
    deviceId: payloadDeviceId,
    issuedAt: String(payloadObj?.issuedAt || new Date(nowMs).toISOString()),
    expiresAt,
    notes: typeof payloadObj?.notes === 'string' ? payloadObj.notes.trim() : undefined,
  };

  return {
    valid: true,
    payload: normalizedPayload,
    normalizedKey: envelope,
    verifiedBy,
  };
}

// ── State Persistence & Reactive Event Emitter ───────────────────────────────

let currentLicenseState: ActiveLicenseState | null = null;

function isDemoPreviewStored(edition: AppEdition): boolean {
  // Security invariant: in commercial `demo` builds, preview toggle can NEVER disable Demo enforcement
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
  if (payload.expiresAt) {
    const diffMs = Date.parse(payload.expiresAt) - Date.now();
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
    isPerpetual: payload.expiresAt === null,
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

/**
 * Developer-only preview helper (effective ONLY in `full` builds, ignored in `demo` builds).
 */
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
