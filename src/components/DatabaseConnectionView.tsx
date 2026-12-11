import React, { useState, useEffect, useRef } from 'react';
import {
  Cloud,
  HardDrive,
  RefreshCw,
  Copy,
  Check,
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
  LogIn,
  LogOut,
  HelpCircle,
  KeyRound,
  Crown,
  Ban,
  UserCheck,
  Trash2,
  Clock,
  WifiOff,
  FileClock,
  Database,
  ChevronDown,
  ChevronUp,
  X,
} from 'lucide-react';
import {
  firebaseCloudSync,
  FIREBASE_CONFIG_METADATA,
  SUPABASE_SETUP_SQL_SCRIPT,
  extractSupabaseProjectRef,
  type CloudSyncStatus,
  type CloudProviderType,
  type ConnectionModeType,
  type WorkspaceMemberRecord,
  type WorkspaceJoinRequestRecord,
} from '../services/firebaseCloudSync.ts';
import { api } from '../services/api.ts';
import { toPersianDigits, formatJalaliNumeric } from '../utils/jalali.ts';
import { loadUserAccount, USER_ACCOUNT_EVENT_NAME, type LocalUserAccount } from '../utils/userAccount.ts';
import {
  WORKSPACE_ROLE_LABELS,
  WORKSPACE_ROLE_DESCRIPTIONS,
  MEMBERSHIP_STATUS_LABELS,
  type WorkspaceMemberRole,
} from '../utils/permissions.ts';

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
    label: 'حالت آفلاین فعال',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700',
    icon: HardDrive,
  },
  synced: {
    label: 'آنلاین و همگام‌شده',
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
    icon: Clock,
  },
  disconnected: {
    label: 'قطع ارتباط با سرور',
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    icon: WifiOff,
  },
  error: {
    label: 'خطای همگام‌سازی',
    badgeClass: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: AlertTriangle,
  },
};

const FieldTooltip: React.FC<{ text: string }> = ({ text }) => {
  const [open, setOpen] = useState(false);
  const blurTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
    };
  }, []);
  return (
    <span className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        onBlur={() => {
          if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
          blurTimerRef.current = window.setTimeout(() => {
            blurTimerRef.current = null;
            setOpen(false);
          }, 180);
        }}
        aria-label="راهنمای دریافت مقدار"
        className="p-0.5 rounded-full text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <span className="absolute bottom-full right-0 mb-1.5 z-40 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 text-white text-[11px] font-medium leading-relaxed p-2.5 shadow-lg">
          {text}
        </span>
      )}
    </span>
  );
};

export const DatabaseConnectionView: React.FC<DatabaseConnectionViewProps> = ({
  onDataSynced,
  onNavigateToProfile,
}) => {
  const [status, setStatus] = useState<CloudSyncStatus>(() => firebaseCloudSync.getStatus());
  const [localAccount, setLocalAccount] = useState<LocalUserAccount | null>(() => loadUserAccount());

  // Supabase config & auth inputs
  const [sbUrlInput, setSbUrlInput] = useState<string>(status.supabaseUrl);
  const [sbKeyInput, setSbKeyInput] = useState<string>(status.supabaseAnonKey);
  const [sbEmail, setSbEmail] = useState<string>('');
  const [sbPassword, setSbPassword] = useState<string>('');
  const [sbAuthMode, setSbAuthMode] = useState<'signin' | 'signup'>('signin');
  const [showSqlScript, setShowSqlScript] = useState<boolean>(false);

  // Create / Join Workspace inputs
  const [newWsName, setNewWsName] = useState<string>(
    localAccount?.fullName ? `فضای کاری ${localAccount.fullName}` : 'فضای کاری مطالعاتی'
  );
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [joinInviteInput, setJoinInviteInput] = useState<string>('');
  const [joinDisplayName, setJoinDisplayName] = useState<string>(
    status.collaboratorName || localAccount?.fullName || ''
  );
  const [joinRequestedRole, setJoinRequestedRole] = useState<WorkspaceMemberRole>(
    localAccount?.userType || 'parent'
  );

  // My Workspace Display Name edit
  const [myDisplayNameInput, setMyDisplayNameInput] = useState<string>(status.collaboratorName);

  // Manager invite creation & transfer ownership confirmation
  const [inviteRole, setInviteRole] = useState<WorkspaceMemberRole>('parent');
  const [requestRoleOverrides, setRequestRoleOverrides] = useState<
    Record<string, { role: WorkspaceMemberRole; canEdit: boolean }>
  >({});
  const [transferTarget, setTransferTarget] = useState<WorkspaceMemberRecord | null>(null);
  const [showAuditLogs, setShowAuditLogs] = useState<boolean>(false);

  // Conflict resolution per-record choices
  const [perRecordChoices, setPerRecordChoices] = useState<Record<string, 'local' | 'remote'>>({});
  const [showConflictDetails, setShowConflictDetails] = useState<boolean>(false);

  // UI feedback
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
      setMyDisplayNameInput((prev) => (prev ? prev : next.collaboratorName));
    });
    const onAccountUpdated = (e: Event) => {
      const detail = (e as CustomEvent<LocalUserAccount | null>).detail;
      const acct = detail !== undefined ? detail : loadUserAccount();
      setLocalAccount(acct);
      if (acct?.userType) {
        setJoinRequestedRole(acct.userType);
      }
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

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedKey(null);
      }, 2000);
    } catch {}
  };

  const handleSwitchMode = async (mode: ConnectionModeType) => {
    setBusyAction(`mode-${mode}`);
    setFeedback(null);
    await firebaseCloudSync.setConnectionMode(mode);
    setBusyAction(null);
    if (mode === 'offline') {
      showToast('success', 'حالت آفلاین فعال شد. تمام داده‌ها فقط روی همین دستگاه ذخیره می‌شوند و هیچ درخواستی به سرور ارسال نمی‌شود.');
    } else {
      showToast('success', 'حالت آنلاین فعال شد. برای اتصال یا ساخت فضای کاری مشترک، موتور ابری و احراز هویت را تکمیل کنید.');
    }
  };

  const handleSwitchProvider = async (provider: CloudProviderType) => {
    setBusyAction(`provider-${provider}`);
    await firebaseCloudSync.setProvider(provider);
    setBusyAction(null);
  };

  const handleSaveSupabaseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbUrlInput.trim() || !sbKeyInput.trim()) {
      showToast('error', 'وارد کردن Project URL و کلید عمومی (Publishable Key) الزامی است.');
      return;
    }
    const cleanKeyLower = sbKeyInput.trim().toLowerCase();
    if (cleanKeyLower.includes('service_role') || cleanKeyLower.startsWith('sb_secret_')) {
      showToast('error', 'هرگز Service Role Key یا Secret Key را وارد نکنید! فقط Publishable / Anon Key مجاز است.');
      return;
    }
    setBusyAction('save-sb-config');
    const saved = await firebaseCloudSync.setSupabaseCredentials(sbUrlInput, sbKeyInput);
    setBusyAction(null);
    if (saved) {
      showToast('success', 'تنظیمات اتصال Supabase ذخیره شد. اکنون وارد حساب کاربری Supabase شوید.');
    } else {
      showToast('error', 'کلید واردشده نامعتبر است (احتمالاً کلید Service Role / Secret). فقط کلید عمومی Anon / Publishable مجاز است.');
    }
  };

  const handleSupabaseGoogleSignIn = async () => {
    setBusyAction('sb-google-auth');
    const ok = await firebaseCloudSync.signInSupabaseWithGoogle();
    setBusyAction(null);
    if (ok) {
      showToast('success', 'در حال انتقال به صفحه ورود گوگل در Supabase...');
    }
  };

  const handleFirebaseGoogleSignIn = async () => {
    setBusyAction('fb-auth');
    const ok = await firebaseCloudSync.signInWithGoogleForFirebase();
    setBusyAction(null);
    if (ok) {
      showToast('success', 'ورود امن با حساب گوگل انجام شد. اکنون می‌توانید فضای کاری جدید بسازید یا به فضای کاری موجود بپیوندید.');
    }
  };

  const handleSupabaseAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sbEmail.trim() || sbPassword.length < 6) {
      showToast('error', 'ایمیل معتبر و رمز عبور حداقل ۶ کاراکتری وارد کنید.');
      return;
    }
    setBusyAction('sb-auth');
    const ok = await firebaseCloudSync.signInSupabaseWithEmail(sbEmail, sbPassword, sbAuthMode);
    setBusyAction(null);
    if (ok) {
      setSbPassword('');
      showToast('success', 'احراز هویت در Supabase با موفقیت انجام شد.');
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('create-ws');
    const res = await firebaseCloudSync.createNewWorkspace(newWsName);
    setBusyAction(null);
    if (res.success && res.workspaceId) {
      showToast(
        'success',
        `فضای کاری جدید با کد اختصاصی ${res.workspaceId} ساخته شد و شما به‌عنوان مدیر اولیه ثبت شدید.`
      );
      if (onDataSynced) await onDataSynced();
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleRequestJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('join-ws');
    const res = await firebaseCloudSync.requestJoinWorkspace({
      workspaceCode: joinCodeInput,
      inviteCode: joinInviteInput,
      displayName: joinDisplayName,
      requestedRole: joinRequestedRole,
    });
    setBusyAction(null);
    if (res.success) {
      showToast('success', res.message || 'درخواست عضویت ثبت شد.');
    } else {
      showToast('error', res.message || 'ارسال درخواست عضویت ناموفق بود.');
    }
  };

  const handleSaveMyDisplayName = async () => {
    setBusyAction('save-display-name');
    const res = await firebaseCloudSync.updateMyWorkspaceDisplayName(myDisplayNameInput);
    setBusyAction(null);
    if (res.success) {
      showToast('success', 'نام نمایشی شما در فضای کاری مشترک به‌روزرسانی شد.');
    } else if (res.error) {
      showToast('error', res.error);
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
      showToast('success', 'نسخه پشتیبان احتیاطی با موفقیت روی دستگاه ذخیره شد.');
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
        smart_merge: 'ادغام هوشمند بدون تکرار (با اعمال انتخاب‌ها و حذف‌ها) با موفقیت انجام شد.',
        use_cloud: 'نسخه فضای ابری با موفقیت روی دستگاه جایگزین شد.',
        use_local: 'نسخه محلی شما با موفقیت در فضای ابری ذخیره شد.',
        cancel: 'عملیات لغو شد و هیچ تغییری در داده‌های محلی یا ابری ایجاد نشد.',
      };
      showToast('success', labels[action]);
    }
  };

  const handleApproveRequest = async (req: WorkspaceJoinRequestRecord) => {
    const override = requestRoleOverrides[req.requesterUid] || {
      role: req.requestedRole,
      canEdit: req.requestedRole === 'student' || req.requestedRole === 'manager',
    };
    setBusyAction(`approve-${req.requesterUid}`);
    const res = await firebaseCloudSync.approveJoinRequest(req, override.role, override.canEdit);
    setBusyAction(null);
    if (res.success) {
      showToast('success', `عضویت ${req.displayName} با نقش «${WORKSPACE_ROLE_LABELS[override.role]}» تأیید شد.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleRejectRequest = async (req: WorkspaceJoinRequestRecord) => {
    setBusyAction(`reject-${req.requesterUid}`);
    const res = await firebaseCloudSync.rejectJoinRequest(req);
    setBusyAction(null);
    if (res.success) {
      showToast('success', `درخواست عضویت ${req.displayName} رد شد.`);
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

  const handleToggleCounselorEdit = async (member: WorkspaceMemberRecord, allow: boolean) => {
    setBusyAction(`counselor-${member.uid}`);
    const res = await firebaseCloudSync.updateMemberRoleAndStatus(member, { canEditPlans: allow });
    setBusyAction(null);
    if (res.success) {
      showToast(
        'success',
        allow
          ? `مجوز ویرایش برنامه برای مشاور «${member.displayName}» فعال شد.`
          : `دسترسی مشاور «${member.displayName}» به حالت فقط‌خواندنی تغییر یافت.`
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
          ? `دسترسی ${member.displayName} محدود (غیرفعال) شد.`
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
      showToast('success', `عضویت ${member.displayName} لغو شد.`);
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
      showToast('success', `مالکیت فضای کاری با موفقیت به ${transferTarget.displayName} منتقل شد.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const handleCreateInvite = async () => {
    setBusyAction('create-invite');
    const res = await firebaseCloudSync.createWorkspaceInvite(inviteRole);
    setBusyAction(null);
    if (res.success && res.inviteCode) {
      showToast('success', `کد دعوت جدید (${res.inviteCode}) ساخته شد.`);
    } else if (res.error) {
      showToast('error', res.error);
    }
  };

  const syncMeta = SYNC_STATE_META[status.syncState];
  const SyncStateIcon = syncMeta.icon;
  const isOnlineMode = status.connectionMode === 'cloud';
  const supabaseRef = extractSupabaseProjectRef(sbUrlInput || status.supabaseUrl);

  return (
    <div className="space-y-5">
      {/* =====================================================================
          1. HEADER CARD + PRIMARY MODE BADGE (Strictly Offline vs Online Active)
      ===================================================================== */}
      <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#6338F6] text-white flex items-center justify-center shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                اتصال به دیتابیس و شیوه ذخیره‌سازی اطلاعات
              </h2>
              <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                انتخاب کاملاً مستقل بین اجرای صددرصد آفلاین روی دستگاه یا همگام‌سازی ابری بین چند دستگاه.
              </p>
            </div>
          </div>

          {/* Primary Top Status Badge: strictly "حالت آفلاین فعال" or "حالت آنلاین فعال" */}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-black whitespace-nowrap shrink-0 self-start ${
              isOnlineMode
                ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            {isOnlineMode ? <Cloud className="w-3.5 h-3.5" /> : <HardDrive className="w-3.5 h-3.5" />}
            <span>{isOnlineMode ? 'حالت آنلاین فعال' : 'حالت آفلاین فعال'}</span>
          </span>
        </div>

        {/* Mode Selection Cards: Offline vs Cloud */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSwitchMode('offline')}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer space-y-2 ${
              !isOnlineMode
                ? 'border-[#6338F6] bg-[#F5F3FF] dark:bg-[#231B45] ring-2 ring-[#6338F6]/20'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/50 hover:border-indigo-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                    !isOnlineMode
                      ? 'bg-[#6338F6] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <HardDrive className="w-4 h-4" />
                </div>
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  ۱. استفاده شخصی (آفلاین)
                </span>
              </div>
              {!isOnlineMode && <CheckCircle2 className="w-5 h-5 text-[#6338F6] shrink-0" />}
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
              اجرای صددرصد مستقل روی حافظه داخلی دستگاه (SQLite / LocalStorage)، بدون هیچ درخواست شبکه‌ای به Firebase یا Supabase.
            </p>
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleSwitchMode('cloud')}
            className={`text-right rounded-2xl border p-4 transition-all cursor-pointer space-y-2 ${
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
                  ۲. استفاده مشترک (دیتابیس ابری - آنلاین)
                </span>
              </div>
              {isOnlineMode && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
            </div>
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
              فضای کاری ایزوله و چندکاربره با احراز هویت واقعی، تأیید عضویت توسط مدیر و کنترل سطح دسترسی دانش‌آموز، والدین و مشاور.
            </p>
          </button>
        </div>

        {/* Inline Feedback / Error Banner */}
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

        {status.errorMessage && (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 text-xs font-bold text-rose-800 dark:text-rose-200 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{status.errorMessage}</span>
          </div>
        )}
      </section>

      {/* =====================================================================
          CONFLICT RESOLUTION PANEL (Tombstone-aware + Per-Record Selection + 5 Actions)
      ===================================================================== */}
      {status.pendingSyncConflict && (
        <section className="rounded-[24px] border-2 border-amber-400 dark:border-amber-700 bg-amber-50/80 dark:bg-amber-950/30 p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                شناسایی تفاوت بین داده‌های محلی و فضای ابری (تعارض همگام‌سازی)
              </h3>
              <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                بین داده‌های ذخیره‌شده روی دستگاه شما و داده‌های فضای کاری مشترک تفاوت وجود دارد. هیچ داده‌ای به‌صورت خودکار بازنویسی نشده است؛ روش ادغام یا جایگزینی را انتخاب کنید:
              </p>
            </div>
          </div>

          {/* Side-by-Side Comparison Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-4 space-y-1.5 text-xs">
              <div className="font-black text-indigo-700 dark:text-indigo-300">
                نسخه محلی (روی دستگاه شما)
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تعداد برنامه‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.localSummary.plansCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تعداد فعالیت‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.localSummary.activitiesCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">سوابق آموزشی (دروس/فصل‌ها/عملکرد):</span>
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

            <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-white dark:bg-slate-900 p-4 space-y-1.5 text-xs">
              <div className="font-black text-emerald-700 dark:text-emerald-300">
                نسخه فضای ابری ({status.pendingSyncConflict.remoteUpdatedByName})
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تعداد برنامه‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.remoteSummary.plansCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">تعداد فعالیت‌ها:</span>
                <span className="font-black tabular-nums">
                  {toPersianDigits(status.pendingSyncConflict.diff.remoteSummary.activitiesCount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">سوابق آموزشی (دروس/فصل‌ها/عملکرد):</span>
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

          {status.pendingSyncConflict.diff.tombstoneDeletionsCount > 0 && (
            <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
              {toPersianDigits(status.pendingSyncConflict.diff.tombstoneDeletionsCount)} مورد حذف ثبت‌شده (Tombstone) شناسایی شد تا در ادغام هوشمند دوباره برگردانده نشود.
            </div>
          )}

          {/* Per-Record Manual Conflict Inspection */}
          {status.pendingSyncConflict.diff.conflictingRecords.length > 0 && (
            <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-white dark:bg-slate-900 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowConflictDetails((p) => !p)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-black text-slate-900 dark:text-white cursor-pointer"
              >
                <span>
                  بررسی و انتخاب دستی رکوردهای متعارض (
                  {toPersianDigits(status.pendingSyncConflict.diff.conflictingRecords.length)} مورد)
                </span>
                {showConflictDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showConflictDetails && (
                <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-72 overflow-y-auto">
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
                              onClick={() =>
                                setPerRecordChoices((prev) => ({ ...prev, [rec.key]: 'local' }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
                                chosen === 'local'
                                  ? 'bg-indigo-600 text-white border-indigo-600'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              نگهداری نسخه محلی
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPerRecordChoices((prev) => ({ ...prev, [rec.key]: 'remote' }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer border ${
                                chosen === 'remote'
                                  ? 'bg-emerald-600 text-white border-emerald-600'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              نگهداری نسخه ابری
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                            <strong className="text-indigo-700 dark:text-indigo-300">محلی: </strong>
                            {rec.localSummaryText}
                          </div>
                          <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 p-2">
                            <strong className="text-emerald-700 dark:text-emerald-300">ابری: </strong>
                            {rec.remoteSummaryText}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* 5 Mandatory Operational Actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={handleDownloadSafetyBackup}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-extrabold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <Download className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>۱. دریافت پشتیبان احتیاطی</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('smart_merge')}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2.5 text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <GitMerge className="w-4 h-4 shrink-0" />
              <span>۲. ادغام هوشمند بدون تکرار (پیشنهادی)</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('use_cloud')}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-3.5 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <ArrowDownCircle className="w-4 h-4 shrink-0" />
              <span>۳. دریافت و جایگزینی از فضای ابری</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null || status.permissions.isReadOnly}
              onClick={() => void handleResolveConflict('use_local')}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white px-3.5 py-2.5 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <ArrowUpCircle className="w-4 h-4 shrink-0" />
              <span>۴. ارسال محلی و جایگزینی ابری</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleResolveConflict('cancel')}
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer min-h-[42px]"
            >
              <X className="w-4 h-4 shrink-0" />
              <span>۵. انصراف بدون تغییر وضعیت فعلی</span>
            </button>
          </div>
        </section>
      )}

      {/* =====================================================================
          ONLINE MODE PANELS (Shown ONLY when Online Mode is active)
      ===================================================================== */}
      {isOnlineMode && (
        <>
          {/* 2. COMPACT SYNC STATUS BAR + ENGINE SELECTION */}
          <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-5">
            {/* Sync Status Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap items-center gap-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold ${syncMeta.badgeClass}`}
                >
                  <SyncStateIcon
                    className={`w-3.5 h-3.5 ${status.syncState === 'syncing' ? 'animate-spin' : ''}`}
                  />
                  <span>{syncMeta.label}</span>
                </span>

                {status.lastSyncedAt && (
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    آخرین همگام‌سازی: {formatSyncTimeFa(status.lastSyncedAt)}
                  </span>
                )}
              </div>

              {status.membershipStatus === 'active' && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={status.autoSyncEnabled}
                      onChange={(e) => firebaseCloudSync.setAutoSyncEnabled(e.target.checked)}
                      className="rounded border-slate-300 text-[#6338F6] focus:ring-[#6338F6]"
                    />
                    <span>همگام‌سازی خودکار</span>
                  </label>

                  <button
                    type="button"
                    disabled={status.isSyncing}
                    onClick={() => void firebaseCloudSync.pullFromCloudNow()}
                    className="mp-btn-surface rounded-xl px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowDownCircle className="w-3.5 h-3.5 text-indigo-600" />
                    <span>دریافت</span>
                  </button>

                  {!status.permissions.isReadOnly && (
                    <button
                      type="button"
                      disabled={status.isSyncing}
                      onClick={() => void firebaseCloudSync.pushToCloudNow(undefined, 'ارسال دستی داده‌ها به فضای ابری')}
                      className="mp-btn-primary rounded-xl px-3 py-1.5 text-xs font-extrabold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>ارسال اکنون</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Dual Cloud Engine Selector */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  انتخاب موتور دیتابیس ابری
                </h3>
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  تغییر موتور با حفظ کامل داده‌ها و بررسی تعارض انجام می‌شود
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => void handleSwitchProvider('firebase')}
                  className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${
                    status.provider === 'firebase'
                      ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/25'
                      : 'border-slate-200 dark:border-slate-700 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      Firebase Firestore (پیشنهادی و آماده)
                    </span>
                    {status.provider === 'firebase' && (
                      <CheckCircle2 className="w-4 h-4 text-amber-600" />
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1">
                    پیکربندی‌شده با احراز هویت گوگل، همگام‌سازی لحظه‌ای و قوانین امنیتی RBAC روی سرور.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => void handleSwitchProvider('supabase')}
                  className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${
                    status.provider === 'supabase'
                      ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/25'
                      : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black text-slate-900 dark:text-white">
                      Supabase PostgreSQL (اختیاری)
                    </span>
                    {status.provider === 'supabase' && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                  </div>
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-1">
                    اتصال به پروژه Supabase اختصاصی شما با Auth ایمیل و سیاست‌های Row Level Security.
                  </p>
                </button>
              </div>
            </div>

            {/* Engine-Specific Configuration & Authentication */}
            {status.provider === 'firebase' ? (
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700 dark:text-slate-300">
                    <span>پروژه متصل Firebase:</span>
                    <code dir="ltr" className="px-2 py-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-[11px]">
                      {FIREBASE_CONFIG_METADATA.projectId} / {FIREBASE_CONFIG_METADATA.firestoreDatabaseId}
                    </code>
                    <FieldTooltip text="شناسه پروژه و دیتابیس Firestore به‌صورت آماده روی سامانه تنظیم شده‌اند و قوانین امنیتی RBAC روی سرور فعال است. نیازی به وارد کردن کلید مخفی در کلاینت نیست." />
                  </div>
                </div>

                {!status.cloudUser ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                      برای ساخت فضای کاری یا پیوستن به فضای کاری مشترک، احراز هویت واقعی با حساب گوگل الزامی است تا سرور بتواند نقش و مجوز شما را ایمن بررسی کند.
                    </p>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleFirebaseGoogleSignIn()}
                      className="mp-btn-primary rounded-xl px-4 py-2.5 text-xs font-black text-white flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
                    >
                      <LogIn className="w-4 h-4 shrink-0" />
                      <span>
                        {busyAction === 'fb-auth' ? 'در حال ورود...' : 'ورود امن با حساب گوگل'}
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>احراز هویت فعال:</span>
                      <span dir="ltr" className="font-mono">
                        {status.cloudUser.email || status.cloudUser.uid}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void firebaseCloudSync.signOutCloudAuth()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>خروج از حساب ابری</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* Supabase Config + Auth */
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-4">
                <form onSubmit={handleSaveSupabaseConfig} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="flex items-center gap-1 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      <span>آدرس پروژه (Project URL)</span>
                      <FieldTooltip text="از پنل Supabase ← بخش Project Settings ← Data API ← مقدار Project URL را کپی کنید (مثال: https://xyz.supabase.co)." />
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={sbUrlInput}
                      onChange={(e) => setSbUrlInput(e.target.value)}
                      placeholder="https://xxxxx.supabase.co"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="flex items-center gap-1 text-xs font-extrabold text-slate-700 dark:text-slate-300">
                      <span>کلید عمومی (Publishable / Anon Key)</span>
                      <FieldTooltip text="از پنل Supabase ← بخش Project Settings ← API Keys ← کلید publishable یا anon را کپی کنید. هشدار: هرگز کلید service_role را اینجا وارد نکنید." />
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      value={sbKeyInput}
                      onChange={(e) => setSbKeyInput(e.target.value)}
                      placeholder="sb_publishable_... یا eyJ..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                    />
                  </div>

                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSqlScript((p) => !p)}
                      className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {showSqlScript ? 'پنهان کردن اسکریپت SQL و RLS' : 'مشاهده اسکریپت یک‌باره ساخت جداول و RLS در Supabase'}
                    </button>
                    <button
                      type="submit"
                      disabled={busyAction !== null}
                      className="mp-btn-surface rounded-xl px-4 py-2 text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {busyAction === 'save-sb-config' ? 'در حال ذخیره...' : `ذخیره مشخصات Supabase ${supabaseRef ? `(${supabaseRef})` : ''}`}
                    </button>
                  </div>
                </form>

                {(showSqlScript || status.needsSupabaseTableSetup) && (
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-slate-950 text-emerald-200 p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span>اسکریپت PostgreSQL + Row Level Security (اجرا در Supabase SQL Editor)</span>
                      <button
                        type="button"
                        onClick={() => void handleCopy('sb-sql', SUPABASE_SETUP_SQL_SCRIPT)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-white cursor-pointer"
                      >
                        {copiedKey === 'sb-sql' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedKey === 'sb-sql' ? 'کپی شد' : 'کپی SQL'}</span>
                      </button>
                    </div>
                    <pre dir="ltr" className="text-[10px] leading-relaxed max-h-48 overflow-auto font-mono whitespace-pre">
                      {SUPABASE_SETUP_SQL_SCRIPT}
                    </pre>
                  </div>
                )}

                {status.isSupabaseConfigured && (
                  !status.cloudUser ? (
                    <form onSubmit={handleSupabaseAuthSubmit} className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black text-slate-800 dark:text-slate-100">
                          ورود یا ثبت‌نام با Supabase Auth (نشست پایدار + تمدید خودکار توکن)
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px] font-bold">
                          <button
                            type="button"
                            onClick={() => setSbAuthMode('signin')}
                            className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                              sbAuthMode === 'signin'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            ورود
                          </button>
                          <button
                            type="button"
                            onClick={() => setSbAuthMode('signup')}
                            className={`px-2.5 py-1 rounded-lg cursor-pointer ${
                              sbAuthMode === 'signup'
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            ثبت‌نام جدید
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <input
                          type="email"
                          dir="ltr"
                          required
                          value={sbEmail}
                          onChange={(e) => setSbEmail(e.target.value)}
                          placeholder="ایمیل حساب"
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                        />
                        <input
                          type="password"
                          dir="ltr"
                          required
                          minLength={6}
                          value={sbPassword}
                          onChange={(e) => setSbPassword(e.target.value)}
                          placeholder="رمز عبور (حداقل ۶ کاراکتر)"
                          className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={busyAction !== null}
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 text-xs font-black cursor-pointer"
                        >
                          {sbAuthMode === 'signin' ? 'ورود به Supabase' : 'ایجاد حساب در Supabase'}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          یا ورود سریع با OAuth (در صورت فعال بودن Google Provider در پروژه Supabase):
                        </span>
                        <button
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void handleSupabaseGoogleSignIn()}
                          className="mp-btn-surface rounded-xl px-3.5 py-2 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <LogIn className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {busyAction === 'sb-google-auth' ? 'در حال انتقال...' : 'ورود با Google در Supabase'}
                          </span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                      <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                        <ShieldCheck className="w-4 h-4" />
                        <span>حساب متصل Supabase: {status.cloudUser.email}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void firebaseCloudSync.signOutCloudAuth()}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>خروج</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            )}
          </section>

          {/* =====================================================================
              3. CREATE OR JOIN WORKSPACE (When Signed In & Not Yet Active Member)
          ===================================================================== */}
          {status.cloudUser && status.membershipStatus !== 'active' && (
            <section className="space-y-4">
              {status.membershipStatus === 'pending' && status.workspaceId && (
                <div className="rounded-[24px] border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Clock className="w-6 h-6 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white">
                        درخواست عضویت در فضای کاری «{status.workspaceName || status.workspaceId}» در انتظار تأیید مدیر است
                      </h3>
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1">
                        کد فضای کاری: <code dir="ltr" className="font-mono font-bold">{status.workspaceId}</code> — برای حفظ امنیت اطلاعات، تا زمان تأیید مدیر هیچ داده‌ای بارگذاری نمی‌شود.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => firebaseCloudSync.leaveCurrentWorkspace()}
                    className="rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-amber-800 dark:text-amber-200 cursor-pointer whitespace-nowrap"
                  >
                    تغییر کد یا لغو انتظار
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Create New Workspace */}
                <form
                  onSubmit={handleCreateWorkspace}
                  className="mp-card rounded-[24px] p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-[#6338F6] text-white flex items-center justify-center shrink-0">
                        <PlusCircle className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">
                          ایجاد فضای کاری جدید
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          ساخت فضای کاری ایزوله با کد یکتای غیرقابل تغییر (مثل MARTIA-7KX92P)
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                        نام فضای کاری دانش‌آموز
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={newWsName}
                        onChange={(e) => setNewWsName(e.target.value)}
                        placeholder="مثلاً: فضای کاری مطالعاتی مارتیا"
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold min-h-[44px]"
                      />
                    </div>

                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-relaxed">
                      شما به‌صورت خودکار به‌عنوان مدیر اولیه فضای کاری ثبت می‌شوید و می‌توانید کد دعوت برای والدین، مشاور یا دانش‌آموز بسازید.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full mp-btn-primary rounded-2xl px-4 py-3 text-xs sm:text-sm font-black text-white cursor-pointer min-h-[46px]"
                  >
                    {busyAction === 'create-ws' ? 'در حال ساخت فضای کاری...' : 'ایجاد فضای کاری جدید'}
                  </button>
                </form>

                {/* Join Existing Workspace */}
                <form
                  onSubmit={handleRequestJoin}
                  className="mp-card rounded-[24px] p-5 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <UserPlus className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-black text-slate-900 dark:text-white">
                          پیوستن به فضای کاری موجود
                        </h3>
                        <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          ارسال درخواست عضویت با کد فضای کاری (نیازمند تأیید مدیر)
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          کد فضای کاری *
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          required
                          value={joinCodeInput}
                          onChange={(e) => setJoinCodeInput(e.target.value)}
                          placeholder="MARTIA-7KX92P"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono font-bold uppercase min-h-[42px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          کد دعوت (اختیاری)
                        </label>
                        <input
                          type="text"
                          dir="ltr"
                          value={joinInviteInput}
                          onChange={(e) => setJoinInviteInput(e.target.value)}
                          placeholder="INV-XXXXXXXX"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono min-h-[42px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          نام نمایشی شما
                        </label>
                        <input
                          type="text"
                          required
                          value={joinDisplayName}
                          onChange={(e) => setJoinDisplayName(e.target.value)}
                          placeholder="مثلاً: پدر مارتیا"
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold min-h-[42px]"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                          نقش پیشنهادی شما
                        </label>
                        <select
                          value={joinRequestedRole}
                          onChange={(e) => setJoinRequestedRole(e.target.value as WorkspaceMemberRole)}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-semibold min-h-[42px]"
                        >
                          <option value="student">دانش‌آموز</option>
                          <option value="parent">والدین</option>
                          <option value="counselor">مشاور</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null}
                    className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 px-4 py-3 text-xs sm:text-sm font-black text-white cursor-pointer min-h-[46px]"
                  >
                    {busyAction === 'join-ws' ? 'در حال ارسال درخواست...' : 'ارسال درخواست پیوستن'}
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* =====================================================================
              4. USER INFO IN SHARED WORKSPACE CARD (§9)
          ===================================================================== */}
          {status.cloudUser && status.workspaceId && status.membershipStatus === 'active' && (
            <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                    اطلاعات شما در فضای کاری مشترک
                  </h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5">
                    {status.workspaceName || status.workspaceId} — {WORKSPACE_ROLE_DESCRIPTIONS[status.memberRole]}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => firebaseCloudSync.leaveCurrentWorkspace()}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 cursor-pointer"
                >
                  تغییر فضای کاری
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
                {/* Account Username (Read-only from Profile) */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-500">نام کاربری حساب (فقط‌خواندنی)</span>
                    {onNavigateToProfile && (
                      <button
                        type="button"
                        onClick={onNavigateToProfile}
                        className="text-[11px] font-extrabold text-[#6338F6] hover:underline cursor-pointer"
                      >
                        تغییر در پروفایل
                      </button>
                    )}
                  </div>
                  <div dir="ltr" className="text-sm font-mono font-black text-slate-900 dark:text-white">
                    @{localAccount?.username || 'martia_user'}
                  </div>
                </div>

                {/* Role (Read-only, Manager-assigned) */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500">نقش شما در فضای کاری</span>
                  <div className="flex items-center gap-1.5 text-sm font-black text-slate-900 dark:text-white">
                    {status.isWorkspaceOwner && <Crown className="w-4 h-4 text-amber-500 shrink-0" />}
                    <span>{WORKSPACE_ROLE_LABELS[status.memberRole]}</span>
                    {status.memberRole === 'counselor' && (
                      <span className="text-[10px] font-bold text-slate-500">
                        ({status.counselorCanEdit ? 'با مجوز ویرایش' : 'فقط‌خواندنی'})
                      </span>
                    )}
                  </div>
                </div>

                {/* Membership Status */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500">وضعیت عضویت</span>
                  <div className="text-sm font-black text-emerald-700 dark:text-emerald-300">
                    {MEMBERSHIP_STATUS_LABELS[status.membershipStatus]}
                  </div>
                </div>

                {/* Immutable Workspace Code (Read-only + Copy) */}
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1">
                  <span className="text-[11px] font-bold text-slate-500">کد یکتای فضای کاری (غیرقابل تغییر)</span>
                  <div className="flex items-center justify-between gap-2">
                    <code dir="ltr" className="text-sm font-mono font-black text-[#6338F6] dark:text-[#C4B5FD]">
                      {status.workspaceId}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopy('ws-code', status.workspaceId)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 text-[11px] font-bold cursor-pointer"
                    >
                      {copiedKey === 'ws-code' ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedKey === 'ws-code' ? 'کپی شد' : 'کپی'}</span>
                    </button>
                  </div>
                </div>

                {/* Editable Workspace Display Name */}
                <div className="sm:col-span-2 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-500">
                    نام نمایشی شما در این فضای کاری (قابل ویرایش)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={80}
                      value={myDisplayNameInput}
                      onChange={(e) => setMyDisplayNameInput(e.target.value)}
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold min-h-[36px]"
                    />
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleSaveMyDisplayName()}
                      className="mp-btn-primary rounded-xl px-3.5 py-1.5 text-xs font-extrabold text-white cursor-pointer min-h-[36px]"
                    >
                      ذخیره نام
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* =====================================================================
              5. MEMBER & ROLE MANAGEMENT SECTION (Manager Only — §10)
          ===================================================================== */}
          {status.cloudUser && status.membershipStatus === 'active' && status.permissions.canManageMembers && (
            <section className="mp-card rounded-[24px] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                      مدیریت اعضای فضای کاری
                    </h3>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      تأیید درخواست‌های عضویت، تعیین نقش و مجوز ویرایش مشاور، دعوت کاربران و انتقال مالکیت
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void firebaseCloudSync.loadWorkspaceManagementData()}
                  className="mp-btn-surface rounded-xl px-3 py-1.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>بروزرسانی لیست</span>
                </button>
              </div>

              {/* Pending Join Requests Queue */}
              {status.joinRequests.length > 0 && (
                <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/25 p-4 space-y-3">
                  <div className="text-xs font-black text-amber-900 dark:text-amber-200">
                    درخواست‌های عضویت در انتظار تأیید ({toPersianDigits(status.joinRequests.length)})
                  </div>
                  <div className="space-y-2.5">
                    {status.joinRequests.map((req) => {
                      const chosen = requestRoleOverrides[req.requesterUid] || {
                        role: req.requestedRole,
                        canEdit: req.requestedRole === 'student' || req.requestedRole === 'manager',
                      };
                      return (
                        <div
                          key={req.requesterUid}
                          className="rounded-xl border border-amber-200/80 dark:border-amber-800/70 bg-white dark:bg-slate-900 p-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-black text-slate-900 dark:text-white">
                              {req.displayName}{' '}
                              <span dir="ltr" className="font-mono text-slate-500 font-semibold">
                                (@{req.username})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              نام کامل: {req.fullName} • نقش درخواستی: {WORKSPACE_ROLE_LABELS[req.requestedRole]}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={chosen.role}
                              onChange={(e) =>
                                setRequestRoleOverrides((prev) => ({
                                  ...prev,
                                  [req.requesterUid]: {
                                    ...chosen,
                                    role: e.target.value as WorkspaceMemberRole,
                                  },
                                }))
                              }
                              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold"
                            >
                              <option value="student">دانش‌آموز</option>
                              <option value="parent">والدین</option>
                              <option value="counselor">مشاور</option>
                              <option value="manager">مدیر فضای کاری</option>
                            </select>

                            {chosen.role === 'counselor' && (
                              <label className="inline-flex items-center gap-1 text-[11px] font-bold">
                                <input
                                  type="checkbox"
                                  checked={chosen.canEdit}
                                  onChange={(e) =>
                                    setRequestRoleOverrides((prev) => ({
                                      ...prev,
                                      [req.requesterUid]: { ...chosen, canEdit: e.target.checked },
                                    }))
                                  }
                                />
                                <span>مجوز ویرایش</span>
                              </label>
                            )}

                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleApproveRequest(req)}
                              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                            >
                              تأیید عضویت
                            </button>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleRejectRequest(req)}
                              className="rounded-lg border border-rose-200 dark:border-rose-800 text-rose-600 px-3 py-1.5 text-xs font-bold cursor-pointer"
                            >
                              رد درخواست
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Members Responsive List */}
              <div className="space-y-2.5">
                <div className="text-xs font-black text-slate-700 dark:text-slate-300">
                  اعضای ثبت‌شده ({toPersianDigits(status.members.length)})
                </div>

                <div className="space-y-2.5">
                  {status.members.map((m) => (
                    <div
                      key={m.uid}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-black text-slate-900 dark:text-white">
                            {m.displayName}
                          </span>
                          <span dir="ltr" className="font-mono text-[11px] text-slate-500">
                            @{m.username}
                          </span>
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
                            {m.status === 'active' ? 'فعال' : 'غیرفعال'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          نام کامل: {m.fullName}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          disabled={m.isOwner || busyAction !== null}
                          value={m.role}
                          onChange={(e) =>
                            void handleMemberRoleChange(m, e.target.value as WorkspaceMemberRole)
                          }
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-bold disabled:opacity-60"
                        >
                          <option value="manager">مدیر فضای کاری</option>
                          <option value="student">دانش‌آموز</option>
                          <option value="parent">والدین</option>
                          <option value="counselor">مشاور</option>
                        </select>

                        {m.role === 'counselor' && (
                          <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={m.canEditPlans}
                              onChange={(e) => void handleToggleCounselorEdit(m, e.target.checked)}
                            />
                            <span>مجوز ویرایش</span>
                          </label>
                        )}

                        {!m.isOwner && (
                          <>
                            <button
                              type="button"
                              disabled={busyAction !== null}
                              onClick={() => void handleToggleMemberStatus(m)}
                              title={m.status === 'active' ? 'محدود کردن دسترسی' : 'فعال‌سازی مجدد'}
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
              </div>

              {/* Transfer Ownership Confirmation Box */}
              {transferTarget && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    آیا از انتقال مالکیت فضای کاری به «{transferTarget.displayName}» مطمئن هستید؟ مالکیت به‌صورت اتمی منتقل می‌شود تا فضای کاری همیشه مالک معتبر داشته باشد.
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleConfirmOwnershipTransfer()}
                      className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 font-black cursor-pointer"
                    >
                      تأیید انتقال مالکیت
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

              {/* Invite Codes Generator */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-black text-slate-800 dark:text-slate-100">
                    <KeyRound className="w-4 h-4 text-[#6338F6]" />
                    <span>دعوت کاربران جدید با کد دعوت</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as WorkspaceMemberRole)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-bold"
                    >
                      <option value="parent">والدین</option>
                      <option value="student">دانش‌آموز</option>
                      <option value="counselor">مشاور</option>
                    </select>
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleCreateInvite()}
                      className="mp-btn-primary rounded-xl px-3 py-1.5 text-xs font-extrabold text-white cursor-pointer"
                    >
                      ساخت کد دعوت
                    </button>
                  </div>
                </div>

                {status.invites.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {status.invites.map((inv) => (
                      <div
                        key={inv.inviteCode}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 px-3 py-2 flex items-center justify-between gap-2 text-xs"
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
                            onClick={() =>
                              void handleCopy(
                                inv.inviteCode,
                                `کد فضای کاری: ${status.workspaceId}\nکد دعوت: ${inv.inviteCode}`
                              )
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                            title="کپی کد فضای کاری و کد دعوت"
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
                            onClick={async () => {
                              setBusyAction(`revoke-${inv.inviteCode}`);
                              try {
                                await firebaseCloudSync.revokeWorkspaceInvite(inv.inviteCode);
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
                            title="ابطال کد دعوت"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* =====================================================================
              6. AUDIT LOG TRAIL (§12 — Active Members)
          ===================================================================== */}
          {status.cloudUser && status.membershipStatus === 'active' && status.auditLogs.length > 0 && (
            <section className="mp-card rounded-[24px] overflow-hidden">
              <button
                type="button"
                onClick={() => setShowAuditLogs((p) => !p)}
                className="w-full px-5 py-4 flex items-center justify-between text-xs sm:text-sm font-black text-slate-900 dark:text-white cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileClock className="w-4 h-4 text-[#6338F6]" />
                  <span>گزارش رویدادهای اخیر فضای کاری ({toPersianDigits(status.auditLogs.length)})</span>
                </span>
                {showAuditLogs ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {showAuditLogs && (
                <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {status.auditLogs.map((log) => (
                    <div key={log.logId} className="px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="font-bold text-slate-800 dark:text-slate-100">{log.summary}</div>
                        <div className="text-[11px] text-slate-500">
                          توسط: {log.actorName} • شناسه عملیات: <span dir="ltr" className="font-mono">{log.operationId}</span>
                        </div>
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
    </div>
  );
};
