/**
 * MartiaPlanner — Controlled Super Admin Authentication Service
 *
 * Security design:
 * - Passcode verification happens strictly on the Express backend (/api/super-admin/*)
 *   using scrypt hashes and constant-time comparison.
 * - Issued Bearer tokens live strictly in JS module memory (NEVER localStorage/sessionStorage).
 * - In Firebase Cloud mode, Super Admin access is additionally bound to the verified developer
 *   account email (e.hasanpour69@gmail.com with emailVerified === true).
 */

export const DEVELOPER_SUPER_ADMIN_EMAIL = 'e.hasanpour69@gmail.com';

export interface SuperAdminServerStatus {
  configured: boolean;
  source: 'env' | 'sqlite' | 'unconfigured';
  requiresInitialSetup: boolean;
  offlineServerUnavailable?: boolean;
}

export interface SuperAdminAuthResult {
  ok: boolean;
  error?: string;
  expiresAt?: string;
}

type SuperAdminAuthListener = (verified: boolean) => void;

let superAdminToken: string | null = null;
let sessionExpiresAtMs = 0;
let firebaseSuperAdminVerified = false;
const listeners = new Set<SuperAdminAuthListener>();

function notifyListeners() {
  const verified = hasVerifiedSuperAdminSession();
  listeners.forEach((fn) => {
    try {
      fn(verified);
    } catch {
      // ignore listener errors
    }
  });
}

export function isVerifiedFirebaseSuperAdmin(
  email?: string | null,
  emailVerified?: boolean | null,
): boolean {
  if (!emailVerified) return false;
  return String(email || '').trim().toLowerCase() === DEVELOPER_SUPER_ADMIN_EMAIL;
}

export function setFirebaseSuperAdminVerified(verified: boolean): void {
  const next = Boolean(verified);
  if (firebaseSuperAdminVerified === next) return;
  firebaseSuperAdminVerified = next;
  notifyListeners();
}

export function hasVerifiedServerSuperAdminToken(): boolean {
  if (!superAdminToken) return false;
  if (sessionExpiresAtMs > 0 && Date.now() >= sessionExpiresAtMs) {
    superAdminToken = null;
    sessionExpiresAtMs = 0;
    return false;
  }
  return true;
}

export function hasVerifiedSuperAdminSession(): boolean {
  return hasVerifiedServerSuperAdminToken() || firebaseSuperAdminVerified;
}

export function getSuperAdminBearerToken(): string | null {
  return hasVerifiedServerSuperAdminToken() ? superAdminToken : null;
}

export function subscribeSuperAdminAuth(listener: SuperAdminAuthListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function getSuperAdminServerStatus(): Promise<SuperAdminServerStatus> {
  try {
    const res = await fetch('/api/super-admin/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      return {
        configured: false,
        source: 'unconfigured',
        requiresInitialSetup: false,
        offlineServerUnavailable: true,
      };
    }
    const data = await res.json();
    return {
      configured: Boolean(data?.configured),
      source: data?.source === 'env' || data?.source === 'sqlite' ? data.source : 'unconfigured',
      requiresInitialSetup: Boolean(data?.requiresInitialSetup),
      offlineServerUnavailable: false,
    };
  } catch {
    return {
      configured: false,
      source: 'unconfigured',
      requiresInitialSetup: false,
      offlineServerUnavailable: true,
    };
  }
}

export async function claimSuperAdminPasscode(
  passcode: string,
  confirmPasscode: string,
): Promise<SuperAdminAuthResult> {
  try {
    const res = await fetch('/api/super-admin/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ passcode, confirmPasscode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.token) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'ثبت گذرواژه مدیر کل ناموفق بود.',
      };
    }
    superAdminToken = String(data.token);
    sessionExpiresAtMs = data.expiresAt ? Date.parse(String(data.expiresAt)) : Date.now() + 12 * 3600 * 1000;
    notifyListeners();
    return { ok: true, expiresAt: data.expiresAt };
  } catch {
    return {
      ok: false,
      error: 'امکان ارتباط با سرور احراز هویت مدیر کل وجود ندارد.',
    };
  }
}

export async function loginSuperAdminWithPasscode(passcode: string): Promise<SuperAdminAuthResult> {
  try {
    const res = await fetch('/api/super-admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ passcode }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.token) {
      return {
        ok: false,
        error: typeof data?.error === 'string' ? data.error : 'گذرواژه مدیر کل نامعتبر است.',
      };
    }
    superAdminToken = String(data.token);
    sessionExpiresAtMs = data.expiresAt ? Date.parse(String(data.expiresAt)) : Date.now() + 12 * 3600 * 1000;
    notifyListeners();
    return { ok: true, expiresAt: data.expiresAt };
  } catch {
    return {
      ok: false,
      error: 'امکان ارتباط با سرور احراز هویت مدیر کل وجود ندارد.',
    };
  }
}

export async function verifySuperAdminSession(): Promise<boolean> {
  if (firebaseSuperAdminVerified) return true;
  if (!superAdminToken) return false;
  try {
    const res = await fetch('/api/super-admin/verify', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${superAdminToken}`,
        Accept: 'application/json',
      },
    });
    if (!res.ok) {
      superAdminToken = null;
      sessionExpiresAtMs = 0;
      notifyListeners();
      return false;
    }
    const data = await res.json().catch(() => ({}));
    if (!data?.valid) {
      superAdminToken = null;
      sessionExpiresAtMs = 0;
      notifyListeners();
      return false;
    }
    if (data.expiresAt) {
      sessionExpiresAtMs = Date.parse(String(data.expiresAt));
    }
    return true;
  } catch {
    return false;
  }
}

export async function logoutSuperAdmin(): Promise<void> {
  const token = superAdminToken;
  superAdminToken = null;
  sessionExpiresAtMs = 0;
  notifyListeners();
  if (token) {
    try {
      await fetch('/api/super-admin/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/json',
        },
      });
    } catch {
      // ignore network failure on logout
    }
  }
}

/** Test-only helper to reset in-memory state cleanly */
export function _resetSuperAdminAuthForTests(): void {
  superAdminToken = null;
  sessionExpiresAtMs = 0;
  firebaseSuperAdminVerified = false;
  notifyListeners();
}
