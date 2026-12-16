/**
 * MartiaPlanner — Central RBAC Permission Matrix
 *
 * Strict architectural separation of four independent concerns:
 * 1. Authentication (verified cloud identity)
 * 2. User Role & Permission Set (RBAC — invariant across Online and Offline modes)
 * 3. Connection Mode (Offline local SQLite vs Cloud sync transport — NEVER alters Role or Permission Set)
 * 4. Workspace Membership (active cloud membership gates cloud sync & workspace administration)
 *
 * Role Capabilities:
 * - manager (مدیر فضای کاری): Full educational CRUD + coefficients, categories/studyTypes/priorities,
 *   management backup restore, and (when active in a cloud workspace) member/invite/ownership administration.
 * - student (دانش‌آموز): Identical educational capabilities in BOTH Offline and Online modes
 *   (create/edit/delete subjects, units, plans, log performances, customize appearance, switch offline/online,
 *   and sync with assigned cloud workspace). NEVER permitted to change management coefficients,
 *   workspace admin settings, members/invites, or restore management backups.
 * - parent (والدین): Strictly read-only access to plans, performances, reports, and progress (may switch/connect to view).
 * - counselor (مشاور): Read-only by default; may edit educational data ONLY when manager explicitly enables `canEditPlans`.
 */

export type WorkspaceMemberRole = 'super_admin' | 'manager' | 'student' | 'parent' | 'counselor';
export type MembershipStatus = 'active' | 'pending' | 'disabled' | 'rejected' | 'none';

export interface EffectivePermissions {
  role: WorkspaceMemberRole;
  connectionMode: 'offline' | 'cloud';
  membershipStatus: MembershipStatus;
  canViewData: boolean;
  canEditPlans: boolean;
  canEditPerformances: boolean;
  canEditSubjects: boolean;
  canEditAppearance: boolean;
  /** Ability to choose Offline/Online mode, authenticate, and connect to a workspace */
  canUseCloudSync: boolean;
  /** Ability to push study data to the currently active cloud workspace */
  canSyncWithCloud: boolean;
  /** Management-only: modify/reset analytics & scoring coefficients */
  canManageCoefficients: boolean;
  /** Management-only (active cloud workspace): approve/reject/change/remove members */
  canManageMembers: boolean;
  /** Management-only (active cloud workspace): create/revoke invite codes */
  canManageInvites: boolean;
  /** Management-only: modify activity categories, study activity types, priorities, workspace config */
  canManageWorkspaceSettings: boolean;
  /** Management-only: restore management JSON backup */
  canBackupRestore: boolean;
  /** Opt-in manual sample data seeding/removal (allowed for student, manager, super_admin) */
  canManageSampleData: boolean;
  /** Owner-only (active cloud workspace): transfer workspace ownership */
  canTransferOwnership: boolean;
  /** Owner-only (active cloud workspace): close/archive or delete workspace */
  canCloseWorkspace: boolean;
  /** Strictly reflects whether educational/study data is read-only for this role */
  isReadOnly: boolean;
  /** True only for verified Super Admin (مدیر کل نرم‌افزار) */
  isSuperAdmin: boolean;
}

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceMemberRole, string> = {
  super_admin: 'مدیر کل نرم‌افزار',
  manager: 'مدیر فضای کاری',
  student: 'دانش‌آموز',
  parent: 'والدین',
  counselor: 'مشاور',
};

export const WORKSPACE_ROLE_DESCRIPTIONS: Record<WorkspaceMemberRole, string> = {
  super_admin: 'دسترسی کامل و نامحدود به تمام امکانات، تنظیمات، گزارش‌ها و بررسی غیرمخرب فضای کاری دانش‌آموزان بدون تغییر مالکیت یا نقش آن‌ها',
  manager: 'دسترسی کامل به داده‌ها، تنظیمات و ضرایب مدیریتی، مدیریت اعضا و نقش‌ها، دعوت کاربران، پشتیبان‌گیری و انتقال مالکیت',
  student: 'ایجاد و ویرایش دروس و برنامه‌های روزانه، ثبت عملکرد، همگام‌سازی ابری و شخصی‌سازی ظاهر (مالک فضای کاری با امکان دعوت والدین و مشاور)',
  parent: 'مشاهده برنامه‌ها، گزارش عملکرد و پیشرفت تحصیلی؛ امکان ویرایش فقط در صورت اعطای مجوز صریح توسط مالک فضای کاری',
  counselor: 'مشاهده برنامه‌ها و گزارش‌ها؛ امکان ویرایش برنامه فقط در صورت فعال‌سازی مجوز توسط مالک فضای کاری',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  active: 'فعال',
  pending: 'در انتظار تأیید',
  disabled: 'محدودشده',
  rejected: 'ردشده',
  none: 'متصل نشده',
};

export function resolveEffectivePermissions(params: {
  connectionMode: 'offline' | 'cloud';
  role: WorkspaceMemberRole;
  membershipStatus: MembershipStatus;
  isOwner?: boolean;
  counselorCanEdit?: boolean;
  memberCanEdit?: boolean;
  isInspectingOtherWorkspace?: boolean;
}): EffectivePermissions {
  const { connectionMode, role, membershipStatus } = params;
  const hasActiveCloudWorkspace = connectionMode === 'cloud' && membershipStatus === 'active';
  const isDisabledInWorkspace = connectionMode === 'cloud' && membershipStatus === 'disabled';
  const isActiveOwner = hasActiveCloudWorkspace && Boolean(params.isOwner);
  const explicitEditGrant = Boolean(params.memberCanEdit ?? params.counselorCanEdit);
  const isInspecting = Boolean(params.isInspectingOtherWorkspace);

  switch (role) {
    case 'super_admin':
      return {
        role: 'super_admin',
        connectionMode,
        membershipStatus,
        canViewData: true,
        canEditPlans: !isInspecting,
        canEditPerformances: !isInspecting,
        canEditSubjects: !isInspecting,
        canEditAppearance: true,
        canUseCloudSync: true,
        canSyncWithCloud: hasActiveCloudWorkspace && !isInspecting,
        canManageCoefficients: true,
        canManageMembers: hasActiveCloudWorkspace && !isInspecting,
        canManageInvites: hasActiveCloudWorkspace && !isInspecting,
        canManageWorkspaceSettings: true,
        canBackupRestore: !isInspecting,
        canManageSampleData: !isInspecting,
        // Never alter student workspace ownership during inspection
        canTransferOwnership: isActiveOwner && !isInspecting,
        canCloseWorkspace: isActiveOwner && !isInspecting,
        isReadOnly: isInspecting,
        isSuperAdmin: true,
      };

    case 'manager':
      return {
        role: 'manager',
        connectionMode,
        membershipStatus,
        canViewData: !isDisabledInWorkspace,
        canEditPlans: !isDisabledInWorkspace,
        canEditPerformances: !isDisabledInWorkspace,
        canEditSubjects: !isDisabledInWorkspace,
        canEditAppearance: true,
        canUseCloudSync: true,
        canSyncWithCloud: hasActiveCloudWorkspace,
        canManageCoefficients: !isDisabledInWorkspace,
        canManageMembers: hasActiveCloudWorkspace,
        canManageInvites: hasActiveCloudWorkspace,
        canManageWorkspaceSettings: !isDisabledInWorkspace,
        canBackupRestore: !isDisabledInWorkspace,
        canManageSampleData: !isDisabledInWorkspace,
        canTransferOwnership: isActiveOwner,
        canCloseWorkspace: isActiveOwner,
        isReadOnly: isDisabledInWorkspace,
        isSuperAdmin: false,
      };

    case 'student':
      return {
        role: 'student',
        connectionMode,
        membershipStatus,
        canViewData: !isDisabledInWorkspace,
        canEditPlans: !isDisabledInWorkspace,
        canEditPerformances: !isDisabledInWorkspace,
        canEditSubjects: !isDisabledInWorkspace,
        canEditAppearance: true,
        canUseCloudSync: true,
        canSyncWithCloud: hasActiveCloudWorkspace,
        // Student role never alters management coefficients/admin settings/backups,
        // while Owner+Student retains workspace ownership controls (members, invites, close)
        // and may optionally load/clear sample data manually in Settings.
        canManageCoefficients: false,
        canManageMembers: isActiveOwner,
        canManageInvites: isActiveOwner,
        canManageWorkspaceSettings: false,
        canBackupRestore: false,
        canManageSampleData: !isDisabledInWorkspace,
        canTransferOwnership: isActiveOwner,
        canCloseWorkspace: isActiveOwner,
        isReadOnly: isDisabledInWorkspace,
        isSuperAdmin: false,
      };

    case 'counselor': {
      const allowEdit = !isDisabledInWorkspace && explicitEditGrant;
      return {
        role: 'counselor',
        connectionMode,
        membershipStatus,
        canViewData: !isDisabledInWorkspace,
        canEditPlans: allowEdit,
        canEditPerformances: allowEdit,
        canEditSubjects: allowEdit,
        canEditAppearance: true,
        canUseCloudSync: true,
        canSyncWithCloud: hasActiveCloudWorkspace && allowEdit,
        canManageCoefficients: false,
        canManageMembers: false,
        canManageInvites: false,
        canManageWorkspaceSettings: false,
        canBackupRestore: false,
        canManageSampleData: false,
        canTransferOwnership: false,
        canCloseWorkspace: false,
        isReadOnly: !allowEdit,
        isSuperAdmin: false,
      };
    }

    case 'parent':
    default: {
      // Parent is read-only by default; Owner may explicitly grant edit access via `canEditPlans`
      const allowEdit = !isDisabledInWorkspace && explicitEditGrant;
      return {
        role: 'parent',
        connectionMode,
        membershipStatus,
        canViewData: !isDisabledInWorkspace,
        canEditPlans: allowEdit,
        canEditPerformances: allowEdit,
        canEditSubjects: allowEdit,
        canEditAppearance: true,
        canUseCloudSync: true,
        canSyncWithCloud: hasActiveCloudWorkspace && allowEdit,
        canManageCoefficients: false,
        canManageMembers: false,
        canManageInvites: false,
        canManageWorkspaceSettings: false,
        canBackupRestore: false,
        canManageSampleData: false,
        canTransferOwnership: false,
        canCloseWorkspace: false,
        isReadOnly: !allowEdit,
        isSuperAdmin: false,
      };
    }
  }
}
