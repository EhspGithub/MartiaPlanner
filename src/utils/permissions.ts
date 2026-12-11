/**
 * MartiaPlanner — Central RBAC Permission Matrix
 *
 * Defines authoritative role capabilities for StudentWorkspaces:
 * - manager (مدیر فضای کاری): Full educational CRUD, member/role management, invites, workspace settings, backup/restore, ownership transfer.
 * - student (دانش‌آموز): Create/edit plans, log performance, view reports/XP, customize appearance, view sync status. No member or workspace administration.
 * - parent (والدین): Strictly read-only access to plans, performances, reports, and progress.
 * - counselor (مشاور): View permitted data; may edit plans/performances ONLY when manager explicitly enables `canEditPlans`.
 */

export type WorkspaceMemberRole = 'manager' | 'student' | 'parent' | 'counselor';
export type MembershipStatus = 'active' | 'pending' | 'disabled' | 'rejected' | 'none';

export interface EffectivePermissions {
  role: WorkspaceMemberRole;
  membershipStatus: MembershipStatus;
  canViewData: boolean;
  canEditPlans: boolean;
  canEditPerformances: boolean;
  canEditSubjects: boolean;
  canEditAppearance: boolean;
  canManageMembers: boolean;
  canManageInvites: boolean;
  canManageWorkspaceSettings: boolean;
  canBackupRestore: boolean;
  canTransferOwnership: boolean;
  isReadOnly: boolean;
}

export const WORKSPACE_ROLE_LABELS: Record<WorkspaceMemberRole, string> = {
  manager: 'مدیر فضای کاری',
  student: 'دانش‌آموز',
  parent: 'والدین',
  counselor: 'مشاور',
};

export const WORKSPACE_ROLE_DESCRIPTIONS: Record<WorkspaceMemberRole, string> = {
  manager: 'دسترسی کامل به داده‌ها، مدیریت اعضا و نقش‌ها، دعوت کاربران، تنظیمات دیتابیس و انتقال مالکیت',
  student: 'ثبت و ویرایش برنامه‌های روزانه، ثبت عملکرد، مشاهده گزارش‌ها و شخصی‌سازی ظاهر برنامه',
  parent: 'مشاهده فقط‌خواندنی برنامه‌ها، گزارش عملکرد، پیشرفت تحصیلی و وضعیت همگام‌سازی',
  counselor: 'مشاهده برنامه‌ها و گزارش‌ها؛ امکان ویرایش برنامه فقط در صورت فعال‌سازی مجوز توسط مدیر',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  active: 'فعال',
  pending: 'در انتظار تأیید مدیر',
  disabled: 'غیرفعال',
  rejected: 'ردشده',
  none: 'عضو نیستید',
};

export function resolveEffectivePermissions(params: {
  connectionMode: 'offline' | 'cloud';
  role: WorkspaceMemberRole;
  membershipStatus: MembershipStatus;
  isOwner?: boolean;
  counselorCanEdit?: boolean;
}): EffectivePermissions {
  // In 100% local offline mode, the device owner always has full local control
  if (params.connectionMode === 'offline') {
    return {
      role: 'manager',
      membershipStatus: 'active',
      canViewData: true,
      canEditPlans: true,
      canEditPerformances: true,
      canEditSubjects: true,
      canEditAppearance: true,
      canManageMembers: false,
      canManageInvites: false,
      canManageWorkspaceSettings: true,
      canBackupRestore: true,
      canTransferOwnership: false,
      isReadOnly: false,
    };
  }

  // In online mode, unapproved / disabled / non-members cannot edit or view cloud workspace data
  if (params.membershipStatus !== 'active') {
    return {
      role: params.role,
      membershipStatus: params.membershipStatus,
      canViewData: false,
      canEditPlans: false,
      canEditPerformances: false,
      canEditSubjects: false,
      canEditAppearance: true,
      canManageMembers: false,
      canManageInvites: false,
      canManageWorkspaceSettings: false,
      canBackupRestore: false,
      canTransferOwnership: false,
      isReadOnly: true,
    };
  }

  switch (params.role) {
    case 'manager':
      return {
        role: 'manager',
        membershipStatus: 'active',
        canViewData: true,
        canEditPlans: true,
        canEditPerformances: true,
        canEditSubjects: true,
        canEditAppearance: true,
        canManageMembers: true,
        canManageInvites: true,
        canManageWorkspaceSettings: true,
        canBackupRestore: true,
        canTransferOwnership: Boolean(params.isOwner),
        isReadOnly: false,
      };

    case 'student':
      return {
        role: 'student',
        membershipStatus: 'active',
        canViewData: true,
        canEditPlans: true,
        canEditPerformances: true,
        canEditSubjects: true,
        canEditAppearance: true,
        canManageMembers: false,
        canManageInvites: false,
        canManageWorkspaceSettings: false,
        canBackupRestore: true,
        canTransferOwnership: false,
        isReadOnly: false,
      };

    case 'counselor': {
      const allowEdit = Boolean(params.counselorCanEdit);
      return {
        role: 'counselor',
        membershipStatus: 'active',
        canViewData: true,
        canEditPlans: allowEdit,
        canEditPerformances: allowEdit,
        canEditSubjects: allowEdit,
        canEditAppearance: true,
        canManageMembers: false,
        canManageInvites: false,
        canManageWorkspaceSettings: false,
        canBackupRestore: false,
        canTransferOwnership: false,
        isReadOnly: !allowEdit,
      };
    }

    case 'parent':
    default:
      return {
        role: 'parent',
        membershipStatus: 'active',
        canViewData: true,
        canEditPlans: false,
        canEditPerformances: false,
        canEditSubjects: false,
        canEditAppearance: true,
        canManageMembers: false,
        canManageInvites: false,
        canManageWorkspaceSettings: false,
        canBackupRestore: false,
        canTransferOwnership: false,
        isReadOnly: true,
      };
  }
}
