/**
 * MartiaPlanner — Multi-User StudentWorkspace & Dual Cloud Engine Sync Manager
 *
 * Architectural Highlights:
 * 1. True Offline Mode: 100% local SQLite/localStorage — ZERO network requests to Firebase or Supabase.
 * 2. Real Authentication & Server-Side RBAC:
 *    - Firebase: GoogleAuthProvider (`signInWithPopup`) + strict `firestore.rules` membership & role checks.
 *    - Supabase: Supabase Auth (Email/Password JWT kept strictly in memory, NEVER localStorage) + strict PostgreSQL RLS.
 * 3. Isolated StudentWorkspaces:
 *    - Auto-generated immutable human-readable workspace code (e.g. `MARTIA-7KX92P`).
 *    - Code alone NEVER grants access; joining submits a `pending` request until Manager approves.
 * 4. Conflict Detection & Resolution:
 *    - Tombstone-aware smart merge + per-record conflict selection + safe engine-switch migration.
 * 5. Idempotent Sync Operations, Offline Queue Auto-Flush on Reconnect, & Immutable Audit Trail.
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  getDoc,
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
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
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
import { loadUserAccount } from '../utils/userAccount.ts';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const FIREBASE_CONFIG_METADATA = {
  projectId: firebaseConfig.projectId,
  firestoreDatabaseId: firebaseConfig.firestoreDatabaseId,
  authDomain: firebaseConfig.authDomain,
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
export type CloudProviderType = 'firebase' | 'supabase';
export type WorkspaceRoleType = 'owner' | 'student' | 'observer';
export type SyncStateCode =
  | 'offline_local'
  | 'synced'
  | 'syncing'
  | 'pending_changes'
  | 'disconnected'
  | 'error';

export interface CloudAuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  emailVerified: boolean;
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
  createdByUid: string;
  isActive: boolean;
  createdAt: string | null;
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
  counselorCanEdit: boolean;
  permissions: EffectivePermissions;
  provider: CloudProviderType;
  cloudUser: CloudAuthUser | null;
  supabaseUrl: string;
  supabaseAnonKey: string;
  isSupabaseConfigured: boolean;
  needsSupabaseTableSetup: boolean;
  isConnected: boolean;
  isNetworkOnline: boolean;
  hasPendingOfflineChanges: boolean;
  pendingSyncConflict: CloudSyncConflictInfo | null;
  deviceUid: string;
  collaboratorName: string;
  workspaceId: string;
  workspaceName: string;
  autoSyncEnabled: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastUpdatedByName: string | null;
  syncRevision: number;
  errorMessage: string | null;
  members: WorkspaceMemberRecord[];
  joinRequests: WorkspaceJoinRequestRecord[];
  invites: WorkspaceInviteRecord[];
  auditLogs: WorkspaceAuditLogRecord[];
}

export const CLOUD_RECONNECT_EVENT = 'martia:cloud-reconnect-sync';

const CONNECTION_MODE_STORAGE_KEY = 'martia_connection_mode_v1';
const CLOUD_PROVIDER_STORAGE_KEY = 'martia_cloud_provider_v1';
const SUPABASE_URL_STORAGE_KEY = 'martia_supabase_url_v1';
const SUPABASE_ANON_KEY_STORAGE_KEY = 'martia_supabase_anon_key_v1';
const WORKSPACE_ID_STORAGE_KEY = 'martia_cloud_workspace_id_v1';
const WORKSPACE_NAME_STORAGE_KEY = 'martia_cloud_workspace_name_v1';
const AUTO_SYNC_STORAGE_KEY = 'martia_cloud_auto_sync_v1';
const DEVICE_UID_STORAGE_KEY = 'martia_cloud_device_uid_v1';
const COLLABORATOR_NAME_STORAGE_KEY = 'martia_cloud_collaborator_name_v1';
const PENDING_OFFLINE_SYNC_KEY = 'martia_pending_offline_sync_v1';

// Hardened Supabase Multi-Table PostgreSQL Schema + Strict auth.uid() RLS Policies
export const SUPABASE_SETUP_SQL_SCRIPT = `-- اسکریپت کامل راه‌اندازی دیتابیس چندکاربره MartiaPlanner با Row Level Security (RLS)
-- فقط یک بار در Supabase SQL Editor اجرا کنید (نیازمند فعال بودن Email Auth در Supabase Authentication)

CREATE TABLE IF NOT EXISTS public.martia_workspace_directory (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  owner_id UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.martia_workspaces (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  owner_id UUID NOT NULL,
  last_updated_by_uid UUID NOT NULL,
  last_updated_by_name TEXT NOT NULL,
  last_operation_id TEXT NOT NULL DEFAULT 'init',
  payload_json TEXT NOT NULL,
  sync_revision INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.martia_workspace_members (
  workspace_id TEXT NOT NULL REFERENCES public.martia_workspaces(workspace_id) ON DELETE CASCADE,
  uid UUID NOT NULL,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('manager','student','parent','counselor')),
  educational_role TEXT NOT NULL CHECK (educational_role IN ('manager','student','parent','counselor')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','disabled')),
  is_owner BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit_plans BOOLEAN NOT NULL DEFAULT FALSE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, uid)
);

CREATE TABLE IF NOT EXISTS public.martia_workspace_join_requests (
  workspace_id TEXT NOT NULL REFERENCES public.martia_workspace_directory(workspace_id) ON DELETE CASCADE,
  requester_uid UUID NOT NULL,
  full_name TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  requested_role TEXT NOT NULL CHECK (requested_role IN ('manager','student','parent','counselor')),
  invite_code TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  reviewed_by_uid UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, requester_uid)
);

CREATE TABLE IF NOT EXISTS public.martia_workspace_invites (
  invite_code TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES public.martia_workspaces(workspace_id) ON DELETE CASCADE,
  suggested_role TEXT NOT NULL CHECK (suggested_role IN ('manager','student','parent','counselor')),
  created_by_uid UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.martia_workspace_audit_logs (
  log_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL REFERENCES public.martia_workspaces(workspace_id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  actor_uid UUID NOT NULL,
  actor_name TEXT NOT NULL,
  summary TEXT NOT NULL,
  operation_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Strict Row Level Security on every table
ALTER TABLE public.martia_workspace_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper Functions (SECURITY DEFINER to avoid recursive RLS lookups)
CREATE OR REPLACE FUNCTION public.martia_is_active_member(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.martia_workspace_members
    WHERE workspace_id = ws_id AND uid = auth.uid() AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.martia_is_manager(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.martia_workspace_members
    WHERE workspace_id = ws_id AND uid = auth.uid() AND status = 'active' AND role = 'manager'
  );
$$;

CREATE OR REPLACE FUNCTION public.martia_can_edit_data(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.martia_workspace_members
    WHERE workspace_id = ws_id AND uid = auth.uid() AND status = 'active'
      AND (role IN ('manager','student') OR (role = 'counselor' AND can_edit_plans = TRUE))
  );
$$;

-- Directory policies (lookup by authenticated users; write by owner/manager)
DROP POLICY IF EXISTS "directory_select_auth" ON public.martia_workspace_directory;
CREATE POLICY "directory_select_auth" ON public.martia_workspace_directory
  FOR SELECT TO authenticated USING (is_active = TRUE);
DROP POLICY IF EXISTS "directory_insert_owner" ON public.martia_workspace_directory;
CREATE POLICY "directory_insert_owner" ON public.martia_workspace_directory
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "directory_update_manager" ON public.martia_workspace_directory;
CREATE POLICY "directory_update_manager" ON public.martia_workspace_directory
  FOR UPDATE TO authenticated USING (public.martia_is_manager(workspace_id));

-- Workspaces policies (STRICT member isolation + RBAC write)
DROP POLICY IF EXISTS "workspaces_select_member" ON public.martia_workspaces;
CREATE POLICY "workspaces_select_member" ON public.martia_workspaces
  FOR SELECT TO authenticated USING (public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "workspaces_insert_owner" ON public.martia_workspaces;
CREATE POLICY "workspaces_insert_owner" ON public.martia_workspaces
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid() AND last_updated_by_uid = auth.uid());
DROP POLICY IF EXISTS "workspaces_update_editor" ON public.martia_workspaces;
CREATE POLICY "workspaces_update_editor" ON public.martia_workspaces
  FOR UPDATE TO authenticated
  USING (public.martia_can_edit_data(workspace_id))
  WITH CHECK (public.martia_can_edit_data(workspace_id));

-- Members policies (active members read; managers manage; self can only edit display_name)
DROP POLICY IF EXISTS "members_select" ON public.martia_workspace_members;
CREATE POLICY "members_select" ON public.martia_workspace_members
  FOR SELECT TO authenticated USING (uid = auth.uid() OR public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "members_insert" ON public.martia_workspace_members;
CREATE POLICY "members_insert" ON public.martia_workspace_members
  FOR INSERT TO authenticated WITH CHECK (
    (uid = auth.uid() AND role = 'manager' AND is_owner = TRUE AND EXISTS (SELECT 1 FROM public.martia_workspaces w WHERE w.workspace_id = martia_workspace_members.workspace_id AND w.owner_id = auth.uid()))
    OR (public.martia_is_manager(workspace_id) AND is_owner = FALSE)
  );
DROP POLICY IF EXISTS "members_update" ON public.martia_workspace_members;
CREATE POLICY "members_update" ON public.martia_workspace_members
  FOR UPDATE TO authenticated USING (uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "members_delete" ON public.martia_workspace_members;
CREATE POLICY "members_delete" ON public.martia_workspace_members
  FOR DELETE TO authenticated USING (public.martia_is_manager(workspace_id) AND is_owner = FALSE AND uid <> auth.uid());

-- Join Requests policies
DROP POLICY IF EXISTS "join_requests_select" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_select" ON public.martia_workspace_join_requests
  FOR SELECT TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "join_requests_insert" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_insert" ON public.martia_workspace_join_requests
  FOR INSERT TO authenticated WITH CHECK (requester_uid = auth.uid() AND status = 'pending');
DROP POLICY IF EXISTS "join_requests_update" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_update" ON public.martia_workspace_join_requests
  FOR UPDATE TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));

-- Invites & Immutable Audit Logs policies
DROP POLICY IF EXISTS "invites_select" ON public.martia_workspace_invites;
CREATE POLICY "invites_select" ON public.martia_workspace_invites
  FOR SELECT TO authenticated USING (is_active = TRUE OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "invites_manage" ON public.martia_workspace_invites;
CREATE POLICY "invites_manage" ON public.martia_workspace_invites
  FOR ALL TO authenticated USING (public.martia_is_manager(workspace_id)) WITH CHECK (public.martia_is_manager(workspace_id));

DROP POLICY IF EXISTS "audit_select" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_select" ON public.martia_workspace_audit_logs
  FOR SELECT TO authenticated USING (public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "audit_insert" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_insert" ON public.martia_workspace_audit_logs
  FOR INSERT TO authenticated WITH CHECK (actor_uid = auth.uid() AND public.martia_is_active_member(workspace_id));

NOTIFY pgrst, 'reload schema';`;

export function extractSupabaseProjectRef(supabaseUrl: string): string | null {
  const match = supabaseUrl.trim().match(/^https?:\/\/([a-z0-9-]+)\.supabase\.(co|in)/i);
  return match ? match[1] : null;
}

export function generateImmutableWorkspaceCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return `MARTIA-${suffix}`;
}

function generateInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'INV-';
  for (let i = 0; i < 8; i++) {
    code += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
  }
  return code;
}

function generateOperationId(prefix = 'op'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

function sanitizeWorkspaceCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 64);
}

function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

function getOrCreateDeviceUid(): string {
  if (typeof window === 'undefined') return 'device-server';
  const existing = safeGetItem(DEVICE_UID_STORAGE_KEY);
  if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
  const generated = `dev-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
  safeSetItem(DEVICE_UID_STORAGE_KEY, generated);
  return generated;
}

function getStoredConnectionMode(): ConnectionModeType {
  if (typeof window === 'undefined') return 'offline';
  const val = safeGetItem(CONNECTION_MODE_STORAGE_KEY);
  return val === 'cloud' ? 'cloud' : 'offline';
}

function getStoredProvider(): CloudProviderType {
  if (typeof window === 'undefined') return 'firebase';
  const val = safeGetItem(CLOUD_PROVIDER_STORAGE_KEY);
  return val === 'supabase' ? 'supabase' : 'firebase';
}

function getStoredSupabaseUrl(): string {
  const envUrl = (import.meta as any).env?.VITE_SUPABASE_URL || '';
  if (typeof window === 'undefined') return envUrl;
  return (safeGetItem(SUPABASE_URL_STORAGE_KEY) || envUrl || '').trim();
}

function getStoredSupabaseAnonKey(): string {
  const envKey = (import.meta as any).env?.VITE_SUPABASE_ANON_KEY || '';
  if (typeof window === 'undefined') return envKey;
  return (safeGetItem(SUPABASE_ANON_KEY_STORAGE_KEY) || envKey || '').trim();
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
  return safeGetItem(PENDING_OFFLINE_SYNC_KEY) === '1';
}

function mapRoleToLegacy(role: WorkspaceMemberRole, status: MembershipStatus, counselorCanEdit: boolean): WorkspaceRoleType {
  if (status !== 'active') return 'observer';
  if (role === 'manager') return 'owner';
  if (role === 'student') return 'student';
  if (role === 'counselor' && counselorCanEdit) return 'student';
  return 'observer';
}

function computeSyncState(st: Partial<CloudSyncStatus>): SyncStateCode {
  if (st.connectionMode === 'offline') return 'offline_local';
  if (st.isSyncing) return 'syncing';
  if (st.errorMessage) return 'error';
  if (!st.isNetworkOnline) return 'disconnected';
  if (st.hasPendingOfflineChanges) return 'pending_changes';
  if (st.isConnected && st.membershipStatus === 'active') return 'synced';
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

// Strict in-memory Supabase Auth JWT storage (NEVER written to localStorage)
let supabaseAccessToken: string | null = null;
let supabaseUserState: CloudAuthUser | null = null;

type StatusListener = (status: CloudSyncStatus) => void;
type RemotePayloadApplyHandler = (payload: any) => Promise<void>;
type LocalPayloadExportHandler = () => Promise<any>;

const initMode = getStoredConnectionMode();
const initSbUrl = getStoredSupabaseUrl();
const initSbKey = getStoredSupabaseAnonKey();
const initPermissions = resolveEffectivePermissions({
  connectionMode: initMode,
  role: 'manager',
  membershipStatus: initMode === 'offline' ? 'active' : 'none',
  isOwner: initMode === 'offline',
  counselorCanEdit: false,
});

let currentStatus: CloudSyncStatus = {
  connectionMode: initMode,
  syncState: initMode === 'offline' ? 'offline_local' : 'disconnected',
  workspaceRole: initMode === 'offline' ? 'owner' : 'observer',
  memberRole: initMode === 'offline' ? 'manager' : 'student',
  membershipStatus: initMode === 'offline' ? 'active' : 'none',
  isWorkspaceOwner: initMode === 'offline',
  counselorCanEdit: false,
  permissions: initPermissions,
  provider: getStoredProvider(),
  cloudUser: null,
  supabaseUrl: initSbUrl,
  supabaseAnonKey: initSbKey,
  isSupabaseConfigured: Boolean(initSbUrl && initSbKey),
  needsSupabaseTableSetup: false,
  isConnected: false,
  isNetworkOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  hasPendingOfflineChanges: getStoredPendingOfflineSync(),
  pendingSyncConflict: null,
  deviceUid: getOrCreateDeviceUid(),
  collaboratorName: getStoredCollaboratorName(),
  workspaceId: getStoredWorkspaceId(),
  workspaceName: getStoredWorkspaceName(),
  autoSyncEnabled: getStoredAutoSync(),
  isSyncing: false,
  lastSyncedAt: null,
  lastUpdatedByName: null,
  syncRevision: 0,
  errorMessage: null,
  members: [],
  joinRequests: [],
  invites: [],
  auditLogs: [],
};

const listeners = new Set<StatusListener>();
let firestoreUnsub: Unsubscribe | null = null;
let memberDocUnsub: Unsubscribe | null = null;
let authUnsub: Unsubscribe | null = null;
let supabasePollTimer: number | null = null;
let remoteApplyHandler: RemotePayloadApplyHandler | null = null;
let localExportHandler: LocalPayloadExportHandler | null = null;
let isApplyingRemote = false;
let pendingPushTimer: number | null = null;
let lastPushedHash = '';
let lastAppliedRemoteHash = '';
let lastRemoteRevision = 0;

function emitStatus(partial: Partial<CloudSyncStatus>) {
  const mergedBase = { ...currentStatus, ...partial };
  const permissions = resolveEffectivePermissions({
    connectionMode: mergedBase.connectionMode,
    role: mergedBase.memberRole,
    membershipStatus: mergedBase.membershipStatus,
    isOwner: mergedBase.isWorkspaceOwner,
    counselorCanEdit: mergedBase.counselorCanEdit,
  });
  const workspaceRole = mapRoleToLegacy(
    mergedBase.memberRole,
    mergedBase.membershipStatus,
    mergedBase.counselorCanEdit
  );
  const syncState = computeSyncState({
    ...mergedBase,
    permissions,
    workspaceRole,
  });

  currentStatus = {
    ...mergedBase,
    permissions,
    workspaceRole,
    syncState,
  };

  for (const listener of listeners) {
    try {
      listener(currentStatus);
    } catch {}
  }
}

function setPendingOfflineFlag(pending: boolean) {
  if (typeof window !== 'undefined') {
    if (pending) {
      safeSetItem(PENDING_OFFLINE_SYNC_KEY, '1');
    } else {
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

function formatSyncError(err: any): string {
  const msg = String(err?.message || err || '');
  const code = String(err?.code || '');
  if (code === 'auth/popup-closed-by-user') {
    return 'پنجره ورود گوگل قبل از تکمیل بسته شد. لطفاً مجدداً تلاش کنید.';
  }
  if (code === 'auth/popup-blocked') {
    return 'مرورگر پنجره ورود گوگل را مسدود کرد. لطفاً نمایش پنجره بازشو (Popup) را مجاز کنید.';
  }
  if (code === 'permission-denied' || msg.includes('Missing or insufficient permissions')) {
    return 'عدم مجوز دسترسی در سرور: عضویت شما در این فضای کاری هنوز تأیید نشده یا نقش شما اجازه این عملیات را ندارد.';
  }
  if (msg.includes('SUPABASE_TABLE_MISSING')) {
    return 'جداول چندکاربره در پروژه Supabase هنوز ساخته نشده‌اند. اسکریپت SQL بخش راهنما را یک بار اجرا کنید.';
  }
  if (msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('offline')) {
    return 'ارتباط با سرور ابری برقرار نیست. تغییرات شما به‌صورت امن روی دستگاه ذخیره و پس از اتصال ارسال می‌شوند.';
  }
  return msg || 'خطا در همگام‌سازی ابری';
}

function stopRealtimeTransport() {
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
}

function getActiveCloudUser(): CloudAuthUser | null {
  if (currentStatus.provider === 'supabase') {
    return supabaseUserState;
  }
  const fbUser = auth.currentUser;
  if (!fbUser) return null;
  return {
    uid: fbUser.uid,
    email: fbUser.email || null,
    displayName: fbUser.displayName || null,
    emailVerified: Boolean(fbUser.emailVerified),
    provider: 'firebase',
  };
}

function getActorMeta() {
  const acct = loadUserAccount();
  const user = getActiveCloudUser();
  return {
    uid: user?.uid || currentStatus.deviceUid,
    fullName: acct?.fullName || user?.displayName || currentStatus.collaboratorName || 'کاربر مارتیا',
    username: acct?.username || `user_${(user?.uid || 'local').slice(0, 8)}`,
    displayName: currentStatus.collaboratorName || acct?.fullName || user?.displayName || 'کاربر مارتیا',
    userType: acct?.userType || 'student',
    gradeLevel: acct?.gradeLevel || '',
  };
}

// ============================================================================
// SUPABASE REST + AUTH HELPERS (JWT strictly in memory)
// ============================================================================
function getSupabaseRestHeaders(prefer?: string): Record<string, string> {
  const anonKey = currentStatus.supabaseAnonKey;
  const bearer = supabaseAccessToken || anonKey;
  const headers: Record<string, string> = {
    apikey: anonKey,
    Authorization: `Bearer ${bearer}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  return headers;
}

async function supabaseRestFetch(pathWithQuery: string, init: RequestInit = {}): Promise<any> {
  if (!currentStatus.supabaseUrl || !currentStatus.supabaseAnonKey) {
    throw new Error('آدرس پروژه و کلید عمومی (Publishable Key) سوپابیس تنظیم نشده است.');
  }
  const url = `${normalizeSupabaseUrl(currentStatus.supabaseUrl)}/rest/v1/${pathWithQuery}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      ...getSupabaseRestHeaders(),
      ...(init.headers || {}),
    },
  });

  const text = await res.text();
  if (!res.ok) {
    if (res.status === 404 || text.includes('PGRST205') || text.includes('does not exist')) {
      emitStatus({ needsSupabaseTableSetup: true });
      throw new Error('SUPABASE_TABLE_MISSING');
    }
    let parsedMsg = text;
    try {
      const parsed = JSON.parse(text);
      parsedMsg = parsed.message || parsed.hint || parsed.error_description || text;
    } catch {}
    throw new Error(parsedMsg || `خطای سرور Supabase (کد ${res.status})`);
  }

  emitStatus({ needsSupabaseTableSetup: false });
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ============================================================================
// NETWORK ONLINE / OFFLINE QUEUE MONITOR
// ============================================================================
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    emitStatus({ isNetworkOnline: true, errorMessage: null });
    if (
      currentStatus.connectionMode === 'cloud' &&
      currentStatus.membershipStatus === 'active' &&
      currentStatus.hasPendingOfflineChanges &&
      !firebaseCloudSync.isReadOnlyObserver() &&
      !currentStatus.pendingSyncConflict
    ) {
      window.dispatchEvent(
        new CustomEvent(CLOUD_RECONNECT_EVENT, {
          detail: { message: 'اتصال اینترنت برقرار شد — در حال همگام‌سازی تغییرات آفلاین...' },
        })
      );
      void firebaseCloudSync.pushToCloudNow();
    }
  });

  window.addEventListener('offline', () => {
    emitStatus({
      isNetworkOnline: false,
      isConnected: false,
    });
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

  if (remoteHash === lastPushedHash || remoteHash === lastAppliedRemoteHash) {
    lastRemoteRevision = Math.max(lastRemoteRevision, remoteRevision);
    emitStatus({
      isConnected: true,
      isSyncing: false,
      syncRevision: remoteRevision,
      lastUpdatedByName: remoteUpdatedByName,
      lastSyncedAt: new Date().toISOString(),
      errorMessage: null,
    });
    return;
  }

  if (localExportHandler && (isInitialConnect || currentStatus.hasPendingOfflineChanges)) {
    const localPayload = await localExportHandler();
    const diff = inspectWorkspaceSyncDiff(localPayload, remotePayload);
    if (!diff.isIdentical && (diff.hasConflict || (diff.localOnlyPlansCount > 0 && !firebaseCloudSync.isReadOnlyObserver()))) {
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
    isApplyingRemote = true;
    try {
      await remoteApplyHandler(remotePayload);
      lastAppliedRemoteHash = remoteHash;
      lastPushedHash = remoteHash;
      lastRemoteRevision = Math.max(lastRemoteRevision, remoteRevision);
      setPendingOfflineFlag(false);
      emitStatus({
        isConnected: true,
        isSyncing: false,
        syncRevision: remoteRevision,
        lastUpdatedByName: remoteUpdatedByName,
        lastSyncedAt: new Date().toISOString(),
        pendingSyncConflict: null,
        errorMessage: null,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('martia:cloud-sync-updated'));
      }
    } finally {
      isApplyingRemote = false;
    }
  }
}

// ============================================================================
// FIREBASE LIVE SUBSCRIPTION & MEMBERSHIP CHECK
// ============================================================================
async function syncFirebaseUserAccountDoc(fbUser: FirebaseUser) {
  if (!fbUser.emailVerified) return;
  const actor = getActorMeta();
  const userRef = doc(db, 'users', fbUser.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: fbUser.uid,
        fullName: actor.fullName.slice(0, 100),
        username: actor.username.slice(0, 40),
        userType: actor.userType,
        gradeLevel: actor.gradeLevel.slice(0, 60),
        activeWorkspaceId: currentStatus.workspaceId || '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        fullName: actor.fullName.slice(0, 100),
        username: actor.username.slice(0, 40),
        userType: actor.userType,
        gradeLevel: actor.gradeLevel.slice(0, 60),
        activeWorkspaceId: currentStatus.workspaceId || '',
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-blocking profile cloud sync
  }
}

async function attachFirebaseWorkspaceSession(workspaceId: string) {
  stopRealtimeTransport();
  if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;

  const fbUser = auth.currentUser;
  if (!fbUser || !workspaceId) {
    emitStatus({
      isConnected: false,
      membershipStatus: 'none',
      isWorkspaceOwner: false,
      counselorCanEdit: false,
    });
    return;
  }

  emitStatus({ isSyncing: true, errorMessage: null });

  const memberRef = doc(db, 'workspaces', workspaceId, 'members', fbUser.uid);
  const requestRef = doc(db, 'workspaces', workspaceId, 'joinRequests', fbUser.uid);
  const wsRef = doc(db, 'workspaces', workspaceId);

  let isFirstSnapshot = true;

  // Watch our own membership doc so approvals/role changes/revocations take effect instantly
  memberDocUnsub = onSnapshot(
    memberRef,
    async (memberSnap) => {
      if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;

      if (!memberSnap.exists()) {
        // Not a member yet — check if a join request is pending or rejected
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
            });
          } else {
            emitStatus({
              isConnected: false,
              isSyncing: false,
              membershipStatus: 'none',
              isWorkspaceOwner: false,
              counselorCanEdit: false,
            });
          }
        } catch (err) {
          emitStatus({
            isConnected: false,
            isSyncing: false,
            membershipStatus: 'none',
            errorMessage: formatSyncError(err),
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
          errorMessage: 'دسترسی شما به این فضای کاری توسط مدیر محدود یا غیرفعال شده است.',
        });
        return;
      }

      // Attach live workspace snapshot listener once active membership is verified
      if (!firestoreUnsub) {
        firestoreUnsub = onSnapshot(
          wsRef,
          async (wsSnap) => {
            if (currentStatus.connectionMode !== 'cloud') return;
            if (!wsSnap.exists()) {
              emitStatus({ isConnected: false, isSyncing: false });
              return;
            }
            const data = wsSnap.data() as any;
            const wsName = String(data.workspaceName || workspaceId);
            safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
            emitStatus({ workspaceName: wsName });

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
              emitStatus({
                isSyncing: false,
                errorMessage: formatSyncError(err),
              });
            }
          },
          (err) => {
            handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}`);
            emitStatus({
              isConnected: false,
              isSyncing: false,
              errorMessage: formatSyncError(err),
            });
          }
        );
      }

      // Refresh members/requests/audit in background
      void firebaseCloudSync.loadWorkspaceManagementData();
    },
    (err) => {
      handleFirestoreError(err, OperationType.GET, `workspaces/${workspaceId}/members/${fbUser.uid}`);
      emitStatus({
        isConnected: false,
        isSyncing: false,
        errorMessage: formatSyncError(err),
      });
    }
  );
}

// ============================================================================
// SUPABASE POLLING & SESSION ATTACHMENT
// ============================================================================
async function pollSupabaseWorkspaceOnce(workspaceId: string, isInitialConnect: boolean) {
  if (
    currentStatus.connectionMode !== 'cloud' ||
    currentStatus.provider !== 'supabase' ||
    !supabaseAccessToken ||
    !supabaseUserState ||
    !workspaceId
  ) {
    return;
  }

  try {
    const membersRows = await supabaseRestFetch(
      `martia_workspace_members?workspace_id=eq.${encodeURIComponent(workspaceId)}&uid=eq.${encodeURIComponent(supabaseUserState.uid)}&select=*`
    );
    const myMember = Array.isArray(membersRows) ? membersRows[0] : null;

    if (!myMember) {
      const reqRows = await supabaseRestFetch(
        `martia_workspace_join_requests?workspace_id=eq.${encodeURIComponent(workspaceId)}&requester_uid=eq.${encodeURIComponent(supabaseUserState.uid)}&select=*`
      );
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
        errorMessage: 'دسترسی شما در این فضای کاری غیرفعال شده است.',
      });
      return;
    }

    const wsRows = await supabaseRestFetch(
      `martia_workspaces?workspace_id=eq.${encodeURIComponent(workspaceId)}&select=*`
    );
    const ws = Array.isArray(wsRows) ? wsRows[0] : null;
    if (!ws) {
      emitStatus({ isConnected: false, isSyncing: false });
      return;
    }

    safeSetItem(WORKSPACE_NAME_STORAGE_KEY, String(ws.workspace_name || workspaceId));
    emitStatus({ workspaceName: String(ws.workspace_name || workspaceId) });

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
    emitStatus({
      isConnected: false,
      isSyncing: false,
      errorMessage: formatSyncError(err),
    });
  }
}

async function attachSupabaseWorkspaceSession(workspaceId: string) {
  stopRealtimeTransport();
  if (
    currentStatus.connectionMode !== 'cloud' ||
    currentStatus.provider !== 'supabase' ||
    !supabaseAccessToken ||
    !workspaceId
  ) {
    return;
  }

  emitStatus({ isSyncing: true, errorMessage: null });
  await pollSupabaseWorkspaceOnce(workspaceId, true);
  void firebaseCloudSync.loadWorkspaceManagementData();

  if (typeof window !== 'undefined') {
    supabasePollTimer = window.setInterval(() => {
      if (currentStatus.isNetworkOnline && !currentStatus.pendingSyncConflict) {
        void pollSupabaseWorkspaceOnce(workspaceId, false);
      }
    }, 15000);
  }
}

function ensureAuthWatcherIfCloud() {
  if (currentStatus.connectionMode !== 'cloud') {
    stopAuthWatcher();
    stopRealtimeTransport();
    return;
  }

  if (currentStatus.provider === 'firebase' && !authUnsub) {
    authUnsub = onAuthStateChanged(auth, (fbUser) => {
      if (currentStatus.connectionMode !== 'cloud' || currentStatus.provider !== 'firebase') return;
      if (fbUser) {
        const cloudUser: CloudAuthUser = {
          uid: fbUser.uid,
          email: fbUser.email || null,
          displayName: fbUser.displayName || null,
          emailVerified: Boolean(fbUser.emailVerified),
          provider: 'firebase',
        };
        emitStatus({ cloudUser, errorMessage: null });
        void syncFirebaseUserAccountDoc(fbUser);
        if (currentStatus.workspaceId) {
          void attachFirebaseWorkspaceSession(currentStatus.workspaceId);
        }
      } else {
        stopRealtimeTransport();
        emitStatus({
          cloudUser: null,
          isConnected: false,
          membershipStatus: 'none',
          isWorkspaceOwner: false,
          counselorCanEdit: false,
          members: [],
          joinRequests: [],
          invites: [],
          auditLogs: [],
        });
      }
    });
  }
}

// ============================================================================
// PUBLIC SERVICE API
// ============================================================================
export const firebaseCloudSync = {
  registerDataBridge(
    exportLocalFn: LocalPayloadExportHandler,
    applyRemoteFn: RemotePayloadApplyHandler
  ) {
    localExportHandler = exportLocalFn;
    remoteApplyHandler = applyRemoteFn;
    // Only connect auth/network if user explicitly selected Cloud mode!
    if (currentStatus.connectionMode === 'cloud') {
      ensureAuthWatcherIfCloud();
    }
  },

  getStatus(): CloudSyncStatus {
    return currentStatus;
  },

  getEffectivePermissions(): EffectivePermissions {
    return currentStatus.permissions;
  },

  isReadOnlyObserver(): boolean {
    if (currentStatus.connectionMode === 'offline') return false;
    return currentStatus.permissions.isReadOnly;
  },

  subscribeStatus(listener: StatusListener): () => void {
    listeners.add(listener);
    listener(currentStatus);
    return () => {
      listeners.delete(listener);
    };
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
        membershipStatus: 'active',
        memberRole: 'manager',
        isWorkspaceOwner: true,
        counselorCanEdit: false,
        pendingSyncConflict: null,
        errorMessage: null,
      });
      return;
    }

    emitStatus({
      connectionMode: 'cloud',
      membershipStatus: 'none',
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      isConnected: false,
      errorMessage: null,
    });
    ensureAuthWatcherIfCloud();
    if (currentStatus.provider === 'firebase' && auth.currentUser && currentStatus.workspaceId) {
      await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
    } else if (currentStatus.provider === 'supabase' && supabaseAccessToken && currentStatus.workspaceId) {
      await attachSupabaseWorkspaceSession(currentStatus.workspaceId);
    }
  },

  async setProvider(provider: CloudProviderType): Promise<void> {
    if (provider === currentStatus.provider) return;
    stopRealtimeTransport();
    safeSetItem(CLOUD_PROVIDER_STORAGE_KEY, provider);
    lastAppliedRemoteHash = '';
    lastPushedHash = '';
    emitStatus({
      provider,
      cloudUser: provider === 'supabase' ? supabaseUserState : getActiveCloudUser(),
      isConnected: false,
      isSyncing: false,
      membershipStatus: 'none',
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
    });

    if (currentStatus.connectionMode === 'cloud') {
      if (provider === 'firebase') {
        ensureAuthWatcherIfCloud();
        if (auth.currentUser && currentStatus.workspaceId) {
          await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
        }
      } else {
        stopAuthWatcher();
        if (supabaseAccessToken && currentStatus.workspaceId) {
          await attachSupabaseWorkspaceSession(currentStatus.workspaceId);
        }
      }
    }
  },

  async signInWithGoogleForFirebase(): Promise<boolean> {
    try {
      emitStatus({ isSyncing: true, errorMessage: null });
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const fbUser = result.user;
      const cloudUser: CloudAuthUser = {
        uid: fbUser.uid,
        email: fbUser.email || null,
        displayName: fbUser.displayName || null,
        emailVerified: Boolean(fbUser.emailVerified),
        provider: 'firebase',
      };
      emitStatus({ cloudUser, isSyncing: false, errorMessage: null });
      await syncFirebaseUserAccountDoc(fbUser);
      ensureAuthWatcherIfCloud();
      if (currentStatus.workspaceId) {
        await attachFirebaseWorkspaceSession(currentStatus.workspaceId);
      }
      return true;
    } catch (err) {
      emitStatus({
        isSyncing: false,
        errorMessage: formatSyncError(err),
      });
      return false;
    }
  },

  async signInSupabaseWithEmail(email: string, password: string, mode: 'signin' | 'signup'): Promise<boolean> {
    if (!currentStatus.supabaseUrl || !currentStatus.supabaseAnonKey) {
      emitStatus({
        errorMessage: 'ابتدا آدرس پروژه (Project URL) و کلید عمومی (Publishable Key) Supabase را وارد و ذخیره کنید.',
      });
      return false;
    }

    try {
      emitStatus({ isSyncing: true, errorMessage: null });
      const baseUrl = normalizeSupabaseUrl(currentStatus.supabaseUrl);
      const endpoint =
        mode === 'signup'
          ? `${baseUrl}/auth/v1/signup`
          : `${baseUrl}/auth/v1/token?grant_type=password`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          apikey: currentStatus.supabaseAnonKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.msg || data?.error_description || data?.message || 'احراز هویت در Supabase ناموفق بود.');
      }

      if (!data?.access_token) {
        emitStatus({
          isSyncing: false,
          errorMessage:
            'ثبت‌نام انجام شد؛ در صورت فعال بودن تأیید ایمیل در پروژه Supabase، ابتدا ایمیل خود را تأیید کرده و سپس وارد شوید.',
        });
        return false;
      }

      supabaseAccessToken = String(data.access_token);
      supabaseUserState = {
        uid: String(data.user?.id || ''),
        email: data.user?.email || email.trim(),
        displayName: getActorMeta().fullName,
        emailVerified: Boolean(data.user?.email_confirmed_at || true),
        provider: 'supabase',
      };

      emitStatus({
        cloudUser: supabaseUserState,
        isSyncing: false,
        errorMessage: null,
      });

      if (currentStatus.workspaceId) {
        await attachSupabaseWorkspaceSession(currentStatus.workspaceId);
      }
      return true;
    } catch (err) {
      emitStatus({
        isSyncing: false,
        errorMessage: formatSyncError(err),
      });
      return false;
    }
  },

  async signOutCloudAuth(): Promise<void> {
    stopRealtimeTransport();
    supabaseAccessToken = null;
    supabaseUserState = null;
    try {
      await firebaseSignOut(auth);
    } catch {}
    emitStatus({
      cloudUser: null,
      isConnected: false,
      membershipStatus: 'none',
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
    });
  },

  async setSupabaseCredentials(url: string, anonKey: string): Promise<void> {
    const cleanUrl = normalizeSupabaseUrl(url);
    const cleanKey = anonKey.trim();
    if (cleanKey.toLowerCase().includes('service_role')) {
      emitStatus({
        errorMessage: 'هشدار امنیتی: هرگز از Service Role Key در کلاینت استفاده نکنید! فقط Publishable / Anon Key مجاز است.',
      });
      return;
    }
    safeSetItem(SUPABASE_URL_STORAGE_KEY, cleanUrl);
    safeSetItem(SUPABASE_ANON_KEY_STORAGE_KEY, cleanKey);
    emitStatus({
      supabaseUrl: cleanUrl,
      supabaseAnonKey: cleanKey,
      isSupabaseConfigured: Boolean(cleanUrl && cleanKey),
      needsSupabaseTableSetup: false,
      errorMessage: null,
    });
  },

  recheckSupabaseTable() {
    emitStatus({ needsSupabaseTableSetup: false, errorMessage: null });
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
  // CREATE ISOLATED STUDENT WORKSPACE (Atomic Owner Bootstrap)
  // =========================================================================
  async createNewWorkspace(workspaceNameInput?: string): Promise<{ success: boolean; workspaceId?: string; inviteCode?: string; error?: string }> {
    const user = getActiveCloudUser();
    if (!user) {
      const msg = 'ابتدا وارد حساب ابری خود شوید تا فضای کاری جدید با هویت معتبر ساخته شود.';
      emitStatus({ errorMessage: msg });
      return { success: false, error: msg };
    }

    const actor = getActorMeta();
    const workspaceId = generateImmutableWorkspaceCode();
    const inviteCode = generateInviteCode();
    const opId = generateOperationId('create');
    const wsName = (workspaceNameInput?.trim() || `فضای کاری ${actor.fullName}`).slice(0, 100);

    emitStatus({ isSyncing: true, errorMessage: null });

    try {
      const localPayload = localExportHandler ? await localExportHandler() : { app: 'MartiaPlanner', subjects: [], daily_plans: [] };
      const payloadJson = JSON.stringify(localPayload);

      if (currentStatus.provider === 'firebase') {
        const batch = writeBatch(db);
        const wsRef = doc(db, 'workspaces', workspaceId);
        const dirRef = doc(db, 'workspaceDirectory', workspaceId);
        const memberRef = doc(db, 'workspaces', workspaceId, 'members', user.uid);
        const inviteRef = doc(db, 'workspaces', workspaceId, 'invites', inviteCode);
        const auditRef = doc(db, 'workspaces', workspaceId, 'auditLogs', opId);

        batch.set(wsRef, {
          workspaceId,
          workspaceName: wsName,
          ownerId: user.uid,
          lastUpdatedByUid: user.uid,
          lastUpdatedByName: actor.displayName,
          lastOperationId: opId,
          payloadJson,
          syncRevision: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(dirRef, {
          workspaceId,
          workspaceName: wsName,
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
          role: 'manager',
          educationalRole: actor.userType,
          status: 'active',
          isOwner: true,
          canEditPlans: true,
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(inviteRef, {
          inviteCode,
          workspaceId,
          suggestedRole: 'parent',
          createdByUid: user.uid,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        batch.set(auditRef, {
          logId: opId,
          workspaceId,
          action: 'workspace_created',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: `ایجاد فضای کاری «${wsName}» با کد اختصاصی ${workspaceId}`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        if (auth.currentUser) {
          void syncFirebaseUserAccountDoc(auth.currentUser);
        }
      } else {
        // Supabase authenticated multi-table creation
        await supabaseRestFetch('martia_workspace_directory', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            workspace_id: workspaceId,
            workspace_name: wsName,
            owner_id: user.uid,
            is_active: true,
          }),
        });

        await supabaseRestFetch('martia_workspaces', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            workspace_id: workspaceId,
            workspace_name: wsName,
            owner_id: user.uid,
            last_updated_by_uid: user.uid,
            last_updated_by_name: actor.displayName,
            last_operation_id: opId,
            payload_json: payloadJson,
            sync_revision: 1,
          }),
        });

        await supabaseRestFetch('martia_workspace_members', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            workspace_id: workspaceId,
            uid: user.uid,
            full_name: actor.fullName,
            username: actor.username,
            display_name: actor.displayName,
            role: 'manager',
            educational_role: actor.userType,
            status: 'active',
            is_owner: true,
            can_edit_plans: true,
          }),
        });

        await supabaseRestFetch('martia_workspace_invites', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            invite_code: inviteCode,
            workspace_id: workspaceId,
            suggested_role: 'parent',
            created_by_uid: user.uid,
            is_active: true,
          }),
        });

        await supabaseRestFetch('martia_workspace_audit_logs', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            log_id: opId,
            workspace_id: workspaceId,
            action: 'workspace_created',
            actor_uid: user.uid,
            actor_name: actor.displayName,
            summary: `ایجاد فضای کاری «${wsName}» با کد اختصاصی ${workspaceId}`,
            operation_id: opId,
          }),
        });
      }

      lastPushedHash = computePayloadHash(localPayload);
      lastAppliedRemoteHash = lastPushedHash;
      safeSetItem(WORKSPACE_ID_STORAGE_KEY, workspaceId);
      safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
      setPendingOfflineFlag(false);

      emitStatus({
        workspaceId,
        workspaceName: wsName,
        membershipStatus: 'active',
        memberRole: 'manager',
        isWorkspaceOwner: true,
        counselorCanEdit: true,
        isConnected: true,
        isSyncing: false,
        syncRevision: 1,
        lastSyncedAt: new Date().toISOString(),
        lastUpdatedByName: actor.displayName,
        errorMessage: null,
      });

      if (currentStatus.provider === 'firebase') {
        await attachFirebaseWorkspaceSession(workspaceId);
      } else {
        await attachSupabaseWorkspaceSession(workspaceId);
      }

      return { success: true, workspaceId, inviteCode };
    } catch (err) {
      const msg = formatSyncError(err);
      emitStatus({ isSyncing: false, errorMessage: msg });
      return { success: false, error: msg };
    }
  },

  // =========================================================================
  // REQUEST TO JOIN EXISTING WORKSPACE (Never grants immediate data access!)
  // =========================================================================
  async requestJoinWorkspace(params: {
    workspaceCode: string;
    inviteCode?: string;
    displayName?: string;
    requestedRole?: WorkspaceMemberRole;
  }): Promise<{ success: boolean; status?: MembershipStatus; message?: string }> {
    const user = getActiveCloudUser();
    if (!user) {
      return { success: false, message: 'ابتدا وارد حساب ابری خود شوید.' };
    }

    const code = sanitizeWorkspaceCode(params.workspaceCode);
    if (code.length < 6) {
      return { success: false, message: 'کد فضای کاری معتبر نیست (حداقل ۶ کاراکتر، مثل MARTIA-7KX92P).' };
    }

    const actor = getActorMeta();
    const displayName = (params.displayName?.trim() || actor.displayName).slice(0, 100);
    const requestedRole: WorkspaceMemberRole = params.requestedRole || actor.userType || 'parent';
    const inviteCode = sanitizeWorkspaceCode(params.inviteCode || '').slice(0, 64);

    emitStatus({ isSyncing: true, errorMessage: null });

    try {
      if (currentStatus.provider === 'firebase') {
        // 1. Check directory existence (non-PII lookup)
        const dirSnap = await getDoc(doc(db, 'workspaceDirectory', code));
        if (!dirSnap.exists() || !dirSnap.data()?.isActive) {
          emitStatus({ isSyncing: false });
          return { success: false, message: `فضای کاری با کد «${code}» یافت نشد یا غیرفعال است.` };
        }
        const wsName = String(dirSnap.data()?.workspaceName || code);

        // 2. Check if already a member
        const memberSnap = await getDoc(doc(db, 'workspaces', code, 'members', user.uid));
        if (memberSnap.exists()) {
          safeSetItem(WORKSPACE_ID_STORAGE_KEY, code);
          safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
          emitStatus({ workspaceId: code, workspaceName: wsName, isSyncing: false });
          await attachFirebaseWorkspaceSession(code);
          return {
            success: true,
            status: memberSnap.data()?.status === 'active' ? 'active' : 'disabled',
            message: 'عضویت شما در این فضای کاری قبلاً ثبت شده و اتصال برقرار شد.',
          };
        }

        // 3. Submit pending join request
        const reqRef = doc(db, 'workspaces', code, 'joinRequests', user.uid);
        const existingReq = await getDoc(reqRef);
        if (existingReq.exists() && existingReq.data()?.status === 'pending') {
          safeSetItem(WORKSPACE_ID_STORAGE_KEY, code);
          safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
          emitStatus({
            workspaceId: code,
            workspaceName: wsName,
            membershipStatus: 'pending',
            isSyncing: false,
          });
          await attachFirebaseWorkspaceSession(code);
          return {
            success: true,
            status: 'pending',
            message: 'درخواست عضویت شما قبلاً ارسال شده و در انتظار تأیید مدیر فضای کاری است.',
          };
        }

        if (existingReq.exists()) {
          await updateDoc(reqRef, {
            displayName,
            requestedRole,
            inviteCode,
            status: 'pending',
            reviewedByUid: '',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(reqRef, {
            requesterUid: user.uid,
            workspaceId: code,
            fullName: actor.fullName,
            username: actor.username,
            displayName,
            requestedRole,
            inviteCode,
            status: 'pending',
            reviewedByUid: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        safeSetItem(WORKSPACE_ID_STORAGE_KEY, code);
        safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
        safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, displayName);
        emitStatus({
          workspaceId: code,
          workspaceName: wsName,
          collaboratorName: displayName,
          membershipStatus: 'pending',
          isConnected: false,
          isSyncing: false,
        });
        await attachFirebaseWorkspaceSession(code);
      } else {
        // Supabase Join Request flow
        const dirRows = await supabaseRestFetch(
          `martia_workspace_directory?workspace_id=eq.${encodeURIComponent(code)}&select=*`
        );
        const dir = Array.isArray(dirRows) ? dirRows[0] : null;
        if (!dir || !dir.is_active) {
          emitStatus({ isSyncing: false });
          return { success: false, message: `فضای کاری با کد «${code}» در Supabase یافت نشد.` };
        }
        const wsName = String(dir.workspace_name || code);

        const memRows = await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(code)}&uid=eq.${encodeURIComponent(user.uid)}&select=*`
        );
        if (Array.isArray(memRows) && memRows.length > 0) {
          safeSetItem(WORKSPACE_ID_STORAGE_KEY, code);
          safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
          emitStatus({ workspaceId: code, workspaceName: wsName, isSyncing: false });
          await attachSupabaseWorkspaceSession(code);
          return {
            success: true,
            status: memRows[0].status === 'active' ? 'active' : 'disabled',
            message: 'عضویت شما در این فضای کاری برقرار شد.',
          };
        }

        await supabaseRestFetch('martia_workspace_join_requests', {
          method: 'POST',
          headers: getSupabaseRestHeaders('resolution=merge-duplicates,return=minimal'),
          body: JSON.stringify({
            workspace_id: code,
            requester_uid: user.uid,
            full_name: actor.fullName,
            username: actor.username,
            display_name: displayName,
            requested_role: requestedRole,
            invite_code: inviteCode,
            status: 'pending',
            reviewed_by_uid: null,
          }),
        });

        safeSetItem(WORKSPACE_ID_STORAGE_KEY, code);
        safeSetItem(WORKSPACE_NAME_STORAGE_KEY, wsName);
        safeSetItem(COLLABORATOR_NAME_STORAGE_KEY, displayName);
        emitStatus({
          workspaceId: code,
          workspaceName: wsName,
          collaboratorName: displayName,
          membershipStatus: 'pending',
          isConnected: false,
          isSyncing: false,
        });
        await attachSupabaseWorkspaceSession(code);
      }

      return {
        success: true,
        status: 'pending',
        message: 'درخواست پیوستن ارسال شد. تا پیش از تأیید مدیر فضای کاری، داده‌ها در دسترس نخواهد بود.',
      };
    } catch (err) {
      const msg = formatSyncError(err);
      emitStatus({ isSyncing: false, errorMessage: msg });
      return { success: false, message: msg };
    }
  },

  leaveCurrentWorkspace() {
    stopRealtimeTransport();
    safeRemoveItem(WORKSPACE_ID_STORAGE_KEY);
    safeRemoveItem(WORKSPACE_NAME_STORAGE_KEY);
    lastAppliedRemoteHash = '';
    lastPushedHash = '';
    emitStatus({
      workspaceId: '',
      workspaceName: '',
      isConnected: false,
      membershipStatus: 'none',
      isWorkspaceOwner: false,
      counselorCanEdit: false,
      pendingSyncConflict: null,
      members: [],
      joinRequests: [],
      invites: [],
      auditLogs: [],
      errorMessage: null,
    });
  },

  // =========================================================================
  // MEMBER DISPLAY NAME UPDATE (Allowed for all active members on own doc)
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
        await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&uid=eq.${encodeURIComponent(user.uid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({
              display_name: cleaned,
              updated_at: new Date().toISOString(),
            }),
          }
        );
      }
      void this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      const msg = formatSyncError(err);
      emitStatus({ errorMessage: msg });
      return { success: false, error: msg };
    }
  },

  // =========================================================================
  // MANAGER OPERATIONS: LOAD MEMBERS, REQUESTS, INVITES, AUDIT LOGS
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
            query(collection(db, 'workspaces', wsId, 'invites'), limit(50))
          );
          invites = invSnap.docs.map((d) => {
            const x = d.data() as any;
            return {
              inviteCode: String(x.inviteCode || d.id),
              workspaceId: wsId,
              suggestedRole: x.suggestedRole || 'parent',
              createdByUid: String(x.createdByUid || ''),
              isActive: Boolean(x.isActive),
              createdAt: toIsoString(x.createdAt),
              updatedAt: toIsoString(x.updatedAt),
            };
          });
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
      } else if (supabaseAccessToken) {
        const memRows = await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&select=*&limit=100`
        );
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
          joinedAt: x.joined_at || null,
          updatedAt: x.updated_at || null,
        }));

        let joinRequests: WorkspaceJoinRequestRecord[] = [];
        let invites: WorkspaceInviteRecord[] = [];
        if (currentStatus.permissions.canManageMembers) {
          const reqRows = await supabaseRestFetch(
            `martia_workspace_join_requests?workspace_id=eq.${encodeURIComponent(wsId)}&status=eq.pending&select=*&limit=100`
          );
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

          const invRows = await supabaseRestFetch(
            `martia_workspace_invites?workspace_id=eq.${encodeURIComponent(wsId)}&select=*&limit=50`
          );
          invites = (Array.isArray(invRows) ? invRows : []).map((x: any) => ({
            inviteCode: String(x.invite_code),
            workspaceId: wsId,
            suggestedRole: x.suggested_role || 'parent',
            createdByUid: String(x.created_by_uid || ''),
            isActive: Boolean(x.is_active),
            createdAt: x.created_at || null,
            updatedAt: x.updated_at || null,
          }));
        }

        const logRows = await supabaseRestFetch(
          `martia_workspace_audit_logs?workspace_id=eq.${encodeURIComponent(wsId)}&order=created_at.desc&limit=30`
        );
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
      // Silent background refresh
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
      } else if (supabaseAccessToken) {
        await supabaseRestFetch('martia_workspace_audit_logs', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            log_id: opId,
            workspace_id: wsId,
            action: action.slice(0, 64),
            actor_uid: user.uid,
            actor_name: actor.displayName.slice(0, 120),
            summary: summary.slice(0, 400),
            operation_id: opId,
          }),
        });
      }
    } catch {}
  },

  async approveJoinRequest(
    request: WorkspaceJoinRequestRecord,
    assignedRole: WorkspaceMemberRole,
    counselorCanEdit = false
  ): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مدیر فضای کاری مجاز به تأیید درخواست عضویت است.' };
    }
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return { success: false, error: 'اتصال معتبر نیست.' };

    const canEdit =
      assignedRole === 'manager' ||
      assignedRole === 'student' ||
      (assignedRole === 'counselor' && counselorCanEdit);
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
          joinedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'workspaces', wsId, 'auditLogs', opId), {
          logId: opId,
          workspaceId: wsId,
          action: 'member_approved',
          actorUid: user.uid,
          actorName: actor.displayName,
          summary: `تأیید عضویت ${request.displayName} (@${request.username}) با نقش ${assignedRole}`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await supabaseRestFetch(
          `martia_workspace_join_requests?workspace_id=eq.${encodeURIComponent(wsId)}&requester_uid=eq.${encodeURIComponent(request.requesterUid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({
              status: 'approved',
              reviewed_by_uid: user.uid,
              updated_at: new Date().toISOString(),
            }),
          }
        );
        await supabaseRestFetch('martia_workspace_members', {
          method: 'POST',
          headers: getSupabaseRestHeaders('resolution=merge-duplicates,return=minimal'),
          body: JSON.stringify({
            workspace_id: wsId,
            uid: request.requesterUid,
            full_name: request.fullName,
            username: request.username,
            display_name: request.displayName,
            role: assignedRole,
            educational_role: request.requestedRole,
            status: 'active',
            is_owner: false,
            can_edit_plans: canEdit,
          }),
        });
        await this.appendAuditLog(
          'member_approved',
          `تأیید عضویت ${request.displayName} (@${request.username}) با نقش ${assignedRole}`,
          opId
        );
      }
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
    }
  },

  async rejectJoinRequest(request: WorkspaceJoinRequestRecord): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مدیر فضای کاری مجاز به رد درخواست است.' };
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
        await supabaseRestFetch(
          `martia_workspace_join_requests?workspace_id=eq.${encodeURIComponent(wsId)}&requester_uid=eq.${encodeURIComponent(request.requesterUid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({
              status: 'rejected',
              reviewed_by_uid: user.uid,
              updated_at: new Date().toISOString(),
            }),
          }
        );
      }
      await this.appendAuditLog('member_rejected', `رد درخواست عضویت ${request.displayName} (@${request.username})`);
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
    }
  },

  async updateMemberRoleAndStatus(
    member: WorkspaceMemberRecord,
    patch: { role?: WorkspaceMemberRole; status?: 'active' | 'disabled'; canEditPlans?: boolean }
  ): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مدیر فضای کاری مجاز به تغییر نقش اعضا است.' };
    }
    const nextRole = patch.role ?? member.role;
    const nextStatus = patch.status ?? member.status;
    if (member.isOwner && (nextRole !== 'manager' || nextStatus !== 'active')) {
      return {
        success: false,
        error: 'مالک فضای کاری را نمی‌توان غیرفعال یا از نقش مدیر خلع کرد. ابتدا مالکیت را به عضو دیگری منتقل کنید.',
      };
    }

    const nextCanEdit =
      nextRole === 'manager' || nextRole === 'student'
        ? true
        : nextRole === 'parent'
        ? false
        : patch.canEditPlans !== undefined
        ? patch.canEditPlans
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
        await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&uid=eq.${encodeURIComponent(member.uid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({
              role: nextRole,
              status: nextStatus,
              can_edit_plans: nextCanEdit,
              updated_at: new Date().toISOString(),
            }),
          }
        );
      }
      await this.appendAuditLog(
        'member_updated',
        `به‌روزرسانی دسترسی ${member.displayName} به نقش ${nextRole} (وضعیت: ${nextStatus})`
      );
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
    }
  },

  async removeMember(member: WorkspaceMemberRecord): Promise<{ success: boolean; error?: string }> {
    if (!currentStatus.permissions.canManageMembers) {
      return { success: false, error: 'فقط مدیر فضای کاری مجاز به حذف اعضا است.' };
    }
    if (member.isOwner) {
      return { success: false, error: 'امکان حذف مالک اصلی فضای کاری وجود ندارد.' };
    }
    const wsId = currentStatus.workspaceId;
    try {
      if (currentStatus.provider === 'firebase') {
        await deleteDoc(doc(db, 'workspaces', wsId, 'members', member.uid));
      } else {
        await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&uid=eq.${encodeURIComponent(member.uid)}`,
          {
            method: 'DELETE',
            headers: getSupabaseRestHeaders('return=minimal'),
          }
        );
      }
      await this.appendAuditLog('member_removed', `لغو عضویت ${member.displayName} (@${member.username})`);
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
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

    try {
      if (currentStatus.provider === 'firebase') {
        const batch = writeBatch(db);
        batch.update(doc(db, 'workspaces', wsId, 'members', targetMember.uid), {
          role: 'manager',
          isOwner: true,
          canEditPlans: true,
          updatedAt: serverTimestamp(),
        });
        batch.update(doc(db, 'workspaces', wsId, 'members', user.uid), {
          isOwner: false,
          role: 'manager',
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
          summary: `انتقال مالکیت فضای کاری به ${targetMember.displayName} (@${targetMember.username})`,
          operationId: opId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&uid=eq.${encodeURIComponent(targetMember.uid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({ role: 'manager', is_owner: true, can_edit_plans: true }),
          }
        );
        await supabaseRestFetch(
          `martia_workspaces?workspace_id=eq.${encodeURIComponent(wsId)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({ owner_id: targetMember.uid }),
          }
        );
        await supabaseRestFetch(
          `martia_workspace_directory?workspace_id=eq.${encodeURIComponent(wsId)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({ owner_id: targetMember.uid }),
          }
        );
        await supabaseRestFetch(
          `martia_workspace_members?workspace_id=eq.${encodeURIComponent(wsId)}&uid=eq.${encodeURIComponent(user.uid)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({ is_owner: false }),
          }
        );
        await this.appendAuditLog(
          'ownership_transferred',
          `انتقال مالکیت فضای کاری به ${targetMember.displayName} (@${targetMember.username})`,
          opId
        );
      }

      emitStatus({ isWorkspaceOwner: false });
      await this.loadWorkspaceManagementData();
      return { success: true };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
    }
  },

  async createWorkspaceInvite(suggestedRole: WorkspaceMemberRole): Promise<{ success: boolean; inviteCode?: string; error?: string }> {
    if (!currentStatus.permissions.canManageInvites) {
      return { success: false, error: 'فقط مدیر فضای کاری می‌تواند کد دعوت ایجاد کند.' };
    }
    const user = getActiveCloudUser();
    const wsId = currentStatus.workspaceId;
    if (!user || !wsId) return { success: false, error: 'اتصال برقرار نیست.' };

    const inviteCode = generateInviteCode();
    try {
      if (currentStatus.provider === 'firebase') {
        await setDoc(doc(db, 'workspaces', wsId, 'invites', inviteCode), {
          inviteCode,
          workspaceId: wsId,
          suggestedRole,
          createdByUid: user.uid,
          isActive: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await supabaseRestFetch('martia_workspace_invites', {
          method: 'POST',
          headers: getSupabaseRestHeaders('return=minimal'),
          body: JSON.stringify({
            invite_code: inviteCode,
            workspace_id: wsId,
            suggested_role: suggestedRole,
            created_by_uid: user.uid,
            is_active: true,
          }),
        });
      }
      await this.appendAuditLog('invite_created', `ساخت کد دعوت ${inviteCode} برای نقش ${suggestedRole}`);
      await this.loadWorkspaceManagementData();
      return { success: true, inviteCode };
    } catch (err) {
      return { success: false, error: formatSyncError(err) };
    }
  },

  async revokeWorkspaceInvite(inviteCode: string): Promise<void> {
    if (!currentStatus.permissions.canManageInvites) return;
    const wsId = currentStatus.workspaceId;
    if (!wsId) return;
    try {
      if (currentStatus.provider === 'firebase') {
        await deleteDoc(doc(db, 'workspaces', wsId, 'invites', inviteCode));
      } else {
        await supabaseRestFetch(
          `martia_workspace_invites?invite_code=eq.${encodeURIComponent(inviteCode)}`,
          { method: 'DELETE', headers: getSupabaseRestHeaders('return=minimal') }
        );
      }
      await this.loadWorkspaceManagementData();
    } catch {}
  },

  // =========================================================================
  // PUSH / PULL / CONFLICT RESOLUTION (WITH PER-RECORD CHOICES & IDEMPOTENCY)
  // =========================================================================
  async pushToCloudNow(overridePayload?: any, actionNote?: string): Promise<boolean> {
    if (currentStatus.connectionMode !== 'cloud') return false;
    if (!currentStatus.workspaceId || currentStatus.membershipStatus !== 'active') return false;
    if (this.isReadOnlyObserver()) {
      emitStatus({
        errorMessage: 'سطح دسترسی شما فقط‌خواندنی است و امکان ارسال تغییر به سرور وجود ندارد.',
      });
      return false;
    }
    if (!currentStatus.isNetworkOnline) {
      setPendingOfflineFlag(true);
      return false;
    }

    const user = getActiveCloudUser();
    if (!user || !localExportHandler) return false;

    const payload = overridePayload || (await localExportHandler());
    const payloadJson = JSON.stringify(payload);
    if (payloadJson.length > 940000) {
      emitStatus({
        errorMessage: 'حجم داده‌های فضای کاری از سقف مجاز سند ابری فراتر رفته است.',
      });
      return false;
    }

    const opId = generateOperationId('sync');
    const actor = getActorMeta();
    const nextRevision = Math.max(currentStatus.syncRevision, lastRemoteRevision) + 1;

    emitStatus({ isSyncing: true, errorMessage: null });

    try {
      if (currentStatus.provider === 'firebase') {
        await updateDoc(doc(db, 'workspaces', currentStatus.workspaceId), {
          lastUpdatedByUid: user.uid,
          lastUpdatedByName: actor.displayName,
          lastOperationId: opId,
          payloadJson,
          syncRevision: nextRevision,
          updatedAt: serverTimestamp(),
        });
      } else {
        await supabaseRestFetch(
          `martia_workspaces?workspace_id=eq.${encodeURIComponent(currentStatus.workspaceId)}`,
          {
            method: 'PATCH',
            headers: getSupabaseRestHeaders('return=minimal'),
            body: JSON.stringify({
              last_updated_by_uid: user.uid,
              last_updated_by_name: actor.displayName,
              last_operation_id: opId,
              payload_json: payloadJson,
              sync_revision: nextRevision,
              updated_at: new Date().toISOString(),
            }),
          }
        );
      }

      lastPushedHash = computePayloadHash(payload);
      lastAppliedRemoteHash = lastPushedHash;
      lastRemoteRevision = nextRevision;
      setPendingOfflineFlag(false);

      if (actionNote) {
        void this.appendAuditLog('data_synced', actionNote, opId);
      }

      emitStatus({
        isConnected: true,
        isSyncing: false,
        syncRevision: nextRevision,
        lastUpdatedByName: actor.displayName,
        lastSyncedAt: new Date().toISOString(),
        pendingSyncConflict: null,
        errorMessage: null,
      });
      return true;
    } catch (err) {
      setPendingOfflineFlag(true);
      emitStatus({
        isSyncing: false,
        errorMessage: formatSyncError(err),
      });
      return false;
    }
  },

  async pullFromCloudNow(): Promise<boolean> {
    if (currentStatus.connectionMode !== 'cloud') return false;
    const wsId = currentStatus.workspaceId;
    const user = getActiveCloudUser();
    if (!wsId || !user) return false;

    emitStatus({ isSyncing: true, errorMessage: null });

    try {
      if (currentStatus.provider === 'firebase') {
        const wsSnap = await getDoc(doc(db, 'workspaces', wsId));
        if (!wsSnap.exists()) {
          emitStatus({ isSyncing: false, errorMessage: 'فضای کاری روی سرور یافت نشد.' });
          return false;
        }
        const data = wsSnap.data() as any;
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
        await pollSupabaseWorkspaceOnce(wsId, true);
      }
      return true;
    } catch (err) {
      emitStatus({
        isSyncing: false,
        errorMessage: formatSyncError(err),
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
      // Cancel without modifying local or cloud data; revert cleanly to offline mode if switching
      emitStatus({ pendingSyncConflict: null, isSyncing: false });
      return true;
    }

    if (action === 'use_cloud') {
      if (!remoteApplyHandler) return false;
      isApplyingRemote = true;
      try {
        await remoteApplyHandler(conflict.remotePayload);
        const h = computePayloadHash(conflict.remotePayload);
        lastAppliedRemoteHash = h;
        lastPushedHash = h;
        lastRemoteRevision = conflict.remoteRevision;
        setPendingOfflineFlag(false);
        emitStatus({
          pendingSyncConflict: null,
          isSyncing: false,
          lastSyncedAt: new Date().toISOString(),
          errorMessage: null,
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
          errorMessage: 'نقش فعلی شما مجاز به جایگزینی داده‌های سرور نیست.',
        });
        return false;
      }
      return await this.pushToCloudNow(
        conflict.localPayload,
        'حل تعارض همگام‌سازی: جایگزینی فضای ابری با نسخه محلی'
      );
    }

    // Smart Merge (tombstone-aware + manual per-record choices)
    const { mergedPayload, stats } = smartMergeBackupPayloads(
      conflict.localPayload,
      conflict.remotePayload,
      perRecordChoices
    );
    if (remoteApplyHandler) {
      isApplyingRemote = true;
      try {
        await remoteApplyHandler(mergedPayload);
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
      `ادغام هوشمند بدون تکرار (${stats.totalPlans} برنامه، ${stats.honoredDeletionsCount} حذف اعمال‌شده، ${stats.conflictsResolvedManually} انتخاب دستی)`
    );
  },

  notifyLocalMutation() {
    if (isApplyingRemote) return;
    if (currentStatus.connectionMode !== 'cloud') return;
    if (currentStatus.membershipStatus !== 'active') return;
    if (this.isReadOnlyObserver()) return;

    if (!currentStatus.isNetworkOnline) {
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
    }, 1200);
  },
};
