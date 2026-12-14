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

import { safeGetItem, safeSetItem } from './safeStorage.ts';
import {
  loadStudentProfile,
  saveStudentProfile,
  GRADE_LEVEL_OPTIONS,
} from './studentProfile.ts';
import type { WorkspaceMemberRole } from './permissions.ts';

export const USER_ACCOUNT_STORAGE_KEY = 'martia_user_account_v1';
export const USER_ACCOUNT_EVENT_NAME = 'martia:user-account-updated';

export interface LocalUserAccount {
  accountId: string;
  fullName: string;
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
      parsed.userType === 'manager' ||
      parsed.userType === 'student' ||
      parsed.userType === 'parent' ||
      parsed.userType === 'counselor'
        ? parsed.userType
        : 'student';
    return {
      accountId: String(parsed.accountId),
      fullName: typeof parsed.fullName === 'string' && parsed.fullName.trim() ? parsed.fullName.trim() : 'کاربر مارتیا',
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
    username: normalizeUsername(account.username) || 'martia_user',
    schoolName: account.schoolName.trim(),
    updatedAt: new Date().toISOString(),
  };

  safeSetItem(USER_ACCOUNT_STORAGE_KEY, JSON.stringify(sanitized));

  // Keep StudentProfile fullName/gradeLevel/schoolName in sync without destroying avatar or notes
  const existingProfile = loadStudentProfile();
  saveStudentProfile({
    ...existingProfile,
    fullName: sanitized.fullName,
    gradeLevel: sanitized.gradeLevel || existingProfile.gradeLevel,
    schoolName: sanitized.schoolName,
  });

  dispatchAccountUpdated(sanitized);
  return sanitized;
}

export function registerNewLocalAccount(input: {
  fullName: string;
  username: string;
  userType: WorkspaceMemberRole;
  gradeLevel?: string;
  schoolName?: string;
  preferredMode: 'offline' | 'cloud';
  forceNewAccount?: boolean;
}): LocalUserAccount {
  const existing = input.forceNewAccount ? null : loadUserAccount();
  const now = new Date().toISOString();
  const next: LocalUserAccount = {
    accountId: existing?.accountId || generateAccountId(),
    fullName: input.fullName.trim(),
    username: normalizeUsername(input.username),
    userType: input.userType,
    gradeLevel: input.gradeLevel?.trim() || existing?.gradeLevel || (input.userType === 'student' ? 'هشتم' : ''),
    schoolName: input.schoolName !== undefined ? input.schoolName.trim() : existing?.schoolName || '',
    preferredMode: input.preferredMode,
    onboardingCompleted: true,
    isSignedOut: false,
    registeredAt: existing?.registeredAt || now,
    updatedAt: now,
  };
  return saveUserAccount(next);
}

export function updateAccountIdentity(patch: {
  fullName?: string;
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

  return saveUserAccount({
    ...base,
    fullName: patch.fullName !== undefined ? patch.fullName : base.fullName,
    username: patch.username !== undefined ? normalizeUsername(patch.username) : base.username,
    userType: patch.userType !== undefined ? patch.userType : base.userType,
    gradeLevel: patch.gradeLevel !== undefined ? patch.gradeLevel : base.gradeLevel,
    schoolName: patch.schoolName !== undefined ? patch.schoolName : base.schoolName,
    updatedAt: now,
  });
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
