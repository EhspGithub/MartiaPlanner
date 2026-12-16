/**
 * MartiaPlanner — Versioned Supabase SQL Migration Exports
 * Mirrors supabase/migrations/001a_tables_grants_rls.sql, 001b_atomic_rpcs.sql, and combined 001_martia_cloud_workspaces.sql.
 */
export const SUPABASE_MIGRATION_VERSION = '001_martia_cloud_workspaces';
export const SUPABASE_SETUP_SQL_PART1 = `-- =============================================================================
-- MartiaPlanner — Migration 001 (Part 1 of 2):
-- Tables, Explicit Schema/Table GRANTs (fixes 42501 permission denied),
-- Strict Row Level Security (RLS), Helper Functions, Security Triggers & Policies.
--
-- Safe & Idempotent: Preserves all existing data.
-- =============================================================================

-- 1. TABLES
CREATE TABLE IF NOT EXISTS public.martia_workspace_directory (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspace_directory
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.martia_workspaces (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL,
  last_updated_by_uid UUID NOT NULL,
  last_updated_by_name TEXT NOT NULL,
  last_operation_id TEXT NOT NULL DEFAULT 'init',
  payload_json TEXT NOT NULL,
  sync_revision INTEGER NOT NULL DEFAULT 1,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspaces
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.martia_workspaces
  ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE;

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
  joined_via_invite_code TEXT NOT NULL DEFAULT '',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, uid)
);
ALTER TABLE public.martia_workspace_members
  ADD COLUMN IF NOT EXISTS joined_via_invite_code TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_martia_workspace_members_uid_status
  ON public.martia_workspace_members (uid, status);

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
  can_edit_plans BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_uid UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  max_uses INTEGER NOT NULL DEFAULT 0 CHECK (max_uses >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  revoked_at TIMESTAMPTZ,
  label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS can_edit_plans BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS max_uses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS used_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_martia_workspace_invites_ws_active
  ON public.martia_workspace_invites (workspace_id, is_active);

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
CREATE INDEX IF NOT EXISTS idx_martia_workspace_audit_logs_ws_created
  ON public.martia_workspace_audit_logs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.martia_invite_attempts (
  id BIGSERIAL PRIMARY KEY,
  uid UUID NOT NULL,
  attempted_code_prefix TEXT NOT NULL DEFAULT '',
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_martia_invite_attempts_uid_created
  ON public.martia_invite_attempts (uid, created_at DESC);

-- 2. EXPLICIT SCHEMA & TABLE PRIVILEGES (Fixes "permission denied for table")
GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON TABLE
  public.martia_workspace_directory,
  public.martia_workspaces,
  public.martia_workspace_members,
  public.martia_workspace_join_requests,
  public.martia_workspace_invites,
  public.martia_workspace_audit_logs,
  public.martia_invite_attempts
FROM anon, public;

GRANT SELECT, INSERT, UPDATE ON TABLE public.martia_workspace_directory TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_join_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_invites TO authenticated;
GRANT SELECT, INSERT ON TABLE public.martia_workspace_audit_logs TO authenticated;
REVOKE ALL ON TABLE public.martia_invite_attempts FROM authenticated;

-- 3. ENABLE STRICT ROW LEVEL SECURITY (RLS)
ALTER TABLE public.martia_workspace_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_invite_attempts ENABLE ROW LEVEL SECURITY;

-- 4. SECURITY DEFINER RBAC HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.martia_is_active_member(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
  );
$fn$;

CREATE OR REPLACE FUNCTION public.martia_is_manager(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
      AND (m.is_owner = TRUE OR m.role = 'manager')
  );
$fn$;

CREATE OR REPLACE FUNCTION public.martia_can_edit_data(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
      AND (
        m.is_owner = TRUE
        OR m.role IN ('manager','student')
        OR (m.role IN ('parent','counselor') AND m.can_edit_plans = TRUE)
      )
  );
$fn$;

-- 5. SECURITY TRIGGERS (Block Column-Level Privilege Escalation)
CREATE OR REPLACE FUNCTION public.martia_guard_member_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_is_manager BOOLEAN;
  v_is_owner BOOLEAN;
  v_in_owner_transfer BOOLEAN;
BEGIN
  v_in_owner_transfer := COALESCE(current_setting('martia.allow_owner_transfer', TRUE), '0') = '1';
  IF v_in_owner_transfer THEN
    RETURN NEW;
  END IF;

  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.uid IS DISTINCT FROM OLD.uid THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and uid cannot be modified';
  END IF;

  v_is_manager := public.martia_is_manager(OLD.workspace_id);
  IF NOT v_is_manager THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.educational_role IS DISTINCT FROM OLD.educational_role
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.is_owner IS DISTINCT FROM OLD.is_owner
       OR NEW.can_edit_plans IS DISTINCT FROM OLD.can_edit_plans
       OR NEW.full_name IS DISTINCT FROM OLD.full_name
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.joined_via_invite_code IS DISTINCT FROM OLD.joined_via_invite_code
       OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Only workspace owners or managers can modify member roles, permissions, or status';
    END IF;
    RETURN NEW;
  END IF;

  v_is_owner := EXISTS (
    SELECT 1 FROM public.martia_workspaces w
    WHERE w.workspace_id = OLD.workspace_id AND w.owner_id = auth.uid()
  );

  IF NEW.is_owner IS DISTINCT FROM OLD.is_owner AND NOT v_is_owner THEN
    RAISE EXCEPTION 'Only the current workspace owner can change ownership status';
  END IF;

  IF OLD.is_owner = TRUE AND (NEW.status <> 'active' OR NEW.role NOT IN ('manager','student')) THEN
    RAISE EXCEPTION 'Workspace owner cannot be disabled or downgraded to observer; transfer ownership first';
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_member_update ON public.martia_workspace_members;
CREATE TRIGGER trg_martia_guard_member_update
  BEFORE UPDATE ON public.martia_workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_member_update();

CREATE OR REPLACE FUNCTION public.martia_guard_join_request_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
BEGIN
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.requester_uid IS DISTINCT FROM OLD.requester_uid THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and requester_uid cannot be modified';
  END IF;

  IF NOT public.martia_is_manager(OLD.workspace_id) THEN
    IF OLD.requester_uid <> auth.uid() THEN
      RAISE EXCEPTION 'Unauthorized join request modification';
    END IF;
    IF OLD.status <> 'rejected' OR NEW.status <> 'pending' OR NEW.reviewed_by_uid IS NOT NULL THEN
      RAISE EXCEPTION 'Requesters may only resubmit a rejected request back to pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_join_request_update ON public.martia_workspace_join_requests;
CREATE TRIGGER trg_martia_guard_join_request_update
  BEFORE UPDATE ON public.martia_workspace_join_requests
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_join_request_update();

CREATE OR REPLACE FUNCTION public.martia_guard_workspace_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_in_owner_transfer BOOLEAN;
BEGIN
  v_in_owner_transfer := COALESCE(current_setting('martia.allow_owner_transfer', TRUE), '0') = '1';

  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and created_at cannot be modified';
  END IF;

  IF NEW.is_closed IS DISTINCT FROM OLD.is_closed AND OLD.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the workspace owner can change closure status';
  END IF;

  IF (NEW.payload_json IS DISTINCT FROM OLD.payload_json OR NEW.sync_revision IS DISTINCT FROM OLD.sync_revision)
     AND (NEW.sync_revision IS DISTINCT FROM OLD.sync_revision + 1
          OR NEW.last_updated_by_uid IS DISTINCT FROM auth.uid() OR OLD.is_closed) THEN
    RAISE EXCEPTION 'Invalid workspace revision or author';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND NOT v_in_owner_transfer THEN
    IF OLD.owner_id <> auth.uid() THEN
      RAISE EXCEPTION 'Only the current workspace owner can change owner_id';
    END IF;
  END IF;

  IF (
    NEW.workspace_name IS DISTINCT FROM OLD.workspace_name
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.is_closed IS DISTINCT FROM OLD.is_closed
  ) AND NOT public.martia_is_manager(OLD.workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can change workspace metadata or status';
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_workspace_update ON public.martia_workspaces;
CREATE TRIGGER trg_martia_guard_workspace_update
  BEFORE UPDATE ON public.martia_workspaces
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_workspace_update();

-- 6. ROW LEVEL SECURITY POLICIES
DROP POLICY IF EXISTS "directory_select_auth" ON public.martia_workspace_directory;
CREATE POLICY "directory_select_auth" ON public.martia_workspace_directory
  FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "directory_insert_owner" ON public.martia_workspace_directory;
CREATE POLICY "directory_insert_owner" ON public.martia_workspace_directory
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "directory_update_manager" ON public.martia_workspace_directory;
CREATE POLICY "directory_update_manager" ON public.martia_workspace_directory
  FOR UPDATE TO authenticated USING (public.martia_is_manager(workspace_id));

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
DROP POLICY IF EXISTS "workspaces_delete_owner" ON public.martia_workspaces;
CREATE POLICY "workspaces_delete_owner" ON public.martia_workspaces
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "members_select" ON public.martia_workspace_members;
CREATE POLICY "members_select" ON public.martia_workspace_members
  FOR SELECT TO authenticated USING (uid = auth.uid() OR public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "members_insert" ON public.martia_workspace_members;
CREATE POLICY "members_insert" ON public.martia_workspace_members
  FOR INSERT TO authenticated WITH CHECK (
    (uid = auth.uid() AND is_owner = TRUE AND role IN ('manager','student') AND EXISTS (
      SELECT 1 FROM public.martia_workspaces w
      WHERE w.workspace_id = martia_workspace_members.workspace_id AND w.owner_id = auth.uid()
    ))
    OR (public.martia_is_manager(workspace_id) AND is_owner = FALSE)
  );
DROP POLICY IF EXISTS "members_update" ON public.martia_workspace_members;
CREATE POLICY "members_update" ON public.martia_workspace_members
  FOR UPDATE TO authenticated
  USING (uid = auth.uid() OR public.martia_is_manager(workspace_id))
  WITH CHECK (uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "members_delete" ON public.martia_workspace_members;
CREATE POLICY "members_delete" ON public.martia_workspace_members
  FOR DELETE TO authenticated USING (
    (public.martia_is_manager(workspace_id) AND is_owner = FALSE AND uid <> auth.uid())
    OR (uid = auth.uid() AND is_owner = FALSE)
  );

DROP POLICY IF EXISTS "join_requests_select" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_select" ON public.martia_workspace_join_requests
  FOR SELECT TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "join_requests_insert" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_insert" ON public.martia_workspace_join_requests
  FOR INSERT TO authenticated WITH CHECK (requester_uid = auth.uid() AND status = 'pending' AND reviewed_by_uid IS NULL);
DROP POLICY IF EXISTS "join_requests_update" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_update" ON public.martia_workspace_join_requests
  FOR UPDATE TO authenticated
  USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id))
  WITH CHECK (
    public.martia_is_manager(workspace_id)
    OR (requester_uid = auth.uid() AND status = 'pending' AND reviewed_by_uid IS NULL)
  );
DROP POLICY IF EXISTS "join_requests_delete" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_delete" ON public.martia_workspace_join_requests
  FOR DELETE TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));

DROP POLICY IF EXISTS "invites_select" ON public.martia_workspace_invites;
CREATE POLICY "invites_select" ON public.martia_workspace_invites
  FOR SELECT TO authenticated USING (public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "invites_manage" ON public.martia_workspace_invites;
CREATE POLICY "invites_manage" ON public.martia_workspace_invites
  FOR ALL TO authenticated USING (public.martia_is_manager(workspace_id)) WITH CHECK (public.martia_is_manager(workspace_id));

DROP POLICY IF EXISTS "audit_select" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_select" ON public.martia_workspace_audit_logs
  FOR SELECT TO authenticated USING (public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "audit_insert" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_insert" ON public.martia_workspace_audit_logs
  FOR INSERT TO authenticated WITH CHECK (actor_uid = auth.uid() AND public.martia_is_active_member(workspace_id));

-- 6B. ENABLE SUPABASE REALTIME FOR INSTANT MULTI-DEVICE SYNC (Idempotent)
DO $pub$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'martia_workspaces'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.martia_workspaces;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'martia_workspace_members'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.martia_workspace_members;
    END IF;
  END IF;
END $pub$;
`;
export const SUPABASE_SETUP_SQL_PART2 = `-- =============================================================================
-- MartiaPlanner — Migration 001 (Part 2 of 2):
-- Atomic Server-Side RPCs (Workspace Creation, Invite Redemption with
-- Rate Limiting, Invite Rotation/Revocation, Member Leave, Workspace Close,
-- Ownership Transfer, CAS Sync) + Function Execute Grants.
--
-- Run right after 001a_tables_grants_rls.sql.
-- =============================================================================

-- 7.1 List active workspaces belonging to current authenticated user
CREATE OR REPLACE FUNCTION public.martia_list_my_workspaces()
RETURNS TABLE(
  workspace_id TEXT,
  workspace_name TEXT,
  description TEXT,
  role TEXT,
  is_owner BOOLEAN,
  status TEXT,
  can_edit_plans BOOLEAN,
  member_count BIGINT,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  RETURN QUERY
  SELECT
    w.workspace_id,
    w.workspace_name,
    w.description,
    m.role,
    m.is_owner,
    m.status,
    m.can_edit_plans,
    (SELECT COUNT(*) FROM public.martia_workspace_members mc WHERE mc.workspace_id = w.workspace_id AND mc.status = 'active') AS member_count,
    w.updated_at
  FROM public.martia_workspace_members m
  JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
  WHERE m.uid = auth.uid()
    AND m.status = 'active'
    AND w.is_closed = FALSE
  ORDER BY w.updated_at DESC
  LIMIT 50;
END;
$fn$;

-- 7.2 Safe exact-code workspace lookup
CREATE OR REPLACE FUNCTION public.martia_lookup_workspace(p_workspace_id TEXT)
RETURNS TABLE(workspace_id TEXT, workspace_name TEXT, is_active BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  RETURN QUERY
  SELECT d.workspace_id, d.workspace_name, d.is_active
  FROM public.martia_workspace_directory d
  JOIN public.martia_workspaces w ON w.workspace_id = d.workspace_id
  WHERE d.workspace_id = p_workspace_id AND d.is_active = TRUE AND w.is_closed = FALSE
  LIMIT 1;
END;
$fn$;

-- 7.3 Atomic Workspace Creation
DROP FUNCTION IF EXISTS public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.martia_create_workspace_atomic(
  p_workspace_id TEXT,
  p_workspace_name TEXT,
  p_payload_json TEXT,
  p_invite_code TEXT,
  p_op_id TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_display_name TEXT,
  p_educational_role TEXT,
  p_description TEXT DEFAULT '',
  p_creator_role TEXT DEFAULT 'student',
  p_invite_role TEXT DEFAULT 'parent',
  p_invite_can_edit BOOLEAN DEFAULT FALSE,
  p_invite_expires_hours INTEGER DEFAULT 720,
  p_invite_max_uses INTEGER DEFAULT 1
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_edu_role TEXT;
  v_creator_role TEXT;
  v_invite_role TEXT;
  v_clean_code TEXT;
  v_expires_at TIMESTAMPTZ;
  v_max_uses INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_workspace_id IS NULL OR LENGTH(TRIM(p_workspace_id)) < 6 THEN
    RAISE EXCEPTION 'Invalid workspace_id';
  END IF;

  v_clean_code := UPPER(TRIM(COALESCE(p_invite_code, '')));
  IF LENGTH(v_clean_code) < 8 OR v_clean_code = UPPER(TRIM(p_workspace_id)) THEN
    RAISE EXCEPTION 'Invite code must be random and distinct from workspace_id';
  END IF;

  v_edu_role := CASE
    WHEN p_educational_role IN ('manager','student','parent','counselor') THEN p_educational_role
    ELSE 'student'
  END;

  v_creator_role := CASE
    WHEN p_creator_role IN ('manager','student') THEN p_creator_role
    ELSE 'student'
  END;

  v_invite_role := CASE
    WHEN p_invite_role IN ('parent','student','counselor') THEN p_invite_role
    ELSE 'parent'
  END;

  v_expires_at := CASE
    WHEN COALESCE(p_invite_expires_hours, 0) > 0 THEN NOW() + MAKE_INTERVAL(hours => p_invite_expires_hours)
    ELSE NULL
  END;

  v_max_uses := GREATEST(COALESCE(p_invite_max_uses, 0), 0);

  INSERT INTO public.martia_workspace_directory (workspace_id, workspace_name, description, owner_id, is_active)
  VALUES (p_workspace_id, TRIM(p_workspace_name), LEFT(COALESCE(p_description, ''), 300), v_uid, TRUE);

  INSERT INTO public.martia_workspaces (
    workspace_id, workspace_name, description, owner_id, last_updated_by_uid,
    last_updated_by_name, last_operation_id, payload_json, sync_revision, is_closed
  )
  VALUES (
    p_workspace_id, TRIM(p_workspace_name), LEFT(COALESCE(p_description, ''), 300), v_uid, v_uid,
    p_display_name, p_op_id, p_payload_json, 1, FALSE
  );

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans
  )
  VALUES (
    p_workspace_id, v_uid, p_full_name, p_username, p_display_name,
    v_creator_role, v_edu_role, 'active', TRUE, TRUE
  );

  INSERT INTO public.martia_workspace_invites (
    invite_code, workspace_id, suggested_role, can_edit_plans,
    created_by_uid, is_active, expires_at, max_uses, used_count, label
  )
  VALUES (
    v_clean_code, p_workspace_id, v_invite_role,
    (v_invite_role = 'student' OR COALESCE(p_invite_can_edit, FALSE)),
    v_uid, TRUE, v_expires_at, v_max_uses, 0, 'کد دعوت اولیه'
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'workspace_created', v_uid, p_display_name,
    'ایجاد فضای کاری «' || TRIM(p_workspace_name) || '»',
    p_op_id
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'workspace_id', p_workspace_id,
    'invite_code', v_clean_code,
    'sync_revision', 1
  );
END;
$fn$;

-- 7.4 Server-Validated Invite Code Redemption with Brute-Force Rate Limiting
CREATE OR REPLACE FUNCTION public.martia_redeem_invite_code_atomic(
  p_invite_code TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_display_name TEXT,
  p_op_id TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
  v_recent_failures INTEGER;
  v_inv RECORD;
  v_ws RECORD;
  v_existing_member RECORD;
  v_can_edit BOOLEAN;
  v_next_used INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_code := UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_invite_code, '')), '\\s+', '', 'g'));

  SELECT COUNT(*) INTO v_recent_failures
  FROM public.martia_invite_attempts
  WHERE uid = v_uid
    AND succeeded = FALSE
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF v_recent_failures >= 5 THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'تعداد تلاش‌های ناموفق شما بیش از حد مجاز بوده است. لطفاً ۱۵ دقیقه دیگر مجدداً تلاش کنید.'
    );
  END IF;

  IF LENGTH(v_code) < 6 THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'INVALID_CODE',
      'message', 'کد دعوت واردشده معتبر نیست.'
    );
  END IF;

  SELECT * INTO v_inv
  FROM public.martia_workspace_invites
  WHERE invite_code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'INVALID_CODE',
      'message', 'کد دعوت نامعتبر است. لطفاً کد را دقیقاً بررسی کرده و دوباره وارد کنید.'
    );
  END IF;

  IF v_inv.revoked_at IS NULL AND v_inv.max_uses > 0 AND v_inv.used_count >= v_inv.max_uses THEN
    RETURN jsonb_build_object('ok',FALSE,'error_code','MAX_USES_REACHED','message','این دعوت قبلاً استفاده شده و ظرفیت آن تمام شده است.');
  END IF;
  IF v_inv.suggested_role NOT IN ('parent','counselor','manager') THEN
    RETURN jsonb_build_object('ok',FALSE,'error_code','INVALID_ROLE','message','از مالک دعوت والد، مشاور یا مدیر بگیر.');
  END IF;
  IF v_inv.is_active = FALSE OR v_inv.revoked_at IS NOT NULL THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'REVOKED_CODE',
      'message', 'این کد دعوت توسط مالک فضای کاری لغو یا غیرفعال شده است.'
    );
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= NOW() THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'EXPIRED_CODE',
      'message', 'مهلت استفاده از این کد دعوت به پایان رسیده است. از مالک فضای کاری کد جدید دریافت کنید.'
    );
  END IF;

  IF v_inv.max_uses > 0 AND v_inv.used_count >= v_inv.max_uses THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'MAX_USES_REACHED',
      'message', 'ظرفیت استفاده از این کد دعوت تکمیل شده است.'
    );
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = v_inv.workspace_id
  FOR SHARE;

  IF NOT FOUND OR v_ws.is_closed = TRUE THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'WORKSPACE_CLOSED',
      'message', 'فضای کاری مرتبط با این کد بسته شده یا دیگر در دسترس نیست.'
    );
  END IF;

  SELECT * INTO v_existing_member
  FROM public.martia_workspace_members
  WHERE workspace_id = v_inv.workspace_id AND uid = v_uid
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_member.status <> 'active' THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'error_code', 'MEMBER_DISABLED',
        'message', 'دسترسی شما به این فضای کاری توسط مالک محدود شده است.'
      );
    END IF;
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), TRUE);
    RETURN jsonb_build_object(
      'ok', TRUE,
      'already_member', TRUE,
      'workspace_id', v_ws.workspace_id,
      'workspace_name', v_ws.workspace_name,
      'role', v_existing_member.role,
      'is_owner', v_existing_member.is_owner,
      'can_edit_plans', v_existing_member.can_edit_plans
    );
  END IF;

  v_can_edit :=
    (v_inv.suggested_role IN ('manager','student'))
    OR (v_inv.suggested_role IN ('parent','counselor') AND COALESCE(v_inv.can_edit_plans, FALSE));

  v_next_used := v_inv.used_count + 1;

  UPDATE public.martia_workspace_invites
  SET used_count = v_next_used,
      is_active = CASE WHEN max_uses > 0 AND v_next_used >= max_uses THEN FALSE ELSE is_active END,
      updated_at = NOW()
  WHERE invite_code = v_code;

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans, joined_via_invite_code
  )
  VALUES (
    v_ws.workspace_id, v_uid,
    LEFT(COALESCE(NULLIF(TRIM(p_full_name), ''), 'کاربر مارتیا'), 100),
    LEFT(COALESCE(NULLIF(TRIM(p_username), ''), 'user_' || LEFT(v_uid::TEXT, 8)), 40),
    LEFT(COALESCE(NULLIF(TRIM(p_display_name), ''), 'کاربر مارتیا'), 100),
    v_inv.suggested_role, v_inv.suggested_role, 'active', FALSE, v_can_edit, v_code
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, v_ws.workspace_id, 'member_joined_via_invite', v_uid,
    LEFT(COALESCE(NULLIF(TRIM(p_display_name), ''), 'عضو جدید'), 120),
    'پیوستن عضو جدید با کد دعوت اختصاصی (نقش: ' || v_inv.suggested_role || ')',
    p_op_id
  );

  INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
  VALUES (v_uid, LEFT(v_code, 6), TRUE);

  RETURN jsonb_build_object(
    'ok', TRUE,
    'already_member', FALSE,
    'workspace_id', v_ws.workspace_id,
    'workspace_name', v_ws.workspace_name,
    'role', v_inv.suggested_role,
    'is_owner', FALSE,
    'can_edit_plans', v_can_edit
  );
END;
$fn$;

-- 7.5 Atomic Invite Rotation / Creation
CREATE OR REPLACE FUNCTION public.martia_rotate_workspace_invite_atomic(
  p_workspace_id TEXT,
  p_new_invite_code TEXT,
  p_suggested_role TEXT,
  p_can_edit_plans BOOLEAN DEFAULT FALSE,
  p_expires_hours INTEGER DEFAULT 720,
  p_max_uses INTEGER DEFAULT 1,
  p_revoke_previous BOOLEAN DEFAULT FALSE,
  p_op_id TEXT DEFAULT 'inv-rot',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
  v_role TEXT;
  v_expires_at TIMESTAMPTZ;
  v_max_uses INTEGER;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can manage invite codes';
  END IF;

  v_code := UPPER(TRIM(COALESCE(p_new_invite_code, '')));
  IF LENGTH(v_code) < 8 OR v_code = UPPER(TRIM(p_workspace_id)) THEN
    RAISE EXCEPTION 'Invite code must be random and distinct from workspace_id';
  END IF;

  v_role := CASE
    WHEN p_suggested_role IN ('parent','student','counselor','manager') THEN p_suggested_role
    ELSE 'parent'
  END;

  v_expires_at := CASE
    WHEN COALESCE(p_expires_hours, 0) > 0 THEN NOW() + MAKE_INTERVAL(hours => p_expires_hours)
    ELSE NULL
  END;

  v_max_uses := GREATEST(COALESCE(p_max_uses, 0), 0);

  IF COALESCE(p_revoke_previous, FALSE) THEN
    UPDATE public.martia_workspace_invites
    SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
    WHERE workspace_id = p_workspace_id AND is_active = TRUE;
  END IF;

  INSERT INTO public.martia_workspace_invites (
    invite_code, workspace_id, suggested_role, can_edit_plans,
    created_by_uid, is_active, expires_at, max_uses, used_count
  )
  VALUES (
    v_code, p_workspace_id, v_role,
    (v_role IN ('student','manager') OR COALESCE(p_can_edit_plans, FALSE)),
    v_uid, TRUE, v_expires_at, v_max_uses, 0
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'invite_created', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'تولید کد دعوت جدید برای نقش ' || v_role,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE, 'invite_code', v_code, 'expires_at', v_expires_at);
END;
$fn$;

-- 7.6 Atomic Invite Revocation
CREATE OR REPLACE FUNCTION public.martia_revoke_workspace_invite_atomic(
  p_workspace_id TEXT,
  p_invite_code TEXT,
  p_op_id TEXT DEFAULT 'inv-rev',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT := UPPER(TRIM(COALESCE(p_invite_code, '')));
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can revoke invite codes';
  END IF;

  UPDATE public.martia_workspace_invites
  SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND invite_code = v_code;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'invite_revoked', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'لغو کد دعوت قبلی',
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.7 Atomic Member Self-Leave (Preserves Workspace Data)
CREATE OR REPLACE FUNCTION public.martia_leave_workspace_atomic(
  p_workspace_id TEXT,
  p_op_id TEXT DEFAULT 'leave',
  p_actor_name TEXT DEFAULT 'عضو'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_member RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_member
  FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', TRUE, 'already_left', TRUE);
  END IF;

  IF v_member.is_owner = TRUE THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'OWNER_CANNOT_LEAVE',
      'message', 'مالک فضای کاری نمی‌تواند مستقیماً خارج شود. ابتدا مالکیت را منتقل کنید یا فضای کاری را ببندید.'
    );
  END IF;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'member_left', v_uid, LEFT(COALESCE(p_actor_name, v_member.display_name), 120),
    'خروج داوطلبانه ' || v_member.display_name || ' از فضای کاری (اطلاعات فضای کاری حفظ شد)',
    p_op_id
  );

  DELETE FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = v_uid;

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.8 Atomic Workspace Close / Archive (Owner Only)
CREATE OR REPLACE FUNCTION public.martia_close_workspace_atomic(
  p_workspace_id TEXT,
  p_op_id TEXT DEFAULT 'close',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND OR v_ws.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Only the workspace owner can close this workspace';
  END IF;

  UPDATE public.martia_workspace_invites
  SET is_active = FALSE, revoked_at = COALESCE(revoked_at, NOW()), updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  UPDATE public.martia_workspace_directory
  SET is_active = FALSE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'workspace_closed', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'بستن فضای کاری توسط مالک',
    p_op_id
  );

  UPDATE public.martia_workspaces
  SET is_closed = TRUE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.9 Atomic Join Request Approval
CREATE OR REPLACE FUNCTION public.martia_approve_join_request_atomic(
  p_workspace_id TEXT,
  p_requester_uid UUID,
  p_assigned_role TEXT,
  p_can_edit_plans BOOLEAN,
  p_op_id TEXT,
  p_actor_name TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_req RECORD;
  v_can_edit BOOLEAN;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only active workspace owners or managers can approve join requests';
  END IF;

  IF p_assigned_role NOT IN ('manager','student','parent','counselor') THEN
    RAISE EXCEPTION 'Invalid assigned role';
  END IF;

  SELECT * INTO v_req
  FROM public.martia_workspace_join_requests
  WHERE workspace_id = p_workspace_id AND requester_uid = p_requester_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Join request not found';
  END IF;

  v_can_edit :=
    (p_assigned_role IN ('manager','student'))
    OR (p_assigned_role IN ('parent','counselor') AND COALESCE(p_can_edit_plans, FALSE));

  UPDATE public.martia_workspace_join_requests
  SET status = 'approved', reviewed_by_uid = v_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND requester_uid = p_requester_uid;

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans
  )
  VALUES (
    p_workspace_id, p_requester_uid, v_req.full_name, v_req.username, v_req.display_name,
    p_assigned_role, v_req.requested_role, 'active', FALSE, v_can_edit
  )
  ON CONFLICT (workspace_id, uid) DO UPDATE
  SET role = EXCLUDED.role,
      educational_role = EXCLUDED.educational_role,
      status = 'active',
      can_edit_plans = EXCLUDED.can_edit_plans,
      updated_at = NOW();

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'member_approved', v_uid, p_actor_name,
    'تأیید عضویت ' || v_req.display_name || ' با نقش ' || p_assigned_role,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.10 Atomic Ownership Transfer
CREATE OR REPLACE FUNCTION public.martia_transfer_ownership_atomic(
  p_workspace_id TEXT,
  p_target_uid UUID,
  p_op_id TEXT,
  p_actor_name TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
  v_target RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND OR v_ws.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Only the current workspace owner can transfer ownership';
  END IF;

  IF p_target_uid = v_uid THEN
    RAISE EXCEPTION 'Target member must be different from current owner';
  END IF;

  SELECT * INTO v_target
  FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = p_target_uid AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target member must be an active workspace member';
  END IF;

  PERFORM set_config('martia.allow_owner_transfer', '1', TRUE);

  UPDATE public.martia_workspace_members
  SET role = CASE WHEN role IN ('manager','student') THEN role ELSE 'manager' END,
      is_owner = TRUE,
      can_edit_plans = TRUE,
      updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND uid = p_target_uid;

  UPDATE public.martia_workspace_members
  SET is_owner = FALSE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND uid = v_uid;

  UPDATE public.martia_workspaces
  SET owner_id = p_target_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  UPDATE public.martia_workspace_directory
  SET owner_id = p_target_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'ownership_transferred', v_uid, p_actor_name,
    'انتقال مالکیت فضای کاری به ' || v_target.display_name,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE, 'new_owner_id', p_target_uid);
END;
$fn$;

-- 7.11 Optimistic Concurrency Control (CAS) Payload Sync RPC
CREATE OR REPLACE FUNCTION public.martia_sync_workspace_payload_cas(
  p_workspace_id TEXT,
  p_expected_revision INTEGER,
  p_payload_json TEXT,
  p_last_updated_by_name TEXT,
  p_op_id TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
  v_next_rev INTEGER;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_can_edit_data(p_workspace_id) THEN
    RAISE EXCEPTION 'Permission denied: user cannot edit workspace data';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id AND is_closed = FALSE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace not found or closed';
  END IF;

  IF v_ws.last_operation_id = p_op_id AND v_ws.last_updated_by_uid = v_uid AND v_ws.payload_json = p_payload_json THEN
    RETURN jsonb_build_object('conflict', FALSE, 'sync_revision', v_ws.sync_revision);
  END IF;
  IF v_ws.sync_revision IS DISTINCT FROM p_expected_revision THEN
    RETURN jsonb_build_object(
      'conflict', TRUE,
      'sync_revision', v_ws.sync_revision,
      'payload_json', v_ws.payload_json,
      'last_updated_by_name', v_ws.last_updated_by_name
    );
  END IF;

  v_next_rev := v_ws.sync_revision + 1;

  UPDATE public.martia_workspaces
  SET payload_json = p_payload_json,
      last_updated_by_uid = v_uid,
      last_updated_by_name = p_last_updated_by_name,
      last_operation_id = p_op_id,
      sync_revision = v_next_rev,
      updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs
    (log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id)
    VALUES (p_op_id,p_workspace_id,'data_synced',v_uid,p_last_updated_by_name,'همگام‌سازی داده‌ها',p_op_id);

  RETURN jsonb_build_object(
    'conflict', FALSE,
    'sync_revision', v_next_rev
  );
END;
$fn$;

-- 8. FUNCTION EXECUTE PRIVILEGES (authenticated ONLY; anon revoked)
REVOKE ALL ON FUNCTION public.martia_is_active_member(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_is_manager(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_can_edit_data(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_list_my_workspaces() FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_lookup_workspace(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_redeem_invite_code_atomic(TEXT, TEXT, TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_rotate_workspace_invite_atomic(TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_revoke_workspace_invite_atomic(TEXT, TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_leave_workspace_atomic(TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_close_workspace_atomic(TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_approve_join_request_atomic(TEXT, UUID, TEXT, BOOLEAN, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_transfer_ownership_atomic(TEXT, UUID, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_sync_workspace_payload_cas(TEXT, INTEGER, TEXT, TEXT, TEXT) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.martia_is_active_member(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_is_manager(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_can_edit_data(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_list_my_workspaces() TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_lookup_workspace(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_redeem_invite_code_atomic(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_rotate_workspace_invite_atomic(TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_revoke_workspace_invite_atomic(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_leave_workspace_atomic(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_close_workspace_atomic(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_approve_join_request_atomic(TEXT, UUID, TEXT, BOOLEAN, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_transfer_ownership_atomic(TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_sync_workspace_payload_cas(TEXT, INTEGER, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
`;
export const SUPABASE_SETUP_SQL_SCRIPT = `-- =============================================================================
-- MartiaPlanner — Migration 001 (Part 1 of 2):
-- Tables, Explicit Schema/Table GRANTs (fixes 42501 permission denied),
-- Strict Row Level Security (RLS), Helper Functions, Security Triggers & Policies.
--
-- Safe & Idempotent: Preserves all existing data.
-- =============================================================================

-- 1. TABLES
CREATE TABLE IF NOT EXISTS public.martia_workspace_directory (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspace_directory
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS public.martia_workspaces (
  workspace_id TEXT PRIMARY KEY,
  workspace_name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_id UUID NOT NULL,
  last_updated_by_uid UUID NOT NULL,
  last_updated_by_name TEXT NOT NULL,
  last_operation_id TEXT NOT NULL DEFAULT 'init',
  payload_json TEXT NOT NULL,
  sync_revision INTEGER NOT NULL DEFAULT 1,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspaces
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '';
ALTER TABLE public.martia_workspaces
  ADD COLUMN IF NOT EXISTS is_closed BOOLEAN NOT NULL DEFAULT FALSE;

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
  joined_via_invite_code TEXT NOT NULL DEFAULT '',
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (workspace_id, uid)
);
ALTER TABLE public.martia_workspace_members
  ADD COLUMN IF NOT EXISTS joined_via_invite_code TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_martia_workspace_members_uid_status
  ON public.martia_workspace_members (uid, status);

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
  can_edit_plans BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_uid UUID NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  max_uses INTEGER NOT NULL DEFAULT 0 CHECK (max_uses >= 0),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  revoked_at TIMESTAMPTZ,
  label TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS can_edit_plans BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS max_uses INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS used_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
ALTER TABLE public.martia_workspace_invites
  ADD COLUMN IF NOT EXISTS label TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_martia_workspace_invites_ws_active
  ON public.martia_workspace_invites (workspace_id, is_active);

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
CREATE INDEX IF NOT EXISTS idx_martia_workspace_audit_logs_ws_created
  ON public.martia_workspace_audit_logs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.martia_invite_attempts (
  id BIGSERIAL PRIMARY KEY,
  uid UUID NOT NULL,
  attempted_code_prefix TEXT NOT NULL DEFAULT '',
  succeeded BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_martia_invite_attempts_uid_created
  ON public.martia_invite_attempts (uid, created_at DESC);

-- 2. EXPLICIT SCHEMA & TABLE PRIVILEGES (Fixes "permission denied for table")
GRANT USAGE ON SCHEMA public TO authenticated;

REVOKE ALL ON TABLE
  public.martia_workspace_directory,
  public.martia_workspaces,
  public.martia_workspace_members,
  public.martia_workspace_join_requests,
  public.martia_workspace_invites,
  public.martia_workspace_audit_logs,
  public.martia_invite_attempts
FROM anon, public;

GRANT SELECT, INSERT, UPDATE ON TABLE public.martia_workspace_directory TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_join_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.martia_workspace_invites TO authenticated;
GRANT SELECT, INSERT ON TABLE public.martia_workspace_audit_logs TO authenticated;
REVOKE ALL ON TABLE public.martia_invite_attempts FROM authenticated;

-- 3. ENABLE STRICT ROW LEVEL SECURITY (RLS)
ALTER TABLE public.martia_workspace_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_join_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_workspace_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.martia_invite_attempts ENABLE ROW LEVEL SECURITY;

-- 4. SECURITY DEFINER RBAC HELPER FUNCTIONS
CREATE OR REPLACE FUNCTION public.martia_is_active_member(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
  );
$fn$;

CREATE OR REPLACE FUNCTION public.martia_is_manager(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
      AND (m.is_owner = TRUE OR m.role = 'manager')
  );
$fn$;

CREATE OR REPLACE FUNCTION public.martia_can_edit_data(ws_id TEXT)
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM public.martia_workspace_members m
    JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
    WHERE m.workspace_id = ws_id
      AND m.uid = auth.uid()
      AND m.status = 'active'
      AND w.is_closed = FALSE
      AND (
        m.is_owner = TRUE
        OR m.role IN ('manager','student')
        OR (m.role IN ('parent','counselor') AND m.can_edit_plans = TRUE)
      )
  );
$fn$;

-- 5. SECURITY TRIGGERS (Block Column-Level Privilege Escalation)
CREATE OR REPLACE FUNCTION public.martia_guard_member_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_is_manager BOOLEAN;
  v_is_owner BOOLEAN;
  v_in_owner_transfer BOOLEAN;
BEGIN
  v_in_owner_transfer := COALESCE(current_setting('martia.allow_owner_transfer', TRUE), '0') = '1';
  IF v_in_owner_transfer THEN
    RETURN NEW;
  END IF;

  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.uid IS DISTINCT FROM OLD.uid THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and uid cannot be modified';
  END IF;

  v_is_manager := public.martia_is_manager(OLD.workspace_id);
  IF NOT v_is_manager THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.educational_role IS DISTINCT FROM OLD.educational_role
       OR NEW.status IS DISTINCT FROM OLD.status
       OR NEW.is_owner IS DISTINCT FROM OLD.is_owner
       OR NEW.can_edit_plans IS DISTINCT FROM OLD.can_edit_plans
       OR NEW.full_name IS DISTINCT FROM OLD.full_name
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.joined_via_invite_code IS DISTINCT FROM OLD.joined_via_invite_code
       OR NEW.joined_at IS DISTINCT FROM OLD.joined_at THEN
      RAISE EXCEPTION 'Only workspace owners or managers can modify member roles, permissions, or status';
    END IF;
    RETURN NEW;
  END IF;

  v_is_owner := EXISTS (
    SELECT 1 FROM public.martia_workspaces w
    WHERE w.workspace_id = OLD.workspace_id AND w.owner_id = auth.uid()
  );

  IF NEW.is_owner IS DISTINCT FROM OLD.is_owner AND NOT v_is_owner THEN
    RAISE EXCEPTION 'Only the current workspace owner can change ownership status';
  END IF;

  IF OLD.is_owner = TRUE AND (NEW.status <> 'active' OR NEW.role NOT IN ('manager','student')) THEN
    RAISE EXCEPTION 'Workspace owner cannot be disabled or downgraded to observer; transfer ownership first';
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_member_update ON public.martia_workspace_members;
CREATE TRIGGER trg_martia_guard_member_update
  BEFORE UPDATE ON public.martia_workspace_members
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_member_update();

CREATE OR REPLACE FUNCTION public.martia_guard_join_request_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
BEGIN
  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.requester_uid IS DISTINCT FROM OLD.requester_uid THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and requester_uid cannot be modified';
  END IF;

  IF NOT public.martia_is_manager(OLD.workspace_id) THEN
    IF OLD.requester_uid <> auth.uid() THEN
      RAISE EXCEPTION 'Unauthorized join request modification';
    END IF;
    IF OLD.status <> 'rejected' OR NEW.status <> 'pending' OR NEW.reviewed_by_uid IS NOT NULL THEN
      RAISE EXCEPTION 'Requesters may only resubmit a rejected request back to pending';
    END IF;
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_join_request_update ON public.martia_workspace_join_requests;
CREATE TRIGGER trg_martia_guard_join_request_update
  BEFORE UPDATE ON public.martia_workspace_join_requests
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_join_request_update();

CREATE OR REPLACE FUNCTION public.martia_guard_workspace_update()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_in_owner_transfer BOOLEAN;
BEGIN
  v_in_owner_transfer := COALESCE(current_setting('martia.allow_owner_transfer', TRUE), '0') = '1';

  IF NEW.workspace_id IS DISTINCT FROM OLD.workspace_id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Immutable columns workspace_id and created_at cannot be modified';
  END IF;

  IF NEW.is_closed IS DISTINCT FROM OLD.is_closed AND OLD.owner_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the workspace owner can change closure status';
  END IF;

  IF (NEW.payload_json IS DISTINCT FROM OLD.payload_json OR NEW.sync_revision IS DISTINCT FROM OLD.sync_revision)
     AND (NEW.sync_revision IS DISTINCT FROM OLD.sync_revision + 1
          OR NEW.last_updated_by_uid IS DISTINCT FROM auth.uid() OR OLD.is_closed) THEN
    RAISE EXCEPTION 'Invalid workspace revision or author';
  END IF;

  IF NEW.owner_id IS DISTINCT FROM OLD.owner_id AND NOT v_in_owner_transfer THEN
    IF OLD.owner_id <> auth.uid() THEN
      RAISE EXCEPTION 'Only the current workspace owner can change owner_id';
    END IF;
  END IF;

  IF (
    NEW.workspace_name IS DISTINCT FROM OLD.workspace_name
    OR NEW.description IS DISTINCT FROM OLD.description
    OR NEW.is_closed IS DISTINCT FROM OLD.is_closed
  ) AND NOT public.martia_is_manager(OLD.workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can change workspace metadata or status';
  END IF;

  RETURN NEW;
END;
$fn$;

DROP TRIGGER IF EXISTS trg_martia_guard_workspace_update ON public.martia_workspaces;
CREATE TRIGGER trg_martia_guard_workspace_update
  BEFORE UPDATE ON public.martia_workspaces
  FOR EACH ROW EXECUTE FUNCTION public.martia_guard_workspace_update();

-- 6. ROW LEVEL SECURITY POLICIES
DROP POLICY IF EXISTS "directory_select_auth" ON public.martia_workspace_directory;
CREATE POLICY "directory_select_auth" ON public.martia_workspace_directory
  FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "directory_insert_owner" ON public.martia_workspace_directory;
CREATE POLICY "directory_insert_owner" ON public.martia_workspace_directory
  FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "directory_update_manager" ON public.martia_workspace_directory;
CREATE POLICY "directory_update_manager" ON public.martia_workspace_directory
  FOR UPDATE TO authenticated USING (public.martia_is_manager(workspace_id));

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
DROP POLICY IF EXISTS "workspaces_delete_owner" ON public.martia_workspaces;
CREATE POLICY "workspaces_delete_owner" ON public.martia_workspaces
  FOR DELETE TO authenticated USING (owner_id = auth.uid());

DROP POLICY IF EXISTS "members_select" ON public.martia_workspace_members;
CREATE POLICY "members_select" ON public.martia_workspace_members
  FOR SELECT TO authenticated USING (uid = auth.uid() OR public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "members_insert" ON public.martia_workspace_members;
CREATE POLICY "members_insert" ON public.martia_workspace_members
  FOR INSERT TO authenticated WITH CHECK (
    (uid = auth.uid() AND is_owner = TRUE AND role IN ('manager','student') AND EXISTS (
      SELECT 1 FROM public.martia_workspaces w
      WHERE w.workspace_id = martia_workspace_members.workspace_id AND w.owner_id = auth.uid()
    ))
    OR (public.martia_is_manager(workspace_id) AND is_owner = FALSE)
  );
DROP POLICY IF EXISTS "members_update" ON public.martia_workspace_members;
CREATE POLICY "members_update" ON public.martia_workspace_members
  FOR UPDATE TO authenticated
  USING (uid = auth.uid() OR public.martia_is_manager(workspace_id))
  WITH CHECK (uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "members_delete" ON public.martia_workspace_members;
CREATE POLICY "members_delete" ON public.martia_workspace_members
  FOR DELETE TO authenticated USING (
    (public.martia_is_manager(workspace_id) AND is_owner = FALSE AND uid <> auth.uid())
    OR (uid = auth.uid() AND is_owner = FALSE)
  );

DROP POLICY IF EXISTS "join_requests_select" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_select" ON public.martia_workspace_join_requests
  FOR SELECT TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "join_requests_insert" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_insert" ON public.martia_workspace_join_requests
  FOR INSERT TO authenticated WITH CHECK (requester_uid = auth.uid() AND status = 'pending' AND reviewed_by_uid IS NULL);
DROP POLICY IF EXISTS "join_requests_update" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_update" ON public.martia_workspace_join_requests
  FOR UPDATE TO authenticated
  USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id))
  WITH CHECK (
    public.martia_is_manager(workspace_id)
    OR (requester_uid = auth.uid() AND status = 'pending' AND reviewed_by_uid IS NULL)
  );
DROP POLICY IF EXISTS "join_requests_delete" ON public.martia_workspace_join_requests;
CREATE POLICY "join_requests_delete" ON public.martia_workspace_join_requests
  FOR DELETE TO authenticated USING (requester_uid = auth.uid() OR public.martia_is_manager(workspace_id));

DROP POLICY IF EXISTS "invites_select" ON public.martia_workspace_invites;
CREATE POLICY "invites_select" ON public.martia_workspace_invites
  FOR SELECT TO authenticated USING (public.martia_is_manager(workspace_id));
DROP POLICY IF EXISTS "invites_manage" ON public.martia_workspace_invites;
CREATE POLICY "invites_manage" ON public.martia_workspace_invites
  FOR ALL TO authenticated USING (public.martia_is_manager(workspace_id)) WITH CHECK (public.martia_is_manager(workspace_id));

DROP POLICY IF EXISTS "audit_select" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_select" ON public.martia_workspace_audit_logs
  FOR SELECT TO authenticated USING (public.martia_is_active_member(workspace_id));
DROP POLICY IF EXISTS "audit_insert" ON public.martia_workspace_audit_logs;
CREATE POLICY "audit_insert" ON public.martia_workspace_audit_logs
  FOR INSERT TO authenticated WITH CHECK (actor_uid = auth.uid() AND public.martia_is_active_member(workspace_id));

-- 6B. ENABLE SUPABASE REALTIME FOR INSTANT MULTI-DEVICE SYNC (Idempotent)
DO $pub$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'martia_workspaces'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.martia_workspaces;
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'martia_workspace_members'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.martia_workspace_members;
    END IF;
  END IF;
END $pub$;

-- =============================================================================
-- MartiaPlanner — Migration 001 (Part 2 of 2):
-- Atomic Server-Side RPCs (Workspace Creation, Invite Redemption with
-- Rate Limiting, Invite Rotation/Revocation, Member Leave, Workspace Close,
-- Ownership Transfer, CAS Sync) + Function Execute Grants.
--
-- Run right after 001a_tables_grants_rls.sql.
-- =============================================================================

-- 7.1 List active workspaces belonging to current authenticated user
CREATE OR REPLACE FUNCTION public.martia_list_my_workspaces()
RETURNS TABLE(
  workspace_id TEXT,
  workspace_name TEXT,
  description TEXT,
  role TEXT,
  is_owner BOOLEAN,
  status TEXT,
  can_edit_plans BOOLEAN,
  member_count BIGINT,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  RETURN QUERY
  SELECT
    w.workspace_id,
    w.workspace_name,
    w.description,
    m.role,
    m.is_owner,
    m.status,
    m.can_edit_plans,
    (SELECT COUNT(*) FROM public.martia_workspace_members mc WHERE mc.workspace_id = w.workspace_id AND mc.status = 'active') AS member_count,
    w.updated_at
  FROM public.martia_workspace_members m
  JOIN public.martia_workspaces w ON w.workspace_id = m.workspace_id
  WHERE m.uid = auth.uid()
    AND m.status = 'active'
    AND w.is_closed = FALSE
  ORDER BY w.updated_at DESC
  LIMIT 50;
END;
$fn$;

-- 7.2 Safe exact-code workspace lookup
CREATE OR REPLACE FUNCTION public.martia_lookup_workspace(p_workspace_id TEXT)
RETURNS TABLE(workspace_id TEXT, workspace_name TEXT, is_active BOOLEAN)
LANGUAGE plpgsql SECURITY DEFINER STABLE SET search_path = public, pg_temp AS $fn$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  RETURN QUERY
  SELECT d.workspace_id, d.workspace_name, d.is_active
  FROM public.martia_workspace_directory d
  JOIN public.martia_workspaces w ON w.workspace_id = d.workspace_id
  WHERE d.workspace_id = p_workspace_id AND d.is_active = TRUE AND w.is_closed = FALSE
  LIMIT 1;
END;
$fn$;

-- 7.3 Atomic Workspace Creation
DROP FUNCTION IF EXISTS public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.martia_create_workspace_atomic(
  p_workspace_id TEXT,
  p_workspace_name TEXT,
  p_payload_json TEXT,
  p_invite_code TEXT,
  p_op_id TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_display_name TEXT,
  p_educational_role TEXT,
  p_description TEXT DEFAULT '',
  p_creator_role TEXT DEFAULT 'student',
  p_invite_role TEXT DEFAULT 'parent',
  p_invite_can_edit BOOLEAN DEFAULT FALSE,
  p_invite_expires_hours INTEGER DEFAULT 720,
  p_invite_max_uses INTEGER DEFAULT 1
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_edu_role TEXT;
  v_creator_role TEXT;
  v_invite_role TEXT;
  v_clean_code TEXT;
  v_expires_at TIMESTAMPTZ;
  v_max_uses INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_workspace_id IS NULL OR LENGTH(TRIM(p_workspace_id)) < 6 THEN
    RAISE EXCEPTION 'Invalid workspace_id';
  END IF;

  v_clean_code := UPPER(TRIM(COALESCE(p_invite_code, '')));
  IF LENGTH(v_clean_code) < 8 OR v_clean_code = UPPER(TRIM(p_workspace_id)) THEN
    RAISE EXCEPTION 'Invite code must be random and distinct from workspace_id';
  END IF;

  v_edu_role := CASE
    WHEN p_educational_role IN ('manager','student','parent','counselor') THEN p_educational_role
    ELSE 'student'
  END;

  v_creator_role := CASE
    WHEN p_creator_role IN ('manager','student') THEN p_creator_role
    ELSE 'student'
  END;

  v_invite_role := CASE
    WHEN p_invite_role IN ('parent','student','counselor') THEN p_invite_role
    ELSE 'parent'
  END;

  v_expires_at := CASE
    WHEN COALESCE(p_invite_expires_hours, 0) > 0 THEN NOW() + MAKE_INTERVAL(hours => p_invite_expires_hours)
    ELSE NULL
  END;

  v_max_uses := GREATEST(COALESCE(p_invite_max_uses, 0), 0);

  INSERT INTO public.martia_workspace_directory (workspace_id, workspace_name, description, owner_id, is_active)
  VALUES (p_workspace_id, TRIM(p_workspace_name), LEFT(COALESCE(p_description, ''), 300), v_uid, TRUE);

  INSERT INTO public.martia_workspaces (
    workspace_id, workspace_name, description, owner_id, last_updated_by_uid,
    last_updated_by_name, last_operation_id, payload_json, sync_revision, is_closed
  )
  VALUES (
    p_workspace_id, TRIM(p_workspace_name), LEFT(COALESCE(p_description, ''), 300), v_uid, v_uid,
    p_display_name, p_op_id, p_payload_json, 1, FALSE
  );

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans
  )
  VALUES (
    p_workspace_id, v_uid, p_full_name, p_username, p_display_name,
    v_creator_role, v_edu_role, 'active', TRUE, TRUE
  );

  INSERT INTO public.martia_workspace_invites (
    invite_code, workspace_id, suggested_role, can_edit_plans,
    created_by_uid, is_active, expires_at, max_uses, used_count, label
  )
  VALUES (
    v_clean_code, p_workspace_id, v_invite_role,
    (v_invite_role = 'student' OR COALESCE(p_invite_can_edit, FALSE)),
    v_uid, TRUE, v_expires_at, v_max_uses, 0, 'کد دعوت اولیه'
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'workspace_created', v_uid, p_display_name,
    'ایجاد فضای کاری «' || TRIM(p_workspace_name) || '»',
    p_op_id
  );

  RETURN jsonb_build_object(
    'ok', TRUE,
    'workspace_id', p_workspace_id,
    'invite_code', v_clean_code,
    'sync_revision', 1
  );
END;
$fn$;

-- 7.4 Server-Validated Invite Code Redemption with Brute-Force Rate Limiting
CREATE OR REPLACE FUNCTION public.martia_redeem_invite_code_atomic(
  p_invite_code TEXT,
  p_full_name TEXT,
  p_username TEXT,
  p_display_name TEXT,
  p_op_id TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
  v_recent_failures INTEGER;
  v_inv RECORD;
  v_ws RECORD;
  v_existing_member RECORD;
  v_can_edit BOOLEAN;
  v_next_used INTEGER;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  v_code := UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_invite_code, '')), '\\s+', '', 'g'));

  SELECT COUNT(*) INTO v_recent_failures
  FROM public.martia_invite_attempts
  WHERE uid = v_uid
    AND succeeded = FALSE
    AND created_at > NOW() - INTERVAL '15 minutes';

  IF v_recent_failures >= 5 THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'RATE_LIMITED',
      'message', 'تعداد تلاش‌های ناموفق شما بیش از حد مجاز بوده است. لطفاً ۱۵ دقیقه دیگر مجدداً تلاش کنید.'
    );
  END IF;

  IF LENGTH(v_code) < 6 THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'INVALID_CODE',
      'message', 'کد دعوت واردشده معتبر نیست.'
    );
  END IF;

  SELECT * INTO v_inv
  FROM public.martia_workspace_invites
  WHERE invite_code = v_code
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'INVALID_CODE',
      'message', 'کد دعوت نامعتبر است. لطفاً کد را دقیقاً بررسی کرده و دوباره وارد کنید.'
    );
  END IF;

  IF v_inv.revoked_at IS NULL AND v_inv.max_uses > 0 AND v_inv.used_count >= v_inv.max_uses THEN
    RETURN jsonb_build_object('ok',FALSE,'error_code','MAX_USES_REACHED','message','این دعوت قبلاً استفاده شده و ظرفیت آن تمام شده است.');
  END IF;
  IF v_inv.suggested_role NOT IN ('parent','counselor','manager') THEN
    RETURN jsonb_build_object('ok',FALSE,'error_code','INVALID_ROLE','message','از مالک دعوت والد، مشاور یا مدیر بگیر.');
  END IF;
  IF v_inv.is_active = FALSE OR v_inv.revoked_at IS NOT NULL THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'REVOKED_CODE',
      'message', 'این کد دعوت توسط مالک فضای کاری لغو یا غیرفعال شده است.'
    );
  END IF;

  IF v_inv.expires_at IS NOT NULL AND v_inv.expires_at <= NOW() THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'EXPIRED_CODE',
      'message', 'مهلت استفاده از این کد دعوت به پایان رسیده است. از مالک فضای کاری کد جدید دریافت کنید.'
    );
  END IF;

  IF v_inv.max_uses > 0 AND v_inv.used_count >= v_inv.max_uses THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'MAX_USES_REACHED',
      'message', 'ظرفیت استفاده از این کد دعوت تکمیل شده است.'
    );
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = v_inv.workspace_id
  FOR SHARE;

  IF NOT FOUND OR v_ws.is_closed = TRUE THEN
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), FALSE);
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'WORKSPACE_CLOSED',
      'message', 'فضای کاری مرتبط با این کد بسته شده یا دیگر در دسترس نیست.'
    );
  END IF;

  SELECT * INTO v_existing_member
  FROM public.martia_workspace_members
  WHERE workspace_id = v_inv.workspace_id AND uid = v_uid
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing_member.status <> 'active' THEN
      RETURN jsonb_build_object(
        'ok', FALSE,
        'error_code', 'MEMBER_DISABLED',
        'message', 'دسترسی شما به این فضای کاری توسط مالک محدود شده است.'
      );
    END IF;
    INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
    VALUES (v_uid, LEFT(v_code, 6), TRUE);
    RETURN jsonb_build_object(
      'ok', TRUE,
      'already_member', TRUE,
      'workspace_id', v_ws.workspace_id,
      'workspace_name', v_ws.workspace_name,
      'role', v_existing_member.role,
      'is_owner', v_existing_member.is_owner,
      'can_edit_plans', v_existing_member.can_edit_plans
    );
  END IF;

  v_can_edit :=
    (v_inv.suggested_role IN ('manager','student'))
    OR (v_inv.suggested_role IN ('parent','counselor') AND COALESCE(v_inv.can_edit_plans, FALSE));

  v_next_used := v_inv.used_count + 1;

  UPDATE public.martia_workspace_invites
  SET used_count = v_next_used,
      is_active = CASE WHEN max_uses > 0 AND v_next_used >= max_uses THEN FALSE ELSE is_active END,
      updated_at = NOW()
  WHERE invite_code = v_code;

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans, joined_via_invite_code
  )
  VALUES (
    v_ws.workspace_id, v_uid,
    LEFT(COALESCE(NULLIF(TRIM(p_full_name), ''), 'کاربر مارتیا'), 100),
    LEFT(COALESCE(NULLIF(TRIM(p_username), ''), 'user_' || LEFT(v_uid::TEXT, 8)), 40),
    LEFT(COALESCE(NULLIF(TRIM(p_display_name), ''), 'کاربر مارتیا'), 100),
    v_inv.suggested_role, v_inv.suggested_role, 'active', FALSE, v_can_edit, v_code
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, v_ws.workspace_id, 'member_joined_via_invite', v_uid,
    LEFT(COALESCE(NULLIF(TRIM(p_display_name), ''), 'عضو جدید'), 120),
    'پیوستن عضو جدید با کد دعوت اختصاصی (نقش: ' || v_inv.suggested_role || ')',
    p_op_id
  );

  INSERT INTO public.martia_invite_attempts (uid, attempted_code_prefix, succeeded)
  VALUES (v_uid, LEFT(v_code, 6), TRUE);

  RETURN jsonb_build_object(
    'ok', TRUE,
    'already_member', FALSE,
    'workspace_id', v_ws.workspace_id,
    'workspace_name', v_ws.workspace_name,
    'role', v_inv.suggested_role,
    'is_owner', FALSE,
    'can_edit_plans', v_can_edit
  );
END;
$fn$;

-- 7.5 Atomic Invite Rotation / Creation
CREATE OR REPLACE FUNCTION public.martia_rotate_workspace_invite_atomic(
  p_workspace_id TEXT,
  p_new_invite_code TEXT,
  p_suggested_role TEXT,
  p_can_edit_plans BOOLEAN DEFAULT FALSE,
  p_expires_hours INTEGER DEFAULT 720,
  p_max_uses INTEGER DEFAULT 1,
  p_revoke_previous BOOLEAN DEFAULT FALSE,
  p_op_id TEXT DEFAULT 'inv-rot',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT;
  v_role TEXT;
  v_expires_at TIMESTAMPTZ;
  v_max_uses INTEGER;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can manage invite codes';
  END IF;

  v_code := UPPER(TRIM(COALESCE(p_new_invite_code, '')));
  IF LENGTH(v_code) < 8 OR v_code = UPPER(TRIM(p_workspace_id)) THEN
    RAISE EXCEPTION 'Invite code must be random and distinct from workspace_id';
  END IF;

  v_role := CASE
    WHEN p_suggested_role IN ('parent','student','counselor','manager') THEN p_suggested_role
    ELSE 'parent'
  END;

  v_expires_at := CASE
    WHEN COALESCE(p_expires_hours, 0) > 0 THEN NOW() + MAKE_INTERVAL(hours => p_expires_hours)
    ELSE NULL
  END;

  v_max_uses := GREATEST(COALESCE(p_max_uses, 0), 0);

  IF COALESCE(p_revoke_previous, FALSE) THEN
    UPDATE public.martia_workspace_invites
    SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
    WHERE workspace_id = p_workspace_id AND is_active = TRUE;
  END IF;

  INSERT INTO public.martia_workspace_invites (
    invite_code, workspace_id, suggested_role, can_edit_plans,
    created_by_uid, is_active, expires_at, max_uses, used_count
  )
  VALUES (
    v_code, p_workspace_id, v_role,
    (v_role IN ('student','manager') OR COALESCE(p_can_edit_plans, FALSE)),
    v_uid, TRUE, v_expires_at, v_max_uses, 0
  );

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'invite_created', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'تولید کد دعوت جدید برای نقش ' || v_role,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE, 'invite_code', v_code, 'expires_at', v_expires_at);
END;
$fn$;

-- 7.6 Atomic Invite Revocation
CREATE OR REPLACE FUNCTION public.martia_revoke_workspace_invite_atomic(
  p_workspace_id TEXT,
  p_invite_code TEXT,
  p_op_id TEXT DEFAULT 'inv-rev',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_code TEXT := UPPER(TRIM(COALESCE(p_invite_code, '')));
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only workspace owners or managers can revoke invite codes';
  END IF;

  UPDATE public.martia_workspace_invites
  SET is_active = FALSE, revoked_at = NOW(), updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND invite_code = v_code;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'invite_revoked', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'لغو کد دعوت قبلی',
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.7 Atomic Member Self-Leave (Preserves Workspace Data)
CREATE OR REPLACE FUNCTION public.martia_leave_workspace_atomic(
  p_workspace_id TEXT,
  p_op_id TEXT DEFAULT 'leave',
  p_actor_name TEXT DEFAULT 'عضو'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_member RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_member
  FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', TRUE, 'already_left', TRUE);
  END IF;

  IF v_member.is_owner = TRUE THEN
    RETURN jsonb_build_object(
      'ok', FALSE,
      'error_code', 'OWNER_CANNOT_LEAVE',
      'message', 'مالک فضای کاری نمی‌تواند مستقیماً خارج شود. ابتدا مالکیت را منتقل کنید یا فضای کاری را ببندید.'
    );
  END IF;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'member_left', v_uid, LEFT(COALESCE(p_actor_name, v_member.display_name), 120),
    'خروج داوطلبانه ' || v_member.display_name || ' از فضای کاری (اطلاعات فضای کاری حفظ شد)',
    p_op_id
  );

  DELETE FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = v_uid;

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.8 Atomic Workspace Close / Archive (Owner Only)
CREATE OR REPLACE FUNCTION public.martia_close_workspace_atomic(
  p_workspace_id TEXT,
  p_op_id TEXT DEFAULT 'close',
  p_actor_name TEXT DEFAULT 'مالک'
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND OR v_ws.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Only the workspace owner can close this workspace';
  END IF;

  UPDATE public.martia_workspace_invites
  SET is_active = FALSE, revoked_at = COALESCE(revoked_at, NOW()), updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  UPDATE public.martia_workspace_directory
  SET is_active = FALSE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'workspace_closed', v_uid, LEFT(COALESCE(p_actor_name, 'مالک'), 120),
    'بستن فضای کاری توسط مالک',
    p_op_id
  );

  UPDATE public.martia_workspaces
  SET is_closed = TRUE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.9 Atomic Join Request Approval
CREATE OR REPLACE FUNCTION public.martia_approve_join_request_atomic(
  p_workspace_id TEXT,
  p_requester_uid UUID,
  p_assigned_role TEXT,
  p_can_edit_plans BOOLEAN,
  p_op_id TEXT,
  p_actor_name TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_req RECORD;
  v_can_edit BOOLEAN;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_is_manager(p_workspace_id) THEN
    RAISE EXCEPTION 'Only active workspace owners or managers can approve join requests';
  END IF;

  IF p_assigned_role NOT IN ('manager','student','parent','counselor') THEN
    RAISE EXCEPTION 'Invalid assigned role';
  END IF;

  SELECT * INTO v_req
  FROM public.martia_workspace_join_requests
  WHERE workspace_id = p_workspace_id AND requester_uid = p_requester_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Join request not found';
  END IF;

  v_can_edit :=
    (p_assigned_role IN ('manager','student'))
    OR (p_assigned_role IN ('parent','counselor') AND COALESCE(p_can_edit_plans, FALSE));

  UPDATE public.martia_workspace_join_requests
  SET status = 'approved', reviewed_by_uid = v_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND requester_uid = p_requester_uid;

  INSERT INTO public.martia_workspace_members (
    workspace_id, uid, full_name, username, display_name,
    role, educational_role, status, is_owner, can_edit_plans
  )
  VALUES (
    p_workspace_id, p_requester_uid, v_req.full_name, v_req.username, v_req.display_name,
    p_assigned_role, v_req.requested_role, 'active', FALSE, v_can_edit
  )
  ON CONFLICT (workspace_id, uid) DO UPDATE
  SET role = EXCLUDED.role,
      educational_role = EXCLUDED.educational_role,
      status = 'active',
      can_edit_plans = EXCLUDED.can_edit_plans,
      updated_at = NOW();

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'member_approved', v_uid, p_actor_name,
    'تأیید عضویت ' || v_req.display_name || ' با نقش ' || p_assigned_role,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE);
END;
$fn$;

-- 7.10 Atomic Ownership Transfer
CREATE OR REPLACE FUNCTION public.martia_transfer_ownership_atomic(
  p_workspace_id TEXT,
  p_target_uid UUID,
  p_op_id TEXT,
  p_actor_name TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
  v_target RECORD;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id
  FOR UPDATE;

  IF NOT FOUND OR v_ws.owner_id <> v_uid THEN
    RAISE EXCEPTION 'Only the current workspace owner can transfer ownership';
  END IF;

  IF p_target_uid = v_uid THEN
    RAISE EXCEPTION 'Target member must be different from current owner';
  END IF;

  SELECT * INTO v_target
  FROM public.martia_workspace_members
  WHERE workspace_id = p_workspace_id AND uid = p_target_uid AND status = 'active'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target member must be an active workspace member';
  END IF;

  PERFORM set_config('martia.allow_owner_transfer', '1', TRUE);

  UPDATE public.martia_workspace_members
  SET role = CASE WHEN role IN ('manager','student') THEN role ELSE 'manager' END,
      is_owner = TRUE,
      can_edit_plans = TRUE,
      updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND uid = p_target_uid;

  UPDATE public.martia_workspace_members
  SET is_owner = FALSE, updated_at = NOW()
  WHERE workspace_id = p_workspace_id AND uid = v_uid;

  UPDATE public.martia_workspaces
  SET owner_id = p_target_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  UPDATE public.martia_workspace_directory
  SET owner_id = p_target_uid, updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs (
    log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id
  )
  VALUES (
    p_op_id, p_workspace_id, 'ownership_transferred', v_uid, p_actor_name,
    'انتقال مالکیت فضای کاری به ' || v_target.display_name,
    p_op_id
  );

  RETURN jsonb_build_object('ok', TRUE, 'new_owner_id', p_target_uid);
END;
$fn$;

-- 7.11 Optimistic Concurrency Control (CAS) Payload Sync RPC
CREATE OR REPLACE FUNCTION public.martia_sync_workspace_payload_cas(
  p_workspace_id TEXT,
  p_expected_revision INTEGER,
  p_payload_json TEXT,
  p_last_updated_by_name TEXT,
  p_op_id TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $fn$
DECLARE
  v_uid UUID := auth.uid();
  v_ws RECORD;
  v_next_rev INTEGER;
BEGIN
  IF v_uid IS NULL OR NOT public.martia_can_edit_data(p_workspace_id) THEN
    RAISE EXCEPTION 'Permission denied: user cannot edit workspace data';
  END IF;

  SELECT * INTO v_ws
  FROM public.martia_workspaces
  WHERE workspace_id = p_workspace_id AND is_closed = FALSE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Workspace not found or closed';
  END IF;

  IF v_ws.last_operation_id = p_op_id AND v_ws.last_updated_by_uid = v_uid AND v_ws.payload_json = p_payload_json THEN
    RETURN jsonb_build_object('conflict', FALSE, 'sync_revision', v_ws.sync_revision);
  END IF;
  IF v_ws.sync_revision IS DISTINCT FROM p_expected_revision THEN
    RETURN jsonb_build_object(
      'conflict', TRUE,
      'sync_revision', v_ws.sync_revision,
      'payload_json', v_ws.payload_json,
      'last_updated_by_name', v_ws.last_updated_by_name
    );
  END IF;

  v_next_rev := v_ws.sync_revision + 1;

  UPDATE public.martia_workspaces
  SET payload_json = p_payload_json,
      last_updated_by_uid = v_uid,
      last_updated_by_name = p_last_updated_by_name,
      last_operation_id = p_op_id,
      sync_revision = v_next_rev,
      updated_at = NOW()
  WHERE workspace_id = p_workspace_id;

  INSERT INTO public.martia_workspace_audit_logs
    (log_id, workspace_id, action, actor_uid, actor_name, summary, operation_id)
    VALUES (p_op_id,p_workspace_id,'data_synced',v_uid,p_last_updated_by_name,'همگام‌سازی داده‌ها',p_op_id);

  RETURN jsonb_build_object(
    'conflict', FALSE,
    'sync_revision', v_next_rev
  );
END;
$fn$;

-- 8. FUNCTION EXECUTE PRIVILEGES (authenticated ONLY; anon revoked)
REVOKE ALL ON FUNCTION public.martia_is_active_member(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_is_manager(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_can_edit_data(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_list_my_workspaces() FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_lookup_workspace(TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_redeem_invite_code_atomic(TEXT, TEXT, TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_rotate_workspace_invite_atomic(TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_revoke_workspace_invite_atomic(TEXT, TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_leave_workspace_atomic(TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_close_workspace_atomic(TEXT, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_approve_join_request_atomic(TEXT, UUID, TEXT, BOOLEAN, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_transfer_ownership_atomic(TEXT, UUID, TEXT, TEXT) FROM anon, public;
REVOKE ALL ON FUNCTION public.martia_sync_workspace_payload_cas(TEXT, INTEGER, TEXT, TEXT, TEXT) FROM anon, public;

GRANT EXECUTE ON FUNCTION public.martia_is_active_member(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_is_manager(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_can_edit_data(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_list_my_workspaces() TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_lookup_workspace(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_create_workspace_atomic(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_redeem_invite_code_atomic(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_rotate_workspace_invite_atomic(TEXT, TEXT, TEXT, BOOLEAN, INTEGER, INTEGER, BOOLEAN, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_revoke_workspace_invite_atomic(TEXT, TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_leave_workspace_atomic(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_close_workspace_atomic(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_approve_join_request_atomic(TEXT, UUID, TEXT, BOOLEAN, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_transfer_ownership_atomic(TEXT, UUID, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.martia_sync_workspace_payload_cas(TEXT, INTEGER, TEXT, TEXT, TEXT) TO authenticated;

NOTIFY pgrst, 'reload schema';
`;
