/**
 * MartiaPlanner — Local User Account & Session Persistence Layer
 *
 * Manages initial registration (userType, fullName, username, gradeLevel),
 * persistent auto-login across restarts, explicit sign-out / re-login without data loss,
 * and synchronization with StudentProfile.
 *
 * Security Note: Local username is an application-level identity label.
 * For Online Shared Workspace access, identity is verified server-side via
 * Firebase Auth (Google Sign-In) or Supabase Auth (JWT).
 */

import { safeGetItem, safeRemoveItem, safeSetItem } from './safeStorage.ts';
import {
  loadStudentProfile,
  saveStudentProfile,
  GRADE_LEVEL_OPTIONS,
} from './studentProfile.ts';
import type { WorkspaceMemberRole } from './permissions.ts';

export const USER_ACCOUNT_STORAGE_KEY = 'martia_user_account_v1';
export const PREV_USER_ACCOUNT_BACKUP_KEY = 'martia_prev_user_account_v1';
export const USER_ACCOUNT_EVENT_NAME = 'martia:user-account-updated';

export interface LocalUserAccount {
  accountId: string;
  fullName: string;
  fatherName: string;
  username: string;
  userType: WorkspaceMemberRole;
  gradeLevel: string;
  schoolName: string;
  preferredMode: 'offline' | 'cloud';
  onboardingCompleted: boolean;
  isSignedOut: boolean;
  registeredAt: string;
  updatedAt: string;
}

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,40}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, '_');
}

export function validateUsername(raw: string): { valid: boolean; error?: string; cleaned: string } {
  const cleaned = normalizeUsername(raw);
  if (!cleaned) {
    return { valid: false, error: 'وارد کردن نام کاربری الزامی است.', cleaned };
  }
  if (cleaned.length < 3 || cleaned.length > 40) {
    return {
      valid: false,
      error: 'نام کاربری باید بین ۳ تا ۴۰ کاراکتر انگلیسی، عدد یا علامت‌های _ . - باشد.',
      cleaned,
    };
  }
  if (!USERNAME_REGEX.test(cleaned)) {
    return {
      valid: false,
      error: 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، اعداد و کاراکترهای _ . - باشد.',
      cleaned,
    };
  }
  return { valid: true, cleaned };
}

function generateAccountId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `acct-${rand}-${Date.now().toString(36)}`;
}

function dispatchAccountUpdated(account: LocalUserAccount | null) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(USER_ACCOUNT_EVENT_NAME, { detail: account }));
  }
}

export function localManagerEnabled(): boolean {
  return import.meta.env?.DEV === true && typeof window !== 'undefined' &&
    ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
}

export function loadUserAccount(): LocalUserAccount | null {
  const raw = safeGetItem(USER_ACCOUNT_STORAGE_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || !parsed.accountId) return null;
    if (parsed.userType === 'manager' && !localManagerEnabled()) return null;
    const validRole: WorkspaceMemberRole =
      parsed.userType === 'super_admin' ||
      parsed.userType === 'manager' ||
      parsed.userType === 'student' ||
      parsed.userType === 'parent' ||
      parsed.userType === 'counselor'
        ? parsed.userType
        : 'student';
    return {
      accountId: String(parsed.accountId),
      fullName: typeof parsed.fullName === 'string' && parsed.fullName.trim() ? parsed.fullName.trim() : 'کاربر مارتیا',
      fatherName: typeof parsed.fatherName === 'string' ? parsed.fatherName.trim() : '',
      username: typeof parsed.username === 'string' && parsed.username.trim() ? normalizeUsername(parsed.username) : 'martia_user',
      userType: validRole,
      gradeLevel:
        typeof parsed.gradeLevel === 'string' && parsed.gradeLevel.trim()
          ? parsed.gradeLevel.trim()
          : GRADE_LEVEL_OPTIONS[4] || 'هشتم',
      schoolName: typeof parsed.schoolName === 'string' ? parsed.schoolName.trim() : '',
      preferredMode: parsed.preferredMode === 'cloud' ? 'cloud' : 'offline',
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      isSignedOut: Boolean(parsed.isSignedOut),
      registeredAt: typeof parsed.registeredAt === 'string' ? parsed.registeredAt : new Date().toISOString(),
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function saveUserAccount(account: LocalUserAccount): LocalUserAccount {
  if (account.userType === 'manager' && !localManagerEnabled()) {
    throw new Error('ورود مدیر فقط در محیط توسعهٔ محلی فعال است.');
  }
  const sanitized: LocalUserAccount = {
    ...account,
    fullName: account.fullName.trim() || 'کاربر مارتیا',
    fatherName: typeof account.fatherName === 'string' ? account.fatherName.trim() : '',
    username: normalizeUsername(account.username) || 'martia_user',
    schoolName: account.schoolName.trim(),
    updatedAt: new Date().toISOString(),
  };

  safeSetItem(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(sanitized));

  // Keep StudentProfile fullName/fatherName/gradeLevel/schoolName in sync without destroying avatar or notes
  const existingProfile = loadStudentProfile();
  saveStudentProfile({
    ...existingProfile,
    fullName: sanitized.fullName,
    fatherName: sanitized.fatherName,
    gradeLevel: sanitized.gradeLevel || existingProfile.gradeLevel,
    schoolName: sanitized.schoolName,
  });

  dispatchAccountUpdated(sanitized);
  return sanitized;
}

export function registerNewLocalAccount(input: {
  fullName: string;
  fatherName?: string;
  username: string;
  userType: WorkspaceMemberRole;
  gradeLevel?: string;
  schoolName?: string;
  preferredMode: 'offline' | 'cloud';
  forceNewAccount?: boolean;
}): LocalUserAccount {
  const existing = input.forceNewAccount ? null : loadUserAccount();
  // Role immutability: when editing an existing non-new account, never allow changing userType.
  const resolvedRole: WorkspaceMemberRole = existing ? existing.userType : input.userType;
  const now = new Date().toISOString();
  const next: LocalUserAccount = {
    accountId: existing?.accountId || generateAccountId(),
    fullName: input.fullName.trim(),
    fatherName: input.fatherName !== undefined ? input.fatherName.trim() : existing?.fatherName || '',
    username: normalizeUsername(input.username),
    userType: resolvedRole,
    gradeLevel: input.gradeLevel?.trim() || existing?.gradeLevel || (resolvedRole === 'student' ? 'هشتم' : ''),
    schoolName: input.schoolName !== undefined ? input.schoolName.trim() : existing?.schoolName || '',
    preferredMode: input.preferredMode,
    onboardingCompleted: true,
    isSignedOut: false,
    registeredAt: existing?.registeredAt || now,
    updatedAt: now,
  };
  return saveUserAccount(next);
}

/**
 * Updates editable identity fields of the current account.
 * Security / product invariant: userType is IMMUTABLE once an account exists.
 */
export function updateAccountIdentity(patch: {
  fullName?: string;
  fatherName?: string;
  username?: string;
  userType?: WorkspaceMemberRole;
  gradeLevel?: string;
  schoolName?: string;
}): LocalUserAccount {
  const current = loadUserAccount();
  const profile = loadStudentProfile();
  const now = new Date().toISOString();

  const base: LocalUserAccount = current || {
    accountId: generateAccountId(),
    fullName: profile.fullName,
    fatherName: profile.fatherName || '',
    username: 'martia_student',
    userType: 'student',
    gradeLevel: profile.gradeLevel,
    schoolName: profile.schoolName,
    preferredMode: 'offline',
    onboardingCompleted: true,
    isSignedOut: false,
    registeredAt: now,
    updatedAt: now,
  };

  // Enforce strict role immutability for existing accounts (ignore patch.userType)
  const lockedRole: WorkspaceMemberRole = current
    ? current.userType
    : patch.userType && patch.userType !== 'super_admin'
      ? patch.userType
      : base.userType;

  return saveUserAccount({
    ...base,
    fullName: patch.fullName !== undefined ? patch.fullName : base.fullName,
    fatherName: patch.fatherName !== undefined ? patch.fatherName : base.fatherName,
    username: patch.username !== undefined ? normalizeUsername(patch.username) : base.username,
    userType: lockedRole,
    gradeLevel: patch.gradeLevel !== undefined ? patch.gradeLevel : base.gradeLevel,
    schoolName: patch.schoolName !== undefined ? patch.schoolName : base.schoolName,
    updatedAt: now,
  });
}

/**
 * Enters Super Admin mode ONLY after server passcode or verified Firebase developer auth succeeded.
 * Preserves any existing regular user account in backup so exiting Super Admin restores it safely.
 */
export function enterVerifiedSuperAdminAccount(displayName?: string): LocalUserAccount {
  const existing = loadUserAccount();
  if (existing && existing.userType !== 'super_admin') {
    safeSetItem(PREV_USER_ACCOUNT_BACKUP_KEY, JSON.stringify(existing));
  }
  const now = new Date().toISOString();
  const superAdminAccount: LocalUserAccount = {
    accountId: existing?.userType === 'super_admin' ? existing.accountId : 'super-admin-root',
    fullName: displayName?.trim() || 'مدیر کل نرم‌افزار',
    fatherName: '',
    username: 'super_admin',
    userType: 'super_admin',
    gradeLevel: existing?.gradeLevel || 'هشتم',
    schoolName: '',
    preferredMode: existing?.preferredMode || 'offline',
    onboardingCompleted: true,
    isSignedOut: false,
    registeredAt: existing?.userType === 'super_admin' ? existing.registeredAt : now,
    updatedAt: now,
  };
  return saveUserAccount(superAdminAccount);
}

/**
 * Exits Super Admin mode cleanly and restores any previously active regular user account
 * (or marks signed out so onboarding opens cleanly).
 */
export function exitSuperAdminAccount(): LocalUserAccount | null {
  const prevRaw = safeGetItem(PREV_USER_ACCOUNT_BACKUP_KEY);
  safeRemoveItem(PREV_USER_ACCOUNT_BACKUP_KEY);
  if (prevRaw) {
    try {
      const parsed = JSON.parse(prevRaw) as LocalUserAccount;
      if (parsed && parsed.accountId && parsed.userType !== 'super_admin') {
        const restored: LocalUserAccount = {
          ...parsed,
          isSignedOut: false,
          updatedAt: new Date().toISOString(),
        };
        safeSetItem(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(restored));
        dispatchAccountUpdated(restored);
        return restored;
      }
    } catch {
      // ignore corrupted backup
    }
  }
  safeRemoveItem(USER_ACCOUNT_STORAGE_KEY);
  dispatchAccountUpdated(null);
  return null;
}

export function signOutLocalAccount(): LocalUserAccount | null {
  const current = loadUserAccount();
  if (!current) return null;
  const updated: LocalUserAccount = {
    ...current,
    isSignedOut: true,
    updatedAt: new Date().toISOString(),
  };
  safeSetItem(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updated));
  dispatchAccountUpdated(updated);
  return updated;
}

export function signInExistingLocalAccount(): LocalUserAccount | null {
  const current = loadUserAccount();
  if (!current) return null;
  const updated: LocalUserAccount = {
    ...current,
    isSignedOut: false,
    onboardingCompleted: true,
    updatedAt: new Date().toISOString(),
  };
  safeSetItem(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(updated));
  dispatchAccountUpdated(updated);
  return updated;
}
