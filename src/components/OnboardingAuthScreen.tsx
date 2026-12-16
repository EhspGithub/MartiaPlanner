import {
  registerNewLocalAccount,
  signInExistingLocalAccount,
  validateUsername,
  type LocalUserAccount,
} from '../utils/userAccount.ts';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';
import { AppSelect } from './ui/AppSelect';
import React, { useState } from 'react';
import {
  GraduationCap,
  Users,
  Briefcase,
  ShieldCheck,
  HardDrive,
  Cloud,
  ArrowLeft,
  ArrowRight,
  LogIn,
  CheckCircle2,
  Sparkles,
  AlertCircle,
  Download,
  UserPlus,
  AlertTriangle,
  Lock,
  KeyRound,
} from 'lucide-react';
import { api } from '../services/api.ts';
import { firebaseCloudSync } from '../services/firebaseCloudSync.ts';
import {
  GRADE_LEVEL_OPTIONS,
  loadStudentProfile,
} from '../utils/studentProfile.ts';
import {
  WORKSPACE_ROLE_LABELS,
  type WorkspaceMemberRole,
} from '../utils/permissions.ts';
import martiaIconUrl from '../assets/martia-icon.png?inline';

export interface OnboardingCompleteOptions {
  isNewRegistration?: boolean;
  joinedWorkspaceDirectly?: boolean;
}

interface OnboardingAuthScreenProps {
  existingAccount: LocalUserAccount | null;
  onComplete: (
    account: LocalUserAccount,
    chosenMode: 'offline' | 'cloud',
    options?: OnboardingCompleteOptions
  ) => void;
}

const USER_TYPE_OPTIONS: Array<{
  id: WorkspaceMemberRole;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'student',
    title: 'دانش‌آموز',
    subtitle: 'مالک فضای کاری، برنامه‌ریزی روزانه و ثبت پیشرفت',
    icon: GraduationCap,
  },
  {
    id: 'parent',
    title: 'والدین',
    subtitle: 'اتصال با کد فضای کاری و پیگیری منظم پیشرفت فرزند',
    icon: Users,
  },
  {
    id: 'counselor',
    title: 'مشاور',
    subtitle: 'اتصال با کد فضای کاری و نظارت تحصیلی بر برنامه',
    icon: Briefcase,
  },
  {
    id: 'super_admin',
    title: 'مدیر کل نرم‌افزار',
    subtitle: 'دسترسی کامل به همه بخش‌ها و بررسی فضای کاری دانش‌آموزان',
    icon: ShieldCheck,
  },
];

export const OnboardingAuthScreen: React.FC<OnboardingAuthScreenProps> = ({
  existingAccount,
  onComplete,
}) => {
  const isReturningSignOut = Boolean(existingAccount?.onboardingCompleted && existingAccount?.isSignedOut);
  const existingProfile = loadStudentProfile();

  const [modeView, setModeView] = useState<'relogin' | 'edit' | 'new_account'>(
    isReturningSignOut ? 'relogin' : 'new_account'
  );
  const [step, setStep] = useState<1 | 2>(1);

  const [userType, setUserType] = useState<WorkspaceMemberRole>(
    existingAccount?.userType || 'student'
  );
  const [initialName] = useState<string>(
    existingAccount?.fullName ||
      (existingProfile.fullName !== 'دانش‌آموز مارتیا' ? existingProfile.fullName : '')
  );
  const [fullName,setFullName] = useState(()=>userType==='student'?initialName.trim().split(/\s+/)[0]:initialName);
  const [family,setFamily] = useState(()=>initialName.trim().split(/\s+/).slice(1).join(' '));

  const [fatherName, setFatherName] = useState<string>(
    existingAccount?.fatherName || existingProfile.fatherName || ''
  );
  const [username, setUsername] = useState<string>(existingAccount?.username || '');
  const [gradeLevel, setGradeLevel] = useState<string>(
    existingAccount?.gradeLevel || existingProfile.gradeLevel || 'هشتم'
  );
  const [schoolName, setSchoolName] = useState<string>(
    existingAccount?.schoolName || existingProfile.schoolName || ''
  );
  const [selectedMode, setSelectedMode] = useState<'offline' | 'cloud'>(
    existingAccount?.preferredMode || 'offline'
  );
  const [workspaceInviteCode, setWorkspaceInviteCode] = useState<string>('');
  const [clearLocalDataForNewAccount, setClearLocalDataForNewAccount] = useState<boolean>(false);
  const [backupDownloaded, setBackupDownloaded] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const openEditExistingForm = () => {
    setError(null);
    setUserType(existingAccount?.userType || 'student');
    const previous=existingAccount?.fullName || '';
    setFullName(existingAccount?.userType==='student'?previous.split(/\s+/)[0]:previous);
    setFamily(previous.split(/\s+/).slice(1).join(' '));
    setFatherName(existingAccount?.fatherName || existingProfile.fatherName || '');
    setUsername(existingAccount?.username || '');
    setGradeLevel(existingAccount?.gradeLevel || existingProfile.gradeLevel || 'هشتم');
    setSchoolName(existingAccount?.schoolName || existingProfile.schoolName || '');
    setSelectedMode(existingAccount?.preferredMode || 'offline');
    setWorkspaceInviteCode('');
    setClearLocalDataForNewAccount(false);
    setModeView('edit');
    setStep(1);
  };

  const openCreateNewAccountForm = () => {
    setError(null);
    setUserType('student');
    setFullName(''); setFamily('');
    setFatherName('');
    setUsername('');
    setGradeLevel('هشتم');
    setSchoolName('');
    setSelectedMode('offline');
    setWorkspaceInviteCode('');
    setClearLocalDataForNewAccount(false);
    setBackupDownloaded(false);
    setModeView('new_account');
    setStep(1);
  };

  const handleSelectRoleOption = (nextRole: WorkspaceMemberRole) => {
    setUserType(nextRole);
    if (nextRole === 'super_admin') {
      if (!fullName.trim()) setFullName('مدیر کل نرم‌افزار');
      if (!username.trim()) setUsername('super_admin');
    }
  };

  const handleDownloadPreviousBackup = async () => {
    setError(null);
    try {
      const dump = await api.exportBackup();
      const blob = new Blob([JSON.stringify(dump, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MartiaPlanner-PrevAccount-Backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupDownloaded(true);
    } catch {
      setError('خطا در تهیه فایل پشتیبان JSON از داده‌های محلی.');
    }
  };

  const handleQuickRelogin = () => {
    const resumed = signInExistingLocalAccount();
    if (resumed) {
      onComplete(resumed, resumed.preferredMode, { isNewRegistration: false });
    }
  };

  const handleProceedToStep2 = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!fullName.trim() || (userType==='student' && !family.trim() && modeView!=='edit')) {
      setError('لطفاً نام و نام خانوادگی خود را وارد کنید.');
      return;
    }
    if (userType === 'student' && !fatherName.trim()) {
      setError('وارد کردن نام پدر برای ثبت‌نام دانش‌آموز الزامی است.');
      return;
    }
    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      setError(usernameCheck.error || 'نام کاربری معتبر نیست.');
      return;
    }
    setUsername(usernameCheck.cleaned);
    // For parents & counselors, default Step 2 to cloud mode so entering the student's code is effortless
    if (modeView === 'new_account' && (userType === 'parent' || userType === 'counselor')) {
      setSelectedMode('cloud');
    }
    setStep(2);
  };

  const handleFinishRegistration = async () => {
    setError(null);
    const usernameCheck = validateUsername(username);
    if (!usernameCheck.valid) {
      setError(usernameCheck.error || 'نام کاربری معتبر نیست.');
      setStep(1);
      return;
    }
    if (userType === 'student' && !fatherName.trim()) {
      setError('وارد کردن نام پدر برای ثبت‌نام دانش‌آموز الزامی است.');
      setStep(1);
      return;
    }

    const trimmedInviteCode = workspaceInviteCode.trim();
    const isParentOrCounselor = userType === 'parent' || userType === 'counselor';
    const effectiveMode = selectedMode;

    setIsProcessing(true);
    try {
      if (modeView === 'new_account' && isReturningSignOut && clearLocalDataForNewAccount) {
        const currentBackup = await api.exportBackup();
        await api.resetLocalDataForNewAccount({
          app: 'MartiaPlanner',
          version: currentBackup?.version || '1.51.0',
          schemaVersion: 2,
          activity_categories: Array.isArray(currentBackup?.activity_categories) ? currentBackup.activity_categories : [],
          study_activity_types: Array.isArray(currentBackup?.study_activity_types) ? currentBackup.study_activity_types : [],
          priority_levels: Array.isArray(currentBackup?.priority_levels) ? currentBackup.priority_levels : [],
          subjects: [],
          subject_units: [],
          daily_plans: [],
          performance_logs: [],
          daily_study_goals: [],
          daily_time_budgets: [],
          sync_tombstones: [],
        });
      }

      const account = registerNewLocalAccount({
        fullName: (userType==='student' ? [fullName.trim(),family.trim()].filter(Boolean).join(' ') : fullName.trim()),
        fatherName: userType === 'student' ? fatherName.trim() : '',
        username: usernameCheck.cleaned,
        userType,
        gradeLevel: userType === 'student' ? gradeLevel : '',
        schoolName: schoolName.trim(),
        preferredMode: effectiveMode,
        forceNewAccount: modeView === 'new_account',
      });

      firebaseCloudSync.stageRegistrationInvite(effectiveMode==='cloud' && isParentOrCounselor ? trimmedInviteCode : '');

      onComplete(account, effectiveMode, {
        isNewRegistration: modeView === 'new_account',
        joinedWorkspaceDirectly: false,
      });
    } catch (err: any) {
      setError(err?.message || 'خطا در ثبت حساب کاربری جدید.');
    } finally {
      setIsProcessing(false);
    }
  };

  const isParentOrCounselor = userType === 'parent' || userType === 'counselor';

  return (
    <div
      dir="rtl"
      className="min-h-screen w-full flex items-center justify-center bg-student-canvas text-[var(--mp-ink-primary)] dark:text-slate-100 p-4 sm:p-6"
    >
      <div className="w-full max-w-xl mp-card rounded-[28px] overflow-hidden border border-[var(--mp-border)] dark:border-[var(--mp-border)]">
        {/* Top Brand Header */}
        <div className="mp-header-orange px-6 py-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src={martiaIconUrl}
              alt="لوگوی رسمی M Planner"
              className="w-14 h-14 object-contain shrink-0"
            />
            <div>
              <h1 className="text-lg sm:text-xl font-black text-white tracking-tight">
                خوش آمدید به M Planner
              </h1>
              <p className="text-xs font-bold text-amber-100/95 mt-0.5">
                {modeView === 'relogin'
                  ? 'ورود مجدد به حساب کاربری ذخیره شده روی این دستگاه'
                  : step === 1
                  ? 'گام ۱ از ۲ — ساخت سریع حساب کاربری (بدون نیاز به پیامک)'
                  : 'گام ۲ از ۲ — انتخاب شیوه استفاده و اتصال به فضای کاری'}
              </p>
            </div>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-white/20 px-3 py-1 text-[11px] font-extrabold text-white">
            <Sparkles className="w-3.5 h-3.5" />
            <span>حفظ کامل داده‌ها</span>
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          {error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-xs font-bold text-rose-700 dark:text-rose-200 flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* RE-LOGIN VIEW */}
          {modeView === 'relogin' && existingAccount && (
            <div className="space-y-5">
              <div className="mp-pastel-sky rounded-[20px] p-4 flex items-center gap-3.5">
                <MartiaIcon3D name="graduation" size={56} />
                <div className="min-w-0 flex-1">
                  <div className="text-base font-black text-slate-900 dark:text-white truncate">
                    {existingAccount.fullName}
                  </div>
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-0.5 flex flex-wrap items-center gap-2">
                    <span dir="ltr" className="font-mono text-indigo-700 dark:text-indigo-300">
                      @{existingAccount.username}
                    </span>
                    <span>•</span>
                    <span>{WORKSPACE_ROLE_LABELS[existingAccount.userType]}</span>
                    {existingAccount.fatherName && existingAccount.userType === 'student' && (
                      <>
                        <span>•</span>
                        <span>فرزند {existingAccount.fatherName}</span>
                      </>
                    )}
                    {existingAccount.gradeLevel && (
                      <>
                        <span>•</span>
                        <span>پایه {existingAccount.gradeLevel}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleQuickRelogin}
                  className="w-full mp-btn-primary rounded-2xl px-5 py-3.5 text-sm font-black text-white flex items-center justify-center gap-2 cursor-pointer min-h-[48px]"
                >
                  <LogIn className="w-4 h-4 shrink-0" />
                  <span>ادامه با حساب قبلی (ورود مجدد)</span>
                </button>

                <button
                  type="button"
                  onClick={openEditExistingForm}
                  className="w-full mp-btn-surface rounded-2xl px-5 py-3 text-xs sm:text-sm font-extrabold cursor-pointer min-h-[44px]"
                >
                  ویرایش مشخصات حساب فعلی
                </button>

                <button
                  type="button"
                  onClick={openCreateNewAccountForm}
                  className="w-full rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-950/50 text-amber-900 dark:text-amber-200 px-5 py-3 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer min-h-[44px]"
                >
                  <UserPlus className="w-4 h-4 shrink-0" />
                  <span>ساخت حساب جدید روی این دستگاه</span>
                </button>
              </div>
            </div>
          )}

          {/* REGISTRATION / EDIT STEP 1 */}
          {(modeView === 'edit' || modeView === 'new_account') && step === 1 && (
            <form onSubmit={handleProceedToStep2} className="space-y-5">
              {modeView === 'new_account' && isReturningSignOut && (
                <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/35 p-4 space-y-3">
                  <div className="flex items-start gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200 leading-relaxed">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                    <span className="text-justify">
                      داده‌های محلی حساب قبلی («{existingAccount?.fullName}») هنوز روی این دستگاه موجود است. پیش از ساخت حساب جدید می‌توانید ابتدا فایل پشتیبان JSON دانلود کنید و سپس فضای محلی را برای حساب جدید پاک‌سازی نمایید.
                    </span>
                  </div>
                  <div className="flex flex-col items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleDownloadPreviousBackup()}
                      className="rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>{backupDownloaded ? 'پشتیبان JSON دانلود شد ✓' : 'دانلود پشتیبان JSON از داده‌های قبلی'}</span>
                    </button>
                    <label className="inline-flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={clearLocalDataForNewAccount}
                        onChange={(e) => setClearLocalDataForNewAccount(e.target.checked)}
                        className="rounded border-amber-400 text-[var(--mp-brand-600)] focus:ring-[#6338F6]"
                      />
                      <span>پاک‌سازی فضای محلی برای حساب جدید</span>
                    </label>
                  </div>
                </div>
              )}

              {/* Role / User Type Picker (Locked in edit mode) */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {modeView === 'edit' ? 'نقش کاربری (ثابت)' : 'نقش یا نوع کاربر را انتخاب کنید'}
                </label>

                {modeView === 'edit' ? (
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm font-black text-slate-800 dark:text-slate-100">
                      <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                      <span>{WORKSPACE_ROLE_LABELS[userType]}</span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                      نقش کاربری پس از ثبت‌نام قابل تغییر نیست
                    </span>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {USER_TYPE_OPTIONS.map((opt) => {
                        const Icon = opt.icon;
                        const active = userType === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectRoleOption(opt.id)}
                            className={`text-right rounded-2xl border px-2.5 py-2 transition-colors duration-150 cursor-pointer flex items-start gap-2.5 ${
                              active
                                ? 'border-[var(--mp-brand-600)] bg-[#F5F3FF] dark:bg-[#231B45] ring-2 ring-[#6338F6]/20'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-indigo-300'
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${
                                active
                                  ? 'bg-[var(--mp-brand-600)] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                                {opt.title}
                              </div>
                              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                                {opt.subtitle}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-justify text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      توجه: نقش کاربری پس از ثبت‌نام ثابت می‌ماند. دانش‌آموز مالک فضای کاری خود است و والدین (پدر و مادر) و مشاوران هر کدام با حساب مستقل می‌توانند به فضای کاری دانش‌آموز متصل شوند.
                    </p>
                  </>
                )}
              </div>

              {/* Essential Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className={userType==='student'?'sm:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-2':'sm:col-span-2'}>
                <div className="space-y-1.5">
                  <label
                    htmlFor="onb-fullname"
                    className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                  >
                    {userType==='student'?'نام':'نام و نام خانوادگی'} *
                  </label>
                  <input
                    id="onb-fullname"
                    type="text"
                    required
                    maxLength={80}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={userType==='student'?'مثلاً مارتیا':'مارتیا حسینی'}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[var(--mp-brand-600)] focus:outline-none min-h-[44px]"
                  />
                </div>
                {userType==='student' && <label className="space-y-1.5 block text-xs font-extrabold">نام خانوادگی *
                  <input id="onb-family" required maxLength={60} value={family} onChange={e=>setFamily(e.target.value)}
                    className="block w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm min-h-[44px]" />
                </label>}
                {userType === 'student' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onb-fathername"
                      className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                    >
                      نام پدر *
                    </label>
                    <input
                      id="onb-fathername"
                      type="text"
                      required
                      maxLength={60}
                      value={fatherName}
                      onChange={(e) => setFatherName(e.target.value)}
                      placeholder="مثلاً: علی"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[var(--mp-brand-600)] focus:outline-none min-h-[44px]"
                    />
                  </div>
                )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="onb-username"
                    className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                  >
                    نام کاربری یکتا (انگلیسی) *
                  </label>
                  <input
                    id="onb-username"
                    type="text"
                    dir="ltr"
                    required
                    maxLength={40}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="مثلاً: martia_student"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:border-[var(--mp-brand-600)] focus:outline-none min-h-[44px]"
                  />
                </div>

                {userType === 'student' && (
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onb-grade"
                      className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                    >
                      پایه تحصیلی *
                    </label>
                    <AppSelect
                      id="onb-grade"
                      value={gradeLevel}
                      onChange={(val) => setGradeLevel(val)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white min-h-[44px]"
                    >
                      {GRADE_LEVEL_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </AppSelect>
                  </div>
                )}

                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="onb-school"
                    className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                  >
                    نام مدرسه یا مجموعه (اختیاری)
                  </label>
                  <input
                    id="onb-school"
                    type="text"
                    maxLength={60}
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="مثلاً: دبیرستان علامه حلی"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-[var(--mp-brand-600)] focus:outline-none min-h-[44px]"
                  />
                </div>
              </div>

              {userType === 'student' && modeView === 'new_account' && (
                <p className="text-justify text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/35 border border-indigo-200/80 dark:border-indigo-900/60 rounded-xl px-3.5 py-2.5 leading-relaxed">
                  پس از تکمیل ثبت‌نام، کتاب‌های درسی رسمی پایه «{gradeLevel}» به‌صورت خودکار وارد برنامه شما می‌شوند و فهرست فعالیت‌ها کاملاً تمیز و خالی آماده برنامه‌ریزی خواهد بود.
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                {isReturningSignOut ? (
                  <button
                    type="button"
                    onClick={() => setModeView('relogin')}
                    className="mp-btn-surface rounded-2xl px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer min-h-[44px]"
                  >
                    <ArrowRight className="w-4 h-4" />
                    <span>بازگشت</span>
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  className="mp-btn-primary rounded-2xl px-4 py-2 text-sm font-black text-white flex items-center gap-2 cursor-pointer min-h-[40px]"
                >
                  <span>مرحله بعد</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </form>
          )}

          {/* REGISTRATION STEP 2: MODE SELECTION + DIRECT WORKSPACE CODE FOR PARENTS/COUNSELORS */}
          {(modeView === 'edit' || modeView === 'new_account') && step === 2 && (
            <div className="space-y-5">
              {/* Direct Workspace Invite Code Entry for Parents & Counselors */}
              {isParentOrCounselor && (
                <div className="rounded-2xl border-2 border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-emerald-950 dark:text-emerald-100">
                        اتصال مستقیم به فضای کاری دانش‌آموز
                      </h3>
                      <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 leading-relaxed mt-0.5">
                        کد را وارد کنید و در تنظیمات فضای ابری، موتور و نام خود را بررسی کنید و «پیوستن» را بزنید.
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="onb-invite-code"
                      className="block text-xs font-extrabold text-emerald-900 dark:text-emerald-200"
                    >
                      کد دعوت فضای کاری دانش‌آموز (اختیاری — بعداً نیز قابل وارد کردن است)
                    </label>
                    <input
                      id="onb-invite-code"
                      type="text"
                      dir="ltr"
                      maxLength={2048}
                      value={workspaceInviteCode}
                      onChange={(e) => {
                        setWorkspaceInviteCode(e.target.value);
                        if (e.target.value.trim()) {
                          setSelectedMode('cloud');
                        }
                      }}
                      placeholder="MP-FP-XXXXXXX-XXXXXXXXXXXXXXXX"
                      className="w-full rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm font-mono font-bold text-slate-900 dark:text-white focus:border-emerald-600 focus:outline-none min-h-[44px]"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <h2 className="text-base font-black text-slate-900 dark:text-white">
                  چگونه می‌خواهید از M Planner استفاده کنید؟
                </h2>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-400 leading-relaxed">
                  هر زمان بعداً می‌توانید از منوی «تنظیمات ← اتصال و فضای ابری» بدون حذف اطلاعات بین این دو حالت جابه‌جا شوید.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={() => setSelectedMode('offline')}
                  className={`text-right rounded-2xl border p-4 transition-colors duration-150 cursor-pointer space-y-2.5 ${
                    selectedMode === 'offline'
                      ? 'border-[var(--mp-brand-600)] bg-[#F5F3FF] dark:bg-[#231B45] ring-2 ring-[#6338F6]/20'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-indigo-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        selectedMode === 'offline'
                          ? 'bg-[var(--mp-brand-600)] text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <HardDrive className="w-5 h-5" />
                    </div>
                    {selectedMode === 'offline' && (
                      <CheckCircle2 className="w-5 h-5 text-[var(--mp-brand-600)]" />
                    )}
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    استفاده شخصی و آفلاین
                  </div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                    ذخیره صددرصد محلی روی همین دستگاه، بدون نیاز به اینترنت و بدون ارسال داده به سرور.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMode('cloud')}
                  className={`text-right rounded-2xl border p-4 transition-colors duration-150 cursor-pointer space-y-2.5 ${
                    selectedMode === 'cloud'
                      ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/35 ring-2 ring-emerald-500/20'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/60 hover:border-emerald-300'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        selectedMode === 'cloud'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Cloud className="w-5 h-5" />
                    </div>
                    {selectedMode === 'cloud' && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    )}
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    استفاده مشترک و آنلاین
                  </div>
                  <p className="text-xs font-medium text-slate-600 dark:text-slate-300 leading-relaxed">
                    اتصال به فضای ابری برای ساخت فضای کاری دانش‌آموز یا پیوستن والدین و مشاوران با کد دعوت.
                  </p>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="mp-btn-surface rounded-2xl px-4 py-2.5 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer min-h-[44px]"
                >
                  <ArrowRight className="w-4 h-4" />
                  <span>مرحله قبل</span>
                </button>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={() => void handleFinishRegistration()}
                  className="mp-btn-primary rounded-2xl px-6 py-3 text-sm font-black text-white flex items-center gap-2 cursor-pointer min-h-[46px] disabled:opacity-60"
                >
                  <span>ورود به برنامه</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
