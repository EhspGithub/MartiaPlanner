import { firebaseCloudSync } from '../services/firebaseCloudSync';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  User,
  GraduationCap,
  Upload,
  Check,
  X,
  Edit3,
  RotateCcw,
  Trash2,
  School,
  Calendar,
  Target,
  BookOpen,
  Trophy,
  Award,
  LogOut,
  AtSign,
  Lock,
} from 'lucide-react';
import type { Subject, DailyPlanItem } from '../types.ts';
import { api } from '../services/api.ts';
import { getTodayISO, toPersianDigits, formatHoursAndMinutesPersian, formatJalaliFull } from '../utils/jalali.ts';
import { ShamsiDateField } from './ShamsiDateField.tsx';
import { evaluateGlobalXpLedger } from '../utils/analyticsEngine.ts';
import { BannerIllustration3D } from './ui/DesignPrimitives.tsx';
import { AppSelect } from './ui/AppSelect';
import {
  loadStudentProfile,
  saveStudentProfile,
  resetStudentProfile,
  compressAvatarImageFile,
  GRADE_LEVEL_OPTIONS,
  FIELD_OF_STUDY_OPTIONS,
  AVATAR_PRESET_OPTIONS,
  type StudentProfile,
} from '../utils/studentProfile.ts';
import {
  loadUserAccount,
  updateAccountIdentity,
  validateUsername,
  type LocalUserAccount,
} from '../utils/userAccount.ts';
import {
  WORKSPACE_ROLE_LABELS,
  type WorkspaceMemberRole,
} from '../utils/permissions.ts';
import { PresetAvatarSvg, StudentAvatar } from './StudentAvatar.tsx';
import { LevelEmblemBadge } from './LevelIdentityCard.tsx';
import { XpCoinBadge } from './XpCoinBadge.tsx';

interface UserProfileViewProps {
  subjects: Subject[];
  refreshTrigger?: number;
  onSignOut?: () => void;
}

export const UserProfileView: React.FC<UserProfileViewProps> = ({
  subjects,
  refreshTrigger = 0,
  onSignOut,
}) => {
  const [profile, setProfile] = useState<StudentProfile>(() => loadStudentProfile());
  const [draft, setDraft] = useState<StudentProfile>(() => loadStudentProfile());
  const [account, setAccount] = useState<LocalUserAccount | null>(() => loadUserAccount());
  const [draftUsername, setDraftUsername] = useState<string>(
    () => loadUserAccount()?.username || 'martia_student'
  );
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [uploadingAvatar, setUploadingAvatar] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [allPlans, setAllPlans] = useState<DailyPlanItem[]>([]);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);
  const hasLoadedStatsRef = useRef<boolean>(false);

  useEffect(() => {
    let active = true;
    const loadStats = async () => {
      try {
        if (!hasLoadedStatsRef.current) setLoadingStats(true);
        const plans = await api.getPlansByRange('2020-01-01', '2099-12-31');
        if (active) {
          setAllPlans(plans);
          hasLoadedStatsRef.current = true;
        }
      } catch {
        // Non-blocking: profile still displays cleanly without study stats
      } finally {
        if (active) setLoadingStats(false);
      }
    };
    loadStats();
    return () => {
      active = false;
    };
  }, [refreshTrigger]);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const activeSubjectsCount = useMemo(
    () => subjects.filter((s) => Number(s.is_archived ?? 0) === 0).length,
    [subjects]
  );

  const academicSummary = useMemo(() => {
    const todayIso = getTodayISO();
    const studyPlans = allPlans.filter((p) => Number(p.is_study) === 1);
    let totalStudyMinutes = 0;
    let totalExercises = 0;

    for (const plan of studyPlans) {
      totalStudyMinutes += Number(plan.performance?.actual_minutes || 0);
      totalExercises += Number(plan.performance?.exercises_count || 0);
    }

    const ledger = evaluateGlobalXpLedger(allPlans, todayIso);
    const stage = ledger.currentStageProgress;

    return {
      totalStudyMinutes,
      totalExercises,
      netTotalXp: ledger.netTotalXp,
      stageNumber: stage.stageNumber,
      level: stage.level,
      stepNumber: stage.stepNumber,
      palette: stage.palette,
      progressPercentage: stage.progressPercentage,
      levelTitle: stage.stageNameEn,
      rankTitleFa: stage.honoraryTitle,
    };
  }, [allPlans]);

  const handleStartEdit = () => {
    setDraft(profile);
    const currentAcct = loadUserAccount();
    setAccount(currentAcct);
    setDraftUsername(currentAcct?.username || 'martia_student');
    setConfirmReset(false);
    setFeedback(null);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraft(profile);
    setConfirmReset(false);
    setIsEditing(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.fullName.trim()) {
      setFeedback({ type: 'error', text: 'وارد کردن نام کاربر الزامی است.' });
      return;
    }
    if (account?.userType === 'student' && !draft.fatherName.trim()) {
      setFeedback({ type: 'error', text: 'وارد کردن نام پدر برای دانش‌آموز الزامی است.' });
      return;
    }
    const usernameCheck = validateUsername(draftUsername);
    if (!usernameCheck.valid) {
      setFeedback({ type: 'error', text: usernameCheck.error || 'نام کاربری معتبر نیست.' });
      return;
    }
    const saved = draft;
    const savedAcct = updateAccountIdentity({
      fullName: saved.fullName,
      fatherName: saved.fatherName,
      username: usernameCheck.cleaned,
      gradeLevel: saved.gradeLevel,
      schoolName: saved.schoolName,
    });
    saveStudentProfile(saved);
    setProfile(saved);
    setDraft(saved);
    firebaseCloudSync.syncRoleFromLocalAccount();
    setAccount(savedAcct);
    setDraftUsername(savedAcct.username);
    setIsEditing(false);
    setFeedback({ type: 'success', text: 'اطلاعات پروفایل و نام کاربری با موفقیت ذخیره شد.' });
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingAvatar(true);
    setFeedback(null);
    try {
      const dataUrl = await compressAvatarImageFile(file);
      setDraft((prev) => ({
        ...prev,
        avatarType: 'custom',
        customAvatarDataUrl: dataUrl,
      }));
      setFeedback({
        type: 'success',
        text: 'تصویر آواتار بارگذاری شد. برای ثبت نهایی روی «ذخیره تغییرات» بزنید.',
      });
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: err?.message || 'بارگذاری تصویر آواتار ناموفق بود.',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleConfirmReset = () => {
    const fresh = resetStudentProfile();
    setProfile(fresh);
    setDraft(fresh);
    setConfirmReset(false);
    setIsEditing(false);
    setFeedback({ type: 'success', text: 'پروفایل کاربری به حالت پیش‌فرض بازنشانی شد.' });
  };

  const metadataSegments = [
    ...(profile.fatherName ? [`فرزند ${profile.fatherName}`] : []),
    `پایه ${profile.gradeLevel}`,
    profile.fieldOfStudy,
    profile.schoolName ? `مدرسه ${profile.schoolName}` : null,
    profile.academicYear ? `سال تحصیلی ${toPersianDigits(profile.academicYear)}` : null,
    profile.startDateIso ? `شروع از ${formatJalaliFull(profile.startDateIso)}` : null,
  ].filter(Boolean) as string[];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header Row (Zero blur, zero , 3D Graduation + Medal) */}
      <div className="mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-4">
        <div className="relative z-10 flex items-center gap-3.5 min-w-0">
          <BannerIllustration3D primary="graduation" secondary="medal" size="sm" />
          <div className="min-w-0">
            <h1 className="text-[17px] sm:text-xl lg:text-2xl font-black tracking-tight">
              پروفایل کاربری دانش‌آموز
            </h1>
            <p className="text-[11.5px] sm:text-xs text-white/88 mt-1">
              مشاهده و مدیریت هویت تحصیلی، پایه آموزشی و تصویر آواتار در سامانه
            </p>
          </div>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-2">
          {!isEditing && (
            <button
              type="button"
              onClick={handleStartEdit}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white hover:bg-white/92 border border-white/80 text-slate-900 text-xs sm:text-sm font-black transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <Edit3 className="w-4 h-4 text-[var(--mp-brand-500)] shrink-0" />
              <span>ویرایش پروفایل</span>
            </button>
          )}
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 text-white border border-white/25 text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>خروج از حساب</span>
            </button>
          )}
        </div>
      </div>

      {/* Inline Status Feedback Banner */}
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs sm:text-sm font-bold flex items-center justify-between gap-3 ${
 feedback.type === 'success'
 ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200'
 : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200'
 }`}
        >
          <span className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <X className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="بستن پیام"
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Profile Card (Single-Elevation Surface) */}
      <section className="mp-card rounded-[24px] overflow-hidden">
        {/* Identity Header + Integrated Graphical Rank · Level · XP Showcase */}
        <div className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <StudentAvatar profile={isEditing ? draft : profile} sizeClass="w-20 h-20 sm:w-24 sm:h-24" />

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white truncate">
                  {profile.fullName}
                </h2>
                {account?.username && (
                  <span
                    dir="ltr"
                    className="inline-flex items-center gap-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/80 dark:border-indigo-800/70 px-2.5 py-0.5 text-[11px] font-mono font-bold text-indigo-700 dark:text-indigo-300"
                  >
                    <AtSign className="w-3 h-3 shrink-0" />
                    <span>{account.username}</span>
                  </span>
                )}
                {account?.userType && (
                  <span className="inline-flex items-center rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    {WORKSPACE_ROLE_LABELS[account.userType]}
                  </span>
                )}
                {!loadingStats && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200/80 dark:border-amber-800/70 px-2.5 py-0.5 text-[11px] font-extrabold text-amber-800 dark:text-amber-300">
                    <Award className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{academicSummary.rankTitleFa}</span>
                  </span>
                )}
              </div>

              {/* Clean unboxed typographic metadata line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-400">
                {metadataSegments.map((seg, idx) => (
                  <React.Fragment key={seg}>
                    {idx > 0 && (
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                        ·
                      </span>
                    )}
                    <span>{seg}</span>
                  </React.Fragment>
                ))}
              </div>

              {profile.studyGoalNote && (
                <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 pt-0.5 leading-relaxed">
                  {profile.studyGoalNote}
                </p>
              )}
            </div>
          </div>

          {/* Cohesive Graphical Rank · Level · XP Emblem Trio (Responsive Desktop 3-col, Mobile clean stack/grid) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {/* 1. رتبه افتخاری (Trophy Crest) */}
            <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/85 via-white to-orange-50/40 dark:from-amber-950/30 dark:via-slate-900 dark:to-slate-900 p-3.5 flex items-center gap-3 min-w-0">
              <div className="relative w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0 border border-amber-200/80 dark:border-amber-400/40">
                <Trophy className="w-6 h-6 stroke-[2.1]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-amber-800/80 dark:text-amber-300/85 whitespace-nowrap">
                  رتبه و جایگاه افتخاری
                </div>
                {loadingStats ? (
                  <div className="h-4 w-24 bg-amber-200/60 dark:bg-slate-800 rounded mt-1" />
                ) : (
                  <>
                    <div className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
                      {academicSummary.rankTitleFa}
                    </div>
                    <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                      پله {toPersianDigits(academicSummary.stageNumber)} از ۳۹
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 2. سطح فعلی (Level Emblem Badge) */}
            <div className="rounded-2xl border border-violet-200/85 dark:border-violet-900/55 bg-gradient-to-br from-violet-50/85 via-white to-indigo-50/45 dark:from-violet-950/30 dark:via-slate-900 dark:to-slate-900 p-3.5 flex items-center gap-3 min-w-0">
              {loadingStats ? (
                <div className="w-11 h-11 rounded-xl bg-violet-200/60 dark:bg-slate-800 shrink-0" />
              ) : (
                <LevelEmblemBadge
                  level={academicSummary.level}
                  stepNumber={academicSummary.stepNumber}
                  palette={academicSummary.palette}
                  size="sm"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-violet-700/90 dark:text-violet-300 whitespace-nowrap">
                  سطح مهارتی دانش‌آموز
                </div>
                {loadingStats ? (
                  <div className="h-4 w-24 bg-violet-200/60 dark:bg-slate-800 rounded mt-1" />
                ) : (
                  <>
                    <div className="text-sm font-black text-slate-900 dark:text-white truncate mt-0.5">
                      {academicSummary.levelTitle}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-violet-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-l from-violet-600 to-indigo-500"
                          style={{ width: `${Math.min(100, Math.max(4, academicSummary.progressPercentage))}%` }}
                        />
                      </div>
                      <span className="text-[10.5px] font-extrabold text-violet-700 dark:text-violet-300 tabular-nums shrink-0">
                        {toPersianDigits(Math.round(academicSummary.progressPercentage))}٪
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* 3. تراز خالص XP (Graphical Coin Cluster) */}
            <div className="rounded-2xl border border-yellow-300/80 dark:border-amber-800/50 bg-gradient-to-br from-yellow-50/90 via-white to-amber-50/55 dark:from-amber-950/35 dark:via-slate-900 dark:to-slate-900 p-3.5 flex items-center gap-3 min-w-0">
              <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                <XpCoinBadge size="sm" className="absolute -bottom-0.5 -right-0.5 opacity-75 scale-90" />
                <XpCoinBadge size="lg" className="relative z-10 w-9 h-9 text-[12px]" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-amber-800/85 dark:text-amber-300 whitespace-nowrap">
                  موجودی خالص امتیاز (XP)
                </div>
                {loadingStats ? (
                  <div className="h-5 w-20 bg-amber-200/60 dark:bg-slate-800 rounded mt-1" />
                ) : (
                  <>
                    <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5 truncate" dir="ltr">
                      <span className="inline-block">{toPersianDigits(academicSummary.netTotalXp.toFixed(1))}</span>{' '}
                      <span className="text-xs font-extrabold text-amber-600 dark:text-amber-400">XP</span>
                    </div>
                    <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 truncate">
                      تراز کل قابل ارتقا
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Real Academic Activity Strip (Separated by hairline divider, tabular numerals) */}
        <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-4 sm:px-6 py-3.5 grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 sm:gap-6">
          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              مجموع مطالعه ثبت‌شده
            </div>
            {loadingStats ? (
              <div className="h-5 w-20 bg-slate-200 dark:bg-slate-800 rounded mt-1" />
            ) : (
              <div className="text-sm sm:text-base font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {formatHoursAndMinutesPersian(academicSummary.totalStudyMinutes)}
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              دروس فعال در برنامه
            </div>
            {loadingStats ? (
              <div className="h-5 w-16 bg-slate-200 dark:bg-slate-800 rounded mt-1" />
            ) : (
              <div className="text-sm sm:text-base font-black text-indigo-700 dark:text-indigo-300 mt-0.5 tabular-nums">
                {toPersianDigits(activeSubjectsCount)} درس فعال
              </div>
            )}
          </div>

          <div>
            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
              تمرین و تست حل‌شده
            </div>
            {loadingStats ? (
              <div className="h-5 w-20 bg-slate-200 dark:bg-slate-800 rounded mt-1" />
            ) : (
              <div className="text-sm sm:text-base font-black text-emerald-700 dark:text-emerald-300 mt-0.5 tabular-nums">
                {toPersianDigits(academicSummary.totalExercises)} تست و تمرین
              </div>
            )}
          </div>
        </div>

        {/* View Mode vs Edit Form */}
        {!isEditing ? (
          <div className="border-t border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 px-5 sm:px-7">
            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <User className="w-4 h-4 text-slate-400 shrink-0" />
                <span>نام و نام خانوادگی</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {profile.fullName}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <GraduationCap className="w-4 h-4 text-slate-400 shrink-0" />
                <span>پایه تحصیلی</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {profile.gradeLevel}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <BookOpen className="w-4 h-4 text-slate-400 shrink-0" />
                <span>مقطع یا رشته تحصیلی</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {profile.fieldOfStudy}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <School className="w-4 h-4 text-slate-400 shrink-0" />
                <span>نام مدرسه</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {profile.schoolName || 'ثبت نشده'}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>سال تحصیلی</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {toPersianDigits(profile.academicYear)}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                <span>تاریخ شروع به کار</span>
              </span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {profile.startDateIso ? formatJalaliFull(profile.startDateIso) : 'ثبت نشده'}
              </span>
            </div>

            <div className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
              <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 dark:text-slate-400">
                <Target className="w-4 h-4 text-slate-400 shrink-0" />
                <span>هدف یا شعار مطالعاتی</span>
              </span>
              <span className="text-sm font-semibold text-slate-800 dark:text-slate-200 sm:text-left">
                {profile.studyGoalNote || 'ثبت نشده'}
              </span>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSaveProfile}
            className="border-t border-slate-200 dark:border-slate-800 p-5 sm:p-7 space-y-6"
          >
            {/* Avatar Selection Section */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-sm font-extrabold text-slate-900 dark:text-white">
                  انتخاب آواتار پروفایل
                </label>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                  >
                    <Upload className="w-3.5 h-3.5 shrink-0" />
                    <span>{uploadingAvatar ? 'در حال پردازش...' : 'آپلود تصویر دلخواه'}</span>
                  </button>

                  {draft.customAvatarDataUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          avatarType: 'preset',
                          customAvatarDataUrl: null,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>حذف تصویر</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2.5">
                {AVATAR_PRESET_OPTIONS.map((preset) => {
                  const isSelected =
                    draft.avatarType === 'preset' && draft.avatarPresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      title={preset.label}
                      aria-label={preset.label}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          avatarType: 'preset',
                          avatarPresetId: preset.id,
                        }))
                      }
                      className={`relative aspect-square rounded-xl overflow-hidden transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
 isSelected
 ? 'ring-2 ring-indigo-600 ring-offset-2 dark:ring-offset-slate-900 scale-105'
 : 'border border-slate-200 dark:border-slate-700 opacity-85 hover:opacity-100'
 }`}
                    >
                      <PresetAvatarSvg preset={preset} />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Form Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="space-y-1.5">
                <label
                  htmlFor="student-full-name"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  نام و نام خانوادگی دانش‌آموز
                </label>
                <input
                  id="student-full-name"
                  type="text"
                  required
                  maxLength={60}
                  value={draft.fullName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, fullName: e.target.value }))}
                  placeholder="مثلاً: مارتیا حسینی"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="account-username"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  نام کاربری حساب (یکتا — انگلیسی)
                </label>
                <input
                  id="account-username"
                  type="text"
                  dir="ltr"
                  required
                  maxLength={40}
                  value={draftUsername}
                  onChange={(e) => setDraftUsername(e.target.value)}
                  placeholder="martia_student"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-mono font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-father-name"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  نام پدر {account?.userType === 'student' ? '*' : '(اختیاری)'}
                </label>
                <input
                  id="student-father-name"
                  type="text"
                  required={account?.userType === 'student'}
                  maxLength={60}
                  value={draft.fatherName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, fatherName: e.target.value }))}
                  placeholder="مثلاً: علی"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  نقش کاربری در حساب (ثابت)
                </label>
                <div className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm font-bold text-slate-700 dark:text-slate-200 min-h-[44px] flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{WORKSPACE_ROLE_LABELS[account?.userType || 'student']}</span>
                  </span>
                  <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                    پس از ثبت‌نام قابل تغییر نیست
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-grade-level"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  پایه تحصیلی
                </label>
                <AppSelect
                  id="student-grade-level"
                  value={draft.gradeLevel}
                  onChange={(val) => setDraft((prev) => ({ ...prev, gradeLevel: val }))}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white min-h-[44px]"
                >
                  {GRADE_LEVEL_OPTIONS.map((grade) => (
                    <option key={grade} value={grade}>
                      {grade}
                    </option>
                  ))}
                </AppSelect>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-field-study"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  مقطع یا رشته تحصیلی
                </label>
                <AppSelect
                  id="student-field-study"
                  value={draft.fieldOfStudy}
                  onChange={(val) =>
                    setDraft((prev) => ({ ...prev, fieldOfStudy: val }))
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white min-h-[44px]"
                >
                  {FIELD_OF_STUDY_OPTIONS.map((field) => (
                    <option key={field} value={field}>
                      {field}
                    </option>
                  ))}
                </AppSelect>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-school-name"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  نام مدرسه (اختیاری)
                </label>
                <input
                  id="student-school-name"
                  type="text"
                  maxLength={60}
                  value={draft.schoolName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, schoolName: e.target.value }))}
                  placeholder="مثلاً: دبیرستان علامه حلی"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="student-academic-year"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  سال تحصیلی
                </label>
                <input
                  id="student-academic-year"
                  type="text"
                  maxLength={20}
                  value={draft.academicYear}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, academicYear: e.target.value }))
                  }
                  placeholder="مثلاً: ۱۴۰۵-۱۴۰۶"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px] tabular-nums"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-300">
                    تاریخ شروع به کار (اختیاری)
                  </span>
                  {draft.startDateIso && (
                    <button
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, startDateIso: '' }))}
                      className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                    >
                      پاک کردن
                    </button>
                  )}
                </div>
                {draft.startDateIso ? (
                  <ShamsiDateField
                    selectedIso={draft.startDateIso}
                    onSelectIso={(iso) => setDraft((prev) => ({ ...prev, startDateIso: iso }))}
                    hideTodaySuffix
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, startDateIso: getTodayISO() }))}
                    className="w-full flex items-center justify-between rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/60 hover:border-indigo-400 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-slate-500 dark:text-slate-400 min-h-[44px] cursor-pointer transition-colors"
                  >
                    <span>انتخاب تاریخ شروع به کار</span>
                    <Calendar className="w-4 h-4 shrink-0" />
                  </button>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label
                  htmlFor="student-goal-note"
                  className="block text-xs font-extrabold text-slate-700 dark:text-slate-300"
                >
                  هدف یا شعار مطالعاتی (اختیاری)
                </label>
                <input
                  id="student-goal-note"
                  type="text"
                  maxLength={120}
                  value={draft.studyGoalNote}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, studyGoalNote: e.target.value }))
                  }
                  placeholder="مثلاً: تسلط کامل بر ریاضی و علوم در نیم‌سال اول"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3.5 py-2.5 text-sm font-semibold text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none min-h-[44px]"
                />
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#EEEBFC] dark:border-[var(--mp-border)]">
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="mp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-white text-xs sm:text-sm font-extrabold cursor-pointer whitespace-nowrap min-h-[42px]"
                >
                  <Check className="w-4 h-4 shrink-0" />
                  <span>ذخیره تغییرات</span>
                </button>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="mp-btn-surface inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold cursor-pointer whitespace-nowrap min-h-[42px]"
                >
                  <span>انصراف</span>
                </button>
              </div>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer whitespace-nowrap min-h-[40px]"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>بازنشانی پیش‌فرض</span>
                </button>
              ) : (
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="text-rose-600 dark:text-rose-400">مطمئن هستید؟</span>
                  <button
                    type="button"
                    onClick={handleConfirmReset}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white cursor-pointer whitespace-nowrap"
                  >
                    بله، بازنشانی شود
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                  >
                    خیر
                  </button>
                </div>
              )}
            </div>
          </form>
        )}
      </section>
    </div>
  );
};
