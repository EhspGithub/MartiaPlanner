-- =============================================================================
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
