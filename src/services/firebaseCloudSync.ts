import { newPerformanceId, performanceEvents, unseenPerformances } from '../utils/performanceNotice.ts';
import {parseSharedInvite, inviteProvider, invitePrefix, inviteMismatch, normalizeInviteCodeInput} from '../utils/inviteCode';
export {normalizeInviteCodeInput} from '../utils/inviteCode';
/**
 * MartiaPlanner — Multi-User Cloud Workspace, Anonymous-First Auth & Dual Sync Engine
 *
 * Architectural Pillars:
 * 1. Strict Separation of Cloud Infrastructure vs End-User Workspace Experience:
 *    - Technical config (Supabase / Firebase) lives in `src/config/cloudInfrastructure.ts`.
 *    - Normal users only choose Personal vs Shared Cloud, Create Workspace, or Join via Invite Code.
 * 2. Anonymous-First Frictionless Authentication + Optional Recovery Linking:
 *    - Automatically establishes persistent Anonymous Auth on first cloud use (both Supabase & Firebase).
 *    - Prevents duplicate anonymous accounts by awaiting `authStateReady()` / `getSession()`.
 *    - Supports optional Email/Password or Google account linking to recover workspaces on a new device.
 * 3. Server-Verified Invite Codes & Multi-Role RBAC:
 *    - High-entropy random invite codes (`MP-XXXX-XXXX-XXXX`), distinct from internal workspace IDs.
 *    - Supabase: `martia_redeem_invite_code_atomic` RPC with 15-minute failed-attempt rate limiting + explicit table GRANTs + RLS.
 *    - Firebase: `/workspaceInvites/{inviteCode}` non-enumerable registry + atomic `writeBatch` verified by `firestore.rules`.
 *    - Owner + Student roles cleanly separable (`isOwner` + `role`), Parent read-only unless explicitly granted edit permission by Owner.
 * 4. Offline-First Compatibility & Conflict Resolution:
 *    - Personal offline SQLite/localStorage mode sends ZERO network requests.
 *    - Offline edits queue safely and sync on reconnect with CAS optimistic locking & tombstone-aware Smart Merge.
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  EmailAuthProvider,
  signInAnonymously,
  signInWithPopup,
  signInWithEmailAndPassword,
  linkWithPopup,
  linkWithCredential,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  getDoc, getDocFromServer,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  query,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  type SupabaseClient,
  type User as SupabaseUser,
  type RealtimeChannel,
} from '@supabase/supabase-js';
import {
  getFirebaseClientConfig,
  getCloudInfrastructureSnapshot,
  saveConfiguredCloudProvider,
  saveSupabaseInfrastructureConfig,
  clearRuntimeSupabaseConfig,
  savePublicAppUrl,
  getSafePublicRedirectUrl,
  canUsePopupOAuth,
  extractSupabaseProjectRef,
  normalizeSupabaseUrl,
  type CloudProviderType,
} from '../config/cloudInfrastructure.ts';
import { SUPABASE_SETUP_SQL_SCRIPT, SUPABASE_MIGRATION_VERSION } from './supabaseSchemaSql.ts';
import { safeGetItem, safeSetItem, safeRemoveItem } from '../utils/safeStorage.ts';
import {
  inspectWorkspaceSyncDiff,
  smartMergeBackupPayloads,
  type WorkspaceDiffReport,
} from './mergePayloads.ts';
import {
  resolveEffectivePermissions,
  type WorkspaceMemberRole,
  type MembershipStatus,
  type EffectivePermissions,
} from '../utils/permissions.ts';
import { loadUserAccount, USER_ACCOUNT_EVENT_NAME } from '../utils/userAccount.ts';
import {
  hasVerifiedSuperAdminSession,
  isVerifiedFirebaseSuperAdmin,
  setFirebaseSuperAdminVerified,
  subscribeSuperAdminAuth,
} from './superAdminAuth.ts';

export {
  SUPABASE_SETUP_SQL_SCRIPT,
  SUPABASE_MIGRATION_VERSION,
  extractSupabaseProjectRef,
  type CloudProviderType,
};

const firebaseClientConfig = getFirebaseClientConfig();
const app = initializeApp(firebaseClientConfig);
export const db = getFirestore(app, firebaseClientConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const FIREBASE_CONFIG_METADATA = {
  projectId: firebaseClientConfig.projectId,
  firestoreDatabaseId: firebaseClientConfig.firestoreDatabaseId,
  authDomain: firebaseClientConfig.authDomain,
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export type ConnectionModeType = 'offline' | 'cloud';
export type WorkspaceRoleType = 'owner' | 'student' | 'observer';
export type SyncStateCode =
  | 'offline_local'
  | 'service_ready'
  | 'synced'
  | 'syncing'
  | 'pending_changes'
  | 'disconnected'
  | 'error'
  | 'needs_check';

export interface CloudAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
  isAnonymous: boolean;
  provider: CloudProviderType;
}

export interface WorkspaceMemberRecord {
  uid: string;
  workspaceId: string;
  fullName: string;
  username: string;
  displayName: string;
  role: WorkspaceMemberRole;
  educationalRole: WorkspaceMemberRole;
  status: 'active' | 'disabled';
  isOwner: boolean;
  canEditPlans: boolean;
  joinedViaInviteCode?: string;
  joinedAt: string | null;
  updatedAt: string | null;
}

export interface WorkspaceJoinRequestRecord {
  requesterUid: string;
  workspaceId: string;
  fullName: string;
  username: string;
  displayName: string;
  requestedRole: WorkspaceMemberRole;
  inviteCode: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedByUid: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface WorkspaceInviteRecord {
  inviteCode: string;
  workspaceId: string;
  suggestedRole: WorkspaceMemberRole;
  canEditPlans: boolean;
  createdByUid: string;
  isActive: boolean;
  expiresAt: string | null;
  maxUses: number;
  usedCount: number;
  revokedAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface UserWorkspaceSummary {
  workspaceId: string;
  workspaceName: string;
  description: string;
  role: WorkspaceMemberRole;
  isOwner: boolean;
  status: 'active' | 'disabled';
  canEditPlans: boolean;
  memberCount: number;
  updatedAt: string | null;
}

export interface WorkspaceAuditLogRecord {
  logId: string;
  workspaceId: string;
  action: string;
  actorUid: string;
  actorName: string;
  summary: string;
  operationId: string;
  createdAt: string | null;
}

export interface CloudSyncConflictInfo {
  workspaceId: string;
  provider: CloudProviderType;
  remoteRevision: number;
  remoteUpdatedByName: string;
  remotePayload: any;
  localPayload: any;
  diff: WorkspaceDiffReport;
}

export interface CloudSyncStatus {
  connectionMode: ConnectionModeType;
  syncState: SyncStateCode;
  /** Legacy compatibility role mirror ('owner' | 'student' | 'observer') */
  workspaceRole: WorkspaceRoleType;
  /** Authoritative RBAC role in active workspace */
  memberRole: WorkspaceMemberRole;
  membershipStatus: MembershipStatus;
  isWorkspaceOwner: boolean;
  /** Explicit edit permission granted by Owner to Parent or Counselor */
  counselorCanEdit: boolean;
  permissions: EffectivePermissions;
  provider: CloudProviderType;
  isInfrastructureConfigured: boolean;
  canUsePopupOAuth: boolean;
  runtimeEnvironment: 'web_https' | 'web_localhost' | 'tauri_or_webview' | 'singlefile_local';
  cloudUser: CloudAuthUser | null;
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
  needsSupabaseTableSetup: boolean;
  serviceReady?: boolean;
  isConnected: boolean;
  isNetworkOnline: boolean;
  hasPendingOfflineChanges: boolean;
  pendingSyncConflict: CloudSyncConflictInfo | null;
  deviceUid: string;
  collaboratorName: string;
  workspaceId: string;
  workspaceName: string;
  workspaceDescription: string;
  myWorkspaces: UserWorkspaceSummary[];
  autoSyncEnabled: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastUpdatedByName: string | null;
  syncRevision: number;
  /** Friendly Persian error for end-users (no raw stack traces or SQL jargon) */
  errorMessage: string | null;
  /** Raw technical error detail shown only in expandable diagnostics */
  technicalErrorDetail: string | null;
  members: WorkspaceMemberRecord[];
  joinRequests: WorkspaceJoinRequestRecord[];
  invites: WorkspaceInviteRecord[];
  auditLogs: WorkspaceAuditLogRecord[];
  /** Non-destructive Super Admin workspace inspection state */
  isSuperAdminInspecting: boolean;
  inspectingWorkspaceId: string;
  inspectingWorkspaceName: string;
  inspectingOwnerId: string;
}

export const CLOUD_RECONNECT_EVENT = 'martia:cloud-reconnect-sync';

const CONNECTION_MODE_STORAGE_KEY = 'martia_connection_mode_v1';
const WORKSPACE_ID_STORAGE_KEY = 'martia_cloud_workspace_id_v1';
const WORKSPACE_NAME_STORAGE_KEY = 'martia_cloud_workspace_name_v1';
const WORKSPACE_DESC_STORAGE_KEY = 'martia_cloud_workspace_desc_v1';
const AUTO_SYNC_STORAGE_KEY = 'martia_cloud_auto_sync_v1';
const DEVICE_UID_STORAGE_KEY = 'martia_cloud_device_uid_v1';
const COLLABORATOR_NAME_STORAGE_KEY = 'martia_cloud_collaborator_name_v1';
const PENDING_OFFLINE_SYNC_KEY = 'martia_pending_offline_sync_v1';
const INVITE_FAILED_ATTEMPTS_KEY = 'martia_invite_failed_attempts_v1';

// Crockford Base32 (no ambiguous 0/O/1/I)
const RANDOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomChars(length: number): string {
  const result: string[] = [];
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(length);
    crypto.getRandomValues(buf);
    for (let i = 0; i < length; i++) {
      result.push(RANDOM_CODE_ALPHABET[buf[i] % RANDOM_CODE_ALPHABET.length]);
    }
    return result.join('');
  }
  throw new Error('تولید کد امن در این محیط ممکن نیست.');
}

export function generateImmutableWorkspaceCode(): string {
  return `MARTIA-${randomChars(8)}`;
}

function projectKey(provider = currentStatus.provider){
  const infra=getCloudInfrastructureSnapshot();
  return provider==='firebase'
    ? firebaseClientConfig.projectId+'/'+firebaseClientConfig.firestoreDatabaseId : infra.supabaseUrl;
}
export function generateRandomInviteCode(role='parent'): string {
  return invitePrefix(currentStatus.provider,projectKey(),role)+'-'+randomChars(16);
}

function persianDigitsToAscii(raw: string): string {
  return raw
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}


function sanitizeWorkspaceCode(raw: string): string {
  return persianDigitsToAscii(raw)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 64);
}

function generateOperationId(prefix = 'op'): string {
  return `${prefix}-${Date.now().toString(36)}-${randomChars(6).toLowerCase()}`;
}

function getOrCreateDeviceUid(): string {
  if (typeof window === 'undefined') return 'device-server';
  const existing = safeGetItem(DEVICE_UID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
  const generated = `dev-${randomChars(8).toLowerCase()}-${Date.now().toString(36)}`;
  safeSetItem(DEVICE_UID_STORAGE_KEY, generated);
  return generated;
}

function getStoredConnectionMode(): ConnectionModeType {
  if (typeof window === 'undefined') return 'offline';
  return safeGetItem(CONNECTION_MODE_STORAGE_KEY) === 'cloud' ? 'cloud' : 'offline';
}

function getStoredWorkspaceId(): string {
  if (typeof window === 'undefined') return '';
  const val = safeGetItem(WORKSPACE_ID_STORAGE_KEY)?.trim() || '';
  return /^[a-zA-Z0-9_-]{6,128}$/.test(val) ? val : '';
}

function getStoredWorkspaceName(): string {
  if (typeof window === 'undefined') return '';
  return safeGetItem(WORKSPACE_NAME_STORAGE_KEY)?.trim() || '';
}

function getStoredWorkspaceDesc(): string {
  if (typeof window === 'undefined') return '';
  return safeGetItem(WORKSPACE_DESC_STORAGE_KEY)?.trim() || '';
}

function getStoredCollaboratorName(): string {
  if (typeof window === 'undefined') return 'کاربر مارتیا';
  const stored = safeGetItem(COLLABORATOR_NAME_STORAGE_KEY)?.trim();
  if (stored) return stored.slice(0, 60);
  const acct = loadUserAccount();
  if (acct?.fullName) return acct.fullName.slice(0, 60);
  return 'کاربر مارتیا';
}

function getStoredAutoSync(): boolean {
  if (typeof window === 'undefined') return true;
  return safeGetItem(AUTO_SYNC_STORAGE_KEY) !== '0';
}

function getStoredPendingOfflineSync(): boolean {
  if (typeof window === 'undefined') return false;
  const id=getStoredWorkspaceId();
  if (!id) {
    // Legacy flag has no destination. Local study data stays intact for initial export.
    if(safeGetItem(PENDING_OFFLINE_SYNC_KEY)==='1')safeRemoveItem(PENDING_OFFLINE_SYNC_KEY);
    return false;
  }
  const key=pendingKey(id, getCloudInfrastructureSnapshot().activeProvider);
  if (safeGetItem(PENDING_OFFLINE_SYNC_KEY)==='1') {
    if(safeSetItem(key,'1')) safeRemoveItem(PENDING_OFFLINE_SYNC_KEY);
  }
  return safeGetItem(key)==='1';
}

function getAccountBaseRole(): WorkspaceMemberRole {
  return loadUserAccount()?.userType || 'student';
}

// Client-side sliding-window brute-force guard (mirrors server-side 5 attempts / 15 min)
function checkClientInviteRateLimit(): { allowed: boolean; waitMinutes: number } {
  if (typeof window === 'undefined') return { allowed: true, waitMinutes: 0 };
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  try {
    const raw = safeGetItem(INVITE_FAILED_ATTEMPTS_KEY);
    const list: number[] = raw ? JSON.parse(raw) : [];
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < windowMs);
    if (recent.length >= 5) {
      const oldest = Math.min(...recent);
      const waitMinutes = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 60000));
      return { allowed: false, waitMinutes };
    }
    return { allowed: true, waitMinutes: 0 };
  } catch {
    return { allowed: true, waitMinutes: 0 };
  }
}

function recordClientInviteFailure(): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  try {
    const raw = safeGetItem(INVITE_FAILED_ATTEMPTS_KEY);
    const list: number[] = raw ? JSON.parse(raw) : [];
    const recent = list.filter((ts) => typeof ts === 'number' && now - ts < windowMs);
    recent.push(now);
    safeSetItem(INVITE_FAILED_ATTEMPTS_KEY, JSON.stringify(recent));
  } catch {}
}

function clearClientInviteFailures(): void {
  if (typeof window !== 'undefined') {
    safeRemoveItem(INVITE_FAILED_ATTEMPTS_KEY);
  }
}

function mapRoleToLegacy(
  role: WorkspaceMemberRole,
  isOwner: boolean,
  canEditPlans: boolean
): WorkspaceRoleType {
  if (isOwner || role === 'manager' || role === 'super_admin') return 'owner';
  if (role === 'student') return 'student';
  if ((role === 'counselor' || role === 'parent') && canEditPlans) return 'student';
  return 'observer';
}

function computeSyncState(st: Partial<CloudSyncStatus>): SyncStateCode {
  if (st.connectionMode === 'offline') return 'offline_local';
  if (!st.isNetworkOnline) return 'disconnected';
  if (st.isSyncing) return 'syncing';
  if (!st.isInfrastructureConfigured) return 'needs_check';
  if (st.errorMessage) return 'error';
  if (!st.workspaceId && st.cloudUser && st.serviceReady) return 'service_ready';
  if (st.workspaceId && st.hasPendingOfflineChanges) return 'pending_changes';
  if (st.isConnected && st.membershipStatus === 'active') return 'synced';
  if (st.workspaceId && st.membershipStatus !== 'active') return 'needs_check';
  return 'disconnected';
}

function toIsoString(val: any): string | null {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val?.toDate === 'function') {
    try {
      return val.toDate().toISOString();
    } catch {
      return null;
    }
  }
  return null;
}

// Dynamic official @supabase/supabase-js client singleton
let supabaseClientInstance: SupabaseClient | null = null;
let supabaseClientCacheKey = '';
let supabaseUserState: CloudAuthUser | null = null;
let supabaseAuthUnsub: (() => void) | null = null;
const authSessions = new Map<CloudProviderType, Promise<CloudAuthUser | null>>();

/**
 * Leaf helper for fallback display name — strictly reads ONLY local storage/account.
 * MUST NEVER call `getActorMeta`, `getActiveCloudUser`, or any auth mapper to prevent recursion.
 */
function getLocalFallbackDisplayName(): string {
  const acctName = loadUserAccount()?.fullName?.trim();
  if (acctName) return acctName.slice(0, 100);
  if (typeof window !== 'undefined') {
    const storedName = safeGetItem(COLLABORATOR_NAME_STORAGE_KEY)?.trim();
    if (storedName) return storedName.slice(0, 100);
  }
  return 'کاربر مارتیا';
}

function mapSupabaseUserToCloudUser(user: SupabaseUser | null): CloudAuthUser | null {
  if (!user) return null;
  const metaName =
    (typeof user.user_metadata?.full_name === 'string' && user.user_metadata.full_name.trim()) ||
    (typeof user.user_metadata?.name === 'string' && user.user_metadata.name.trim()) ||
    null;
  const isAnon = Boolean((user as any).is_anonymous) || (!user.email && (!user.identities || user.identities.length === 0));
  return {
    uid: user.id,
    email: user.email || null,
    displayName: metaName || getLocalFallbackDisplayName(),
    emailVerified: Boolean(user.email_confirmed_at),
    isAnonymous: isAnon,
    provider: 'supabase',
  };
}

function mapFirebaseUserToCloudUser(fbUser: FirebaseUser | null): CloudAuthUser | null {
  if (!fbUser) return null;
  const fbDisplayName = fbUser.displayName?.trim() || null;
  return {
    uid: fbUser.uid,
    email: fbUser.email || null,
    displayName: fbDisplayName || getLocalFallbackDisplayName(),
    emailVerified: Boolean(fbUser.emailVerified),
    isAnonymous: Boolean(fbUser.isAnonymous),
    provider: 'firebase',
  };
}

async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const url = normalizeSupabaseUrl(currentStatus.supabaseUrl);
  const anonKey = currentStatus.supabaseAnonKey.trim();
  if (!url || !anonKey) {
    supabaseClientInstance = null;
    supabaseClientCacheKey = '';
    return null;
  }
  const cacheKey = `${url}::${anonKey}`;
  if (supabaseClientInstance && supabaseClientCacheKey === cacheKey) {
    return supabaseClientInstance;
  }
  const { createClient } = await import('@supabase/supabase-js');
  if (url !== normalizeSupabaseUrl(currentStatus.supabaseUrl) || anonKey !== currentStatus.supabaseAnonKey.trim()) {
    return getSupabaseClient();
  }
  if (supabaseClientInstance && supabaseClientCacheKey === cacheKey) return supabaseClientInstance;
  if (supabaseAuthUnsub) {
    try {
      supabaseAuthUnsub();
    } catch {}
    supabaseAuthUnsub = null;
  }
  supabaseClientInstance = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  });
  supabaseClientCacheKey = cacheKey;
  return supabaseClientInstance;
}

function throwIfSupabaseError(error: any): void {
  if (!error) return;
  const code = String(error.code || '');
  const msg = String(error.message || error.details || error.hint || '');
  if (
    code === 'PGRST205' ||
    code === '42P01' ||
    code === '42883' ||
    msg.includes('PGRST205') ||
    msg.includes('does not exist') ||
    msg.includes('Could not find the function') ||
    msg.includes('Could not find the table')
  ) {
    emitStatus({ needsSupabaseTableSetup: true });
    const err = new Error('SUPABASE_TABLE_MISSING');
    (err as any).technicalDetail = `${code ? `[${code}] ` : ''}${msg}`;
    throw err;
  }
  if (code === '42501' || msg.toLowerCase().includes('permission denied for table')) {
    emitStatus({ needsSupabaseTableSetup: true });
    const err = new Error('SUPABASE_PERMISSION_DENIED_TABLE');
    (err as any).technicalDetail = `${code ? `[${code}] ` : ''}${msg}`;
    throw err;
  }
  const err = new Error(msg || 'خطای سرور ابری');
  (err as any).technicalDetail = `${code ? `[${code}] ` : ''}${msg}`;
  throw err;
}

type StatusListener = (status: CloudSyncStatus) => void;
type RemotePayloadApplyHandler = (payload: any) => Promise<void>;
type LocalPayloadExportHandler = () => Promise<any>;

const initInfra = getCloudInfrastructureSnapshot();
const initMode:ConnectionModeType = loadUserAccount()?.isSignedOut ? 'offline' : getStoredConnectionMode();
const initRole = getAccountBaseRole();
const initPermissions = resolveEffectivePermissions({
  connectionMode: initMode,
  role: initRole,
  membershipStatus: 'none',
  isOwner: false,
  counselorCanEdit: false,
  memberCanEdit: false,
});

let currentStatus: CloudSyncStatus = {
  connectionMode: initMode,
  syncState: initMode === 'offline' ? 'offline_local' : 'disconnected',
  workspaceRole: mapRoleToLegacy(initRole, false, false),
  memberRole: initRole,
  membershipStatus: 'none',
  isWorkspaceOwner: false,
  counselorCanEdit: false,
  permissions: initPermissions,
  provider: initInfra.activeProvider,
  isInfrastructureConfigured: initInfra.isActiveProviderReady,
  canUsePopupOAuth: initInfra.canUsePopupOAuth,
  runtimeEnvironment: initInfra.runtimeEnvironment,
  cloudUser: null,
  supabaseUrl: initInfra.supabaseUrl,
  supabaseAnonKey: initInfra.supabaseAnonKey,
  isSupabaseConfigured: initInfra.isSupabaseReady,
  needsSupabaseTableSetup: false,
  isConnected: false,
  isNetworkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  hasPendingOfflineChanges: getStoredPendingOfflineSync(),
  pendingSyncConflict: null,
  deviceUid: getOrCreateDeviceUid(),
  collaboratorName: getStoredCollaboratorName(),
  workspaceId: getStoredWorkspaceId(),
  workspaceName: getStoredWorkspaceName(),
  workspaceDescription: getStoredWorkspaceDesc(),
  myWorkspaces: [],
  autoSyncEnabled: getStoredAutoSync(),
  isSyncing: false,
  lastSyncedAt: null,
  lastUpdatedByName: null,
  syncRevision: 0,
  errorMessage: null,
  technicalErrorDetail: null,
  members: [],
  joinRequests: [],
  invites: [],
  auditLogs: [],
  isSuperAdminInspecting: false,
  inspectingWorkspaceId: '',
  inspectingWorkspaceName: '',
  inspectingOwnerId: '',
};

const listeners = new Set<StatusListener>();
let firestoreUnsub: Unsubscribe | null = null;
let memberDocUnsub: Unsubscribe | null = null;
let superAdminInspectUnsub: Unsubscribe | null = null;
let superAdminSavedLocalPayload: any = null;
let superAdminSavedPrevWorkspace: {
  workspaceId: string;
  workspaceName: string;
  workspaceDescription: string;
  members: WorkspaceMemberRecord[];
} | null = null;
let authUnsub: Unsubscribe | null = null;
let supabaseRealtimeChannel: RealtimeChannel | null = null;
let supabaseRealtimeSubscribed = false;
let supabasePollTimer: number | null = null;
let transportGeneration = 0;
let removeSupabaseWakeListeners: (() => void) | undefined;
let remoteApplyHandler: RemotePayloadApplyHandler | null = null;
let localExportHandler: LocalPayloadExportHandler | null = null;
let isApplyingRemote = false;
let queuedRemoteSnapshot: {
  workspaceId: string;
  provider: CloudProviderType;
  remotePayload: any;
  remoteRevision: number;
  remoteUpdatedByName: string;
  isInitialConnect: boolean;
} | null = null;
let pendingPushTimer: number | null = null;
let pushInFlightPromise: Promise<boolean> | null = null;
let pushQueuedAfterInFlight = false;
let pushRetryTimer: number | null = null;
let pushRetryAttempts = 0;
const PUSH_RETRY_BACKOFFS_MS = [5_000, 15_000, 45_000];
let lastPushedHash = '';
let lastAppliedRemoteHash = '';
let lastRemoteRevision = 0;

function clearScheduledPushRetry() {
  if (pushRetryTimer !== null) {
    window.clearTimeout(pushRetryTimer);
    pushRetryTimer = null;
  }
  pushRetryAttempts = 0;
}

function schedulePushRetryIfEligible() {
  if (typeof window === 'undefined') return;
  if (pushRetryTimer !== null) return;
  if (pushRetryAttempts >= PUSH_RETRY_BACKOFFS_MS.length) return;
  if (
    currentStatus.connectionMode !== 'cloud' ||
    currentStatus.membershipStatus !== 'active' ||
    !currentStatus.isNetworkOnline ||
    !currentStatus.autoSyncEnabled ||
    currentStatus.pendingSyncConflict
  ) {
    return;
  }
  const delay = PUSH_RETRY_BACKOFFS_MS[pushRetryAttempts++];
  pushRetryTimer = window.setTimeout(() => {
    pushRetryTimer = null;
    if (
      currentStatus.connectionMode === 'cloud' &&
      currentStatus.membershipStatus === 'active' &&
      currentStatus.isNetworkOnline &&
      currentStatus.hasPendingOfflineChanges &&
      !currentStatus.pendingSyncConflict
    ) {
      void firebaseCloudSync.pushToCloudNow();
    }
  }, delay);
}

let syncDeadline: ReturnType<typeof setTimeout> | undefined;
function emitStatus(partial: Partial<CloudSyncStatus>) {
  const mergedBase = { ...currentStatus, ...partial };
  if(!mergedBase.isNetworkOnline || !mergedBase.cloudUser || mergedBase.connectionMode!=='cloud' ||
    mergedBase.provider!==currentStatus.provider || mergedBase.cloudUser.uid!==currentStatus.cloudUser?.uid)
    mergedBase.serviceReady=false;
  if(!mergedBase.workspaceId) mergedBase.hasPendingOfflineChanges=false;
  else if(mergedBase.workspaceId!==currentStatus.workspaceId || mergedBase.provider!==currentStatus.provider)
    mergedBase.hasPendingOfflineChanges=safeGetItem(pendingKey(mergedBase.workspaceId,mergedBase.provider))==='1';
  const isInfraReady =
    mergedBase.provider === 'supabase'
      ? mergedBase.isSupabaseConfigured
      : getCloudInfrastructureSnapshot().isFirebaseReady;

  const permissions = resolveEffectivePermissions({
    connectionMode: mergedBase.connectionMode,
    role: mergedBase.memberRole,
    membershipStatus: mergedBase.membershipStatus,
    isOwner: mergedBase.isWorkspaceOwner,
    counselorCanEdit: mergedBase.counselorCanEdit,
    memberCanEdit: mergedBase.counselorCanEdit,
    isInspectingOtherWorkspace: mergedBase.isSuperAdminInspecting,
  });
  const workspaceRole = mapRoleToLegacy(
    mergedBase.memberRole,
    mergedBase.isWorkspaceOwner,
    mergedBase.counselorCanEdit
  );
  const syncState = computeSyncState({
    ...mergedBase,
    isInfrastructureConfigured: isInfraReady,
    permissions,
    workspaceRole,
  });

  const nextStatus: CloudSyncStatus = {
    ...mergedBase,
    isInfrastructureConfigured: isInfraReady,
    permissions,
    workspaceRole,
    syncState,
  };

  // Shallow equality guard: avoid broadcasting no-op status updates that force unnecessary React re-renders
  const prev = currentStatus;
  let changed = false;
  for (const key of Object.keys(nextStatus) as Array<keyof CloudSyncStatus>) {
    if (key === 'permissions') {
      const p1 = prev.permissions;
      const p2 = nextStatus.permissions;
      if (
        p1.isReadOnly !== p2.isReadOnly ||
        p1.canEditPlans !== p2.canEditPlans ||
        p1.canEditSubjects !== p2.canEditSubjects ||
        p1.canManageMembers !== p2.canManageMembers ||
        p1.canSyncWithCloud !== p2.canSyncWithCloud ||
        p1.canCloseWorkspace !== p2.canCloseWorkspace ||
        p1.canManageSampleData !== p2.canManageSampleData ||
        p1.isSuperAdmin !== p2.isSuperAdmin
      ) {
        changed = true;
        break;
      }
    } else if (prev[key] !== nextStatus[key]) {
      changed = true;
      break;
    }
  }
  if (!changed) return;

  currentStatus = nextStatus;
  if(partial.isSyncing !== undefined){
    clearTimeout(syncAlarm);
    if(partial.isSyncing) syncAlarm=setTimeout(()=>{
      if(currentStatus.isSyncing) emitStatus({isSyncing:false,isConnected:false,errorMessage:delayedMessage});
    },30000);
  }
  if (prev.isSyncing !== nextStatus.isSyncing || prev.workspaceId !== nextStatus.workspaceId) {
    clearTimeout(syncDeadline);
    if (nextStatus.isSyncing && nextStatus.workspaceId) {
      // A cached Firestore snapshot alone cannot confirm a server round trip.
      syncDeadline = setTimeout(() => {
        emitStatus({isSyncing:false, isConnected:false,
          errorMessage:'هنوز پاسخی از سرور نرسیده است. اتصال را بررسی کن. تغییرات محلی محفوظ هستند.'});
      }, 25000);
    }
  }

  for (const listener of listeners) {
    try {
      listener(currentStatus);
    } catch {}
  }
}

// Keep only the acknowledged revision, never a second copy of study data.
function revisionKey() {
  return ['martia_ack_v1', currentStatus.provider, projectKey(), currentStatus.workspaceId, getActiveCloudUser()?.uid].join(':');
}

function performanceKey() {
  return ['martia_perf_v1', currentStatus.provider, projectKey(), currentStatus.workspaceId].join(':');
}

function readIds(key: string): string[] | null {
  try {
    const ids = JSON.parse(safeGetItem(key) || 'null');
    return Array.isArray(ids) ? ids.filter(id => typeof id === 'string') : null;
  } catch { return null; }
}

function preferenceKey(){
  return performanceKey()+':recipients:'+getActiveCloudUser()?.uid;
}
function audienceKey(){
  return performanceKey()+':events';
}
function savedAudience():Record<string,string[]> {
  try { return JSON.parse(safeGetItem(audienceKey())||'{}') || {}; }
  catch {return {};}
}
function receivePerformances(payload: any) {
  const st = currentStatus;
  if (st.isSuperAdminInspecting || st.membershipStatus !== 'active' || !st.workspaceId ||
      st.connectionMode !== 'cloud' || !st.cloudUser) return;
  const key = performanceKey();
  const events = performanceEvents(payload.performance_logs, payload.studentPerformanceIds);
  safeSetItem(key, JSON.stringify(events));
  const audience=payload.performanceRecipients || {};
  safeSetItem(audienceKey(),JSON.stringify(audience));
  if (!['parent','counselor'].includes(st.memberRole) || getAccountBaseRole() !== st.memberRole) return;
  const seenKey = key + ':seen:' + st.cloudUser.uid;
  const known = readIds(seenKey);
  const fresh = unseenPerformances(known, events).filter(id=>
    Array.isArray(audience[id]) && audience[id].includes(st.cloudUser!.uid));
  safeSetItem(seenKey, JSON.stringify([...new Set([...(known || []), ...events])].slice(-1024)));
  if (fresh.length) {
    window.dispatchEvent(new CustomEvent('martia:student-performance', {
      detail: { workspaceId: st.workspaceId, count: fresh.length, eventId:fresh[0] }
    }));
  }
}

function pendingKey(id:string, provider:CloudProviderType) {
  return [PENDING_OFFLINE_SYNC_KEY,provider,projectKey(provider),id,loadUserAccount()?.accountId].join(':');
}

function setPendingOfflineFlag(pending: boolean) {
  if(!currentStatus.workspaceId) return;
  const key=pendingKey(currentStatus.workspaceId,currentStatus.provider);
  if (typeof window !== 'undefined') {
    if (pending) {
      safeSetItem(key, '1');
    } else {
      safeRemoveItem(key);
      safeRemoveItem(PENDING_OFFLINE_SYNC_KEY);
    }
  }
  emitStatus({ hasPendingOfflineChanges: pending });
}

function computePayloadHash(payload: any): string {
  try {
    const clean = { ...payload };
    delete clean.exportedAt;
    return JSON.stringify(clean);
  } catch {
    return String(Date.now());
  }
}

/**
 * Separates user-friendly Persian messages from raw technical diagnostics.
 */
class CloudCheckError extends Error {}
const delayedMessage='پاسخ سرور نرسید. اتصال را بررسی کن و دوباره تلاش کن.';
async function bounded<T>(task:PromiseLike<T>,message=delayedMessage,ms=18000):Promise<T>{
  let timer:ReturnType<typeof setTimeout> | undefined;
  try { return await Promise.race([task,new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>reject(new CloudCheckError(message)),ms);
  })]); } finally {clearTimeout(timer);}
}
let syncAlarm: ReturnType<typeof setTimeout> | undefined;
let creating=false;
function parseSyncError(err: any): { userMessage: string; technicalDetail: string } {
  const rawMsg = String(err?.message || err || '');
  const code = String(err?.code || '');
  const technicalDetail = String(err?.technicalDetail || (code ? `[${code}] ${rawMsg}` : rawMsg));
  const lower = rawMsg.toLowerCase();
  if(err instanceof CloudCheckError) return {userMessage:rawMsg,technicalDetail};
  if(code==='resource-exhausted'||code==='auth/too-many-requests') return {userMessage:'سهمیه یا تعداد درخواست‌های مجاز سرویس تمام شده است. بعداً دوباره تلاش کن.',technicalDetail};
  if(code==='unavailable'||code==='deadline-exceeded') return {userMessage:'سرور در دسترس نیست. اینترنت را بررسی کن و دوباره تلاش کن.',technicalDetail};

  if (code === 'auth/admin-restricted-operation' || code === 'auth/operation-not-allowed' || lower.includes('anonymous_provider_disabled') || lower.includes('anonymous sign-ins are disabled')) {
    return {
      userMessage: 'اتصال خودکار فضای ابری هنوز در تنظیمات سرور فعال نشده است. مدیر فنی باید قابلیت «ورود ناشناس (Anonymous Auth)» را فعال کند.',
      technicalDetail,
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      userMessage: 'پنجره ورود گوگل قبل از تکمیل بسته شد. در صورت نیاز مجدداً تلاش کنید.',
      technicalDetail,
    };
  }
  if (code === 'auth/popup-blocked') {
    return {
      userMessage: 'مرورگر پنجره بازشو (Popup) را مسدود کرد. لطفاً نمایش پنجره بازشو را مجاز کنید یا از پیوند ایمیل استفاده نمایید.',
      technicalDetail,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      userMessage: 'ورود با گوگل برای آدرس فعلی برنامه مجاز نیست. از نسخهٔ وب روی دامنهٔ مجاز یا روش ورود با ایمیل استفاده کنید.',
      technicalDetail,
    };
  }
  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      userMessage: 'ورود با پنجرهٔ گوگل در این محیط پشتیبانی نمی‌شود. می‌توانید از ورود با ایمیل استفاده کنید.',
      technicalDetail,
    };
  }
  if (code === 'auth/credential-already-in-use' || code === 'auth/email-already-in-use' || lower.includes('user already registered')) {
    return {
      userMessage: 'این ایمیل یا حساب گوگل قبلاً به یک حساب دیگر متصل شده است. برای بازیابی آن از بخش «بازیابی حساب قبلی» وارد شوید.',
      technicalDetail,
    };
  }
  if (lower.includes('invalid login credentials') || code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return {
      userMessage: 'ایمیل یا رمز عبور واردشده نادرست است، یا هنوز حسابی با این ایمیل ثبت و تأیید نشده است.',
      technicalDetail,
    };
  }
  if (lower.includes('email not confirmed')) {
    return {
      userMessage: 'ایمیل شما هنوز تأیید نشده است. لینک ارسال‌شده به صندوق ایمیل خود را بررسی کنید.',
      technicalDetail,
    };
  }
  if (rawMsg === 'SUPABASE_TABLE_MISSING') {
    return {
      userMessage: 'ساختار فضای ابری هنوز روی سرور راه‌اندازی نشده است. مدیر فنی باید اسکریپت راه‌اندازی نسخه 001 را اجرا کند.',
      technicalDetail,
    };
  }
  if (rawMsg === 'SUPABASE_PERMISSION_DENIED_TABLE') {
    return {
      userMessage: 'مجوز دسترسی جداول فضای کاری در سرور به‌روز نیست. مدیر فنی باید اسکریپت Migration نسخه 001 را برای اعمال GRANTها و RLS اجرا کند.',
      technicalDetail,
    };
  }
  if (code === 'permission-denied' || lower.includes('missing or insufficient permissions') || lower.includes('permission denied')) {
    return {
      userMessage: 'دسترسی شما به این بخش از فضای کاری مجاز نیست یا عضویت شما تغییر کرده است.',
      technicalDetail,
    };
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('offline') || code === 'auth/network-request-failed') {
    return {
      userMessage: 'اتصال به اینترنت یا سرور ابری برقرار نیست. اطلاعات شما روی دستگاه حفظ شده و پس از اتصال همگام‌سازی می‌شود.',
      technicalDetail,
    };
  }
  return {
    userMessage: 'در ارتباط با فضای ابری خطایی رخ داد. اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.',
    technicalDetail,
  };
}

function stopRealtimeTransport() {
  transportGeneration++;
  removeSupabaseWakeListeners?.();
  removeSupabaseWakeListeners = undefined;
  clearScheduledPushRetry();
  if(pendingPushTimer!==null) {window.clearTimeout(pendingPushTimer);pendingPushTimer=null;}
  queuedRemoteSnapshot=null;
  pushQueuedAfterInFlight = false;
  if (firestoreUnsub) {
    try {
      firestoreUnsub();
    } catch {}
    firestoreUnsub = null;
  }
  if (memberDocUnsub) {
    try {
      memberDocUnsub();
    } catch {}
    memberDocUnsub = null;
  }
  if (supabaseRealtimeChannel) {
    try {
      const client = supabaseClientInstance;
      if (client) {
        void client.removeChannel(supabaseRealtimeChannel);
      } else {
        void supabaseRealtimeChannel.unsubscribe();
      }
    } catch {}
    supabaseRealtimeChannel = null;
    supabaseRealtimeSubscribed = false;
  }
  if (supabasePollTimer !== null) {
    window.clearInterval(supabasePollTimer);
    supabasePollTimer = null;
  }
  if (pendingPushTimer !== null) {
    window.clearTimeout(pendingPushTimer);
    pendingPushTimer = null;
  }
}

function stopAuthWatcher() {
  if (authUnsub) {
    try {
      authUnsub();
    } catch {}
    authUnsub = null;
  }
  if (supabaseAuthUnsub) {
    try {
      supabaseAuthUnsub();
    } catch {}
    supabaseAuthUnsub = null;
  }
}

function getActiveCloudUser(): CloudAuthUser | null {
  if (currentStatus.provider === 'supabase') {
    return supabaseUserState;
  }
  return mapFirebaseUserToCloudUser(auth.currentUser);
}

function getActorMeta() {
  const acct = loadUserAccount();
  const user = getActiveCloudUser();
  const cleanUsername = (acct?.username || `user_${(user?.uid || 'local').slice(0, 8)}`)
    .replace(/[^a-zA-Z0-9_.-]/g, '_')
    .slice(0, 40);
  const safeUsername = cleanUsername.length >= 3 ? cleanUsername : `u_${cleanUsername}_1`;
  return {
    uid: user?.uid || currentStatus.deviceUid,
    fullName: (acct?.fullName || user?.displayName || currentStatus.collaboratorName || 'کاربر مارتیا').slice(0, 100),
    fatherName: (acct?.fatherName || '').slice(0, 100),
    username: safeUsername,
    displayName: (currentStatus.collaboratorName || acct?.fullName || user?.displayName || 'کاربر مارتیا').slice(0, 100),
    userType: acct?.userType || 'student',
    gradeLevel: (acct?.gradeLevel || '').slice(0, 60),
  };
}

async function requireSupabaseClient(): Promise<SupabaseClient> {
  const client = await getSupabaseClient();
  if (!client) {
    throw new Error('سرویس ابری هنوز توسط مدیر فنی پیکربندی نشده است.');
  }
  return client;
}

// ============================================================================
// NETWORK ONLINE / OFFLINE QUEUE MONITOR
// ============================================================================
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    emitStatus({ isNetworkOnline: true, errorMessage: null, technicalErrorDetail: null });
    if(currentStatus.connectionMode==='cloud' && !creating && (!getActiveCloudUser()||!currentStatus.workspaceId||currentStatus.membershipStatus==='none')){
      void firebaseCloudSync.setConnectionMode('cloud');
      return;
    }
    if (
      currentStatus.connectionMode === 'cloud' &&
      currentStatus.membershipStatus === 'active' &&
      currentStatus.autoSyncEnabled && currentStatus.hasPendingOfflineChanges &&
      !firebaseCloudSync.isReadOnlyObserver() &&
      !currentStatus.pendingSyncConflict
    ) {
      window.dispatchEvent(
        new CustomEvent(CLOUD_RECONNECT_EVENT, {
          detail: { message: 'اتصال اینترنت برقرار شد — در حال همگام‌سازی تغییرات آفلاین...' },
        })
      );
      void firebaseCloudSync.syncNow().then(ok => {
        if (!ok && currentStatus.hasPendingOfflineChanges && !currentStatus.pendingSyncConflict &&
            !pushInFlightPromise && !currentStatus.isSyncing && lastRemoteRevision > 0) {
          schedulePushRetryIfEligible();
        }
      });
    }
  });

  window.addEventListener('offline', () => {
    clearScheduledPushRetry();
    emitStatus({
      isNetworkOnline: false,
      isSyncing: false,
      isConnected: false,
    });
  });

  window.addEventListener(USER_ACCOUNT_EVENT_NAME, () => {
    const isBoundToActiveCloudWorkspace =
      currentStatus.connectionMode === 'cloud' && currentStatus.membershipStatus === 'active';
    if (!isBoundToActiveCloudWorkspace) {
      const nextRole = getAccountBaseRole();
      if (nextRole !== currentStatus.memberRole) {
        emitStatus({ memberRole: nextRole });
      }
    }
  });
}

// ============================================================================
// CONFLICT CHECK & APPLY REMOTE PAYLOAD
// ============================================================================
async function handleIncomingRemoteSnapshot(params: {
  workspaceId: string;
  provider: CloudProviderType;
  remotePayload: any;
  remoteRevision: number;
  remoteUpdatedByName: string;
  isInitialConnect: boolean;
}) {
  const { workspaceId, provider, remotePayload, remoteRevision, remoteUpdatedByName, isInitialConnect } = params;
  const remoteHash = computePayloadHash(remotePayload);

  if (currentStatus.workspaceId !== workspaceId || currentStatus.provider !== provider ||
      currentStatus.connectionMode !== 'cloud' || remoteRevision < lastRemoteRevision ||
      currentStatus.membershipStatus !== 'active') return;
  // A repeated event must not dismiss an unresolved conflict.
  if (currentStatus.pendingSyncConflict && currentStatus.pendingSyncConflict.remoteRevision >= remoteRevision) {
    emitStatus({isSyncing:false});
    return;
  }
  const unchangedBase = currentStatus.hasPendingOfflineChanges && remoteRevision > 0 &&
    Number(safeGetItem(revisionKey())) === remoteRevision;
  if(unchangedBase && localExportHandler && !pushInFlightPromise){
    const local=await localExportHandler();
    if(currentStatus.workspaceId!==workspaceId||currentStatus.provider!==provider||currentStatus.connectionMode!=='cloud'||remoteRevision<lastRemoteRevision)return;
    const comparable=(payload:any)=>{
      const {studentPerformanceIds,performanceRecipients,...data}=payload;
      return computePayloadHash(data);
    };
    if(comparable(local)===comparable(remotePayload) && !pushInFlightPromise && !pendingPushTimer){
      setPendingOfflineFlag(false);
      receivePerformances(remotePayload);
    }
  }
  if (unchangedBase || remoteHash === lastPushedHash || remoteHash === lastAppliedRemoteHash) {
    lastRemoteRevision = Math.max(lastRemoteRevision, remoteRevision);
    safeSetItem(revisionKey(), String(lastRemoteRevision));
    emitStatus({
      isConnected: true,
      isSyncing: false,
      syncRevision: remoteRevision,
      lastUpdatedByName: remoteUpdatedByName,
      lastSyncedAt: new Date().toISOString(),
      errorMessage: null,
      technicalErrorDetail: null,
    });
    // The online event can precede Firestore transport recovery. Retry on the
    // next confirmed snapshot, only if the offline edit still has its base revision.
    if (unchangedBase && currentStatus.hasPendingOfflineChanges && currentStatus.isNetworkOnline && currentStatus.autoSyncEnabled &&
        (isInitialConnect || pendingPushTimer === null) && !pushInFlightPromise &&
        !currentStatus.pendingSyncConflict && !firebaseCloudSync.isReadOnlyObserver()) {
      await firebaseCloudSync.pushToCloudNow();
    }
    return;
  }

  if (localExportHandler && (isInitialConnect || currentStatus.hasPendingOfflineChanges)) {
    const localPayload = await localExportHandler();
    if (currentStatus.workspaceId !== workspaceId || currentStatus.provider !== provider ||
        currentStatus.connectionMode !== 'cloud' || remoteRevision < lastRemoteRevision) return;
    const diff = inspectWorkspaceSyncDiff(localPayload, remotePayload);
    if (
      !diff.isIdentical &&
      (currentStatus.hasPendingOfflineChanges || diff.hasConflict ||
        diff.localOnlyPlansCount > 0 || diff.localOnlySubjectsCount > 0)
    ) {
      emitStatus({
        isConnected: true,
        isSyncing: false,
        syncRevision: remoteRevision,
        lastUpdatedByName: remoteUpdatedByName,
        pendingSyncConflict: {
          workspaceId,
          provider,
          remoteRevision,
          remoteUpdatedByName,
          remotePayload,
          localPayload,
          diff,
        },
      });
      return;
    }
  }

  if (remoteApplyHandler) {
    if (isApplyingRemote) {
      // Coalesce rapid live updates so the latest remote snapshot is never dropped
      queuedRemoteSnapshot = params;
      return;
    }
    isApplyingRemote = true;
    try {
      await remoteApplyHandler(remotePayload);
      if (currentStatus.workspaceId !== workspaceId || currentStatus.provider !== provider) return;
      receivePerformances(remotePayload);
      lastAppliedRemoteHash = remoteHash;
      lastPushedHash = remoteHash;
      lastRemoteRevision = Math.max(lastRemoteRevision, remoteRevision);
      safeSetItem(revisionKey(), String(lastRemoteRevision));
      setPendingOfflineFlag(false);
      emitStatus({
        isConnected: true,
        isSyncing: false,
        syncRevision: remoteRevision,
        lastUpdatedByName: remoteUpdatedByName,
        lastSyncedAt: new Date().toISOString(),
        pendingSyncConflict: null,
        errorMessage: null,
        technicalErrorDetail: null,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
      }
    } finally {
      isApplyingRemote = false;
      if (queuedRemoteSnapshot) {
        const nextSnap = queuedRemoteSnapshot;
        queuedRemoteSnapshot = null;
        void handleIncomingRemoteSnapshot(nextSnap);
      }
    }
  }
}

// ============================================================================
// FIREBASE USER PROFILE DOC (Works for Anonymous AND Linked Users)
// ============================================================================
async function syncFirebaseUserAccountDoc(fbUser: FirebaseUser, addWorkspaceId?: string, removeWorkspaceId?: string) {
  const actor = getActorMeta();
  const userRef = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(userRef);
    const existingIds: string[] =
      snap.exists() && Array.isArray(snap.data()?.myWorkspaceIds)
        ? snap.data().myWorkspaceIds.filter((x: any) => typeof x === 'string')
        : [];
    const nextIdsSet = new Set<string>(existingIds);
    if (addWorkspaceId) nextIdsSet.add(addWorkspaceId);
    if (currentStatus.workspaceId && !removeWorkspaceId) nextIdsSet.add(currentStatus.workspaceId);
    if (removeWorkspaceId) nextIdsSet.delete(removeWorkspaceId);
    const myWorkspaceIds = Array.from(nextIdsSet).slice(0, 50);

    if (!snap.exists()) {
      const safeCreateRole =
        actor.userType === 'parent' || actor.userType === 'counselor' || actor.userType === 'student'
          ? actor.userType
          : 'student';
      await setDoc(userRef, {
        uid: fbUser.uid,
        fullName: actor.fullName,
        fatherName: actor.fatherName,
        username: actor.username,
        userType: safeCreateRole,
        gradeLevel: actor.gradeLevel,
        activeWorkspaceId: currentStatus.workspaceId || '',
        myWorkspaceIds,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Role immutability: never overwrite userType on existing user documents
      await updateDoc(userRef, {
        fullName: actor.fullName,
        fatherName: actor.fatherName,
        username: actor.username,
        gradeLevel: actor.gradeLevel,
        activeWorkspaceId: currentStatus.workspaceId || '',
        myWorkspaceIds,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking profile sync
  }
}

// ============================================================================
// FIREBASE LIVE SUBSCRIPTION & MEMBERSHIP WATCHER
// ============================================================================
async function attachFirebaseWorkspaceSession(workspaceId: string) {
  stopRealtimeTransport();
  if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;

  const fbUser = auth.currentUser;
  if (!fbUser || !workspaceId) {
    emitStatus({
      isConnected: false,
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
    });
    return;
  }

  emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

  const memberRef = doc(db, 'workspaces', workspaceId, 'members', fbUser.uid);
  const requestRef = doc(db, 'workspaces', workspaceId, 'joinRequests', fbUser.uid);
  const wsRef = doc(db, 'workspaces', workspaceId);

  let isFirstSnapshot = true;

  memberDocUnsub = onSnapshot(
    memberRef,
    async (memberSnap) => {
      if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;

      if (!memberSnap.exists()) {
        if (firestoreUnsub) {
          firestoreUnsub();
          firestoreUnsub = null;
        }
        try {
          const reqSnap = await getDoc(requestRef);
          if (reqSnap.exists()) {
            const reqData = reqSnap.data() as any;
            const st = reqData.status === 'rejected' ? 'rejected' : 'pending';
            emitStatus({
              isConnected: false,
              isSyncing: false,
              membershipStatus: st,
              memberRole: reqData.requestedRole || 'student',
              isWorkspaceOwner: false,
              counselorCanEdit: false,
              errorMessage: null,
              technicalErrorDetail: null,
            });
          } else {
            emitStatus({
              isConnected: false,
              isSyncing: false,
              membershipStatus: 'none',
              memberRole: getAccountBaseRole(),
              isWorkspaceOwner: false,
              counselorCanEdit: false,
            });
          }
        } catch (err) {
          const parsed = parseSyncError(err);
          emitStatus({
            isConnected: false,
            isSyncing: false,
            membershipStatus: 'none',
            memberRole: getAccountBaseRole(),
            errorMessage: parsed.userMessage,
            technicalErrorDetail: parsed.technicalDetail,
          });
        }
        return;
      }

      const mData = memberSnap.data() as any;
      const memberStatus: MembershipStatus = mData.status === 'active' ? 'active' : 'disabled';
      const memberRole: WorkspaceMemberRole =
        mData.role === 'manager' ||
        mData.role === 'student' ||
        mData.role === 'parent' ||
        mData.role === 'counselor'
          ? mData.role
          : 'parent';

      if (mData.displayName) {
        safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, String(mData.displayName));
      }

      emitStatus({
        membershipStatus: memberStatus,
        memberRole,
        isWorkspaceOwner: Boolean(mData.isOwner),
        counselorCanEdit: Boolean(mData.canEditPlans),
        collaboratorName: String(mData.displayName || currentStatus.collaboratorName),
      });

      if (memberStatus !== 'active') {
        if (firestoreUnsub) {
          firestoreUnsub();
          firestoreUnsub = null;
        }
        emitStatus({
          isConnected: false,
          isSyncing: false,
          errorMessage: 'دسترسی شما به این فضای کاری توسط مالک محدود یا غیرفعال شده است.',
          technicalErrorDetail: null,
        });
        return;
      }

      if (!firestoreUnsub) {
        firestoreUnsub = onSnapshot(
          wsRef, {includeMetadataChanges:true},
          async (wsSnap) => {
            if(wsSnap.metadata.hasPendingWrites || wsSnap.metadata.fromCache || currentStatus.workspaceId!==workspaceId) return;
            if (currentStatus.connectionMode !== 'cloud') return;
            if (!wsSnap.exists()) {
              emitStatus({ isConnected: false, isSyncing: false });
              return;
            }
            const data = wsSnap.data() as any;
            if (data.isClosed === true) {
              emitStatus({
                isConnected: false,
                isSyncing: false,
                errorMessage: 'این فضای کاری توسط مالک بسته شده است.',
              });
              return;
            }
            const wsName = String(data.workspaceName || workspaceId);
            const wsDesc = String(data.description || '');
            safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
            safeSetItem(WORKSPACE_DESC_STORAGE_KEY, wsDesc);
            emitStatus({ workspaceName: wsName, workspaceDescription: wsDesc });

            try {
              const parsed = JSON.parse(String(data.payloadJson || '{}'));
              await handleIncomingRemoteSnapshot({
                workspaceId,
                provider: 'firebase',
                remotePayload: parsed,
                remoteRevision: Number(data.syncRevision || 1),
                remoteUpdatedByName: String(data.lastUpdatedByName || 'عضو فضای کاری'),
                isInitialConnect: isFirstSnapshot,
              });
              isFirstSnapshot = false;
            } catch (err) {
              const parsedErr = parseSyncError(err);
              emitStatus({
                isSyncing: false,
                errorMessage: parsedErr.userMessage,
                technicalErrorDetail: parsedErr.technicalDetail,
              });
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
            const parsedErr = parseSyncError(err);
            emitStatus({
              isConnected: false,
              isSyncing: false,
              errorMessage: parsedErr.userMessage,
              technicalErrorDetail: parsedErr.technicalDetail,
            });
          }
        );
      }

      void firebaseCloudSync.loadWorkspaceManagementData();
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}/members/${fbUser.uid}`);
      const parsedErr = parseSyncError(err);
      emitStatus({
        isConnected: false,
        isSyncing: false,
        errorMessage: parsedErr.userMessage,
        technicalErrorDetail: parsedErr.technicalDetail,
      });
    }
  );
}

// ============================================================================
// SUPABASE POLLING & SESSION ATTACHMENT (Strictly waits for active JWT!)
// ============================================================================
async function pollSupabaseWorkspaceOnce(workspaceId: string, isInitialConnect: boolean) {
  if (
    currentStatus.connectionMode !== 'cloud' ||
    currentStatus.provider !== 'supabase' ||
    !workspaceId
  ) {
    return;
  }

  try {
    const client = await requireSupabaseClient();
    // Always ensure active authenticated JWT before querying PostgREST (prevents `anon` permission denied)
    const { data: sessData } = await client.auth.getSession();
    const activeUser = sessData?.session?.user || null;
    if (!activeUser) {
      emitStatus({isConnected:false, isSyncing:false, errorMessage:'برای دریافت اطلاعات دوباره وارد حساب ابری شو.'});
      return;
    }
    supabaseUserState = mapSupabaseUserToCloudUser(activeUser);

    const { data: membersRows, error: memErr } = await client
      .from('martia_workspace_members')
      .select('*')
      .eq('workspace_id', workspaceId)
      .eq('uid', activeUser.id)
      .limit(1);
    throwIfSupabaseError(memErr);
    emitStatus({ needsSupabaseTableSetup: false });

    if (currentStatus.provider !== 'supabase' || currentStatus.workspaceId !== workspaceId ||
        currentStatus.connectionMode !== 'cloud') return;
    const myMember = Array.isArray(membersRows) ? membersRows[0] : null;

    if (!myMember) {
      const { data: reqRows, error: reqErr } = await client
        .from('martia_workspace_join_requests')
        .select('*')
        .eq('workspace_id', workspaceId)
        .eq('requester_uid', activeUser.id)
        .limit(1);
      throwIfSupabaseError(reqErr);
      const myReq = Array.isArray(reqRows) ? reqRows[0] : null;
      emitStatus({
        isConnected: false,
        isSyncing: false,
        membershipStatus: myReq ? (myReq.status === 'rejected' ? 'rejected' : 'pending') : 'none',
        isWorkspaceOwner: false,
        counselorCanEdit: false,
      });
      return;
    }

    const memberStatus: MembershipStatus = myMember.status === 'active' ? 'active' : 'disabled';
    const memberRole: WorkspaceMemberRole = myMember.role || 'parent';
    emitStatus({
      membershipStatus: memberStatus,
      memberRole,
      isWorkspaceOwner: Boolean(myMember.is_owner),
      counselorCanEdit: Boolean(myMember.can_edit_plans),
      collaboratorName: String(myMember.display_name || currentStatus.collaboratorName),
    });

    if (memberStatus !== 'active') {
      emitStatus({
        isConnected: false,
        isSyncing: false,
        errorMessage: 'دسترسی شما در این فضای کاری محدود یا غیرفعال شده است.',
        technicalErrorDetail: null,
      });
      return;
    }

    const { data: wsRows, error: wsErr } = await client
      .from('martia_workspaces')
      .select('*')
      .eq('workspace_id', workspaceId)
      .limit(1);
    throwIfSupabaseError(wsErr);

    if (currentStatus.provider !== 'supabase' || currentStatus.workspaceId !== workspaceId ||
        currentStatus.connectionMode !== 'cloud') return;
    const ws = Array.isArray(wsRows) ? wsRows[0] : null;
    if (!ws || ws.is_closed === true) {
      emitStatus({
        isConnected: false,
        isSyncing: false,
        errorMessage: ws?.is_closed ? 'این فضای کاری توسط مالک بسته شده است.' : null,
      });
      return;
    }

    const wsName = String(ws.workspace_name || workspaceId);
    const wsDesc = String(ws.description || '');
    safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
    safeSetItem(WORKSPACE_DESC_STORAGE_KEY, wsDesc);
    emitStatus({ workspaceName: wsName, workspaceDescription: wsDesc });

    const parsed = JSON.parse(String(ws.payload_json || '{}'));
    await handleIncomingRemoteSnapshot({
      workspaceId,
      provider: 'supabase',
      remotePayload: parsed,
      remoteRevision: Number(ws.sync_revision || 1),
      remoteUpdatedByName: String(ws.last_updated_by_name || 'عضو فضای کاری'),
      isInitialConnect,
    });
  } catch (err) {
    const parsedErr = parseSyncError(err);
    emitStatus({
      isConnected: false,
      isSyncing: false,
      errorMessage: parsedErr.userMessage,
      technicalErrorDetail: parsedErr.technicalDetail,
    });
  }
}

async function attachSupabaseWorkspaceSession(workspaceId: string) {
  stopRealtimeTransport();
  if (
    currentStatus.connectionMode !== 'cloud' ||
    currentStatus.provider !== 'supabase' ||
    !workspaceId
  ) {
    return;
  }

  const generation = transportGeneration;
  const active = () => generation === transportGeneration && currentStatus.provider === 'supabase' &&
    currentStatus.workspaceId === workspaceId && currentStatus.connectionMode === 'cloud';
  emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
  await pollSupabaseWorkspaceOnce(workspaceId, true);
  if (!active()) return;
  void firebaseCloudSync.loadWorkspaceManagementData();

  const client = await getSupabaseClient();
  if (!client || !active()) return;
  let lastCheck = Date.now();
  let checking = false;
  // Realtime is primary. Check only the small revision column when catching up,
  // including the gap between initial fetch and subscription confirmation.
  const catchUp = async () => {
    if (!active() || checking || !currentStatus.isNetworkOnline || currentStatus.pendingSyncConflict) return;
    checking = true;
    lastCheck = Date.now();
    try {
      const { data, error } = await client.from('martia_workspaces')
        .select('sync_revision,is_closed').eq('workspace_id', workspaceId).limit(1);
      if (!active()) return;
      throwIfSupabaseError(error);
      const row = data?.[0];
      if (!row || row.is_closed || !currentStatus.isConnected ||
          Number(row.sync_revision) > lastRemoteRevision || Date.now() - lastFullCheck >= 30000) {
        lastFullCheck = Date.now();
        await pollSupabaseWorkspaceOnce(workspaceId, false);
      }
    } catch (err) {
      if (active()) emitStatus({isConnected:false, isSyncing:false, errorMessage:parseSyncError(err).userMessage});
    } finally { checking = false; }
  };
  let lastFullCheck = Date.now();
  if (typeof client.channel === 'function') {
    supabaseRealtimeSubscribed = false;
    const channelName = `martia-ws-${workspaceId}-${Date.now()}`;
    supabaseRealtimeChannel = client
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'martia_workspaces',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        (payload: any) => {
          if (!active()) return;
          const row = payload?.new;
          if (!row) {
            void pollSupabaseWorkspaceOnce(workspaceId, false);
            return;
          }
          if (row.is_closed === true) {
            emitStatus({
              isConnected: false,
              isSyncing: false,
              errorMessage: 'این فضای کاری توسط مالک بسته شده است.',
            });
            return;
          }
          if (typeof row.payload_json === 'string' && row.payload_json.length >= 2) {
            try {
              const parsed = JSON.parse(row.payload_json);
              void handleIncomingRemoteSnapshot({
                workspaceId,
                provider: 'supabase',
                remotePayload: parsed,
                remoteRevision: Number(row.sync_revision || 1),
                remoteUpdatedByName: String(row.last_updated_by_name || 'عضو فضای کاری'),
                isInitialConnect: false,
              }).catch(() => { if (active()) void pollSupabaseWorkspaceOnce(workspaceId, false); });
              return;
            } catch {}
          }
          // Fallback fetch when large TOASTed payload_json is omitted by WAL replication
          void pollSupabaseWorkspaceOnce(workspaceId, false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'martia_workspace_members',
          filter: `workspace_id=eq.${workspaceId}`,
        },
        () => {
          if (!active()) return;
          void pollSupabaseWorkspaceOnce(workspaceId, false);
          void firebaseCloudSync.loadWorkspaceManagementData();
        }
      )
      .subscribe((state: string) => {
        if (!active()) return;
        supabaseRealtimeSubscribed = state === 'SUBSCRIBED';
        if (supabaseRealtimeSubscribed) void catchUp();
      });
  }

  if (typeof window !== 'undefined') {
    const wake = () => { if (!document.hidden) void catchUp(); };
    window.addEventListener('online', wake);
    document.addEventListener('visibilitychange', wake);
    removeSupabaseWakeListeners = () => {
      window.removeEventListener('online', wake);
      document.removeEventListener('visibilitychange', wake);
    };
    supabasePollTimer = window.setInterval(() => {
      const interval = document.hidden ? 30000 : supabaseRealtimeSubscribed ? 5000 : 1500;
      if (Date.now() - lastCheck >= interval) void catchUp();
    }, 500);
  }
}

function handleSupabaseAuthUserChanged(user: SupabaseUser | null) {
  if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'supabase') {
    supabaseUserState = mapSupabaseUserToCloudUser(user);
    return;
  }
  supabaseUserState = mapSupabaseUserToCloudUser(user);
  if (supabaseUserState) {
    emitStatus({ cloudUser: supabaseUserState, errorMessage: null, technicalErrorDetail: null });
    void firebaseCloudSync.loadMyWorkspaces();
    if (currentStatus.workspaceId) {
      void attachSupabaseWorkspaceSession(currentStatus.workspaceId);
    }
  } else {
    stopRealtimeTransport();
    emitStatus({
      cloudUser: null,
      isConnected: false,
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      myWorkspaces: [],
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
    });
  }
}

async function ensureAuthWatcherIfCloud() {
  if (currentStatus.connectionMode !== 'cloud') {
    stopAuthWatcher();
    stopRealtimeTransport();
    return;
  }

  if (currentStatus.provider === 'firebase') {
    if (supabaseAuthUnsub) {
      try {
        supabaseAuthUnsub();
      } catch {}
      supabaseAuthUnsub = null;
    }
    if (!authUnsub) {
      authUnsub = onAuthStateChanged(auth, (fbUser) => {
        setFirebaseSuperAdminVerified(
          Boolean(fbUser && isVerifiedFirebaseSuperAdmin(fbUser.email, fbUser.emailVerified))
        );
        if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;
        if (fbUser) {
          const cloudUser = mapFirebaseUserToCloudUser(fbUser);
          emitStatus({ cloudUser, errorMessage: null, technicalErrorDetail: null });
          void syncFirebaseUserAccountDoc(fbUser);
          void firebaseCloudSync.loadMyWorkspaces();
          if (currentStatus.workspaceId && !currentStatus.isSuperAdminInspecting) {
            void attachFirebaseWorkspaceSession(currentStatus.workspaceId);
          }
        } else {
          stopRealtimeTransport();
          emitStatus({
            cloudUser: null,
            isConnected: false,
            membershipStatus: 'none',
            memberRole: getAccountBaseRole(),
            isWorkspaceOwner: false,
            counselorCanEdit: false,
            myWorkspaces: [],
            members: [],
            joinRequests: [],
            invites: [],
            auditLogs: [],
          });
        }
      });
    }
  } else if (currentStatus.provider === 'supabase') {
    if (authUnsub) {
      try {
        authUnsub();
      } catch {}
      authUnsub = null;
    }
    const client = await getSupabaseClient();
    if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'supabase') return;
    if (client && !supabaseAuthUnsub) {
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        handleSupabaseAuthUserChanged(session?.user ?? null);
      });
      supabaseAuthUnsub = () => data.subscription.unsubscribe();
      void client.auth
        .getSession()
        .then(({ data: sessionData }) => {
          handleSupabaseAuthUserChanged(sessionData?.session?.user ?? null);
        })
        .catch(() => {});
    }
  }
}

// ============================================================================
// PUBLIC SERVICE API
// ============================================================================
let registrationInvite = '';
export const firebaseCloudSync = {
  stageRegistrationInvite(code:string){ registrationInvite = code; },
  registrationInvite(){return registrationInvite;},
  registerDataBridge(
    exportLocalFn: LocalPayloadExportHandler,
    applyRemoteFn: RemotePayloadApplyHandler
  ) {
    localExportHandler = exportLocalFn;
    remoteApplyHandler = applyRemoteFn;
    if (currentStatus.connectionMode === 'cloud') {
      void this.setConnectionMode('cloud').catch(error => emitStatus({
        errorMessage: 'اتصال ابری برقرار نشد', technicalErrorDetail: String(error),
      }));
    }
  },

  getStatus(): CloudSyncStatus {
    return currentStatus;
  },

  getEffectivePermissions(): EffectivePermissions {
    return currentStatus.permissions;
  },

  syncRoleFromLocalAccount(): void {
    const isBoundToActiveCloudWorkspace =
      currentStatus.connectionMode === 'cloud' && currentStatus.membershipStatus === 'active';
    if (!isBoundToActiveCloudWorkspace) {
      emitStatus({ memberRole: getAccountBaseRole() });
    }
  },

  isReadOnlyObserver(): boolean {
    return currentStatus.permissions.isReadOnly;
  },

  subscribeStatus(listener: StatusListener): () => void {
    listeners.add(listener);
    listener(currentStatus);
    return () => {
      listeners.delete(listener);
    };
  },

  // =========================================================================
  // ANONYMOUS-FIRST AUTOMATIC CLOUD IDENTITY (No duplicate accounts!)
  // =========================================================================
  async ensureCloudAuthSession(): Promise<{ user: CloudAuthUser | null; error?: string }> {
    if(currentStatus.connectionMode!=='cloud') return {user:null,error:'حالت آفلاین فعال است.'};
    if (!currentStatus.isInfrastructureConfigured) {
      return {
        user: null,
        error: 'زیرساخت فضای ابری هنوز توسط مدیر فنی تنظیم نشده است.',
      };
    }

    const provider = currentStatus.provider;
    const stillActive = () => currentStatus.connectionMode === 'cloud' && currentStatus.provider === provider;
    const pending = authSessions.get(provider);
    if (pending) {
      const user = await pending;
      return { user, error: user ? undefined : currentStatus.errorMessage || undefined };
    }

    const authBootstrapPromise = (async (): Promise<CloudAuthUser | null> => {
      try {
        await ensureAuthWatcherIfCloud();
        if (!stillActive()) return null;
        if (provider === 'firebase') {
          if (typeof (auth as any).authStateReady === 'function') {
            await (auth as any).authStateReady();
          }
          if (!stillActive()) return null;
          if (auth.currentUser) {
            const existing = mapFirebaseUserToCloudUser(auth.currentUser);
            emitStatus({ cloudUser: existing, errorMessage: null, technicalErrorDetail: null });
            return existing;
          }
          if(currentStatus.workspaceId) throw new CloudCheckError('برای بازیابی فضای کاری، با همان حساب Firebase قبلی وارد شو.');
          const cred = await signInAnonymously(auth);
          if (!stillActive()) return null;
          const created = mapFirebaseUserToCloudUser(cred.user);
          emitStatus({ cloudUser: created, errorMessage: null, technicalErrorDetail: null });
          await syncFirebaseUserAccountDoc(cred.user);
          return created;
        } else {
          const client = await requireSupabaseClient();
          const { data: sessionData } = await client.auth.getSession();
          if (!stillActive()) return null;
          if (sessionData?.session?.user) {
            supabaseUserState = mapSupabaseUserToCloudUser(sessionData.session.user);
            emitStatus({ cloudUser: supabaseUserState, errorMessage: null, technicalErrorDetail: null });
            return supabaseUserState;
          }
          const actor = getActorMeta();
          if(currentStatus.workspaceId) throw new CloudCheckError('برای بازیابی فضای کاری، با همان حساب Supabase قبلی وارد شو.');
          const { data, error } = await client.auth.signInAnonymously({
            options: {
              data: {
                full_name: actor.fullName,
                username: actor.username,
              },
            },
          });
          if (error) {
            throw error;
          }
          if (!stillActive()) return null;
          supabaseUserState = mapSupabaseUserToCloudUser(data.user || data.session?.user || null);
          emitStatus({ cloudUser: supabaseUserState, errorMessage: null, technicalErrorDetail: null });
          return supabaseUserState;
        }
      } catch (err) {
        if (!stillActive()) return null;
        const parsed = parseSyncError(err);
        emitStatus({
          isSyncing: false,
          errorMessage: parsed.userMessage,
          technicalErrorDetail: parsed.technicalDetail,
        });
        return null;
      } finally {
        authSessions.delete(provider);
      }
    })();

    authSessions.set(provider, authBootstrapPromise);
    const user = await authBootstrapPromise;
    return { user, error: user ? undefined : currentStatus.errorMessage || undefined };
  },

  async setConnectionMode(mode: ConnectionModeType): Promise<void> {
    safeSetItem(CONNECTION_MODE_STORAGE_KEY, mode);
    if (mode === 'offline') {
      stopRealtimeTransport();
      stopAuthWatcher();
      emitStatus({
        connectionMode: 'offline',
        isConnected: false,
        isSyncing: false,
        membershipStatus: 'none',
        memberRole: getAccountBaseRole(),
        isWorkspaceOwner: false,
        counselorCanEdit: false,
        pendingSyncConflict: null,
        errorMessage: null,
        technicalErrorDetail: null,
      });
      return;
    }

    emitStatus({
      connectionMode: 'cloud',
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      isConnected: false,
      errorMessage: null,
      technicalErrorDetail: null,
    });
    if (!currentStatus.isInfrastructureConfigured) {
      emitStatus({errorMessage:currentStatus.provider==='supabase'?'نشانی و کلید عمومی پروژهٔ Supabase را بررسی کن.':'تنظیمات پروژهٔ Firebase کامل نیست.'});
      return;
    }
    if(!currentStatus.isNetworkOnline){emitStatus({errorMessage:'اینترنت قطع است. پس از اتصال دوباره بررسی می‌کنیم.'});return;}
    const selected=currentStatus.provider;
    try {
      await bounded(ensureAuthWatcherIfCloud());
      const { user } = await bounded(this.ensureCloudAuthSession());
      if(selected!==currentStatus.provider || currentStatus.connectionMode!=='cloud')return;
      if (user) {
        await this.loadMyWorkspaces();
        if(selected!==currentStatus.provider || currentStatus.connectionMode!=='cloud')return;
        if (currentStatus.workspaceId) {
          if (currentStatus.provider === 'firebase') {
            await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
          } else {
            await attachSupabaseWorkspaceSession(currentStatus.workspaceId);
          }
        }
      }
    }
    catch(error) {
      if(selected===currentStatus.provider && currentStatus.connectionMode==='cloud')
        emitStatus({isSyncing:false,isConnected:false,errorMessage:parseSyncError(error).userMessage});
    }
  },

  async setProvider(provider: CloudProviderType): Promise<void> {
    if (provider === currentStatus.provider) return;
    if(creating) throw new CloudCheckError('تا پایان ساخت فضای کاری صبر کن.');
    if(currentStatus.workspaceId || currentStatus.hasPendingOfflineChanges || currentStatus.isSyncing || currentStatus.pendingSyncConflict) {
      emitStatus({errorMessage:'ابتدا همگام‌سازی را تمام کن و از فضای فعلی جدا شو.'});
      return;
    }
    stopRealtimeTransport();
    stopAuthWatcher();
    lastRemoteRevision=0;
    saveConfiguredCloudProvider(provider);
    lastAppliedRemoteHash = '';
    lastPushedHash = '';
    const infra = getCloudInfrastructureSnapshot();
    emitStatus({
      provider, syncRevision:0, lastSyncedAt:null,
      isInfrastructureConfigured: provider === 'supabase' ? infra.isSupabaseReady : infra.isFirebaseReady,
      cloudUser: provider === 'supabase' ? supabaseUserState : mapFirebaseUserToCloudUser(auth.currentUser),
      isConnected: false,
      isSyncing: false,
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      myWorkspaces: [],
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
      technicalErrorDetail: null,
    });

    if (currentStatus.connectionMode === 'cloud') await this.setConnectionMode('cloud');
  },

  // =========================================================================
  // OPTIONAL ACCOUNT LINKING & DEVICE RECOVERY (Preserves UID & Workspaces!)
  // =========================================================================
  async linkAccountWithEmail(email: string, password: string): Promise<{ success: boolean; message?: string }> {
    const cleanEmail = email.trim();
    if (!cleanEmail || password.length < 6) {
      return { success: false, message: 'ایمیل معتبر و رمز عبور حداقل ۶ کاراکتری وارد کنید.' };
    }
    const { user, error } = await this.ensureCloudAuthSession();
    if (!user) {
      return { success: false, message: error || 'نشست ابری فعال نیست.' };
    }

    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      if (currentStatus.provider === 'firebase') {
        if (!auth.currentUser) throw new Error('نشست Firebase فعال نیست.');
        const credential = EmailAuthProvider.credential(cleanEmail, password);
        const res = await linkWithCredential(auth.currentUser, credential);
        const linked = mapFirebaseUserToCloudUser(res.user);
        emitStatus({ cloudUser: linked, isSyncing: false });
        return {
          success: true,
          message: 'حساب شما با موفقیت به ایمیل و رمز عبور پیوند داده شد. در دستگاه‌های جدید می‌توانید با همین ایمیل وارد شوید.',
        };
      } else {
        const client = await requireSupabaseClient();
        const redirectTo = getSafePublicRedirectUrl();
        const { data, error: updErr } = await client.auth.updateUser(
          { email: cleanEmail, password },
          redirectTo ? { emailRedirectTo: redirectTo } : undefined
        );
        if (updErr) throw updErr;
        supabaseUserState = mapSupabaseUserToCloudUser(data.user || null);
        emitStatus({ cloudUser: supabaseUserState, isSyncing: false });
        return {
          success: true,
          message:
            'درخواست پیوند ایمیل و رمز عبور ثبت شد. در صورت فعال بودن تأیید ایمیل، لینک ارسال‌شده به ایمیل خود را تأیید کنید.',
        };
      }
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({ isSyncing: false, errorMessage: parsed.userMessage, technicalErrorDetail: parsed.technicalDetail });
      return { success: false, message: parsed.userMessage };
    }
  },

  async linkAccountWithGoogle(): Promise<{ success: boolean; message?: string }> {
    if (!canUsePopupOAuth()) {
      const msg =
        'پیوند با پنجره گوگل فقط در مرورگر وب (HTTPS / Localhost) پشتیبانی می‌شود. در نسخه دسکتاپ و اندروید از «پیوند به ایمیل و رمز عبور» استفاده کنید.';
      emitStatus({ errorMessage: msg });
      return { success: false, message: msg };
    }
    const { user, error } = await this.ensureCloudAuthSession();
    if (!user) {
      return { success: false, message: error || 'نشست ابری فعال نیست.' };
    }

    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      if (currentStatus.provider === 'firebase') {
        if (!auth.currentUser) throw new Error('نشست Firebase فعال نیست.');
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        const res = auth.currentUser.isAnonymous
          ? await linkWithPopup(auth.currentUser, provider)
          : await signInWithPopup(auth, provider);
        const linked = mapFirebaseUserToCloudUser(res.user);
        emitStatus({ cloudUser: linked, isSyncing: false });
        return { success: true, message: 'حساب شما با موفقیت به حساب گوگل پیوند داده شد.' };
      } else {
        const client = await requireSupabaseClient();
        const redirectTo = getSafePublicRedirectUrl();
        const linkFn = (client.auth as any).linkIdentity;
        if (typeof linkFn === 'function') {
          const { error: linkErr } = await client.auth.linkIdentity({
            provider: 'google',
            options: redirectTo ? { redirectTo } : undefined,
          });
          if (linkErr) throw linkErr;
          emitStatus({ isSyncing: false });
          return { success: true, message: 'در حال انتقال به صفحه گوگل برای پیوند حساب...' };
        }
        const ok = await this.signInSupabaseWithGoogle();
        return { success: ok, message: ok ? 'در حال انتقال به صفحه ورود گوگل...' : currentStatus.errorMessage || undefined };
      }
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({ isSyncing: false, errorMessage: parsed.userMessage, technicalErrorDetail: parsed.technicalDetail });
      return { success: false, message: parsed.userMessage };
    }
  },

  async signInWithGoogleForFirebase(): Promise<boolean> {
    if (!canUsePopupOAuth()) {
      emitStatus({
        errorMessage:
          'ورود با پنجره گوگل در محیط دسکتاپ/اندروید یا فایل محلی پشتیبانی نمی‌شود. برای بازیابی روی این دستگاه از «ورود با ایمیل و رمز عبور» استفاده کنید.',
      });
      return false;
    }
    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const fbUser = result.user;
      const cloudUser = mapFirebaseUserToCloudUser(fbUser);
      emitStatus({ cloudUser, isSyncing: false, errorMessage: null, technicalErrorDetail: null });
      await syncFirebaseUserAccountDoc(fbUser);
      await ensureAuthWatcherIfCloud();
      await this.loadMyWorkspaces();
      if (currentStatus.workspaceId) {
        await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
      }
      return true;
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return false;
    }
  },

  async signInFirebaseWithEmail(email: string, password: string): Promise<boolean> {
    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const cloudUser = mapFirebaseUserToCloudUser(cred.user);
      emitStatus({ cloudUser, isSyncing: false, errorMessage: null, technicalErrorDetail: null });
      await syncFirebaseUserAccountDoc(cred.user);
      await ensureAuthWatcherIfCloud();
      await this.loadMyWorkspaces();
      if (currentStatus.workspaceId) {
        await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
      }
      return true;
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return false;
    }
  },

  async signInSupabaseWithEmail(email: string, password: string, mode: 'signin' | 'signup'): Promise<boolean> {
    const client = await getSupabaseClient();
    if (!client) {
      emitStatus({
        errorMessage: 'زیرساخت سرویس ابری هنوز تنظیم نشده است.',
      });
      return false;
    }

    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      const cleanEmail = email.trim();
      const redirectTo = getSafePublicRedirectUrl();
      const authRes =
        mode === 'signup'
          ? await client.auth.signUp({
              email: cleanEmail,
              password,
              options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
            })
          : await client.auth.signInWithPassword({ email: cleanEmail, password });

      if (authRes.error) {
        throw authRes.error;
      }

      const session = authRes.data.session;
      const user = authRes.data.user;
      if (!session || !user) {
        emitStatus({
          isSyncing: false,
          errorMessage:
            'ثبت‌نام انجام شد؛ لطفاً لینک تأیید ارسال‌شده به ایمیل خود را باز کرده و سپس وارد شوید.',
        });
        return false;
      }

      supabaseUserState = mapSupabaseUserToCloudUser(user);
      await ensureAuthWatcherIfCloud();

      emitStatus({
        cloudUser: supabaseUserState,
        isSyncing: false,
        errorMessage: null,
        technicalErrorDetail: null,
      });

      await this.loadMyWorkspaces();
      if (currentStatus.workspaceId) {
        await attachSupabaseWorkspaceSession(currentStatus.workspaceId);
      }
      return true;
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return false;
    }
  },

  async signInSupabaseWithGoogle(): Promise<boolean> {
    if (!canUsePopupOAuth()) {
      emitStatus({
        errorMessage:
          'ورود با گوگل فقط در نسخه وب پشتیبانی می‌شود. در نسخه دسکتاپ و اندروید از بازیابی با ایمیل و رمز عبور استفاده کنید.',
      });
      return false;
    }
    const client = await getSupabaseClient();
    if (!client) {
      emitStatus({ errorMessage: 'زیرساخت سرویس ابری هنوز تنظیم نشده است.' });
      return false;
    }

    try {
      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });
      const redirectTo = getSafePublicRedirectUrl();
      const { error } = await client.auth.signInWithOAuth({
        provider: 'google',
        options: redirectTo ? { redirectTo } : undefined,
      });
      if (error) throw error;
      emitStatus({ isSyncing: false, errorMessage: null, technicalErrorDetail: null });
      return true;
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return false;
    }
  },

  async pauseForLocalLogout(){
    // Signing an anonymous user out destroys the only means of recovering its membership.
    const anonymous=getActiveCloudUser()?.isAnonymous;
    await this.setConnectionMode('offline');
    if(!anonymous) await this.signOutCloudAuth();
    emitStatus({cloudUser:null,myWorkspaces:[],members:[],invites:[],joinRequests:[],auditLogs:[]});
  },

  async signOutCloudAuth(): Promise<void> {
    stopRealtimeTransport();
    supabaseUserState = null;
    try {
      const client = await getSupabaseClient();
      if (client) {
        await client.auth.signOut();
      }
    } catch {}
    try {
      await firebaseSignOut(auth);
    } catch {}
    emitStatus({
      cloudUser: null,
      isConnected: false,
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      myWorkspaces: [],
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
      technicalErrorDetail: null,
    });
  },

  // =========================================================================
  // TECHNICAL INFRASTRUCTURE CONFIGURATION (Admin / Developer Only)
  // =========================================================================
  async setSupabaseCredentials(url: string, anonKey: string): Promise<boolean> {
    const res = saveSupabaseInfrastructureConfig(url, anonKey);
    if (!res.ok) {
      emitStatus({ errorMessage: res.error || 'تنظیمات نامعتبر است.' });
      return false;
    }
    const infra = getCloudInfrastructureSnapshot();
    supabaseClientInstance = null;
    supabaseClientCacheKey = '';
    supabaseUserState = null;
    emitStatus({
      supabaseUrl: infra.supabaseUrl,
      supabaseAnonKey: infra.supabaseAnonKey,
      isSupabaseConfigured: infra.isSupabaseReady,
      needsSupabaseTableSetup: false,
      errorMessage: null,
      technicalErrorDetail: null,
    });
    if (currentStatus.connectionMode === 'cloud' && currentStatus.provider === 'supabase') {
      await ensureAuthWatcherIfCloud();
      await this.ensureCloudAuthSession();
    }
    return true;
  },

  resetRuntimeSupabaseCredentials(): void {
    clearRuntimeSupabaseConfig();
    supabaseClientInstance = null;
    supabaseClientCacheKey = '';
    supabaseUserState = null;
    const infra = getCloudInfrastructureSnapshot();
    emitStatus({
      supabaseUrl: infra.supabaseUrl,
      supabaseAnonKey: infra.supabaseAnonKey,
      isSupabaseConfigured: infra.isSupabaseReady,
      needsSupabaseTableSetup: false,
      errorMessage: null,
      technicalErrorDetail: null,
    });
  },

  setPublicAppRedirectUrl(url: string): void {
    savePublicAppUrl(url);
  },

  recheckSupabaseTable() {
    emitStatus({ needsSupabaseTableSetup: false, errorMessage: null, technicalErrorDetail: null });
  },

  setAutoSyncEnabled(enabled: boolean) {
    safeSetItem(AUTO_SYNC_STORAGE_KEY, enabled ? '1' : '0');
    emitStatus({ autoSyncEnabled: enabled });
  },

  setCollaboratorName(name: string) {
    const cleaned = name.trim().slice(0, 60) || 'کاربر مارتیا';
    safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, cleaned);
    emitStatus({ collaboratorName: cleaned });
  },

  // =========================================================================
  // LIST & SWITCH USER WORKSPACES
  // =========================================================================
  async loadMyWorkspaces(): Promise<UserWorkspaceSummary[]> {
    const user = getActiveCloudUser();
    if (!user || currentStatus.connectionMode !== 'cloud') return [];

    const provider=currentStatus.provider;
    const active=()=>currentStatus.connectionMode==='cloud' && provider===currentStatus.provider && user.uid===getActiveCloudUser()?.uid;
    try {
      if (currentStatus.provider === 'supabase') {
        const client = await getSupabaseClient();
        if (!client) return [];
        const { data: rows, error } = await bounded(client.rpc('martia_list_my_workspaces'));
        if (error) {
          throwIfSupabaseError(error);
          return [];
        }
        const list: UserWorkspaceSummary[] = (Array.isArray(rows) ? rows : []).map((r: any) => ({
          workspaceId: String(r.workspace_id),
          workspaceName: String(r.workspace_name || r.workspace_id),
          description: String(r.description || ''),
          role: r.role || 'parent',
          isOwner: Boolean(r.is_owner),
          status: r.status === 'disabled' ? 'disabled' : 'active',
          canEditPlans: Boolean(r.can_edit_plans),
          memberCount: Number(r.member_count || 1),
          updatedAt: r.updated_at || null,
        }));
        if(active()) emitStatus({myWorkspaces:list,serviceReady:true,...(!currentStatus.workspaceId && !creating ? {errorMessage:null,technicalErrorDetail:null}: {})});
        return list;
      } else {
        const userSnap = await bounded(getDocFromServer(doc(db, 'users', user.uid)));
        const ids: string[] =
          userSnap.exists() && Array.isArray(userSnap.data()?.myWorkspaceIds)
            ? userSnap.data().myWorkspaceIds.filter((x: any) => typeof x === 'string')
            : [];
        if (currentStatus.workspaceId && !ids.includes(currentStatus.workspaceId)) {
          ids.unshift(currentStatus.workspaceId);
        }
        const list: UserWorkspaceSummary[] = [];
        for (const wsId of ids.slice(0, 20)) {
          try {
            const [memSnap, wsSnap] = await Promise.all([
              getDoc(doc(db, 'workspaces', wsId, 'members', user.uid)),
              getDoc(doc(db, 'workspaces', wsId)),
            ]);
            if (memSnap.exists() && wsSnap.exists()) {
              const m = memSnap.data() as any;
              const w = wsSnap.data() as any;
              if (m.status === 'active' && w.isClosed !== true) {
                list.push({
                  workspaceId: wsId,
                  workspaceName: String(w.workspaceName || wsId),
                  description: String(w.description || ''),
                  role: m.role || 'parent',
                  isOwner: Boolean(m.isOwner),
                  status: 'active',
                  canEditPlans: Boolean(m.canEditPlans),
                  memberCount: 1,
                  updatedAt: toIsoString(w.updatedAt),
                });
              }
            }
          } catch {}
        }
        if(active()) emitStatus({myWorkspaces:list,serviceReady:true,...(!currentStatus.workspaceId && !creating ? {errorMessage:null,technicalErrorDetail:null}: {})});
        return list;
      }
    } catch (error) {
      if(active()&&!currentStatus.workspaceId&&!creating) emitStatus({serviceReady:false,isConnected:false,errorMessage:parseSyncError(error).userMessage,technicalErrorDetail:parseSyncError(error).technicalDetail});
      return [];
    }
  },

  async switchActiveWorkspace(workspaceId: string): Promise<void> {
    if(currentStatus.hasPendingOfflineChanges || currentStatus.pendingSyncConflict || currentStatus.connectionMode!=='cloud') return;
    const cleanId = sanitizeWorkspaceCode(workspaceId);
    if (!cleanId) return;
    lastRemoteRevision=0;
    lastAppliedRemoteHash = '';
    lastPushedHash = '';
    safeSetItem(WORKSPACE_ID_STORAGE_KEY, cleanId);
    emitStatus({ workspaceId: cleanId, syncRevision:0, membershipStatus:"none", isConnected:false, pendingSyncConflict: null, errorMessage: null, technicalErrorDetail: null });
    if (currentStatus.provider === 'firebase') {
      await attachFirebaseWorkspaceSession(cleanId);
    } else {
      await attachSupabaseWorkspaceSession(cleanId);
    }
  },

  // =========================================================================
  // CREATE ISOLATED WORKSPACE (Auto Anonymous Auth + Atomic Owner + Random Invite)
  // =========================================================================
  async createNewWorkspace(
    workspaceNameInput?: string,
    options?: {
      description?: string;
      migrateLocalData?: boolean;
      inviteRole?: WorkspaceMemberRole;
      inviteCanEdit?: boolean;
      inviteExpiresHours?: number;
      inviteMaxUses?: number;
    }
  ): Promise<{ success: boolean; workspaceId?: string; inviteCode?: string; error?: string }> {
    if(creating) return {success:false,error:'ساخت فضای کاری در حال انجام است.'};
    if(currentStatus.workspaceId) return {success:false,workspaceId:currentStatus.workspaceId,error:'فضای کاری قبلاً ثبت شده است. برای بررسی آن دوباره دریافت را بزن.'};
    if(!currentStatus.isNetworkOnline || navigator.onLine===false) return {success:false,error:'اینترنت قطع است. پس از اتصال دوباره تلاش کن.'};
    const provider=currentStatus.provider;
    const project=projectKey();
    const account=loadUserAccount()?.accountId;
    const active=()=>currentStatus.connectionMode==='cloud' && currentStatus.provider===provider && projectKey()===project && account===loadUserAccount()?.accountId;
    creating=true;
    try {
      const { user, error: authErr } = await bounded(this.ensureCloudAuthSession());
      if (!user) {
        const msg = authErr || 'برقراری نشست ابری ممکن نشد. اتصال اینترنت را بررسی کنید.';
        emitStatus({ errorMessage: msg });
        return { success: false, error: msg };
      }

      const actor = getActorMeta();
      if(actor.userType!=='student' && actor.userType!=='manager') return {success:false,error:'برای پیوستن از کد دعوت دانش‌آموز استفاده کن.'};
      const check=()=>{
        if(!active() || getActiveCloudUser()?.uid!==user.uid || currentStatus.workspaceId)
          throw new CloudCheckError('نشست یا فضای کاری تغییر کرده است. اتصال را دوباره بررسی کن.');
      };
      check();
      const journal=['martia_create_v1',account,provider,project,user.uid].join(':');
      const previous=safeGetItem(journal);
      const attempt=previous ? JSON.parse(previous) : {
        workspaceId:generateImmutableWorkspaceCode(), inviteCode:generateRandomInviteCode(options?.inviteRole),
        opId:generateOperationId('create')
      };
      const {workspaceId,inviteCode,opId}=attempt as {workspaceId:string;inviteCode:string;opId:string};
      if(!workspaceId || !inviteCode || !opId) throw new CloudCheckError('اطلاعات ساخت قبلی ناقص است. فهرست فضاها را بررسی کن.');
      const wsName = (workspaceNameInput?.trim() || `فضای کاری ${actor.fullName}`).slice(0, 100);
      const wsDesc = (options?.description?.trim() || '').slice(0, 300);
      const creatorRole: WorkspaceMemberRole = actor.userType === 'manager' ? 'manager' : 'student';
      const inviteRole: WorkspaceMemberRole =
        options?.inviteRole === 'student' || options?.inviteRole === 'counselor'
          ? options.inviteRole
          : 'parent';
      const inviteCanEdit = inviteRole === 'student' || Boolean(options?.inviteCanEdit);
      const inviteExpiresHours = options?.inviteExpiresHours !== undefined ? options.inviteExpiresHours : 720;
      // Allow multiple parents (e.g. father + mother) and counselors to join with independent accounts
      const inviteMaxUses = options?.inviteMaxUses !== undefined ? options.inviteMaxUses : 1;

      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

      const ownerExists=async()=>{
        if(provider==='firebase'){
          const member=await bounded(getDocFromServer(doc(db,'workspaces',workspaceId,'members',user.uid)));
          return member.exists() && member.data().isOwner===true;
        }
        const client=await requireSupabaseClient();
        const {data,error}=await bounded(client.rpc('martia_list_my_workspaces'));
        throwIfSupabaseError(error);
        if(!Array.isArray(data)) throw new CloudCheckError('فهرست فضاهای Supabase دریافت نشد.');
        return data.some(row=>row.workspace_id===workspaceId && row.is_owner);
      };
      let recovered=await ownerExists();
      check();
      const exportedLocal = localExportHandler
        ? await bounded(localExportHandler(),'خواندن داده‌های دستگاه طول کشید. دوباره تلاش کن.')
        : { app: 'MartiaPlanner', subjects: [], daily_plans: [] };

      const initialPayload =
        options?.migrateLocalData === false
          ? {
              app: 'MartiaPlanner',
              version: exportedLocal?.version || '1.52.0',
              schemaVersion: 2,
              activity_categories: Array.isArray(exportedLocal?.activity_categories) ? exportedLocal.activity_categories : [],
              study_activity_types: Array.isArray(exportedLocal?.study_activity_types) ? exportedLocal.study_activity_types : [],
              priority_levels: Array.isArray(exportedLocal?.priority_levels) ? exportedLocal.priority_levels : [],
              subjects: [],
              subject_units: [],
              daily_plans: [],
              performance_logs: [],
              daily_study_goals: [],
              daily_time_budgets: [],
              sync_tombstones: [],
            }
          : exportedLocal;

      const payloadJson = JSON.stringify(initialPayload);
      check();
      if(!recovered){
        if(new TextEncoder().encode(payloadJson).length>(provider==='firebase'?940000:5000000))
          throw new CloudCheckError('حجم داده‌های اولیه از ظرفیت فضای کاری بیشتر است.');
        if(!safeSetItem(journal,JSON.stringify(attempt)))
          throw new CloudCheckError('فضای ذخیره دستگاه کافی نیست. برای جلوگیری از ایجاد تکراری، ساخت متوقف شد.');
        const uncertain='پاسخ ساخت فضا نرسید. دوباره ساخت را بزن تا همان فضا بررسی شود.';
        try {

          if (currentStatus.provider === 'firebase') {
            const batch = writeBatch(db);
            const wsRef = doc(db, 'workspaces', workspaceId);
            const dirRef = doc(db, 'workspaceDirectory', workspaceId);
            const memberRef = doc(db, 'workspaces', workspaceId, 'members', user.uid);
            const globalInviteRef = doc(db, 'workspaceInvites', inviteCode);
            const wsInviteRef = doc(db, 'workspaces', workspaceId, 'invites', inviteCode);
            const auditRef = doc(db, 'workspaces', workspaceId, 'auditLogs', opId);
            const expiresAtVal =
              inviteExpiresHours > 0
                ? Timestamp.fromDate(new Date(Date.now() + inviteExpiresHours * 3600 * 1000))
                : null;

            batch.set(wsRef, {
              workspaceId,
              workspaceName: wsName,
              description: wsDesc,
              ownerId: user.uid,
              lastUpdatedByUid: user.uid,
              lastUpdatedByName: actor.displayName,
              lastOperationId: opId,
              payloadJson,
              syncRevision: 1,
              isClosed: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(dirRef, {
              workspaceId,
              workspaceName: wsName,
              description: wsDesc,
              ownerId: user.uid,
              isActive: true,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(memberRef, {
              uid: user.uid,
              workspaceId,
              fullName: actor.fullName,
              username: actor.username,
              displayName: actor.displayName,
              role: creatorRole,
              educationalRole: actor.userType,
              status: 'active',
              isOwner: true,
              canEditPlans: true,
              joinedViaInviteCode: '',
              joinedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(globalInviteRef, {
              inviteCode,
              workspaceId,
              workspaceName: wsName,
              suggestedRole: inviteRole,
              canEditPlans: inviteCanEdit,
              createdByUid: user.uid,
              isActive: true,
              expiresAt: expiresAtVal,
              maxUses: inviteMaxUses,
              usedCount: 0,
              revokedAt: null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(wsInviteRef, {
              inviteCode,
              workspaceId,
              suggestedRole: inviteRole,
              canEditPlans: inviteCanEdit,
              createdByUid: user.uid,
              isActive: true,
              expiresAt: expiresAtVal,
              maxUses: inviteMaxUses,
              usedCount: 0,
              revokedAt: null,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            batch.set(auditRef, {
              logId: opId,
              workspaceId,
              action: 'workspace_created',
              actorUid: user.uid,
              actorName: actor.displayName,
              summary: `ایجاد فضای کاری «${wsName}»`,
              operationId: opId,
              createdAt: serverTimestamp(),
            });

            await bounded(batch.commit(),uncertain);
            if (auth.currentUser) {
              void syncFirebaseUserAccountDoc(auth.currentUser, workspaceId);
            }
          } else {
            const client = await requireSupabaseClient();
            const { data:receipt,error: rpcErr } = await bounded(client.rpc('martia_create_workspace_atomic', {
              p_workspace_id: workspaceId,
              p_workspace_name: wsName,
              p_payload_json: payloadJson,
              p_invite_code: inviteCode,
              p_op_id: opId,
              p_full_name: actor.fullName,
              p_username: actor.username,
              p_display_name: actor.displayName,
              p_educational_role: actor.userType,
              p_description: wsDesc,
              p_creator_role: creatorRole,
              p_invite_role: inviteRole,
              p_invite_can_edit: inviteCanEdit,
              p_invite_expires_hours: inviteExpiresHours,
              p_invite_max_uses: inviteMaxUses,
            }),uncertain);
            throwIfSupabaseError(rpcErr);
            if(!receipt?.ok || receipt.workspace_id!==workspaceId) throw new CloudCheckError(uncertain);
          }
        }catch(error){
          check();
          if(!currentStatus.isNetworkOnline)throw new CloudCheckError('اتصال هنگام ساخت قطع شد. بعد از اتصال دوباره ساخت را بزن تا همان فضا بررسی شود.');
          if(!await ownerExists().catch(()=>false)) throw error;
          recovered=true;
        }
      }
      check();
      if(recovered && provider==='firebase' && auth.currentUser) void syncFirebaseUserAccountDoc(auth.currentUser,workspaceId);
      lastPushedHash = recovered?'':computePayloadHash(initialPayload);
      lastAppliedRemoteHash = lastPushedHash;
      const persisted=safeSetItem(WORKSPACE_ID_STORAGE_KEY, workspaceId);
      safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
      safeSetItem(WORKSPACE_DESC_STORAGE_KEY, wsDesc);
      if(persisted) safeRemoveItem(journal);

      emitStatus({
        workspaceId,
        workspaceName: wsName,
        workspaceDescription: wsDesc,
        membershipStatus: 'active',
        memberRole: creatorRole,
        isWorkspaceOwner: true,
        counselorCanEdit: true,
        isConnected: false,
        isSyncing: false,
        syncRevision: 1,
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedByName: actor.displayName,
        errorMessage: null,
        technicalErrorDetail: null,
      });

      if (currentStatus.provider === 'firebase') {
        await bounded(attachFirebaseWorkspaceSession(workspaceId));
      } else {
        await bounded(attachSupabaseWorkspaceSession(workspaceId));
      }
      void this.loadMyWorkspaces();
      if (!await this.pullFromCloudNow() || !currentStatus.isConnected) return {success:false,workspaceId,error:
        'فضا ثبت شد. '+(currentStatus.errorMessage||'خواندن از سرور تأیید نشد. دوباره دریافت را بزن.')};
      if(!persisted)return {success:false,workspaceId,error:'فضا ساخته شد اما ذخیره شناسه روی این دستگاه ممکن نشد. فضای ذخیره را بررسی کن.'};
      return { success: true, workspaceId, inviteCode };
    } catch(error) {
      const message=parseSyncError(error).userMessage;
      if(active()) emitStatus({isSyncing:false,errorMessage:message});
      return {success:false,error:message};
    } finally {creating=false;}
  },

  // =========================================================================
  // JOIN WORKSPACE BY INVITE CODE (Primary Frictionless Flow — Zero DB URL/Keys!)
  // =========================================================================
  async joinWorkspaceByInviteCode(
    inviteCodeInput: string,
    displayNameInput?: string
  ): Promise<{
    success: boolean;
    workspaceId?: string;
    workspaceName?: string;
    role?: WorkspaceMemberRole;
    message?: string;
  }> {
    if (currentStatus.connectionMode!=='cloud' || currentStatus.workspaceId || currentStatus.hasPendingOfflineChanges)
      return {success:false,message:'ابتدا وضعیت فضای فعلی و تغییرات در انتظار را بررسی کن.'};
    const rate = checkClientInviteRateLimit();
    if (!rate.allowed) {
      const msg = `تعداد تلاش‌های ناموفق بیش از حد مجاز بوده است. لطفاً ${rate.waitMinutes} دقیقه دیگر دوباره تلاش کنید.`;
      emitStatus({ errorMessage: msg });
      return { success: false, message: msg };
    }

    const {code, config} = parseSharedInvite(inviteCodeInput);
    if (code.length < 8) {
      recordClientInviteFailure();
      const msg = 'کد دعوت واردشده معتبر نیست. کد دعوت را به‌طور کامل وارد کنید.';
      emitStatus({ errorMessage: msg });
      return { success: false, message: msg };
    }

    // The prefix is a routing hint only. Redeem against the configured project on the server.
    const target = inviteProvider(code) ?? currentStatus.provider;
    const infra = getCloudInfrastructureSnapshot();
    const setup = target === 'supabase' && !infra.isSupabaseReady ? config : undefined;
    if (target === 'supabase' && !infra.isSupabaseReady && !setup) {
      return {success:false, message:'این کد کوتاه است. از دانش‌آموز بخواه در نسخهٔ جدید «کپی کد» یا «اشتراک‌گذاری» را بزند و دعوت کامل را اینجا بچسبان.'};
    }
    if (target === 'firebase' && !infra.isFirebaseReady) {
      return {success:false, message:'این دعوت به تنظیمات پروژهٔ Firebase دانش‌آموز نیاز دارد.'};
    }
    const mismatch = inviteMismatch(code, target, setup?.url ?? projectKey(target), getActorMeta().userType);
    if (mismatch) return {success:false, message:mismatch};
    if (setup && !window.confirm('این دعوت را از دانش‌آموز گرفته‌ای؟ با تأیید، نام و نام کاربری برای پیوستن به این پروژه ارسال می‌شود.\n' + setup.url))
      return {success:false, message:'اتصال لغو شد.'};
    if (target !== currentStatus.provider) {
      try { await this.setProvider(target); }
      catch (err) { return {success:false, message:parseSyncError(err).userMessage}; }
    }
    if (target !== currentStatus.provider || currentStatus.workspaceId || currentStatus.connectionMode !== 'cloud')
      return {success:false, message:'تغییر سرویس انجام نشد. وضعیت اتصال فعلی را بررسی کن.'};
    // Only persist public configuration after successful redemption on the target.
    let adopted = false;
    if (setup) {
      emitStatus({supabaseUrl:setup.url, supabaseAnonKey:setup.key, isSupabaseConfigured:true});
    }
    try {
      const { user, error: authErr } = await this.ensureCloudAuthSession();
      if (!user) {
        const msg = authErr || 'برقراری نشست ابری ممکن نشد. اتصال اینترنت را بررسی کنید.';
        emitStatus({ errorMessage: msg });
        return { success: false, message: msg };
      }

      if (currentStatus.provider !== target || currentStatus.connectionMode !== 'cloud' ||
          currentStatus.workspaceId || getActiveCloudUser()?.uid !== user.uid)
        return {success:false,message:'حساب یا سرویس تغییر کرد. دوباره تلاش کن.'};
      const actor = getActorMeta();
      const displayName = (displayNameInput?.trim() || actor.displayName).slice(0, 100);
      const opId = generateOperationId('join');

      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

      if (currentStatus.provider === 'supabase') {
        const client = await requireSupabaseClient();
        const { data: rpcRes, error: rpcErr } = await client.rpc('martia_redeem_invite_code_atomic', {
          p_invite_code: code,
          p_full_name: actor.fullName,
          p_username: actor.username,
          p_display_name: displayName,
          p_op_id: opId,
        });
        throwIfSupabaseError(rpcErr);

        if (!rpcRes || rpcRes.ok !== true) {
          recordClientInviteFailure();
          const errMsg = String(rpcRes?.message || 'کد دعوت نامعتبر، منقضی یا لغوشده است.');
          emitStatus({ isSyncing: false, errorMessage: errMsg });
          return { success: false, message: errMsg };
        }

        if (setup) {
          const result = saveSupabaseInfrastructureConfig(setup.url, setup.key);
          if (!result.ok) throw new Error(result.error);
          adopted = true;
        }
        clearClientInviteFailures();
        const wsId = String(rpcRes.workspace_id);
        const wsName = String(rpcRes.workspace_name || wsId);
        const assignedRole: WorkspaceMemberRole = rpcRes.role || 'parent';
        const canEdit = Boolean(rpcRes.can_edit_plans);

        safeSetItem(WORKSPACE_ID_STORAGE_KEY, wsId);
        safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
        safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, displayName);

        lastAppliedRemoteHash = '';
        lastPushedHash = '';

        emitStatus({
          workspaceId: wsId,
          workspaceName: wsName,
          collaboratorName: displayName,
          membershipStatus: 'active',
          memberRole: assignedRole,
          isWorkspaceOwner: Boolean(rpcRes.is_owner),
          counselorCanEdit: canEdit,
          isSyncing: false,
          errorMessage: null,
          technicalErrorDetail: null,
        });

        await attachSupabaseWorkspaceSession(wsId);
        void this.loadMyWorkspaces();
        if (!currentStatus.isConnected) return {success:false, workspaceId:wsId, message:'عضویت ثبت شد اما دریافت اطلاعات کامل نشد. دریافت را دوباره بزن.'};

        return {
          success: true,
          workspaceId: wsId,
          workspaceName: wsName,
          role: assignedRole,
          message: `با موفقیت به فضای کاری «${wsName}» متصل شدید.`,
        };
      } else {
        // Firebase: Server-verified lookup on `/workspaceInvites/{code}` + Atomic `writeBatch`
        const invRef = doc(db, 'workspaceInvites', code);
        const invSnap = await getDocFromServer(invRef);
        if (!invSnap.exists()) {
          recordClientInviteFailure();
          const msg = 'این کد در پروژهٔ Firebase فعلی پیدا نشد. موتور، پروژه و کد را با مالک بررسی کن.';
          emitStatus({ isSyncing: false, errorMessage: msg });
          return { success: false, message: msg };
        }

        const inv = invSnap.data() as any;
        if(!inv.revokedAt && inv.maxUses>0 && inv.usedCount>=inv.maxUses){
          const message='این کد قبلاً استفاده شده و ظرفیت آن تمام شده است.';
          emitStatus({isSyncing:false,errorMessage:message});
          return {success:false,message};
        }
        if (inv.isActive !== true || inv.revokedAt) {
          recordClientInviteFailure();
          const msg = 'این کد دعوت توسط مالک فضای کاری لغو یا غیرفعال شده است.';
          emitStatus({ isSyncing: false, errorMessage: msg });
          return { success: false, message: msg };
        }
        const expiresIso = toIsoString(inv.expiresAt);
        if (expiresIso && new Date(expiresIso).getTime() <= Date.now()) {
          recordClientInviteFailure();
          const msg = 'مهلت استفاده از این کد دعوت به پایان رسیده است. از مالک کد جدید دریافت کنید.';
          emitStatus({ isSyncing: false, errorMessage: msg });
          return { success: false, message: msg };
        }
        const maxUses = Number(inv.maxUses || 0);
        const usedCount = Number(inv.usedCount || 0);
        if (maxUses > 0 && usedCount >= maxUses) {
          recordClientInviteFailure();
          const msg = 'ظرفیت استفاده از این کد دعوت تکمیل شده است.';
          emitStatus({ isSyncing: false, errorMessage: msg });
          return { success: false, message: msg };
        }

        const wsId = String(inv.workspaceId);
        const wsName = String(inv.workspaceName || wsId);
        const inviteBaseRole: WorkspaceMemberRole =
          inv.suggestedRole === 'student' ||
          inv.suggestedRole === 'counselor' ||
          inv.suggestedRole === 'manager'
            ? inv.suggestedRole
            : 'parent';
        const roleMatchesInvite =
          inviteBaseRole === 'manager'
            ? actor.userType === 'manager' || actor.userType === 'super_admin'
            : actor.userType === inviteBaseRole;
        if (!roleMatchesInvite || inviteBaseRole === 'student') {
          const message = 'این دعوت برای نقش حساب شما صادر نشده است.';
          emitStatus({ isSyncing: false, errorMessage: message });
          return { success: false, message };
        }
        // Workspace invites always assign strictly workspace-scoped roles (never global super_admin or ownership).
        const assignedRole: WorkspaceMemberRole = inviteBaseRole;
        const canEdit = assignedRole === 'manager' || Boolean(inv.canEditPlans);

        // Check if already a member
        const memberRef = doc(db, 'workspaces', wsId, 'members', user.uid);
        const existingMem = await getDocFromServer(memberRef);
        if (existingMem.exists()) {
          const m = existingMem.data() as any;
          if (m.status !== 'active') {
            const msg = 'دسترسی شما به این فضای کاری توسط مالک محدود شده است.';
            emitStatus({ isSyncing: false, errorMessage: msg });
            return { success: false, message: msg };
          }
          clearClientInviteFailures();
          safeSetItem(WORKSPACE_ID_STORAGE_KEY, wsId);
          safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
          emitStatus({
            workspaceId: wsId,
            workspaceName: wsName,
            membershipStatus: 'active',
            memberRole: m.role || assignedRole,
            isWorkspaceOwner: Boolean(m.isOwner),
            counselorCanEdit: Boolean(m.canEditPlans),
            isSyncing: false,
            errorMessage: null,
            technicalErrorDetail: null,
          });
          await attachFirebaseWorkspaceSession(wsId);
          void this.loadMyWorkspaces();
          if (!await this.pullFromCloudNow()) return {success:false, workspaceId:wsId, message:'عضویت ثبت شد اما دریافت اطلاعات کامل نشد. دریافت را دوباره بزن.'};
          return {
            success: true,
            workspaceId: wsId,
            workspaceName: wsName,
            role: m.role || assignedRole,
            message: `اتصال مجدد شما به فضای کاری «${wsName}» برقرار شد.`,
          };
        }

        const nextUsed = usedCount + 1;
        const nextActive = maxUses > 0 && nextUsed >= maxUses ? false : true;
        const auditRef = doc(db, 'workspaces', wsId, 'auditLogs', opId);

        const batch = writeBatch(db);
        batch.update(invRef, {
          usedCount: nextUsed,
          isActive: nextActive,
          updatedAt: serverTimestamp(),
        });
        batch.set(memberRef, {
          uid: user.uid,
          workspaceId: wsId,
          fullName: actor.fullName,
          username: actor.username,
          displayName,
          role: assignedRole,
          educationalRole: assignedRole,
          status: 'active',
          isOwner: false,
          canEditPlans: canEdit,
          joinedViaInviteCode: code,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(auditRef, {
          logId: opId,
          workspaceId: wsId,
          action: 'member_joined_via_invite',
          actorUid: user.uid,
          actorName: displayName,
          summary: `پیوستن عضو جدید با کد دعوت اختصاصی (نقش: ${assignedRole})`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        clearClientInviteFailures();

        if (auth.currentUser) {
          void syncFirebaseUserAccountDoc(auth.currentUser, wsId);
        }

        safeSetItem(WORKSPACE_ID_STORAGE_KEY, wsId);
        safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
        safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, displayName);
        lastAppliedRemoteHash = '';
        lastPushedHash = '';

        emitStatus({
          workspaceId: wsId,
          workspaceName: wsName,
          collaboratorName: displayName,
          membershipStatus: 'active',
          memberRole: assignedRole,
          isWorkspaceOwner: false,
          counselorCanEdit: canEdit,
          isSyncing: false,
          errorMessage: null,
          technicalErrorDetail: null,
        });

        await attachFirebaseWorkspaceSession(wsId);
        void this.loadMyWorkspaces();
        if (!await this.pullFromCloudNow()) return {success:false, workspaceId:wsId, message:'عضویت ثبت شد اما دریافت اطلاعات کامل نشد. دریافت را دوباره بزن.'};

        return {
          success: true,
          workspaceId: wsId,
          workspaceName: wsName,
          role: assignedRole,
          message: `با موفقیت به فضای کاری «${wsName}» متصل شدید.`,
        };
      }
    } catch (err) {
      recordClientInviteFailure();
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return { success: false, message: parsed.userMessage };
    } finally {
      if (setup && !adopted && currentStatus.supabaseUrl === setup.url && !currentStatus.workspaceId) {
        stopAuthWatcher();
        supabaseClientInstance?.auth.stopAutoRefresh();
        supabaseClientInstance = null;
        supabaseClientCacheKey = '';
        supabaseUserState = null;
        emitStatus({supabaseUrl:infra.supabaseUrl, supabaseAnonKey:infra.supabaseAnonKey,
          isSupabaseConfigured:false, cloudUser:null, myWorkspaces:[], isSyncing:false});
      }
    }
  },

  // Legacy join request compatibility (delegates to invite redemption if inviteCode given)
  async requestJoinWorkspace(params: {
    workspaceCode: string;
    inviteCode?: string;
    displayName?: string;
    requestedRole?: WorkspaceMemberRole;
  }): Promise<{ success: boolean; status?: MembershipStatus; message?: string }> {
    if (params.inviteCode && params.inviteCode.trim().length >= 6) {
      const res = await this.joinWorkspaceByInviteCode(params.inviteCode, params.displayName);
      return {
        success: res.success,
        status: res.success ? 'active' : 'none',
        message: res.message,
      };
    }
    const res = await this.joinWorkspaceByInviteCode(params.workspaceCode, params.displayName);
    return {
      success: res.success,
      status: res.success ? 'active' : 'none',
      message: res.message,
    };
  },

  /**
   * Disconnects local client state from active workspace (does NOT remove membership on server).
   */
  leaveCurrentWorkspace() {
    lastRemoteRevision=0; registrationInvite="";
    stopRealtimeTransport();
    safeRemoveItem(WORKSPACE_ID_STORAGE_KEY);
    safeRemoveItem(WORKSPACE_NAME_STORAGE_KEY);
    safeRemoveItem(WORKSPACE_DESC_STORAGE_KEY);
    lastAppliedRemoteHash = '';
    lastPushedHash = '';
    emitStatus({
      workspaceId: '', syncRevision:0, lastSyncedAt:null,
      workspaceName: '',
      workspaceDescription: '',
      isConnected: false,
      membershipStatus: 'none',
      memberRole: getAccountBaseRole(),
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
      technicalErrorDetail: null,
    });
  },

  /**
   * Leaves workspace cleanly on backend (non-owner only) WITHOUT deleting workspace study data.
   */
  async leaveWorkspaceOnServer(): Promise<{ success: boolean; error?: string }> {
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) {
      this.leaveCurrentWorkspace();
      return { success: true };
    }
    if (currentStatus.isWorkspaceOwner) {
      return {
        success: false,
        error: 'مالک فضای کاری نمی‌تواند مستقیماً خارج شود. ابتدا مالکیت را به عضو دیگری منتقل کنید یا فضای کاری را ببندید.',
      };
    }

    const opId = generateOperationId('leave');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'supabase') {
        const client = await requireSupabaseClient();
        const { data: rpcRes, error: rpcErr } = await client.rpc('martia_leave_workspace_atomic', {
          p_workspace_id: wsId,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
        if (rpcRes && rpcRes.ok === false) {
          return { success: false, error: String(rpcRes.message || 'امکان خروج از فضای کاری وجود ندارد.') };
        }
      } else {
        await this.appendAuditLog(
          'member_left',
          `خروج داوطلبانه ${actor.displayName} از فضای کاری (اطلاعات فضای کاری حفظ شد)`,
          opId
        );
        await deleteDoc(doc(db, 'workspaces', wsId, 'members', user.uid));
        if (auth.currentUser) {
          await syncFirebaseUserAccountDoc(auth.currentUser, undefined, wsId);
        }
      }

      this.leaveCurrentWorkspace();
      void this.loadMyWorkspaces();
      return { success: true };
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({ errorMessage: parsed.userMessage, technicalErrorDetail: parsed.technicalDetail });
      return { success: false, error: parsed.userMessage };
    }
  },

  /**
   * Owner-only: Closes workspace and revokes all active invite codes cleanly.
   */
  async closeCurrentWorkspace(): Promise<{ success: boolean; error?: string }> {
    if(!currentStatus.isWorkspaceOwner || currentStatus.connectionMode!=='cloud') return {success:false,error:'فقط مالک می‌تواند فضا را ببندد.'};
    if (!currentStatus.permissions.canCloseWorkspace) {
      return { success: false, error: 'فقط مالک فضای کاری می‌تواند فضای کاری را ببندد.' };
    }
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return { success: false, error: 'فضای کاری فعالی انتخاب نشده است.' };

    const opId = generateOperationId('close');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'supabase') {
        const client = await requireSupabaseClient();
        const { error: rpcErr } = await client.rpc('martia_close_workspace_atomic', {
          p_workspace_id: wsId,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
      } else {
        const batch = writeBatch(db);
        batch.update(doc(db, 'workspaces', wsId), {
          isClosed: true,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaceDirectory', wsId), {
          isActive: false,
          updatedAt: serverTimestamp(),
        });
        for (const inv of currentStatus.invites.filter((i) => i.isActive)) {
          batch.update(doc(db, 'workspaceInvites', inv.inviteCode), {
            isActive: false,
            revokedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, 'workspaces', wsId, 'invites', inv.inviteCode), {
            isActive: false,
            revokedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: 'workspace_closed',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: 'بستن فضای کاری توسط مالک',
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        if (auth.currentUser) {
          await syncFirebaseUserAccountDoc(auth.currentUser, undefined, wsId);
        }
      }

      this.leaveCurrentWorkspace();
      void this.loadMyWorkspaces();
      return { success: true };
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({ errorMessage: parsed.userMessage, technicalErrorDetail: parsed.technicalDetail });
      return { success: false, error: parsed.userMessage };
    }
  },

  // =========================================================================
  // MEMBER DISPLAY NAME UPDATE
  // =========================================================================
  async updateMyWorkspaceDisplayName(newDisplayName: string): Promise<{ success: boolean; error?: string }> {
    const cleaned = newDisplayName.trim().slice(0, 100);
    if (!cleaned) return { success: false, error: 'نام نمایشی نمی‌تواند خالی باشد.' };
    safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, cleaned);
    emitStatus({ collaboratorName: cleaned });

    const user = getActiveCloudUser();
    const wsId = currentStatus.workspaceId;
    if (!user || !wsId || currentStatus.membershipStatus !== 'active') {
      return { success: true };
    }

    try {
      if (currentStatus.provider === 'firebase') {
        await updateDoc(doc(db, 'workspaces', wsId, 'members', user.uid), {
          displayName: cleaned,
          updatedAt: serverTimestamp(),
        });
      } else {
        const client = await requireSupabaseClient();
        const { error: updErr } = await client
          .from('martia_workspace_members')
          .update({
            display_name: cleaned,
            updated_at: new Date().toISOString(),
          })
          .eq('workspace_id', wsId)
          .eq('uid', user.uid);
        throwIfSupabaseError(updErr);
      }
      void this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({ errorMessage: parsed.userMessage, technicalErrorDetail: parsed.technicalDetail });
      return { success: false, error: parsed.userMessage };
    }
  },

  // =========================================================================
  // LOAD MEMBERS, REQUESTS, INVITES, AUDIT LOGS
  // =========================================================================
  async loadWorkspaceManagementData(): Promise<void> {
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user || currentStatus.membershipStatus !== 'active') return;

    try {
      if (currentStatus.provider === 'firebase') {
        const membersSnap = await getDocs(
          query(collection(db, 'workspaces', wsId, 'members'), limit(100))
        );
        const members: WorkspaceMemberRecord[] = membersSnap.docs.map((d) => {
          const x = d.data() as any;
          return {
            uid: String(x.uid || d.id),
            workspaceId: wsId,
            fullName: String(x.fullName || ''),
            username: String(x.username || ''),
            displayName: String(x.displayName || x.fullName || ''),
            role: x.role || 'parent',
            educationalRole: x.educationalRole || x.role || 'student',
            status: x.status === 'disabled' ? 'disabled' : 'active',
            isOwner: Boolean(x.isOwner),
            canEditPlans: Boolean(x.canEditPlans),
            joinedViaInviteCode: String(x.joinedViaInviteCode || ''),
            joinedAt: toIsoString(x.joinedAt),
            updatedAt: toIsoString(x.updatedAt),
          };
        });

        let joinRequests: WorkspaceJoinRequestRecord[] = [];
        let invites: WorkspaceInviteRecord[] = [];

        if (currentStatus.permissions.canManageMembers) {
          const reqSnap = await getDocs(
            query(collection(db, 'workspaces', wsId, 'joinRequests'), limit(100))
          );
          joinRequests = reqSnap.docs
            .map((d) => {
              const x = d.data() as any;
              return {
                requesterUid: String(x.requesterUid || d.id),
                workspaceId: wsId,
                fullName: String(x.fullName || ''),
                username: String(x.username || ''),
                displayName: String(x.displayName || x.fullName || ''),
                requestedRole: x.requestedRole || 'parent',
                inviteCode: String(x.inviteCode || ''),
                status: x.status || 'pending',
                reviewedByUid: String(x.reviewedByUid || ''),
                createdAt: toIsoString(x.createdAt),
                updatedAt: toIsoString(x.updatedAt),
              } as WorkspaceJoinRequestRecord;
            })
            .filter((r) => r.status === 'pending');

          const invSnap = await getDocs(
            query(collection(db, 'workspaces', wsId, 'invites'), orderBy('createdAt', 'desc'), limit(50))
          );
          invites = await Promise.all(
            invSnap.docs.map(async (d) => {
              const x = d.data() as any;
              const code = String(x.inviteCode || d.id);
              let globalData: any = null;
              try {
                const gSnap = await getDoc(doc(db, 'workspaceInvites', code));
                if (gSnap.exists()) globalData = gSnap.data();
              } catch {}
              const src = globalData || x;
              return {
                inviteCode: code,
                workspaceId: wsId,
                suggestedRole: src.suggestedRole || 'parent',
                canEditPlans: Boolean(src.canEditPlans),
                createdByUid: String(src.createdByUid || ''),
                isActive: Boolean(src.isActive),
                expiresAt: toIsoString(src.expiresAt),
                maxUses: Number(src.maxUses || 0),
                usedCount: Number(src.usedCount || 0),
                revokedAt: toIsoString(src.revokedAt),
                createdAt: toIsoString(src.createdAt),
                updatedAt: toIsoString(src.updatedAt),
              };
            })
          );
        }

        const auditSnap = await getDocs(
          query(
            collection(db, 'workspaces', wsId, 'auditLogs'),
            orderBy('createdAt', 'desc'),
            limit(30)
          )
        );
        const auditLogs: WorkspaceAuditLogRecord[] = auditSnap.docs.map((d) => {
          const x = d.data() as any;
          return {
            logId: String(x.logId || d.id),
            workspaceId: wsId,
            action: String(x.action || ''),
            actorUid: String(x.actorUid || ''),
            actorName: String(x.actorName || ''),
            summary: String(x.summary || ''),
            operationId: String(x.operationId || ''),
            createdAt: toIsoString(x.createdAt),
          };
        });

        emitStatus({ members, joinRequests, invites, auditLogs });
      } else if (supabaseUserState) {
        const client = await getSupabaseClient();
        if (!client) return;
        const { data: memRows, error: memErr } = await client
          .from('martia_workspace_members')
          .select('*')
          .eq('workspace_id', wsId)
          .limit(100);
        throwIfSupabaseError(memErr);
        const members: WorkspaceMemberRecord[] = (Array.isArray(memRows) ? memRows : []).map((x: any) => ({
          uid: String(x.uid),
          workspaceId: wsId,
          fullName: String(x.full_name || ''),
          username: String(x.username || ''),
          displayName: String(x.display_name || ''),
          role: x.role || 'parent',
          educationalRole: x.educational_role || x.role || 'student',
          status: x.status === 'disabled' ? 'disabled' : 'active',
          isOwner: Boolean(x.is_owner),
          canEditPlans: Boolean(x.can_edit_plans),
          joinedViaInviteCode: String(x.joined_via_invite_code || ''),
          joinedAt: x.joined_at || null,
          updatedAt: x.updated_at || null,
        }));

        let joinRequests: WorkspaceJoinRequestRecord[] = [];
        let invites: WorkspaceInviteRecord[] = [];
        if (currentStatus.permissions.canManageMembers) {
          const { data: reqRows, error: reqErr } = await client
            .from('martia_workspace_join_requests')
            .select('*')
            .eq('workspace_id', wsId)
            .eq('status', 'pending')
            .limit(100);
          throwIfSupabaseError(reqErr);
          joinRequests = (Array.isArray(reqRows) ? reqRows : []).map((x: any) => ({
            requesterUid: String(x.requester_uid),
            workspaceId: wsId,
            fullName: String(x.full_name || ''),
            username: String(x.username || ''),
            displayName: String(x.display_name || ''),
            requestedRole: x.requested_role || 'parent',
            inviteCode: String(x.invite_code || ''),
            status: x.status || 'pending',
            reviewedByUid: String(x.reviewed_by_uid || ''),
            createdAt: x.created_at || null,
            updatedAt: x.updated_at || null,
          }));

          const { data: invRows, error: invErr } = await client
            .from('martia_workspace_invites')
            .select('*')
            .eq('workspace_id', wsId)
            .order('created_at', { ascending: false })
            .limit(50);
          throwIfSupabaseError(invErr);
          invites = (Array.isArray(invRows) ? invRows : []).map((x: any) => ({
            inviteCode: String(x.invite_code),
            workspaceId: wsId,
            suggestedRole: x.suggested_role || 'parent',
            canEditPlans: Boolean(x.can_edit_plans),
            createdByUid: String(x.created_by_uid || ''),
            isActive: Boolean(x.is_active),
            expiresAt: x.expires_at || null,
            maxUses: Number(x.max_uses || 0),
            usedCount: Number(x.used_count || 0),
            revokedAt: x.revoked_at || null,
            createdAt: x.created_at || null,
            updatedAt: x.updated_at || null,
          }));
        }

        const { data: logRows, error: logErr } = await client
          .from('martia_workspace_audit_logs')
          .select('*')
          .eq('workspace_id', wsId)
          .order('created_at', { ascending: false })
          .limit(30);
        throwIfSupabaseError(logErr);
        const auditLogs: WorkspaceAuditLogRecord[] = (Array.isArray(logRows) ? logRows : []).map((x: any) => ({
          logId: String(x.log_id),
          workspaceId: wsId,
          action: String(x.action || ''),
          actorUid: String(x.actor_uid || ''),
          actorName: String(x.actor_name || ''),
          summary: String(x.summary || ''),
          operationId: String(x.operation_id || ''),
          createdAt: x.created_at || null,
        }));

        emitStatus({ members, joinRequests, invites, auditLogs });
      }
    } catch {
      // Non-blocking background refresh
    }
  },

  async appendAuditLog(action: string, summary: string, operationId?: string): Promise<void> {
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user || currentStatus.membershipStatus !== 'active') return;
    const opId = operationId || generateOperationId('audit');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'firebase') {
        await setDoc(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: action.slice(0, 64),
          actorUid: user.uid,
          actorName: actor.displayName.slice(0, 120),
          summary: summary.slice(0, 400),
          operationId: opId,
          createdAt: serverTimestamp(),
        });
      } else if (supabaseUserState) {
        const client = await getSupabaseClient();
        if (!client) return;
        await client.from('martia_workspace_audit_logs').insert({
          log_id: opId,
          workspace_id: wsId,
          action: action.slice(0, 64),
          actor_uid: user.uid,
          actor_name: actor.displayName.slice(0, 120),
          summary: summary.slice(0, 400),
          operation_id: opId,
        });
      }
    } catch {}
  },

  // =========================================================================
  // INVITE MANAGEMENT (Create, Rotate, Revoke — Server-Enforced)
  // =========================================================================
  async createWorkspaceInvite(
    suggestedRole: WorkspaceMemberRole,
    options?: {
      canEditPlans?: boolean;
      expiresHours?: number;
      maxUses?: number;
      revokePrevious?: boolean;
    }
  ): Promise<{ success: boolean; inviteCode?: string; error?: string }> {
    if (!currentStatus.permissions.canManageInvites) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری می‌تواند کد دعوت ایجاد کند.' };
    }
    const user = getActiveCloudUser();
    const wsId = currentStatus.workspaceId;
    if (!user || !wsId) return { success: false, error: 'اتصال به فضای کاری برقرار نیست.' };

    const safeRole: WorkspaceMemberRole =
      suggestedRole === 'student' ||
      suggestedRole === 'counselor' ||
      suggestedRole === 'manager'
        ? suggestedRole
        : 'parent';
    const canEdit =
      safeRole === 'student' || safeRole === 'manager' || Boolean(options?.canEditPlans);
    const expiresHours = options?.expiresHours !== undefined ? options.expiresHours : 720;
    const maxUses = options?.maxUses !== undefined ? options.maxUses : 1;
    const revokePrevious = Boolean(options?.revokePrevious);
    const inviteCode = generateRandomInviteCode(safeRole);
    const opId = generateOperationId('inv');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'firebase') {
        const expiresAtVal =
          expiresHours > 0
            ? Timestamp.fromDate(new Date(Date.now() + expiresHours * 3600 * 1000))
            : null;
        const batch = writeBatch(db);
        if (revokePrevious) {
          for (const prev of currentStatus.invites.filter((i) => i.isActive)) {
            batch.update(doc(db, 'workspaceInvites', prev.inviteCode), {
              isActive: false,
              revokedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            batch.update(doc(db, 'workspaces', wsId, 'invites', prev.inviteCode), {
              isActive: false,
              revokedAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
        batch.set(doc(db, 'workspaceInvites', inviteCode), {
          inviteCode,
          workspaceId: wsId,
          workspaceName: currentStatus.workspaceName || wsId,
          suggestedRole: safeRole,
          canEditPlans: canEdit,
          createdByUid: user.uid,
          isActive: true,
          expiresAt: expiresAtVal,
          maxUses,
          usedCount: 0,
          revokedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'invites', inviteCode), {
          inviteCode,
          workspaceId: wsId,
          suggestedRole: safeRole,
          canEditPlans: canEdit,
          createdByUid: user.uid,
          isActive: true,
          expiresAt: expiresAtVal,
          maxUses,
          usedCount: 0,
          revokedAt: null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: 'invite_created',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: `تولید کد دعوت جدید برای نقش ${safeRole}`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        const client = await requireSupabaseClient();
        const { error: rpcErr } = await client.rpc('martia_rotate_workspace_invite_atomic', {
          p_workspace_id: wsId,
          p_new_invite_code: inviteCode,
          p_suggested_role: safeRole,
          p_can_edit_plans: canEdit,
          p_expires_hours: expiresHours,
          p_max_uses: maxUses,
          p_revoke_previous: revokePrevious,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
      }

      await this.loadWorkspaceManagementData();
      return { success: true, inviteCode };
    } catch (err) {
      const parsed = parseSyncError(err);
      return { success: false, error: parsed.userMessage };
    }
  },

  async revokeWorkspaceInvite(inviteCode: string): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageInvites) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری می‌تواند کد دعوت را لغو کند.' };
    }
    const wsId = currentStatus.workspaceId;
    if (!wsId) return { success: false, error: 'اتصال برقرار نیست.' };
    const opId = generateOperationId('invrev');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'firebase') {
        const batch = writeBatch(db);
        batch.update(doc(db, 'workspaceInvites', inviteCode), {
          isActive: false,
          revokedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaces', wsId, 'invites', inviteCode), {
          isActive: false,
          revokedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await this.appendAuditLog('invite_revoked', 'لغو کد دعوت قبلی', opId);
      } else {
        const client = await requireSupabaseClient();
        const { error: rpcErr } = await client.rpc('martia_revoke_workspace_invite_atomic', {
          p_workspace_id: wsId,
          p_invite_code: inviteCode,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
      }
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      const parsed = parseSyncError(err);
      return { success: false, error: parsed.userMessage };
    }
  },

  // =========================================================================
  // MEMBER MANAGEMENT (Approve, Reject, Role/Edit Permission, Remove, Transfer)
  // =========================================================================
  async approveJoinRequest(
    request: WorkspaceJoinRequestRecord,
    assignedRole: WorkspaceMemberRole,
    allowEditOverride = false
  ): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری مجاز به تأیید درخواست عضویت است.' };
    }
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return { success: false, error: 'اتصال معتبر نیست.' };

    const canEdit =
      assignedRole === 'manager' ||
      assignedRole === 'student' ||
      ((assignedRole === 'counselor' || assignedRole === 'parent') && allowEditOverride);
    const opId = generateOperationId('approve');
    const actor = getActorMeta();

    try {
      if (currentStatus.provider === 'firebase') {
        const batch = writeBatch(db);
        batch.update(doc(db, 'workspaces', wsId, 'joinRequests', request.requesterUid), {
          status: 'approved',
          reviewedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'members', request.requesterUid), {
          uid: request.requesterUid,
          workspaceId: wsId,
          fullName: request.fullName,
          username: request.username,
          displayName: request.displayName,
          role: assignedRole,
          educationalRole: request.requestedRole,
          status: 'active',
          isOwner: false,
          canEditPlans: canEdit,
          joinedViaInviteCode: request.inviteCode || '',
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: 'member_approved',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: `تأیید عضویت ${request.displayName} با نقش ${assignedRole}`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        const client = await requireSupabaseClient();
        const { error: rpcErr } = await client.rpc('martia_approve_join_request_atomic', {
          p_workspace_id: wsId,
          p_requester_uid: request.requesterUid,
          p_assigned_role: assignedRole,
          p_can_edit_plans: canEdit,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
      }
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseSyncError(err).userMessage };
    }
  },

  async rejectJoinRequest(request: WorkspaceJoinRequestRecord): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری مجاز به رد درخواست است.' };
    }
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return { success: false, error: 'اتصال معتبر نیست.' };

    try {
      if (currentStatus.provider === 'firebase') {
        await updateDoc(doc(db, 'workspaces', wsId, 'joinRequests', request.requesterUid), {
          status: 'rejected',
          reviewedByUid: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        const client = await requireSupabaseClient();
        const { error: updErr } = await client
          .from('martia_workspace_join_requests')
          .update({
            status: 'rejected',
            reviewed_by_uid: user.uid,
            updated_at: new Date().toISOString(),
          })
          .eq('workspace_id', wsId)
          .eq('requester_uid', request.requesterUid);
        throwIfSupabaseError(updErr);
      }
      await this.appendAuditLog('member_rejected', `رد درخواست عضویت ${request.displayName}`);
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseSyncError(err).userMessage };
    }
  },

  async updateMemberRoleAndStatus(
    member: WorkspaceMemberRecord,
    patch: { role?: WorkspaceMemberRole; status?: 'active' | 'disabled'; canEditPlans?: boolean }
  ): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری مجاز به تغییر نقش اعضا است.' };
    }
    const nextRole = patch.role ?? member.role;
    const nextStatus = patch.status ?? member.status;
    if (member.isOwner && (nextStatus !== 'active' || (nextRole !== 'manager' && nextRole !== 'student'))) {
      return {
        success: false,
        error: 'مالک فضای کاری را نمی‌توان غیرفعال کرد. ابتدا مالکیت را به عضو دیگری منتقل کنید.',
      };
    }

    const nextCanEdit =
      nextRole === 'manager' || nextRole === 'student'
        ? true
        : patch.canEditPlans !== undefined
        ? patch.canEditPlans
        : patch.role !== undefined && patch.role !== member.role
        ? false
        : member.canEditPlans;

    const wsId = currentStatus.workspaceId;
    try {
      if (currentStatus.provider === 'firebase') {
        await updateDoc(doc(db, 'workspaces', wsId, 'members', member.uid), {
          role: nextRole,
          status: nextStatus,
          canEditPlans: nextCanEdit,
          updatedAt: serverTimestamp(),
        });
      } else {
        const client = await requireSupabaseClient();
        const { error: updErr } = await client
          .from('martia_workspace_members')
          .update({
            role: nextRole,
            status: nextStatus,
            can_edit_plans: nextCanEdit,
            updated_at: new Date().toISOString(),
          })
          .eq('workspace_id', wsId)
          .eq('uid', member.uid);
        throwIfSupabaseError(updErr);
      }
      await this.appendAuditLog(
        'member_updated',
        `به‌روزرسانی دسترسی ${member.displayName} (نقش: ${nextRole}، ویرایش: ${nextCanEdit ? 'مجاز' : 'فقط‌خواندنی'}، وضعیت: ${nextStatus})`
      );
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseSyncError(err).userMessage };
    }
  },

  async removeMember(member: WorkspaceMemberRecord): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مالک یا مدیر فضای کاری مجاز به حذف اعضا است.' };
    }
    if (member.isOwner) {
      return { success: false, error: 'امکان حذف مالک اصلی فضای کاری وجود ندارد.' };
    }
    const wsId = currentStatus.workspaceId;
    try {
      if (currentStatus.provider === 'firebase') {
        await deleteDoc(doc(db, 'workspaces', wsId, 'members', member.uid));
      } else {
        const client = await requireSupabaseClient();
        const { error: delErr } = await client
          .from('martia_workspace_members')
          .delete()
          .eq('workspace_id', wsId)
          .eq('uid', member.uid);
        throwIfSupabaseError(delErr);
      }
      await this.appendAuditLog('member_removed', `حذف عضویت ${member.displayName} (اطلاعات فضای کاری حفظ شد)`);
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseSyncError(err).userMessage };
    }
  },

  async transferWorkspaceOwnership(targetMember: WorkspaceMemberRecord): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canTransferOwnership) {
      return { success: false, error: 'فقط مالک فعلی فضای کاری می‌تواند مالکیت را منتقل کند.' };
    }
    if (targetMember.status !== 'active') {
      return { success: false, error: 'انتقال مالکیت فقط به عضو فعال امکان‌پذیر است.' };
    }
    const user = getActiveCloudUser();
    const wsId = currentStatus.workspaceId;
    if (!user || !wsId || targetMember.uid === user.uid) {
      return { success: false, error: 'عضو مقصد معتبر نیست.' };
    }

    const opId = generateOperationId('transfer');
    const actor = getActorMeta();
    const targetNextRole: WorkspaceMemberRole =
      targetMember.role === 'student' || targetMember.role === 'manager' ? targetMember.role : 'manager';

    try {
      if (currentStatus.provider === 'firebase') {
        const batch = writeBatch(db);
        batch.update(doc(db, 'workspaces', wsId, 'members', targetMember.uid), {
          role: targetNextRole,
          isOwner: true,
          canEditPlans: true,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaces', wsId, 'members', user.uid), {
          isOwner: false,
          role: currentStatus.memberRole,
          canEditPlans: true,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaces', wsId), {
          ownerId: targetMember.uid,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaceDirectory', wsId), {
          ownerId: targetMember.uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: 'ownership_transferred',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: `انتقال مالکیت فضای کاری به ${targetMember.displayName}`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        const client = await requireSupabaseClient();
        const { error: rpcErr } = await client.rpc('martia_transfer_ownership_atomic', {
          p_workspace_id: wsId,
          p_target_uid: targetMember.uid,
          p_op_id: opId,
          p_actor_name: actor.displayName,
        });
        throwIfSupabaseError(rpcErr);
      }

      emitStatus({ isWorkspaceOwner: false });
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: parseSyncError(err).userMessage };
    }
  },

  // =========================================================================
  // PUSH / PULL / CONFLICT RESOLUTION
  // =========================================================================
  async pushToCloudNow(
    overridePayload?: any,
    actionNote?: string,
    expectedRevisionOverride?: number
  ): Promise<boolean> {
    if (currentStatus.connectionMode !== 'cloud') return false;
    if (!currentStatus.workspaceId || currentStatus.membershipStatus !== 'active') return false;
    if (this.isReadOnlyObserver() || !currentStatus.permissions.canSyncWithCloud) {
      emitStatus({
        errorMessage: 'سطح دسترسی شما در این فضای کاری فقط‌خواندنی است و امکان تغییر داده‌ها وجود ندارد.',
      });
      return false;
    }
    if (!currentStatus.isNetworkOnline) {
      return false;
    }

    // Coalesce overlapping background pushes so two requests never race on the same syncRevision
    if(currentStatus.pendingSyncConflict && !overridePayload) return false;
    if (pushInFlightPromise && !overridePayload) {
      pushQueuedAfterInFlight = true;
      return pushInFlightPromise;
    }

    const runPush = async (): Promise<boolean> => {
      const user = getActiveCloudUser();
      if (!user || !localExportHandler) return false;

      const target = currentStatus.workspaceId;
      const provider = currentStatus.provider;
      const source = overridePayload || (await bounded(localExportHandler(),'خواندن داده‌های دستگاه طول کشید. دوباره تلاش کن.'));
      const events = performanceEvents(source.performance_logs, source.studentPerformanceIds, readIds(performanceKey()));
      const audience=savedAudience();
      const recipients=readIds(preferenceKey())||[];
      const performanceRecipients=Object.fromEntries(events.flatMap(id=>{
        const ids=Array.isArray(audience[id])?audience[id]:[];
        const selected=currentStatus.memberRole==='student'?ids.filter(uid=>recipients.includes(uid)):ids;
        return selected.length?[[id,selected]]:[];
      }));
      const payload = {...source, studentPerformanceIds: events,performanceRecipients};
      if(currentStatus.connectionMode!=='cloud' || currentStatus.workspaceId!==target || currentStatus.provider!==provider || getActiveCloudUser()?.uid!==user.uid) return false;
      const payloadHash = computePayloadHash(payload);

      // Skip redundant network write when nothing actually changed since last committed snapshot
      if (
        !overridePayload &&
        !actionNote &&
        lastPushedHash &&
        payloadHash === lastPushedHash && !pushQueuedAfterInFlight && currentStatus.isConnected && !currentStatus.pendingSyncConflict
      ) {
        setPendingOfflineFlag(false);
        return true;
      }

      const payloadJson = JSON.stringify(payload);
      const maxPayloadBytes = currentStatus.provider === 'firebase' ? 940000 : 5_000_000;
      if (new TextEncoder().encode(payloadJson).length > maxPayloadBytes) {
        emitStatus({
          errorMessage: 'حجم داده‌های فضای کاری از سقف مجاز همگام‌سازی ابری فراتر رفته است.',
        });
        return false;
      }

      const opId = generateOperationId('sync');
      const actor = getActorMeta();
      const expectedRevision =
        expectedRevisionOverride !== undefined
          ? expectedRevisionOverride
          : Math.max(currentStatus.syncRevision, lastRemoteRevision);
      let committedRevision = expectedRevision + 1;

      emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

      try {
        if (currentStatus.provider === 'firebase') {
          await bounded(updateDoc(doc(db, 'workspaces', currentStatus.workspaceId), {
            lastUpdatedByUid: user.uid,
            lastUpdatedByName: actor.displayName,
            lastOperationId: opId,
            payloadJson,
            syncRevision: committedRevision,
            updatedAt: serverTimestamp(),
          }));
        } else {
          const client = await requireSupabaseClient();
          const { data: casRes, error: rpcErr } = await bounded(client.rpc('martia_sync_workspace_payload_cas', {
            p_workspace_id: currentStatus.workspaceId,
            p_expected_revision: expectedRevision,
            p_payload_json: payloadJson,
            p_last_updated_by_name: actor.displayName,
            p_op_id: opId,
          }));
          throwIfSupabaseError(rpcErr);

          if (casRes && casRes.conflict === true) {
            const remoteRev = Number(casRes.sync_revision || expectedRevision);
            const remoteUpdatedBy = String(casRes.last_updated_by_name || 'عضو فضای کاری');
            const parsedRemote = JSON.parse(String(casRes.payload_json || '{}'));
            lastRemoteRevision = Math.max(lastRemoteRevision, remoteRev);
            await handleIncomingRemoteSnapshot({
              workspaceId: currentStatus.workspaceId,
              provider: 'supabase',
              remotePayload: parsedRemote,
              remoteRevision: remoteRev,
              remoteUpdatedByName: remoteUpdatedBy,
              isInitialConnect: true,
            });
            return false;
          }
          if (casRes && typeof casRes.sync_revision === 'number') {
            committedRevision = casRes.sync_revision;
          }
        }

        if(currentStatus.workspaceId!==target || currentStatus.connectionMode!=='cloud' || currentStatus.provider!==provider || getActiveCloudUser()?.uid!==user.uid) return false;
        lastPushedHash = payloadHash;
        lastAppliedRemoteHash = payloadHash;
        lastRemoteRevision = committedRevision;
        safeSetItem(revisionKey(), String(committedRevision));
        clearScheduledPushRetry();
        setPendingOfflineFlag(pushQueuedAfterInFlight);
        if(provider==='firebase') void this.appendAuditLog('data_synced',actionNote || 'همگام‌سازی خودکار',opId);

        emitStatus({
          isConnected: true,
          isSyncing: false,
          syncRevision: committedRevision,
          lastUpdatedByName: actor.displayName,
          lastSyncedAt: new Date().toISOString(),
          pendingSyncConflict: null,
          errorMessage: null,
          technicalErrorDetail: null,
        });
        return true;
      } catch (err) {
        if(currentStatus.workspaceId!==target || currentStatus.provider!==provider || getActiveCloudUser()?.uid!==user.uid) return false;
        setPendingOfflineFlag(true);
        const parsed = parseSyncError(err);
        emitStatus({
          isSyncing: false,
          errorMessage: parsed.userMessage,
          technicalErrorDetail: parsed.technicalDetail,
        });
        schedulePushRetryIfEligible();
        return false;
      }
    };

    const activePromise = runPush().catch(error=>{
      emitStatus({isSyncing:false,errorMessage:parseSyncError(error).userMessage});
      return false;
    }).finally(() => {
      if (pushInFlightPromise === activePromise) {
        pushInFlightPromise = null;
      }
      if (pushQueuedAfterInFlight) {
        pushQueuedAfterInFlight = false;
        if (currentStatus.autoSyncEnabled &&
          currentStatus.connectionMode === 'cloud' &&
          currentStatus.membershipStatus === 'active' &&
          currentStatus.isNetworkOnline &&
          !currentStatus.pendingSyncConflict
        ) {
          void this.pushToCloudNow();
        }
      }
    });
    pushInFlightPromise = activePromise;
    return activePromise;
  },

  async syncNow(): Promise<boolean> {
    if(currentStatus.pendingSyncConflict || currentStatus.isSyncing || currentStatus.connectionMode!=='cloud') return false;
    const dirty=currentStatus.hasPendingOfflineChanges;
    if(!await this.pullFromCloudNow() || currentStatus.pendingSyncConflict) return false;
    if(dirty && currentStatus.hasPendingOfflineChanges && !this.isReadOnlyObserver()) return this.pushToCloudNow(undefined,'همگام‌سازی دستی');
    return currentStatus.isConnected;
  },

  async pullFromCloudNow(): Promise<boolean> {
    if (currentStatus.connectionMode !== 'cloud' || !currentStatus.isNetworkOnline || currentStatus.pendingSyncConflict) return false;
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return false;

    emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

    try {
      if (currentStatus.provider === 'firebase') {
        const wsSnap = await bounded(getDocFromServer(doc(db, 'workspaces', wsId)));
        if (!wsSnap.exists()) {
          emitStatus({ isSyncing: false, errorMessage: 'فضای کاری روی سرور یافت نشد.' });
          return false;
        }
        const data = wsSnap.data() as any;
        if (data.isClosed) throw new Error('فضای کاری توسط مالک بسته شده است.');
        const parsed = JSON.parse(String(data.payloadJson || '{}'));
        await handleIncomingRemoteSnapshot({
          workspaceId: wsId,
          provider: 'firebase',
          remotePayload: parsed,
          remoteRevision: Number(data.syncRevision || 1),
          remoteUpdatedByName: String(data.lastUpdatedByName || 'عضو فضای کاری'),
          isInitialConnect: true,
        });
      } else {
        await bounded(pollSupabaseWorkspaceOnce(wsId, true));
      }
      return currentStatus.isConnected && !currentStatus.errorMessage;
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return false;
    }
  },

  async resolveConflictWithAction(
    action: 'smart_merge' | 'use_cloud' | 'use_local' | 'cancel',
    perRecordChoices?: Record<string, 'local' | 'remote'>
  ): Promise<boolean> {
    const conflict = currentStatus.pendingSyncConflict;
    if (!conflict) return false;

    if (action === 'cancel') {
      emitStatus({ pendingSyncConflict: null, isSyncing: false });
      return true;
    }

    if (action === 'use_cloud') {
      if (!remoteApplyHandler) return false;
      isApplyingRemote = true;
      try {
        await remoteApplyHandler(conflict.remotePayload);
        receivePerformances(conflict.remotePayload);
        const h = computePayloadHash(conflict.remotePayload);
        lastAppliedRemoteHash = h;
        lastPushedHash = h;
        lastRemoteRevision = conflict.remoteRevision;
        safeSetItem(revisionKey(), String(lastRemoteRevision));
        setPendingOfflineFlag(false);
        emitStatus({
          pendingSyncConflict: null,
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          errorMessage: null,
          technicalErrorDetail: null,
        });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
        }
        return true;
      } finally {
        isApplyingRemote = false;
      }
    }

    if (action === 'use_local') {
      if (this.isReadOnlyObserver()) {
        emitStatus({
          errorMessage: 'سطح دسترسی شما مجاز به جایگزینی داده‌های فضای کاری نیست.',
        });
        return false;
      }
      return await this.pushToCloudNow(
        conflict.localPayload,
        'حل تعارض همگام‌سازی: جایگزینی فضای ابری با نسخه محلی',
        conflict.remoteRevision
      );
    }

    const { mergedPayload, stats } = smartMergeBackupPayloads(
      conflict.localPayload,
      conflict.remotePayload,
      perRecordChoices
    );
    if (remoteApplyHandler) {
      isApplyingRemote = true;
      try {
        await remoteApplyHandler(mergedPayload);
        receivePerformances({...mergedPayload, studentPerformanceIds: performanceEvents(
          mergedPayload.performance_logs, readIds(performanceKey()), conflict.remotePayload.studentPerformanceIds)});
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
        }
      } finally {
        isApplyingRemote = false;
      }
    }

    if (this.isReadOnlyObserver()) {
      const h = computePayloadHash(mergedPayload);
      lastAppliedRemoteHash = h;
      emitStatus({
        pendingSyncConflict: null,
        isSyncing: false,
        lastSyncedAt: new Date().toISOString(),
      });
      return true;
    }

    return await this.pushToCloudNow(
      mergedPayload,
      `ادغام هوشمند بدون تکرار (${stats.totalPlans} برنامه، ${stats.honoredDeletionsCount} حذف اعمال‌شده، ${stats.conflictsResolvedManually} انتخاب دستی)`,
      conflict.remoteRevision
    );
  },

  async signInSuperAdminWithGoogle(): Promise<{ success: boolean; email?: string; error?: string }> {
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const res = await signInWithPopup(auth, provider);
      const fbUser = res.user;
      if (!isVerifiedFirebaseSuperAdmin(fbUser.email, fbUser.emailVerified)) {
        try {
          await firebaseSignOut(auth);
        } catch {}
        setFirebaseSuperAdminVerified(false);
        return {
          success: false,
          error: 'این حساب گوگل مجوز ورود به‌عنوان مدیر کل نرم‌افزار را ندارد.',
        };
      }
      setFirebaseSuperAdminVerified(true);
      emitStatus({
        cloudUser: mapFirebaseUserToCloudUser(fbUser),
        memberRole: 'super_admin',
        errorMessage: null,
        technicalErrorDetail: null,
      });
      return { success: true, email: fbUser.email || undefined };
    } catch (err) {
      const parsed = parseSyncError(err);
      return { success: false, error: parsed.userMessage };
    }
  },

  /**
   * Non-destructive Super Admin workspace inspector:
   * Enters a student's cloud workspace by workspace code (MARTIA-...) or invite code (MP-...)
   * in read-only inspection mode WITHOUT creating a member doc, WITHOUT changing ownerId,
   * and WITHOUT altering the student's role or data.
   */
  async inspectWorkspaceAsSuperAdmin(codeInput: string): Promise<{
    success: boolean;
    workspaceId?: string;
    workspaceName?: string;
    error?: string;
  }> {
    const isSuperAdminActive =
      currentStatus.permissions.isSuperAdmin ||
      loadUserAccount()?.userType === 'super_admin' ||
      hasVerifiedSuperAdminSession();
    if (!isSuperAdminActive) {
      return {
        success: false,
        error: 'این قابلیت فقط برای مدیر کل نرم‌افزار در دسترس است.',
      };
    }

    const code = normalizeInviteCodeInput(codeInput);
    if (code.length < 6) {
      return {
        success: false,
        error: 'لطفاً کد فضای کاری (MARTIA-...) یا کد دعوت دانش‌آموز (MP-...) را به‌طور کامل وارد کنید.',
      };
    }

    if (currentStatus.provider !== 'firebase') {
      return {
        success: false,
        error: 'بررسی فضای کاری دانش‌آموزان در حالت Firebase ابری پشتیبانی می‌شود.',
      };
    }

    const fbUser = auth.currentUser;
    if (!fbUser || !isVerifiedFirebaseSuperAdmin(fbUser.email, fbUser.emailVerified)) {
      return {
        success: false,
        error: 'برای بررسی فضای کاری ابری دانش‌آموزان، ابتدا با حساب گوگل مدیر کل نرم‌افزار احراز هویت شوید.',
      };
    }

    emitStatus({ isSyncing: true, errorMessage: null, technicalErrorDetail: null });

    try {
      let targetWsId = code;
      if (code.startsWith('MP-')) {
        const invSnap = await getDoc(doc(db, 'workspaceInvites', code));
        if (!invSnap.exists()) {
          emitStatus({ isSyncing: false });
          return { success: false, error: 'کد دعوت واردشده در سرور یافت نشد.' };
        }
        targetWsId = String(invSnap.data()?.workspaceId || '').trim();
        if (!targetWsId) {
          emitStatus({ isSyncing: false });
          return { success: false, error: 'شناسه فضای کاری متناظر با این کد دعوت نامعتبر است.' };
        }
      }

      const wsRef = doc(db, 'workspaces', targetWsId);
      const wsSnap = await getDoc(wsRef);
      if (!wsSnap.exists()) {
        emitStatus({ isSyncing: false });
        return { success: false, error: 'فضای کاری با این کد یافت نشد.' };
      }

      const wsData = wsSnap.data() as any;
      const wsName = String(wsData.workspaceName || targetWsId);
      const wsOwnerId = String(wsData.ownerId || '');
      const rawPayload = typeof wsData.payloadJson === 'string' ? JSON.parse(wsData.payloadJson) : null;

      // Save Super Admin's own local snapshot once before entering inspection
      if (!currentStatus.isSuperAdminInspecting) {
        if (localExportHandler) {
          superAdminSavedLocalPayload = await localExportHandler();
        }
        superAdminSavedPrevWorkspace = {
          workspaceId: currentStatus.workspaceId,
          workspaceName: currentStatus.workspaceName,
          workspaceDescription: currentStatus.workspaceDescription,
          members: currentStatus.members,
        };
      }

      if (superAdminInspectUnsub) {
        try {
          superAdminInspectUnsub();
        } catch {}
        superAdminInspectUnsub = null;
      }

      // Read members non-destructively (read-only)
      let inspectedMembers: WorkspaceMemberRecord[] = [];
      try {
        const memSnap = await getDocs(collection(db, 'workspaces', targetWsId, 'members'));
        inspectedMembers = memSnap.docs.map((d) => {
          const m = d.data() as any;
          return {
            uid: d.id,
            workspaceId: targetWsId,
            fullName: String(m.fullName || m.displayName || 'کاربر'),
            username: String(m.username || ''),
            displayName: String(m.displayName || m.fullName || 'کاربر'),
            role: m.role || 'student',
            educationalRole: m.educationalRole || m.role || 'student',
            status: m.status === 'disabled' ? 'disabled' : 'active',
            isOwner: Boolean(m.isOwner),
            canEditPlans: Boolean(m.canEditPlans),
            joinedViaInviteCode: String(m.joinedViaInviteCode || ''),
            joinedAt: toIsoString(m.joinedAt),
            updatedAt: toIsoString(m.updatedAt),
          };
        });
      } catch {
        inspectedMembers = [];
      }

      // Apply student's payload into local read-only view
      if (rawPayload && remoteApplyHandler) {
        isApplyingRemote = true;
        try {
          await remoteApplyHandler(rawPayload);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
          }
        } finally {
          isApplyingRemote = false;
        }
      }

      emitStatus({
        isSuperAdminInspecting: true,
        inspectingWorkspaceId: targetWsId,
        inspectingWorkspaceName: wsName,
        inspectingOwnerId: wsOwnerId,
        members: inspectedMembers,
        memberRole: 'super_admin',
        isSyncing: false,
        errorMessage: null,
        technicalErrorDetail: null,
      });

      // Live read-only listener for the inspected workspace
      superAdminInspectUnsub = onSnapshot(wsRef, async (liveSnap) => {
        if (!currentStatus.isSuperAdminInspecting || currentStatus.inspectingWorkspaceId !== targetWsId) return;
        if (!liveSnap.exists()) return;
        const liveData = liveSnap.data() as any;
        try {
          const parsed = typeof liveData.payloadJson === 'string' ? JSON.parse(liveData.payloadJson) : null;
          if (parsed && remoteApplyHandler) {
            isApplyingRemote = true;
            try {
              await remoteApplyHandler(parsed);
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
              }
            } finally {
              isApplyingRemote = false;
            }
          }
        } catch {
          // ignore malformed live payload during inspection
        }
      });

      return { success: true, workspaceId: targetWsId, workspaceName: wsName };
    } catch (err) {
      const parsed = parseSyncError(err);
      emitStatus({
        isSyncing: false,
        errorMessage: parsed.userMessage,
        technicalErrorDetail: parsed.technicalDetail,
      });
      return { success: false, error: parsed.userMessage };
    }
  },

  async exitSuperAdminInspection(): Promise<boolean> {
    if (superAdminInspectUnsub) {
      try {
        superAdminInspectUnsub();
      } catch {}
      superAdminInspectUnsub = null;
    }

    const savedPayload = superAdminSavedLocalPayload;
    const savedPrev = superAdminSavedPrevWorkspace;
    superAdminSavedLocalPayload = null;
    superAdminSavedPrevWorkspace = null;

    if (savedPayload && remoteApplyHandler) {
      isApplyingRemote = true;
      try {
        await remoteApplyHandler(savedPayload);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
        }
      } finally {
        isApplyingRemote = false;
      }
    }

    emitStatus({
      isSuperAdminInspecting: false,
      inspectingWorkspaceId: '',
      inspectingWorkspaceName: '',
      inspectingOwnerId: '',
      members: savedPrev?.members || [],
      memberRole: getAccountBaseRole(),
      isSyncing: false,
      errorMessage: null,
      technicalErrorDetail: null,
    });

    return true;
  },

  async registerNotifications(token:string,binding:string) {
    const {provider,workspaceId,memberRole,cloudUser}=currentStatus;
    if(!workspaceId||!cloudUser||!['parent','counselor'].includes(memberRole))return false;
    const project=projectKey().replace(/\/$/,'');
    if(project!==(provider==='supabase'?'https://lizwseidppdewdgoagxb.supabase.co':'seventh-pad-7q7xb/martiaplanner-cloud-db'))return false;
    const jwt=provider==='firebase'?await auth.currentUser?.getIdToken():
      (await (await requireSupabaseClient()).auth.getSession()).data.session?.access_token;
    if(!jwt||currentStatus.cloudUser?.uid!==cloudUser.uid||currentStatus.workspaceId!==workspaceId||currentStatus.provider!==provider)return false;
    const res=await bounded(fetch('https://us-central1-seventh-pad-7q7xb.cloudfunctions.net/registerParent',{
      method:'POST',headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
      body:JSON.stringify({provider,workspaceId,token,binding,project})
    }));
    return res.ok;
  },
  notifiesMember(uid:string){
    return (readIds(preferenceKey())||[]).includes(uid);
  },
  setNotifyMember(uid:string, enabled:boolean) {
    if(currentStatus.memberRole!=='student'||getAccountBaseRole()!=='student'||currentStatus.isSuperAdminInspecting||
       !currentStatus.cloudUser||currentStatus.membershipStatus!=='active'||
       !currentStatus.members.some(m=>m.uid===uid && m.status==='active' && ['parent','counselor'].includes(m.role))) return false;
    const selected=new Set(readIds(preferenceKey())||[]);
    if(enabled) selected.add(uid);
    else {
      selected.delete(uid);
      const previous=savedAudience();
      for(const id of Object.keys(previous)){
        if(Array.isArray(previous[id])) previous[id]=previous[id].filter(x=>x!==uid);
      }
      safeSetItem(audienceKey(),JSON.stringify(previous));
    }
    return safeSetItem(preferenceKey(),JSON.stringify([...selected]));
  },
  recordPerformance(log: {id:string; logged_at?:string; updated_at?:string} | null) {
    const id = newPerformanceId(log);
    if (!id || currentStatus.connectionMode !== 'cloud' || !currentStatus.workspaceId ||
        currentStatus.isSuperAdminInspecting || getAccountBaseRole() !== 'student' ||
        currentStatus.memberRole !== 'student') return;
    const recipients=readIds(preferenceKey())||[];
    if(!recipients.length)return;
    const key = performanceKey();
    const audience=savedAudience();
    if((readIds(key)||[]).includes(id))return;
    safeSetItem(audienceKey(), JSON.stringify(Object.fromEntries([...Object.entries(audience),[id,recipients]].slice(-256))));
    safeSetItem(key, JSON.stringify([...new Set([...(readIds(key) || []), id])].slice(-256)));
  },

  notifyLocalMutation() {
    if (isApplyingRemote) return;
    if (currentStatus.isSuperAdminInspecting) return;
    if (currentStatus.connectionMode !== 'cloud') return;
    if (!currentStatus.workspaceId) return;
    if (currentStatus.membershipStatus !== 'active') {
      if (currentStatus.membershipStatus === 'none' && getAccountBaseRole() === 'student' && safeGetItem(revisionKey())) setPendingOfflineFlag(true);
      return;
    }
    if (this.isReadOnlyObserver() || !currentStatus.permissions.canSyncWithCloud) return;

    if (!currentStatus.isNetworkOnline) {
      setPendingOfflineFlag(true);
      return;
    }

    if (pushInFlightPromise) {
      pushQueuedAfterInFlight = true;
      setPendingOfflineFlag(true);
      return;
    }
    if (!currentStatus.autoSyncEnabled || currentStatus.pendingSyncConflict) {
      setPendingOfflineFlag(true);
      return;
    }

    setPendingOfflineFlag(true);
    if (pendingPushTimer !== null) {
      window.clearTimeout(pendingPushTimer);
    }
    pendingPushTimer = window.setTimeout(() => {
      pendingPushTimer = null;
      void this.pushToCloudNow();
    }, 180);
  },
};

subscribeSuperAdminAuth(() => {
  firebaseCloudSync.syncRoleFromLocalAccount();
});
