import { portableInvite } from '../utils/inviteCode';
import React, { useState, useEffect, useRef } from 'react';
import { AppSelect } from './ui/AppSelect';
import {
  Cloud,
  HardDrive,
  RefreshCw,
  Copy,
  Check,
  Share2,
  AlertTriangle,
  CheckCircle2,
  ArrowUpCircle,
  ArrowDownCircle,
  Download,
  GitMerge,
  ShieldCheck,
  Users,
  UserPlus,
  PlusCircle,
  LogOut,
  KeyRound,
  Crown,
  Ban,
  UserCheck,
  Trash2,
  WifiOff,
  FileClock,
  ChevronDown,
  ChevronUp,
  X,
  Wrench,
  Lock,
  Mail,
  Archive,
  Info,
  Eye,
} from 'lucide-react';
import {
  firebaseCloudSync,
  type CloudSyncStatus,
  type ConnectionModeType,
  type WorkspaceMemberRecord,
} from '../services/firebaseCloudSync.ts';
import { api } from '../services/api.ts';
import { toPersianDigits, formatJalaliNumeric } from '../utils/jalali.ts';
import { localManagerEnabled, loadUserAccount, USER_ACCOUNT_EVENT_NAME, type LocalUserAccount } from '../utils/userAccount.ts';
import {
  WORKSPACE_ROLE_LABELS,
  type WorkspaceMemberRole,
} from '../utils/permissions.ts';
import { CloudInfrastructureDrawer } from './CloudInfrastructureDrawer.tsx';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';

interface DatabaseConnectionViewProps {
  onDataSynced?: () => Promise<void> | void;
  onNavigateToProfile?: () => void;
}

function formatSyncTimeFa(iso: string | null): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const timeStr = d.toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' });
    const dateStr = formatJalaliNumeric(iso.slice(0, 10));
    return `${dateStr} ساعت ${toPersianDigits(timeStr)}`;
  } catch {
    return '—';
  }
}

const SYNC_STATE_META: Record<
  CloudSyncStatus['syncState'],
  { label: string; badgeClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  offline_local: {
    label: 'استفاده شخصی (آفلاین)',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
    icon: HardDrive,
  },
  service_ready: {
    label: 'سرویس متصل است · فضای کاری انتخاب نشده',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2,
  },
  synced: {
    label: 'متصل · همگام‌سازی انجام شد',
    badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: CheckCircle2,
  },
  syncing: {
    label: 'در حال همگام‌سازی',
    badgeClass: 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800',
    icon: RefreshCw,
  },
  pending_changes: {
    label: 'تغییرات در انتظار ارسال',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: RefreshCw,
  },
  disconnected: {
    label: 'اتصال قطع شده',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    icon: WifiOff,
  },
  error: {
    label: 'خطا در همگام‌سازی',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: AlertTriangle,
  },
  needs_check: {
    label: 'نیاز به بررسی اتصال',
    badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: AlertTriangle,
  },
};

export const DatabaseConnectionView: React.FC<DatabaseConnectionViewProps> = ({
  onDataSynced,
}) => {
  const [status, setStatus] = useState<CloudSyncStatus>(() => firebaseCloudSync.getStatus());
  const [localAccount, setLocalAccount] = useState<LocalUserAccount | null>(() => loadUserAccount());

  // Create Workspace Form (Minimal: Name + Optional Description + Local Data Migration choice)
  const [newWsName, setNewWsName] = useState<string>(
    localAccount?.fullName ? `فضای کاری ${localAccount.fullName}` : 'فضای کاری مطالعاتی'
  );
  const [newWsDesc, setNewWsDesc] = useState<string>('');
  const [migrateLocalData, setMigrateLocalData] = useState<boolean>(true);

  // Join by Invite Code Form (ONLY Invite Code + Display Name — zero technical fields!)
  const [inviteCodeInput, setInviteCodeInput] = useState<string>(()=>firebaseCloudSync.registrationInvite());
  const [joinDisplayName, setJoinDisplayName] = useState<string>(
    localAccount?.fullName || status.collaboratorName || ''
  );

  // Invite Creation Controls (Owner Only)
  const [inviteRole, setInviteRole] = useState<WorkspaceMemberRole>('parent');
  const [inviteCanEdit, setInviteCanEdit] = useState<boolean>(false);
  const [inviteExpiryHours, setInviteExpiryHours] = useState<number>(720);
  const [inviteMaxUses, setInviteMaxUses] = useState<number>(1);
  const [revokePrevOnRotate, setRevokePrevOnRotate] = useState<boolean>(false);
  const [showInviteAdvanced, setShowInviteAdvanced] = useState<boolean>(false);

  // Member & Workspace Lifecycle Confirmations
  const [transferTarget, setTransferTarget] = useState<WorkspaceMemberRecord | null>(null);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState<boolean>(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState<boolean>(false);
  const [showAuditLogs, setShowAuditLogs] = useState<boolean>(false);
  const [showTechErrorDetail, setShowTechErrorDetail] = useState<boolean>(false);

  // Super Admin Non-Destructive Student Workspace Inspector
  const [inspectCodeInput, setInspectCodeInput] = useState<string>('');

  // Optional Identity Linking / Device Recovery Drawer
  const [showIdentitySection, setShowIdentitySection] = useState<boolean>(false);
  const [identityTab, setIdentityTab] = useState<'link' | 'recover'>('link');
  const [identityEmail, setIdentityEmail] = useState<string>('');
  const [identityPassword, setIdentityPassword] = useState<string>('');

  // Technical Infrastructure Drawer (Hidden from regular UX)
  const isLocalAdmin =
    status.permissions.isSuperAdmin ||
    (localManagerEnabled() && localAccount?.userType === 'manager');
  const [infraDrawerOpen, setInfraDrawerOpen] = useState<boolean>(false);

  // Conflict resolution per-record choices
  const [perRecordChoices, setPerRecordChoices] = useState<Record<string, 'local' | 'remote'>>({});
  const [showConflictDetails, setShowConflictDetails] = useState<boolean>(false);

  // Feedback & Busy State
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const unsub = firebaseCloudSync.subscribeStatus((next) => {
      setStatus(next);
    });
    const onAccountUpdated = (e: Event) => {
      const detail = (e as CustomEvent<LocalUserAccount | null>).detail;
      const acct = detail !== undefined ? detail : loadUserAccount();
      setLocalAccount(acct);
      if (acct?.fullName) {
        setJoinDisplayName((prev) => (prev ? prev : acct.fullName));
      }
    };
    window.addEventListener(USER_ACCOUNT_EVENT_NAME, onAccountUpdated);
    return () => {
      unsub();
      window.removeEventListener(USER_ACCOUNT_EVENT_NAME, onAccountUpdated);
    };
  }, []);

  useEffect(() => {
    if (!status.pendingSyncConflict) {
      setPerRecordChoices({});
      setShowConflictDetails(false);
    } else {
      const defaults: Record<string, 'local' | 'remote'> = {};
      for (const rec of status.pendingSyncConflict.diff.conflictingRecords) {
        defaults[rec.key] = rec.recommendedSide;
      }
      setPerRecordChoices(defaults);
    }
  }, [status.pendingSyncConflict]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setFeedback((cur) => (cur?.text === text ? null : cur));
    }, 6000);
  };

  const handleCopy = async (key: string, value: string, successText?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (successText) showToast('success', successText);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey(null);
      }, 2000);
    } catch { showToast('error','کپی انجام نشد. از اشتراک‌گذاری استفاده کن.'); }
  };

  const shareCode = (code: string) => status.provider === 'supabase'
    ? portableInvite(code, status.supabaseUrl, status.supabaseAnonKey) : code;

  const handleShareInvite = async (code: string) => {
    const shareText = `دعوت به فضای کاری «${status.workspaceName}» در M Planner\nموتور: ${status.provider==='firebase'?'Firebase':'Supabase'}\nکد دعوت اختصاصی: ${shareCode(code)}\n\nدر برنامه M Planner، وارد بخش «تنظیمات ← اتصال و فضای ابری» شوید، «استفاده مشترک» را انتخاب کنید و کد بالا را در قسمت «پیوستن با کد دعوت» وارد نمایید.`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `دعوت به ${status.workspaceName}`,
          text: shareText,
        });
        return;
      } catch {
        // Fallback to clipboard if user cancels or share unsupported
      }
    }
    await handleCopy(`share-${code}`, shareText, 'متن آماده دعوت همراه با کد کپی شد؛ اکنون می‌توانید آن را در پیام‌رسان ارسال کنید.');
  };

  const handleSwitchMode = async (mode: ConnectionModeType) => {
    setBusyAction(`mode-${mode}`);
    setFeedback(null);
    await firebaseCloudSync.setConnectionMode(mode);
    setBusyAction(null);
    if (mode === 'offline') {
      showToast('success', 'حالت استفاده شخصی فعال شد. اطلاعات شما فقط روی همین دستگاه نگهداری می‌شوند.');
    } else {
      showToast('success', 'حالت فضای ابری فعال شد. اکنون می‌توانید فضای کاری جدید بسازید یا با کد دعوت بپیوندید.');
    }
  };

  const [,refreshNotices]=useState(0);
  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWsName.trim()) {
      showToast('error', 'لطفاً نام فضای کاری را وارد کنید.');
      return;
    }
    setBusyAction('create-ws');
    const res = await firebaseCloudSync.createNewWorkspace(newWsName, {
      description: newWsDesc,
      migrateLocalData,
      inviteRole: 'parent',
      inviteCanEdit: false,
      inviteExpiresHours: 720,
      inviteMaxUses: 1,
    });
    setBusyAction(null);
    if (res.success && res.inviteCode) {
      setNewWsDesc('');
      showToast(
        'success',
        `فضای کاری با موفقیت ایجاد شد و کد دعوت اختصاصی (${res.inviteCode}) آماده اشتراک‌گذاری با والدین است.`
      );
      if (onDataSynced) await onDataSynced();
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleJoinByInviteCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCodeInput.trim()) {
      showToast('error', 'لطفاً کد دعوت دریافت‌شده را وارد کنید.');
      return;
    }
    setBusyAction('join-invite');
    const res = await firebaseCloudSync.joinWorkspaceByInviteCode(inviteCodeInput, joinDisplayName);
    setBusyAction(null);
    if (res.success) {
      firebaseCloudSync.stageRegistrationInvite('');
      setInviteCodeInput('');
      showToast('success', res.message || 'با موفقیت به فضای کاری متصل شدید.');
      if (onDataSynced) await onDataSynced();
    } else {
      showToast('error', res.message || 'اتصال با این کد دعوت ناموفق بود.');
    }
  };

  const handleCreateOrRotateInvite = async (forceRevokePrevious = false) => {
    setBusyAction('create-invite');
    const res = await firebaseCloudSync.createWorkspaceInvite(inviteRole, {
      canEditPlans: inviteRole === 'student' ? true : inviteCanEdit,
      expiresHours: inviteExpiryHours,
      maxUses: inviteMaxUses,
      revokePrevious: forceRevokePrevious || revokePrevOnRotate,
    });
    setBusyAction(null);
    if (res.success && res.inviteCode) {
      showToast('success', `کد دعوت جدید (${res.inviteCode}) تولید شد.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleRevokeInvite = async (code: string) => {
    setBusyAction(`revoke-${code}`);
    const res = await firebaseCloudSync.revokeWorkspaceInvite(code);
    setBusyAction(null);
    if (res.success) {
      showToast('success', 'کد دعوت انتخاب‌شده با موفقیت لغو شد و دیگر قابل استفاده نیست.');
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleLeaveWorkspace = async () => {
    setBusyAction('leave-ws');
    const res = await firebaseCloudSync.leaveWorkspaceOnServer();
    setBusyAction(null);
    setConfirmLeaveOpen(false);
    if (res.success) {
      showToast('success', 'از فضای کاری خارج شدید. اطلاعات اصلی فضای کاری بدون تغییر باقی ماند.');
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleCloseWorkspace = async () => {
    setBusyAction('close-ws');
    const res = await firebaseCloudSync.closeCurrentWorkspace();
    setBusyAction(null);
    setConfirmCloseOpen(false);
    if (res.success) {
      showToast('success', 'فضای کاری بسته شد و تمام کدهای دعوت آن لغو گردید. نسخه محلی شما روی دستگاه حفظ شده است.');
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleMemberRoleChange = async (member: WorkspaceMemberRecord, nextRole: WorkspaceMemberRole) => {
    setBusyAction(`role-${member.uid}`);
    const res = await firebaseCloudSync.updateMemberRoleAndStatus(member, { role: nextRole });
    setBusyAction(null);
    if (res.success) {
      showToast('success', `نقش ${member.displayName} به «${WORKSPACE_ROLE_LABELS[nextRole]}» تغییر یافت.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleToggleMemberEdit = async (member: WorkspaceMemberRecord, allow: boolean) => {
    setBusyAction(`edit-${member.uid}`);
    const res = await firebaseCloudSync.updateMemberRoleAndStatus(member, { canEditPlans: allow });
    setBusyAction(null);
    if (res.success) {
      showToast(
        'success',
        allow
          ? `مجوز ویرایش اطلاعات برای «${member.displayName}» فعال شد.`
          : `دسترسی «${member.displayName}» به حالت فقط مشاهده تغییر یافت.`
      );
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleToggleMemberStatus = async (member: WorkspaceMemberRecord) => {
    const nextStatus = member.status === 'active' ? 'disabled' : 'active';
    setBusyAction(`status-${member.uid}`);
    const res = await firebaseCloudSync.updateMemberRoleAndStatus(member, { status: nextStatus });
    setBusyAction(null);
    if (res.success) {
      showToast(
        'success',
        nextStatus === 'disabled'
          ? `دسترسی ${member.displayName} محدود شد.`
          : `دسترسی ${member.displayName} مجدداً فعال شد.`
      );
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleRemoveMember = async (member: WorkspaceMemberRecord) => {
    setBusyAction(`remove-${member.uid}`);
    const res = await firebaseCloudSync.removeMember(member);
    setBusyAction(null);
    if (res.success) {
      showToast('success', `عضویت ${member.displayName} حذف شد (اطلاعات فضای کاری بدون تغییر باقی ماند).`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleConfirmOwnershipTransfer = async () => {
    if (!transferTarget) return;
    setBusyAction('transfer-owner');
    const res = await firebaseCloudSync.transferWorkspaceOwnership(transferTarget);
    setBusyAction(null);
    setTransferTarget(null);
    if (res.success) {
      showToast('success', `مالکیت فضای کاری به «${transferTarget.displayName}» منتقل شد.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleIdentityEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identityEmail.trim() || identityPassword.length < 6) {
      showToast('error', 'ایمیل معتبر و رمز عبور حداقل ۶ کاراکتری وارد کنید.');
      return;
    }
    setBusyAction('identity-email');
    if (identityTab === 'link') {
      const res = await firebaseCloudSync.linkAccountWithEmail(identityEmail, identityPassword);
      setBusyAction(null);
      if (res.success) {
        setIdentityPassword('');
        showToast('success', res.message || 'حساب شما به ایمیل پیوند داده شد.');
      } else {
        showToast('error', res.message || 'پیوند ایمیل ناموفق بود.');
      }
    } else {
      const ok =
        status.provider === 'supabase'
          ? await firebaseCloudSync.signInSupabaseWithEmail(identityEmail, identityPassword, 'signin')
          : await firebaseCloudSync.signInFirebaseWithEmail(identityEmail, identityPassword);
      setBusyAction(null);
      if (ok) {
        setIdentityPassword('');
        showToast('success', 'حساب قبلی شما بازیابی شد و فهرست فضاهای کاری به‌روزرسانی گردید.');
      }
    }
  };

  const handleIdentityGoogle = async () => {
    setBusyAction('identity-google');
    if (identityTab === 'link') {
      const res = await firebaseCloudSync.linkAccountWithGoogle();
      setBusyAction(null);
      if (res.success) {
        showToast('success', res.message || 'پیوند با حساب گوگل انجام شد.');
      } else if (res.message) {
        showToast('error', res.message);
      }
    } else {
      const ok =
        status.provider === 'supabase'
          ? await firebaseCloudSync.signInSupabaseWithGoogle()
          : await firebaseCloudSync.signInWithGoogleForFirebase();
      setBusyAction(null);
      if (ok) {
        showToast('success', 'بازیابی حساب با گوگل انجام شد.');
      }
    }
  };

  const handleDownloadSafetyBackup = async () => {
    try {
      const dump = await api.exportBackup();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MartiaPlanner-SafetyBackup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('success', 'نسخه پشتیبان احتیاطی روی دستگاه ذخیره شد.');
    } catch {
      showToast('error', 'خطا در تهیه نسخه پشتیبان احتیاطی.');
    }
  };

  const handleResolveConflict = async (action: 'smart_merge' | 'use_cloud' | 'use_local' | 'cancel') => {
    setBusyAction(`conflict-${action}`);
    const ok = await firebaseCloudSync.resolveConflictWithAction(
      action,
      action === 'smart_merge' ? perRecordChoices : undefined
    );
    setBusyAction(null);
    if (ok) {
      if (action !== 'cancel' && onDataSynced) await onDataSynced();
      const labels: Record<typeof action, string> = {
        smart_merge: 'ادغام هوشمند بدون تکرار با موفقیت انجام شد.',
        use_cloud: 'نسخه فضای ابری با موفقیت روی دستگاه دریافت شد.',
        use_local: 'نسخه محلی شما با موفقیت در فضای ابری ذخیره شد.',
        cancel: 'عملیات لغو شد و هیچ تغییری اعمال نگردید.',
      };
      showToast('success', labels[action]);
    }
  };

  const syncMeta = SYNC_STATE_META[status.syncState];
  const SyncStateIcon = syncMeta.icon;
  const isOnlineMode = status.connectionMode === 'cloud';
  const hasActiveWorkspace = isOnlineMode && Boolean(status.workspaceId) && status.membershipStatus === 'active';
  const activeInvites = status.invites.filter(i => i.isActive && !i.revokedAt &&
    (!i.expiresAt || Date.parse(i.expiresAt) > Date.now()) && (!i.maxUses || i.usedCount < i.maxUses))
    .sort((a,b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  const primaryActiveInvite = activeInvites[0] || null;
  const activeMembers = status.members.filter((m) => m.status === 'active');
  const ownerMember = status.members.find((m) => m.isOwner) || null;
  const studentMember = status.members.find((m) => m.role === 'student') || ownerMember;

  return (
    <div className="space-y-5">
      {/* =====================================================================
          SECTION 1: USAGE MODE (استفاده شخصی vs استفاده مشترک فضای ابری)
      ===================================================================== */}
      <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <MartiaIcon3D name="cloud-sync" size={44} />
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                اتصال و فضای ابری
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                شیوه نگهداری و اشتراک‌گذاری اطلاعات مطالعاتی خود را انتخاب کنید.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start">
            {isOnlineMode && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-black whitespace-nowrap ${
 status.provider === 'supabase'
 ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
 : 'border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
 }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
 status.isConnected
 ? 'bg-emerald-500 '
 : status.isInfrastructureConfigured
 ? 'bg-amber-500'
 : 'bg-slate-400'
 }`}
                />
                <span>موتور ابری: {status.provider === 'supabase' ? 'Supabase' : 'Firebase'}</span>
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black whitespace-nowrap shrink-0 ${syncMeta.badgeClass}`}
            >
              <SyncStateIcon
                className={`w-3.5 h-3.5 ${status.syncState === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span>{status.pendingSyncConflict ? 'نیاز به بررسی تعارض' :
                status.syncState === 'synced' && !status.autoSyncEnabled ? 'متصل · همگام‌سازی دستی' : syncMeta.label}</span>
            </span>
          </div>
        </div>

        {/* Two Clean Usage Mode Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSwitchMode('offline')}
            className={`text-right rounded-2xl border p-4 transition-colors duration-150 cursor-pointer space-y-2 ${
 !isOnlineMode
 ? 'border-[var(--mp-brand-600)] bg-[#F5F3FF] dark:bg-[#231B45] ring-2 ring-[#6338F6]/20'
 : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 hover:border-indigo-300'
 }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
 !isOnlineMode
 ? 'bg-[var(--mp-brand-600)] text-white'
 : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
 }`}
                >
                  <HardDrive className="w-4 h-4" />
                </div>
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  استفاده شخصی
                </span>
              </div>
              {!isOnlineMode && <CheckCircle2 className="w-5 h-5 text-[var(--mp-brand-600)] shrink-0" />}
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
              اطلاعات فقط روی دستگاه شما نگهداری می‌شود و از فضای کاری مشترک استفاده نمی‌کنید.
            </p>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSwitchMode('cloud')}
            className={`text-right rounded-2xl border p-4 transition-colors duration-150 cursor-pointer space-y-2 ${
 isOnlineMode
 ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35 ring-2 ring-emerald-500/20'
 : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 hover:border-emerald-300'
 }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
 isOnlineMode
 ? 'bg-emerald-600 text-white'
 : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
 }`}
                >
                  <Cloud className="w-4 h-4" />
                </div>
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  استفاده مشترک (فضای ابری)
                </span>
              </div>
              {isOnlineMode && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
              اطلاعات ابتدا روی دستگاه ذخیره می‌شود و با اتصال اینترنت بین اعضای مجاز همگام می‌شود.
            </p>
          </button>
        </div>

        {isOnlineMode && <div className="grid gap-3 sm:grid-cols-2 items-center text-sm">
          <div className="min-w-0">
            <label htmlFor="cloud-engine" className="block mb-1 font-bold">موتور ابری</label>
            <AppSelect id="cloud-engine" value={status.provider} onChange={async value=>{
              if(value===status.provider || (value!=='firebase' && value!=='supabase')) return;
              if(status.workspaceId || status.hasPendingOfflineChanges || status.isSyncing || status.pendingSyncConflict || busyAction){
                showToast('error','ابتدا تغییرات را همگام و از فضای جاری جدا کن. عضویت و داده‌ها را حذف نکن.');
                return;
              }
              if(!window.confirm('تغییر موتور اطلاعات را منتقل نمی‌کند. اطلاعات محلی و فضای قبلی روی سرویس خود باقی می‌مانند. ادامه می‌دهی؟')) return;
              setBusyAction('provider');
              try {await firebaseCloudSync.setProvider(value);}
              finally {setBusyAction(null);}
            }}>
              <option value="firebase">Firebase</option><option value="supabase">Supabase</option>
            </AppSelect>
          </div>
          <div className="space-y-1 text-xs leading-6" role="status">
            <b>{status.syncState==='service_ready'?'سرویس متصل':status.isConnected && status.isNetworkOnline?'متصل':status.isSyncing?'در حال اتصال':'قطع شده'} · همگام‌سازی {status.pendingSyncConflict?'نیازمند بررسی تعارض':status.errorMessage?'خطا':status.isSyncing?'در حال انجام':status.hasPendingOfflineChanges?'در انتظار':status.isConnected && status.lastSyncedAt?'انجام شد':status.cloudUser && !status.workspaceId?'بدون فضای کاری':'متوقف'}</b>
            <p>{localAccount?.userType === 'parent' || localAccount?.userType === 'counselor'
              ? 'کد دعوت جدید، سرویس درست را انتخاب می‌کند. برای کد قدیمی، سرویس دانش‌آموز را انتخاب کن.'
              : 'هر دو دستگاه باید به یک پروژهٔ ابری وصل باشند.'}</p>
            {hasActiveWorkspace && <p>{status.workspaceName} · {WORKSPACE_ROLE_LABELS[status.memberRole]} · {status.permissions.isReadOnly?'فقط مشاهده':'امکان ویرایش'} · {toPersianDigits(status.members.filter(m=>m.status==='active').length)} عضو فعال</p>}
          </div>
        </div>}

        {/* Toast Feedback */}
        {feedback && (
          <div
            role="status"
            className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-2 ${
 feedback.type === 'success'
 ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
 : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
 }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="p-1 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Friendly Persian Error Banner + Optional Technical Detail Collapse */}
        {status.errorMessage && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 space-y-2">
            <div className="flex items-start justify-between gap-2 font-bold">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{status.errorMessage}</span>
              </div>
              {status.technicalErrorDetail && (
                <button
                  type="button"
                  onClick={() => setShowTechErrorDetail((p) => !p)}
                  className="text-[11px] underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {showTechErrorDetail ? 'بستن گزارش خطا' : 'گزارش خطا'}
                </button>
              )}
            </div>
            {showTechErrorDetail && status.technicalErrorDetail && (
              <pre
                dir="ltr"
                className="rounded-xl bg-rose-950/10 dark:bg-black/30 p-2.5 text-[10px] font-mono overflow-x-auto whitespace-pre-wrap"
              >
                {status.technicalErrorDetail}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* =====================================================================
          SUPER ADMIN NON-DESTRUCTIVE WORKSPACE INSPECTOR
      ===================================================================== */}
      {status.permissions.isSuperAdmin && (
        <section className="mp-card rounded-[24px] border-2 border-indigo-300 dark:border-indigo-700 bg-indigo-50/40 dark:bg-indigo-950/25 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                <Eye className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  ورود و بررسی فضای کاری دانش‌آموز (حالت نظارت مدیر کل نرم‌افزار)
                </h3>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  کد فضای کاری (MARTIA-...) یا کد دعوت دانش‌آموز (MP-...) را وارد کنید تا داده‌های آن را به‌صورت غیرمخرب بررسی کنید. مالکیت، نقش و اطلاعات دانش‌آموز بدون کوچک‌ترین تغییر حفظ می‌شوند.
                </p>
              </div>
            </div>
            {status.isSuperAdminInspecting && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction('exit-inspect');
                  try {
                    await firebaseCloudSync.exitSuperAdminInspection();
                    await onDataSynced?.();
                    showToast('success', 'از حالت بررسی خارج شدید و فضای کاری شما بازیابی شد.');
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-4 py-2 text-xs font-black cursor-pointer shrink-0"
              >
                خروج از حالت بررسی
              </button>
            )}
          </div>

          {status.isSuperAdminInspecting && (
            <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900/80 p-3.5 text-xs space-y-1.5">
              <div className="font-black text-indigo-800 dark:text-indigo-200">
                در حال بررسی فضای کاری: {status.inspectingWorkspaceName} ({status.inspectingWorkspaceId})
              </div>
              <div className="text-slate-600 dark:text-slate-400 font-semibold">
                مالکیت و نقش دانش‌آموز بدون تغییر حفظ شده است • تعداد اعضای ثبت‌شده: {toPersianDigits(status.members.length)} نفر
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <input
              type="text"
              dir="ltr"
              value={inspectCodeInput}
              onChange={(e) => setInspectCodeInput(e.target.value)}
              placeholder="MARTIA-XXXXXXXX یا MP-XXXX-XXXX-XXXX"
              className="flex-1 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
            />
            <button
              type="button"
              disabled={busyAction !== null || !inspectCodeInput.trim()}
              onClick={async () => {
                setBusyAction('inspect');
                try {
                  const res = await firebaseCloudSync.inspectWorkspaceAsSuperAdmin(inspectCodeInput);
                  if (res.success) {
                    await onDataSynced?.();
                    showToast(
                      'success',
                      `فضای کاری «${res.workspaceName || res.workspaceId}» در حالت بررسی غیرمخرب باز شد.`
                    );
                  } else {
                    showToast('error', res.error || 'امکان ورود به این فضای کاری وجود نداشت.');
                  }
                } finally {
                  setBusyAction(null);
                }
              }}
              className="mp-btn-primary rounded-xl px-5 py-2.5 text-xs sm:text-sm font-black text-white inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 min-h-[44px] shrink-0"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>{busyAction === 'inspect' ? 'در حال بارگذاری...' : 'ورود و بررسی فضای کاری'}</span>
            </button>
          </div>

          {status.provider === 'firebase' && !status.cloudUser?.email && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs">
              <span className="font-bold text-amber-900 dark:text-amber-200">
                برای خواندن فضاهای کاری ابری دانش‌آموزان از سرور Firebase، ورود با حساب گوگل مدیر کل الزامی است.
              </span>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={async () => {
                  setBusyAction('sa-google');
                  try {
                    const res = await firebaseCloudSync.signInSuperAdminWithGoogle();
                    if (res.success) {
                      showToast('success', 'احراز هویت ابری مدیر کل با موفقیت انجام شد.');
                    } else {
                      showToast('error', res.error || 'احراز هویت گوگل ناموفق بود.');
                    }
                  } finally {
                    setBusyAction(null);
                  }
                }}
                className="rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-[11px] font-black cursor-pointer"
              >
                احراز هویت گوگل مدیر کل
              </button>
            </div>
          )}
        </section>
      )}

      {/* =====================================================================
          CONFLICT RESOLUTION PANEL (Tombstone-aware + Per-Record Selection)
      ===================================================================== */}
      {status.pendingSyncConflict && (
        <section className="rounded-[24px] border-2 border-amber-400 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                تفاوت بین اطلاعات دستگاه شما و فضای ابری شناسایی شد
              </h3>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                هیچ اطلاعاتی به‌صورت خودکار حذف یا جایگزین نشده است. روش مورد نظر برای ترکیب اطلاعات را انتخاب کنید:
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-4 space-y-1.5">
              <div className="font-black text-indigo-700 dark:text-indigo-300">نسخه روی دستگاه شما</div>
              <div className="flex justify-between">
                <span className="text-slate-500">برنامه‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.localSummary.plansCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">سوابق آموزشی:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.localSummary.educationalRecordsCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">آخرین تغییر:</span>
                <span className="font-bold">
                  {formatSyncTimeFa(status.pendingSyncConflict.diff.localSummary.latestUpdatedAt)}
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-4 space-y-1.5">
              <div className="font-black text-emerald-700 dark:text-emerald-300">
                نسخه فضای ابری ({status.pendingSyncConflict.remoteUpdatedByName})
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">برنامه‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.remoteSummary.plansCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">سوابق آموزشی:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.remoteSummary.educationalRecordsCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">آخرین تغییر:</span>
                <span className="font-bold">
                  {formatSyncTimeFa(status.pendingSyncConflict.diff.remoteSummary.latestUpdatedAt)}
                </span>
              </div>
            </div>
          </div>

          {status.pendingSyncConflict.diff.conflictingRecords.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowConflictDetails((p) => !p)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-black text-slate-900 dark:text-white cursor-pointer"
              >
                <span>
                  انتخاب دستی موارد متعارض ({toPersianDigits(status.pendingSyncConflict.diff.conflictingRecords.length)} مورد)
                </span>
                {showConflictDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showConflictDetails && (
                <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {status.pendingSyncConflict.diff.conflictingRecords.map((rec) => {
                    const chosen = perRecordChoices[rec.key] || rec.recommendedSide;
                    return (
                      <div key={rec.key} className="p-3.5 space-y-2 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-black text-slate-900 dark:text-white">
                            {rec.title}
                            {rec.date ? ` (${formatJalaliNumeric(rec.date)})` : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPerRecordChoices((prev) => ({ ...prev, [rec.key]: 'local' }))}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
 chosen === 'local'
 ? 'bg-indigo-600 text-white border-indigo-600'
 : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
 }`}
                            >
                              نسخه دستگاه
                            </button>
                            <button
                              type="button"
                              onClick={() => setPerRecordChoices((prev) => ({ ...prev, [rec.key]: 'remote' }))}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
 chosen === 'remote'
 ? 'bg-emerald-600 text-white border-emerald-600'
 : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
 }`}
                            >
                              نسخه فضای ابری
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSafetyBackup}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <Download className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>دریافت پشتیبان احتیاطی</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('smart_merge')}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <GitMerge className="w-4 h-4 shrink-0" />
              <span>ادغام هوشمند بدون تکرار (پیشنهادی)</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('use_cloud')}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <ArrowDownCircle className="w-4 h-4 shrink-0" />
              <span>دریافت نسخه فضای ابری</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null || status.permissions.isReadOnly}
              onClick={() => void handleResolveConflict('use_local')}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-3.5 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <ArrowUpCircle className="w-4 h-4 shrink-0" />
              <span>ارسال نسخه دستگاه</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('cancel')}
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>انصراف</span>
            </button>
          </div>
        </section>
      )}

      {/* =====================================================================
          CLOUD MODE EXPERIENCE (Zero technical jargon!)
      ===================================================================== */}
      {isOnlineMode && (
        <>
          {/* If cloud infrastructure is not yet configured by technical admin */}
          {!status.isInfrastructureConfigured && localAccount?.userType !== 'parent' && localAccount?.userType !== 'counselor' ? (
            <section className="mp-card rounded-[24px] p-5 sm:p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                سرویس فضای ابری نیاز به تنظیم اولیه دارد
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
                زیرساخت ابری این نسخه هنوز توسط مدیر فنی پیکربندی نشده است. پس از تنظیم اولیه، کاربران بدون نیاز به هیچ اطلاعات فنی به فضای کاری متصل می‌شوند.
              </p>
                {isLocalAdmin && <button
                type="button"
                onClick={() => setInfraDrawerOpen(true)}
                className="mp-btn-primary rounded-2xl px-5 py-2.5 text-xs font-black text-white inline-flex items-center gap-2 cursor-pointer"
              >
                <Wrench className="w-4 h-4" />
                <span>تنظیمات فنی زیرساخت ابری</span>
                </button>}
            </section>
          ) : !hasActiveWorkspace ? (
            /* ===============================================================
               SECTION 2A: NO WORKSPACE YET — CREATE OR JOIN WITH INVITE CODE
            =============================================================== */
            <section className="space-y-4">
              {/* Existing Workspaces Quick Reconnect (if user belongs to any) */}
              {status.myWorkspaces.length > 0 && (
                <div className="mp-card rounded-[24px] p-5 space-y-3">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    فضاهای کاری شما
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {status.myWorkspaces.map((ws) => (
                      <button
                        key={ws.workspaceId}
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void firebaseCloudSync.switchActiveWorkspace(ws.workspaceId)}
                        className="text-right rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 hover:border-[var(--mp-brand-600)] p-3.5 transition-colors duration-150 cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                            {ws.workspaceName}
                          </div>
                          <div className="text-[11px] font-bold text-slate-500 mt-0.5">
                            {ws.isOwner ? 'مالک' : WORKSPACE_ROLE_LABELS[ws.role]} • {toPersianDigits(ws.memberCount)} عضو
                          </div>
                        </div>
                        <span className="rounded-xl bg-[var(--mp-brand-600)] text-white px-3 py-1.5 text-xs font-extrabold shrink-0">
                          اتصال
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Create New Workspace */}
                {(localAccount?.userType==='student'||localAccount?.userType==='manager') && <form
                  onSubmit={handleCreateWorkspace}
                  className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-[var(--mp-brand-600)] text-white flex items-center justify-center shrink-0">
                        <PlusCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          ایجاد فضای کاری اختصاصی
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          فضای کاری اختصاصی بسازید و کد دعوت همکاران را برای والدین و مشاوران ارسال کنید.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                        نام فضای کاری *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={newWsName}
                        onChange={(e) => setNewWsName(e.target.value)}
                        placeholder="مثلاً: برنامه تحصیلی مارتیا"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold min-h-[44px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                        توضیح کوتاه (اختیاری)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={newWsDesc}
                        onChange={(e) => setNewWsDesc(e.target.value)}
                        placeholder="مثلاً: سال تحصیلی ۱۴۰۵ — پایه هشتم"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-medium min-h-[42px]"
                      />
                    </div>

                    <label className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={migrateLocalData}
                        onChange={(e) => setMigrateLocalData(e.target.checked)}
                        className="mt-0.5 rounded border-slate-300 text-[var(--mp-brand-600)] focus:ring-[#6338F6]"
                      />
                      <span className="font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                        انتقال اطلاعات مطالعاتی فعلی این دستگاه به فضای کاری جدید (اطلاعات قبلی شما حفظ می‌شود)
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full mp-btn-primary rounded-2xl px-4 py-3 text-xs sm:text-sm font-black text-white cursor-pointer min-h-[46px] disabled:opacity-60"
                  >
                    {busyAction === 'create-ws' ? 'در حال ایجاد فضای کاری...' : 'ایجاد فضا'}
                  </button>
                </form>}

                {/* Join by Invite Code — Zero technical fields! */}
                <form
                  onSubmit={handleJoinByInviteCode}
                  className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          پیوستن به فضای کاری با کد دعوت
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          فقط کد دعوت دریافت‌شده از دانش‌آموز یا مالک را وارد کنید
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                        کد دعوت *
                      </label>
                      <input
                        type="text"
                        dir="ltr"
                        required
                        value={inviteCodeInput}
                        onChange={(e) => setInviteCodeInput(e.target.value)}
                        placeholder="MP-FP-XXXXXXX-XXXXXXXXXXXXXXXX"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-3 text-sm font-mono font-black tracking-wider text-center uppercase min-h-[46px]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                        نام شما در فضای کاری
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={joinDisplayName}
                        onChange={(e) => setJoinDisplayName(e.target.value)}
                        placeholder="مثلاً: مادر مارتیا"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold min-h-[44px]"
                      />
                    </div>

                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                      {status.isInfrastructureConfigured ? 'از کدی که برای نقش خودتان صادر شده استفاده کنید.'
                          : 'دعوت کامل را از دکمهٔ «کپی کد» دستگاه دانش‌آموز بگیر و اینجا وارد کن.'}
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-4 py-3 text-xs sm:text-sm font-black text-white cursor-pointer min-h-[46px] disabled:opacity-60"
                  >
                    {busyAction === 'join-invite' ? 'در حال بررسی کد دعوت...' : 'پیوستن'}
                  </button>
                </form>
              </div>
            </section>
          ) : (
            /* ===============================================================
               SECTION 2B: ACTIVE CONNECTED WORKSPACE SUMMARY & SYNC STATUS
            =============================================================== */
            <>
              {/* Workspace Overview Card */}
              <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                        {status.workspaceName || 'فضای کاری مشترک'}
                      </h3>
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 px-2.5 py-0.5 text-[11px] font-black text-indigo-700 dark:text-indigo-300">
                        {status.isWorkspaceOwner && <Crown className="w-3 h-3 text-amber-500" />}
                        <span>
                          {status.isWorkspaceOwner
                            ? `مالک (${WORKSPACE_ROLE_LABELS[status.memberRole]})`
                            : WORKSPACE_ROLE_LABELS[status.memberRole]}
                        </span>
                      </span>
                    </div>
                    {status.workspaceDescription && (
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                        {status.workspaceDescription}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {status.workspaceId && (
                      <button
                        type="button"
                        disabled={!!busyAction || status.hasPendingOfflineChanges || !!status.pendingSyncConflict || status.isSyncing}
                        onClick={() => {
                          if (window.confirm('فقط اتصال این دستگاه قطع شود؟ عضویت، اطلاعات محلی و نسخهٔ ابری باقی می‌مانند. برای اتصال دوباره همین حساب و موتور را انتخاب کن.')) firebaseCloudSync.leaveCurrentWorkspace();
                        }}
                        className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 cursor-pointer"
                      >
                        قطع اتصال این دستگاه
                      </button>
                    )}
                    {!status.isWorkspaceOwner && (
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveOpen(true)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 dark:border-rose-800 px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>خروج از فضای کاری</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Key Workspace Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      {status.memberRole === 'parent' ? 'دانش‌آموز / مالک فضای کاری' : 'سطح دسترسی شما'}
                    </span>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {status.memberRole === 'parent'
                        ? studentMember?.displayName || ownerMember?.displayName || status.workspaceName
                        : status.permissions.isReadOnly
                        ? 'فقط مشاهده'
                        : 'مشاهده و ویرایش اطلاعات'}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      {status.memberRole === 'parent' ? 'سطح دسترسی شما' : 'اعضای فعال'}
                    </span>
                    <div className="text-sm font-black text-slate-900 dark:text-white">
                      {status.memberRole === 'parent'
                        ? status.permissions.isReadOnly
                          ? 'فقط مشاهده گزارش‌ها و برنامه‌ها'
                          : 'مشاهده و ویرایش (با مجوز مالک)'
                        : `${toPersianDigits(Math.max(activeMembers.length, 1))} عضو`}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                    <span className="text-[11px] font-bold text-slate-500">آخرین همگام‌سازی</span>
                    <div className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                      {formatSyncTimeFa(status.lastSyncedAt)}
                    </div>
                  </div>
                </div>

                {/* Leave Workspace Confirmation (Non-Owner) */}
                {confirmLeaveOpen && (
                  <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-rose-900 dark:text-rose-200">
                      آیا می‌خواهید از فضای کاری «{status.workspaceName}» خارج شوید؟ خروج شما باعث حذف اطلاعات اصلی دانش‌آموز نمی‌شود.
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleLeaveWorkspace()}
                        className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 font-black cursor-pointer"
                      >
                        تأیید خروج
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmLeaveOpen(false)}
                        className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold cursor-pointer"
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                )}

                {/* SECTION 4: SYNC STATUS & CONTROLS BAR */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={status.autoSyncEnabled}
                        onChange={(e) => firebaseCloudSync.setAutoSyncEnabled(e.target.checked)}
                        className="rounded border-slate-300 text-[var(--mp-brand-600)] focus:ring-[#6338F6]"
                      />
                      <span>همگام‌سازی خودکار</span>
                    </label>
                    {status.lastUpdatedByName && (
                      <span className="text-[11px] text-slate-500">
                        • آخرین به‌روزرسانی توسط {status.lastUpdatedByName}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={status.isSyncing}
                      onClick={() => void firebaseCloudSync.pullFromCloudNow()}
                      className="mp-btn-surface rounded-xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowDownCircle className="w-3.5 h-3.5 text-indigo-600" />
                      <span>دریافت آخرین تغییرات</span>
                    </button>

                    <button type="button" className="rounded-xl border px-3 py-2 text-xs font-bold" disabled={status.isSyncing || !!status.pendingSyncConflict}
                      onClick={()=>void firebaseCloudSync.syncNow()}>همگام‌سازی اکنون</button>
                    {!status.permissions.isReadOnly && (
                      <button
                        type="button"
                        disabled={status.isSyncing || !!status.pendingSyncConflict}
                        onClick={() =>
                          void firebaseCloudSync.pushToCloudNow(undefined, 'ارسال دستی اطلاعات به فضای ابری')
                        }
                        className="mp-btn-primary rounded-xl px-3.5 py-2 text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>ارسال تغییرات دستگاه</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* =============================================================
                  SECTION 3: INVITE MANAGEMENT (Owner / Manager Only)
              ============================================================= */}
              {status.permissions.canManageInvites && (
                <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-[var(--mp-brand-600)] text-white flex items-center justify-center shrink-0">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          مدیریت دعوت
                        </h3>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          کد دعوت اختصاصی را در اختیار والدین (پدر و مادر) و مشاوران قرار دهید تا هر کدام با حساب مستقل به این فضای کاری متصل شوند
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Primary Active Invite Highlight Card */}
                  {primaryActiveInvite ? (
                    <div className="rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-indigo-50/60 dark:bg-indigo-950/30 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            کد دعوت فعال ({WORKSPACE_ROLE_LABELS[primaryActiveInvite.suggestedRole]}
                            {primaryActiveInvite.suggestedRole !== 'student' &&
                            primaryActiveInvite.suggestedRole !== 'manager' &&
                            primaryActiveInvite.canEditPlans
                              ? ' — با مجوز ویرایش'
                              : ''}
                            )
                          </span>
                          <div
                            dir="ltr"
                            className="text-lg sm:text-xl font-mono font-black tracking-widest text-slate-900 dark:text-white"
                          >
                            {primaryActiveInvite.inviteCode}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {status.provider === 'supabase' && <p>
                              {shareCode(primaryActiveInvite.inviteCode) !== primaryActiveInvite.inviteCode
                                ? 'برای اتصال دستگاه جدید، از «کپی کد» یا «اشتراک‌گذاری» استفاده کن.'
                                : 'برای این پروژه فقط کد کوتاه در دسترس است. دستگاه دوم به تنظیمات عمومی همین پروژه نیاز دارد.'}
                            </p>}
                            استفاده‌شده: {toPersianDigits(primaryActiveInvite.usedCount)}
                            {primaryActiveInvite.maxUses > 0
                              ? ` از ${toPersianDigits(primaryActiveInvite.maxUses)}`
                              : ' (نامحدود)'}
                            {primaryActiveInvite.expiresAt
                              ? ` • اعتبار تا ${formatSyncTimeFa(primaryActiveInvite.expiresAt)}`
                              : ''}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void handleCopy(
                                primaryActiveInvite.inviteCode,
                                shareCode(primaryActiveInvite.inviteCode),
                                'کد دعوت کپی شد.'
                              )
                            }
                            className="mp-btn-surface rounded-xl px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            {copiedKey === primaryActiveInvite.inviteCode ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedKey === primaryActiveInvite.inviteCode ? 'کپی شد' : 'کپی کد'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => void handleShareInvite(primaryActiveInvite.inviteCode)}
                            className="mp-btn-primary rounded-xl px-3.5 py-2 text-xs font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>اشتراک‌گذاری</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleRevokeInvite(primaryActiveInvite.inviteCode)}
                            className="rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            لغو کد
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs font-bold text-slate-500">
                      در حال حاضر کد دعوت فعالی وجود ندارد. برای دعوت اعضای جدید یک کد تازه تولید کنید.
                    </div>
                  )}

                  {/* Generate New Invite Controls */}
                  <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          تولید کد جدید برای:
                        </span>
                        <AppSelect
                          value={inviteRole}
                          onChange={(val) => {
                            const nextRole = val as WorkspaceMemberRole;
                            setInviteRole(nextRole);
                            setInviteCanEdit(nextRole === 'student' || nextRole === 'manager');
                          }}
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold min-w-[195px]"
                        >
                          <option value="parent">والدین (مشاهده گزارش‌ها)</option>

                          <option value="counselor">مشاور</option>

                          <option value="manager">مدیر</option>
                        </AppSelect>

                        <button
                          type="button"
                          onClick={() => setShowInviteAdvanced((p) => !p)}
                          className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        >
                          {showInviteAdvanced ? 'بستن تنظیمات کد' : 'تنظیمات اعتبار و مجوز'}
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleCreateOrRotateInvite(false)}
                          className="mp-btn-primary rounded-xl px-3.5 py-2 text-xs font-black text-white cursor-pointer disabled:opacity-50"
                        >
                          {busyAction === 'create-invite' ? 'در حال تولید...' : 'تولید کد جدید'}
                        </button>
                        {activeInvites.length > 0 && (
                          <button
                            type="button"
                            disabled={busyAction !== null}
                            onClick={() => void handleCreateOrRotateInvite(true)}
                            className="mp-btn-surface rounded-xl px-3 py-2 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                          >
                            لغو قبلی و تولید کد تازه
                          </button>
                        )}
                      </div>
                    </div>

                    {showInviteAdvanced && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            مهلت اعتبار کد
                          </label>
                          <AppSelect
                            value={String(inviteExpiryHours)}
                            onChange={(val) => setInviteExpiryHours(Number(val))}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold"
                          >
                            <option value="24">۲۴ ساعت</option>
                            <option value="168">۷ روز</option>
                            <option value="720">۳۰ روز (پیشنهادی)</option>
                            <option value="0">بدون محدودیت زمانی</option>
                          </AppSelect>
                        </div>

                        <div className="space-y-1">
                          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                            حداکثر تعداد استفاده
                          </label>
                          <AppSelect
                            value={String(inviteMaxUses)}
                            onChange={(val) => setInviteMaxUses(Number(val))}
                            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold"
                          >
                            <option value="1">۱ بار (تک‌مصرف)</option>
                            <option value="3">۳ بار</option>
                            <option value="5">۵ بار</option>
                            <option value="0">نامحدود تا زمان لغو</option>
                          </AppSelect>
                        </div>

                        <div className="flex flex-col justify-center gap-1.5">
                          {inviteRole !== 'student' && inviteRole !== 'manager' && (
                            <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={inviteCanEdit}
                                onChange={(e) => setInviteCanEdit(e.target.checked)}
                                className="rounded border-slate-300 text-[var(--mp-brand-600)]"
                              />
                              <span>اجازه ویرایش اطلاعات</span>
                            </label>
                          )}
                          <label className="inline-flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={revokePrevOnRotate}
                              onChange={(e) => setRevokePrevOnRotate(e.target.checked)}
                              className="rounded border-slate-300 text-[var(--mp-brand-600)]"
                            />
                            <span>لغو خودکار کدهای قبلی</span>
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Additional Active Invites List */}
                    {activeInvites.length > 1 && (
                      <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2">
                        <div className="text-[11px] font-bold text-slate-500">
                          سایر کدهای دعوت فعال ({toPersianDigits(activeInvites.length - 1)})
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {activeInvites.slice(1).map((inv) => (
                            <div
                              key={inv.inviteCode}
                              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <div>
                                <code dir="ltr" className="font-mono font-black text-indigo-700 dark:text-indigo-300">
                                  {inv.inviteCode}
                                </code>
                                <span className="text-[11px] text-slate-500 mr-2">
                                  ({WORKSPACE_ROLE_LABELS[inv.suggestedRole]})
                                </span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(inv.inviteCode, shareCode(inv.inviteCode), 'کد دعوت کپی شد.')}
                                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                  title="کپی کد"
                                >
                                  {copiedKey === inv.inviteCode ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction !== null}
                                  onClick={() => void handleRevokeInvite(inv.inviteCode)}
                                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                  title="لغو کد"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* =============================================================
                  MEMBERS MANAGEMENT (Owner / Manager Only)
              ============================================================= */}
              {status.permissions.canManageMembers && (
                <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                        <Users className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                          اعضای فضای کاری ({toPersianDigits(status.members.length)})
                        </h3>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          مدیریت نقش‌ها، مجوز ویرایش والدین یا مشاور، محدودسازی و انتقال مالکیت
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void firebaseCloudSync.loadWorkspaceManagementData()}
                      className="mp-btn-surface rounded-xl px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>به‌روزرسانی</span>
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {status.members.map((m) => (
                      <div
                        key={m.uid}
                        className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-black text-slate-900 dark:text-white">{m.displayName}</span>
                            {m.isOwner && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 text-[10px] font-black text-amber-800 dark:text-amber-300">
                                <Crown className="w-3 h-3" />
                                <span>مالک</span>
                              </span>
                            )}
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
 m.status === 'active'
 ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
 : 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
 }`}
                            >
                              {m.status === 'active' ? 'فعال' : 'محدودشده'}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {WORKSPACE_ROLE_LABELS[m.role]}
                            {(m.role === 'parent' || m.role === 'counselor') &&
                              ` — ${m.canEditPlans ? 'مجاز به ویرایش' : 'فقط مشاهده'}`}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {status.memberRole==='student' && !status.isSuperAdminInspecting && m.status==='active' &&
                            (m.role==='parent'||m.role==='counselor') && (
                            <label className="inline-flex items-center gap-1.5 font-bold cursor-pointer">
                              <input type="checkbox" className="accent-indigo-600"
                                checked={firebaseCloudSync.notifiesMember(m.uid)}
                                onChange={e=>{
                                  if(!firebaseCloudSync.setNotifyMember(m.uid,e.target.checked))
                                    showToast('error','ذخیره تنظیم اعلان ممکن نشد.');
                                  refreshNotices(n=>n+1);
                                }}/>
                              اعلان ثبت عملکرد برای این عضو
                            </label>
                          )}
                          <AppSelect
                            disabled={m.isOwner || busyAction !== null}
                            value={m.role}
                            onChange={(val) =>
                              void handleMemberRoleChange(m, val as WorkspaceMemberRole)
                            }
                            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold min-w-[130px]"
                          >
                            <option value="student">دانش‌آموز</option>
                            <option value="parent">والدین</option>
                            <option value="counselor">مشاور</option>
                            <option value="manager">مدیر فضای کاری</option>
                          </AppSelect>

                          {(m.role === 'parent' || m.role === 'counselor') && !m.isOwner && (
                            <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={m.canEditPlans}
                                disabled={busyAction !== null}
                                onChange={(e) => void handleToggleMemberEdit(m, e.target.checked)}
                              />
                              <span>اجازه ویرایش</span>
                            </label>
                          )}

                          {!m.isOwner && (
                            <>
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleToggleMemberStatus(m)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold cursor-pointer"
                              >
                                {m.status === 'active' ? (
                                  <>
                                    <Ban className="w-3.5 h-3.5 text-amber-600" />
                                    <span>محدود کردن</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>فعال‌سازی</span>
                                  </>
                                )}
                              </button>

                              {status.permissions.canTransferOwnership && m.status === 'active' && (
                                <button
                                  type="button"
                                  onClick={() => setTransferTarget(m)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 px-2.5 py-1.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300 cursor-pointer"
                                >
                                  <Crown className="w-3.5 h-3.5" />
                                  <span>انتقال مالکیت</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleRemoveMember(m)}
                                aria-label="حذف عضو"
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Ownership Transfer Confirmation */}
                  {transferTarget && (
                    <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <span className="font-bold text-amber-900 dark:text-amber-200">
                        آیا از انتقال مالکیت فضای کاری به «{transferTarget.displayName}» مطمئن هستید؟
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleConfirmOwnershipTransfer()}
                          className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 font-black cursor-pointer"
                        >
                          تأیید انتقال
                        </button>
                        <button
                          type="button"
                          onClick={() => setTransferTarget(null)}
                          className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold cursor-pointer"
                        >
                          انصراف
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Close Workspace (Owner Only) */}
                  {status.permissions.canCloseWorkspace && (
                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                      {!confirmCloseOpen ? (
                        <button
                          type="button"
                          onClick={() => setConfirmCloseOpen(true)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>بستن فضای کاری و لغو تمام کدهای دعوت</span>
                        </button>
                      ) : (
                        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50/80 dark:bg-rose-950/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                          <span className="font-bold text-rose-900 dark:text-rose-200">
                            با بستن این فضای کاری، همگام‌سازی ابری و تمام کدهای دعوت آن غیرفعال می‌شود (نسخه روی دستگاه شما حفظ خواهد شد). ادامه می‌دهید؟
                          </span>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleCloseWorkspace()}
                              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white px-3.5 py-2 font-black cursor-pointer"
                            >
                              بله، بسته شود
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCloseOpen(false)}
                              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 font-bold cursor-pointer"
                            >
                              انصراف
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Audit Trail (Collapsible) */}
              {status.auditLogs.length > 0 && (
                <section className="mp-card rounded-[24px] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAuditLogs((p) => !p)}
                    className="w-full px-5 py-4 flex items-center justify-between text-xs sm:text-sm font-black text-slate-900 dark:text-white cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <FileClock className="w-4 h-4 text-[var(--mp-brand-600)]" />
                      <span>تاریخچه رویدادهای فضای کاری ({toPersianDigits(status.auditLogs.length)})</span>
                    </span>
                    {showAuditLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {showAuditLogs && (
                    <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                      {status.auditLogs.map((log) => (
                        <div key={log.logId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <div className="font-bold text-slate-800 dark:text-slate-100">{log.summary}</div>
                            <div className="text-[11px] text-slate-500">توسط: {log.actorName}</div>
                          </div>
                          <span className="text-[11px] text-slate-500 whitespace-nowrap">
                            {formatSyncTimeFa(log.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {/* =================================================================
              OPTIONAL IDENTITY RECOVERY & LINKING (Non-intrusive, Collapsible)
          ================================================================= */}
          {status.isInfrastructureConfigured && (
            <section className="mp-card rounded-[24px] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowIdentitySection((p) => !p)}
                className="w-full px-5 py-4 flex items-center justify-between gap-3 text-right cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                      <span>پشتیبان و بازیابی هویت روی دستگاه‌های جدید (اختیاری)</span>
                      {status.cloudUser && !status.cloudUser.isAnonymous && (
                        <span className="rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          پیوندشده ({status.cloudUser.email || 'متصل'})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                      {status.cloudUser?.isAnonymous !== false
                        ? 'قبل از حذف برنامه، ایمیل یا گوگل را پیوند بده. روی دستگاه جدید همان موتور را انتخاب کن، با همان حساب وارد شو و فضای قبلی را از فهرست انتخاب کن. اطلاعاتی که هنوز ارسال نشده‌اند فقط روی دستگاه قبلی هستند.'
                        : 'حساب ابری شما به ایمیل یا گوگل متصل است و روی هر دستگاهی قابل بازیابی می‌باشد.'}
                    </p>
                  </div>
                </div>
                {showIdentitySection ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
              </button>

              {showIdentitySection && (
                <div className="border-t border-slate-100 dark:border-slate-800 p-5 space-y-4">
                  <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900 p-3 flex items-start gap-2 text-[11px] text-indigo-900 dark:text-indigo-200 leading-relaxed">
                    <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600" />
                    <span>
                      در حالت خودکار (ناشناس)، نشست شما تا زمانی که برنامه و داده‌های مرورگر/دستگاه پاک نشوند معتبر می‌ماند.
                      با پیوند به ایمیل یا گوگل، بدون ساخت حساب تکراری می‌توانید فضاهای کاری فعلی خود را روی دستگاه جدید بازیابی کنید.
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIdentityTab('link')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
 identityTab === 'link'
 ? 'bg-[var(--mp-brand-600)] text-white'
 : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
 }`}
                    >
                      پیوند همین دستگاه به ایمیل / گوگل
                    </button>
                    <button
                      type="button"
                      onClick={() => setIdentityTab('recover')}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
 identityTab === 'recover'
 ? 'bg-[var(--mp-brand-600)] text-white'
 : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
 }`}
                    >
                      بازیابی حساب قبلی روی دستگاه جدید
                    </button>
                  </div>

                  <form onSubmit={handleIdentityEmailSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="email"
                      dir="ltr"
                      required
                      value={identityEmail}
                      onChange={(e) => setIdentityEmail(e.target.value)}
                      placeholder="ایمیل شما"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                    <input
                      type="password"
                      dir="ltr"
                      required
                      minLength={6}
                      value={identityPassword}
                      onChange={(e) => setIdentityPassword(e.target.value)}
                      placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="mp-btn-primary rounded-xl px-4 py-2 text-xs font-black text-white inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>
                        {identityTab === 'link' ? 'پیوند به ایمیل' : 'ورود و بازیابی حساب'}
                      </span>
                    </button>
                  </form>

                  {status.canUsePopupOAuth && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[11px] font-medium text-slate-500">
                        همچنین در نسخه وب می‌توانید از حساب گوگل برای پیوند یا بازیابی استفاده کنید:
                      </span>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleIdentityGoogle()}
                        className="mp-btn-surface rounded-xl px-3.5 py-2 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>
                          {identityTab === 'link' ? 'پیوند با حساب گوگل' : 'بازیابی با حساب گوگل'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Discreet Technical Admin Footer Link — Completely Separated from End-User UX,
          with full touch clearance above MobileBottomNav on all screen sizes */}
      {isLocalAdmin && <div className="flex items-center justify-center sm:justify-end border-t border-slate-200/70 dark:border-slate-800/70 pt-3 mt-4 pb-2">
        <button
          type="button"
          onClick={() => setInfraDrawerOpen(true)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl text-[11px] font-bold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <Wrench className="w-3.5 h-3.5 shrink-0" />
          <span>تنظیمات فنی زیرساخت ابری (توسعه‌دهنده / مدیر فنی)</span>
        </button>
      </div>}

      <CloudInfrastructureDrawer
        open={isLocalAdmin && infraDrawerOpen}
        onClose={() => setInfraDrawerOpen(false)}
        status={status}
      />
    </div>
  );
};
