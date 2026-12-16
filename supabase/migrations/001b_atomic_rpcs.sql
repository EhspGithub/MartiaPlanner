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

  v_code := UPPER(REGEXP_REPLACE(TRIM(COALESCE(p_invite_code, '')), '\s+', '', 'g'));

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
