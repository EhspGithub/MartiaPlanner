import { XpExplanation } from './XpExplanation';
import { formatDurationPrimePersian } from '../utils/jalali.ts';
import { MetricHelp, type HelpKey } from './ui/MetricHelp';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Trophy,
  Sparkles,
  Info,
  Crown,
  ChevronDown,
  CheckCircle2,
  TrendingDown,
  History,
  ArrowUpRight,
  ArrowDownRight,
  X,
} from 'lucide-react';
import { useBackHandler } from '../utils/backNavigationManager.ts';
import type { DailyPlanItem } from '../types.ts';
import { api } from '../services/api.ts';
import {
  toPersianDigits,
  getTodayISO,
  getDailyMotivationalQuoteObject,
  QUOTES_UPDATED_EVENT,
} from '../utils/jalali.ts';
import {
  summarizeRewards,
  evaluateGlobalXpLedger,
  analyzeXpVelocityAndProgress,
  getAnalyticsCoefficients,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT,
} from '../utils/analyticsEngine.ts';
import {
  WeeklyAnalyticalReport,
  SmartAdvisoryAccordionCard,
} from './WeeklyAnalyticalReport.tsx';
import { PerformanceAnalyticsView } from './PerformanceAnalyticsView.tsx';
import { XpCoinBadge } from './XpCoinBadge.tsx';
import { StepSegmentDots } from './LevelIdentityCard.tsx';
import { LeagueLevelBadge3D } from './league/LeagueLevelBadge3D.tsx';
import { BannerIllustration3D } from './ui/DesignPrimitives.tsx';

export const DashboardView: React.FC<{ refreshTrigger?: number; isActive?: boolean }> = ({
  refreshTrigger = 0,
  isActive = true,
}) => {
  const [allTimePlans, setAllTimePlans] = useState<DailyPlanItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [showXpFormulaGuide, setShowXpFormulaGuide] = useState<boolean>(false);
  const [historyLimit, setHistoryLimit] = useState(40);
  const [isXpHistoryOpen, setIsXpHistoryOpen] = useState<boolean>(false);
  const [quoteRevision, setQuoteRevision] = useState<number>(0);

  useEffect(() => {
    if (!isActive) {
      setIsXpHistoryOpen(false);
    }
  }, [isActive]);

  useBackHandler(
    isActive && isXpHistoryOpen,
    420,
    () => setIsXpHistoryOpen(false),
    true
  );

  const todayIso = getTodayISO();
  const liveCoeffs = useMemo(() => getAnalyticsCoefficients(), [quoteRevision]);

  useEffect(() => {
    const onQuotesOrCoeffsUpdated = () => setQuoteRevision((r) => r + 1);
    window.addEventListener(QUOTES_UPDATED_EVENT, onQuotesOrCoeffsUpdated);
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onQuotesOrCoeffsUpdated);
    return () => {
      window.removeEventListener(QUOTES_UPDATED_EVENT, onQuotesOrCoeffsUpdated);
      window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onQuotesOrCoeffsUpdated);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    }
    setError(null);
    api
      .getPlansByRange('2020-01-01', '2099-12-31')
      .then((allPlans) => {
        if (active) {
          setAllTimePlans(allPlans);
          hasLoadedOnceRef.current = true;
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'خطا در دریافت اطلاعات داشبورد');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [todayIso, refreshTrigger]);

  const globalXpLedger = useMemo(
    () => {
      void quoteRevision;
      return evaluateGlobalXpLedger(allTimePlans, todayIso);
    },
    [allTimePlans, todayIso, quoteRevision]
  );


  const levelProgress = globalXpLedger.currentStageProgress;

  const xpVelocityAnalysis = useMemo(
    () => {
      void quoteRevision;
      return analyzeXpVelocityAndProgress({
        allTimePlans,
        todayIso,
        levelProgress,
      });
    },
    [allTimePlans, todayIso, levelProgress, quoteRevision]
  );


  // Deterministic Daily Persian Motivational Sentence (Section 2)
  const dailyQuoteObj = useMemo(
    () => getDailyMotivationalQuoteObject(todayIso),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todayIso, quoteRevision]
  );

  const [period, setPeriod] = useState({ start: todayIso, end: todayIso, title: 'امروز' });
  const rangeXpBreakdown = useMemo(() => summarizeRewards(globalXpLedger, period.start, period.end),
    [globalXpLedger, period.start, period.end]);
  const totalXp = rangeXpBreakdown.totalXp;
  const rangeLabelPersian = period.title;

  return (
    <div className="space-y-3.5 sm:space-y-4 w-full min-w-0 overflow-x-hidden">
      {/* =====================================================================
          TOP ROW: HERO BANNER + DEDICATED LEVEL PROGRESS CARD
          - Faithfully aligned with approved Performance Desktop & Mobile references
          - Preserves 100% of XP calculations, Demotion/Inactivity warnings,
            XP Formula Guide, Velocity Analysis, and XP History Ledger
      ===================================================================== */}
      {(() => {
        const { palette } = levelProgress;
        const isDarkLux = Boolean(palette.isDarkLuxury);
        const cardSurfaceClass = isDarkLux
          ? `rounded-[22px] border bg-gradient-to-l ${palette.cardBgClass} ${palette.cardBorderClass}`
          : 'mp-card rounded-[22px]';

        return (
          <div className="space-y-3 sm:space-y-3.5 w-full min-w-0">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-3.5 items-stretch">
              {/* Right / Main: Smart Performance Hero Banner */}
              <div className="lg:col-span-7 mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-3.5 sm:px-6 sm:py-5 flex items-center justify-between gap-3 sm:gap-5">
                <div className="relative z-10 flex-1 min-w-0 space-y-2 text-right">
                  <h1 className="text-[18px] sm:text-xl lg:text-[24px] font-black tracking-tight text-white flex items-center gap-1.5 leading-snug">
                    <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
                    <span className="truncate">کارنامه هوشمند</span>
                  </h1>

                  <p className="text-[11.5px] sm:text-[13px] font-semibold text-white/90 leading-relaxed line-clamp-2">
                    «{dailyQuoteObj.text}»
                  </p>

                  {!loading && (
                    <div className="pt-0.5 flex flex-nowrap items-center gap-1.5 sm:gap-2 min-w-0">
                      <div className="inline-flex items-center gap-1 sm:gap-2 rounded-full bg-white/15 border border-white/25 px-2.5 sm:px-3.5 py-1 sm:py-1.5 min-w-0 shrink">
                        <span className="text-[10.5px] sm:text-xs font-extrabold text-white whitespace-nowrap truncate">
                          سکه‌های {rangeLabelPersian}
                        </span>
                        <span className="text-[13px] sm:text-base font-black text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                          {toPersianDigits(totalXp)}
                        </span>
                        <XpCoinBadge size="sm" />
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsXpHistoryOpen(true)}
                        className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full bg-white text-slate-900 hover:bg-white/90 border border-white/80 px-2.5 sm:px-3.5 py-1 sm:py-1.5 text-[10.5px] sm:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <History className="w-3.5 h-3.5 shrink-0" />
                        <span>تاریخچه سکه‌ها</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="relative z-10 shrink-0 flex items-center justify-center">
                  <BannerIllustration3D primary="stats" secondary="trophy" size="md" />
                </div>
              </div>

              {/* Left: Dedicated Level Progress & Quick Actions Card */}
              <div
                className={`lg:col-span-5 ${cardSurfaceClass} px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col justify-between gap-3 min-w-0`}
              >
                {/* Top Row: 3D Level Shield + Stage Name + History/Formula Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <LeagueLevelBadge3D
                      levelNumber={levelProgress.level}
                      stepNumber={levelProgress.stepNumber}
                      showStepRoman
                      size="md"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-lg sm:text-xl font-black leading-tight">
                        <bdi dir="ltr">{levelProgress.stageNameEn}</bdi>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span
                          className={`truncate ${
 isDarkLux ? 'text-slate-200' : 'text-[var(--mp-ink-muted)]'
 }`}
                        >
                          پله {toPersianDigits(levelProgress.stageNumber)} از ۳۹
                        </span>
                        {globalXpLedger.hasActiveDemotion && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-rose-600 text-white">
                            پسرفت
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap min-[1180px]:flex-col items-end gap-1.5 max-w-full">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowXpFormulaGuide((prev) => !prev);
                      }}
                      aria-expanded={showXpFormulaGuide}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 showXpFormulaGuide
 ? 'mp-btn-primary'
 : 'mp-btn-surface text-[var(--mp-ink-secondary)]'
 }`}
                    >
                      <Info className="w-3.5 h-3.5 shrink-0" />
                      <span>حساب سکه‌ها</span>
                      <ChevronDown
                        className={`w-3 h-3 shrink-0 transition-transform duration-150 ${
 showXpFormulaGuide ? 'rotate-180' : ''
 }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Progress Bar & Next Level Summary */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                    <div
                      className={`font-extrabold flex items-center gap-1.5 min-w-0 ${
 isDarkLux ? 'text-white' : 'text-[var(--mp-ink-primary)]'
 }`}
                    >
                      {levelProgress.isMaxStage ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span className="truncate">تکمیل بالاترین سطح (Black Diamond Star)</span>
                        </>
                      ) : (
                        <span className="truncate">
                          پیشرفت تا{' '}
                          <strong dir="ltr" className="inline-block">
                            {levelProgress.nextStageNameEn}
                          </strong>
                        </span>
                      )}
                    </div>
                    <StepSegmentDots
                      stepNumber={levelProgress.stepNumber}
                      palette={palette}
                      isDarkSurface={isDarkLux}
                    />
                  </div>

                  {/* Flat Clean Progress Bar (Zero inner , zero heavy transitions) */}
                  <div
                    className={`h-3 w-full rounded-full overflow-hidden border ${
 isDarkLux
 ? 'bg-white/15 border-white/15'
 : 'bg-[var(--mp-surface-soft)] border-[var(--mp-border)]'
 }`}
                  >
                    <div
                      className={`h-full rounded-full bg-gradient-to-l ${palette.barGradientClass} transition-[width] duration-150`}
                      style={{
                        width: `${
                          levelProgress.isMaxStage
                            ? 100
                            : Math.max(4, levelProgress.progressPercentage)
                        }%`,
                      }}
                    />
                  </div>

                  <div
                    className={`flex flex-wrap items-center justify-between gap-1.5 text-[11px] font-bold tabular-nums ${
 isDarkLux ? 'text-slate-200' : 'text-[var(--mp-ink-muted)]'
 }`}
                  >
                    <span className="inline-flex flex-wrap items-center gap-1">
                      سکه‌های من <XpCoinBadge size="xs" /> <MetricHelp topic="xp" label="سکه‌های من" />
                      <strong className="text-base sm:text-lg font-black text-amber-700 dark:text-amber-300">
                        {toPersianDigits(levelProgress.allTimeXp)}
                      </strong>
                      {!levelProgress.isMaxStage && (
                        <span>
                          از {toPersianDigits(levelProgress.nextLevelTargetXp)}
                        </span>
                      )}
                      {globalXpLedger.totalPenaltyXp > 0 && (
                        <span className="text-rose-500 dark:text-rose-400 font-extrabold">
                          (کسر: {toPersianDigits(globalXpLedger.totalPenaltyXp)}-)
                        </span>
                      )}
                    </span>

                    {levelProgress.isMaxStage ? (
                      <span className="inline-flex items-center gap-1 font-black text-emerald-500">
                        <Crown className="w-3.5 h-3.5" />
                        <span>۱۰۰٪ تکمیل</span>
                      </span>
                    ) : (
                      <span className={`font-extrabold ${palette.accentTextClass}`}>
                        {toPersianDigits(levelProgress.xpRemainingToNextLevel)} سکه تا پلهٔ بعد (
                        {toPersianDigits(levelProgress.progressPercentage)}٪)
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ===============================================================
                SECTION 2: PROMINENT DEMOTION / INACTIVITY PENALTY ALERT BANNER
            =============================================================== */}
            {(globalXpLedger.hasActiveDemotion || globalXpLedger.consecutiveInactiveDays >= 1) && (
              <div
                className={`rounded-[20px] border p-4 space-y-2.5 ${
 globalXpLedger.hasActiveDemotion
 ? 'bg-rose-50/95 dark:bg-rose-950/45 border-rose-300 dark:border-rose-800/80 text-rose-950 dark:text-rose-100'
 : 'bg-amber-50/95 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800/80 text-amber-950 dark:text-amber-100'
 }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
 globalXpLedger.hasActiveDemotion
 ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
 : 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
 }`}
                    >
                      <TrendingDown className="w-4 h-4" />
                    </div>
                    <div>
                      <span className="text-xs sm:text-sm font-black">
                        {globalXpLedger.hasActiveDemotion
                          ? 'با کم شدن سکه‌ها، پله‌ات پایین آمد'
                          : 'بخشی از برنامه انجام نشد و سکه از دست دادی'}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-black px-2.5 py-1 rounded-xl tabular-nums ${
 globalXpLedger.hasActiveDemotion
 ? 'bg-rose-600 text-white'
 : 'bg-amber-600 text-white'
 }`}
                  >
                    کسر کل: {toPersianDigits(globalXpLedger.totalPenaltyXp)}- XP
                  </span>
                </div>

                {globalXpLedger.hasActiveDemotion && globalXpLedger.latestDemotionEvent ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs pt-0.5 tabular-nums">
                    <div className="rounded-xl bg-white/80 dark:bg-slate-900/75 border border-rose-200/70 dark:border-rose-800/60 px-3 py-2">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        بالاترین پله
                      </div>
                      <div className="font-black text-slate-800 dark:text-slate-100 mt-0.5">
                        <bdi dir="ltr">{globalXpLedger.peakStageProgress.stageNameEn}</bdi>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/80 dark:bg-slate-900/75 border border-rose-200/70 dark:border-rose-800/60 px-3 py-2">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        پلهٔ فعلی
                      </div>
                      <div className="font-black text-rose-700 dark:text-rose-300 mt-0.5">
                        <bdi dir="ltr">{levelProgress.stageNameEn}</bdi>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/80 dark:bg-slate-900/75 border border-rose-200/70 dark:border-rose-800/60 px-3 py-2">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        سکه‌های کم‌شده
                      </div>
                      <div className="font-black text-rose-600 dark:text-rose-400 mt-0.5">
                        {toPersianDigits(Math.abs(globalXpLedger.latestDemotionEvent.xpDelta))}- XP در آخرین رویداد (کل کسرشده:{' '}
                        {toPersianDigits(globalXpLedger.totalPenaltyXp)}- XP)
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/80 dark:bg-slate-900/75 border border-rose-200/70 dark:border-rose-800/60 px-3 py-2">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                        دلیل تغییر پله
                      </div>
                      <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5 leading-snug mp-prose-justify">
                        {globalXpLedger.latestDemotionEvent.reasonFa}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs font-bold leading-relaxed mp-prose-justify">
                    در {toPersianDigits(globalXpLedger.consecutiveInactiveDays)} روز برنامه‌ات کامل نشد.
                    امروز سعی کن {toPersianDigits(liveCoeffs.effectiveDayFulfillmentThresholdPct)}٪ برنامه را انجام بدهی یا {formatDurationPrimePersian(liveCoeffs.effectiveDayMinStudyMinutes)} با تمرکز درس بخوانی.
                  </div>
                )}
              </div>
            )}

            {/* Expandable 1/10th Scale XP Formula Guide + Cumulative Net & Penalty Summary */}
            {showXpFormulaGuide && (
              <div className="text-xs animate-in fade-in duration-150">
                <div className="mp-card rounded-[22px] text-slate-900 dark:text-white p-4 space-y-3">
                  <div className="font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>حساب سکه‌های {period.title}</span><XpCoinBadge size="sm" />
                  </div>
                  <XpExplanation />
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 tabular-nums">
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        ۱. فعالیت کامل ({toPersianDigits(rangeXpBreakdown.completedCount)} × {toPersianDigits(liveCoeffs.xpCompletedActivity)}):
                      </span>
                      <span className="font-black text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1">
                        <span>+{toPersianDigits(rangeXpBreakdown.completedActivitiesXp)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        ۲. فعالیت ناقص ({toPersianDigits(rangeXpBreakdown.partialCount)} × {toPersianDigits(String(liveCoeffs.xpPartialActivity).replace('.', '٫'))}):
                      </span>
                      <span className="font-black text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
                        <span>+{toPersianDigits(rangeXpBreakdown.partialActivitiesXp)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        ۳. زمان مطالعه ({formatDurationPrimePersian(rangeXpBreakdown.actualStudyMinutes)} ÷ {formatDurationPrimePersian(liveCoeffs.xpStudyMinutesDivisor)}):
                      </span>
                      <span className="font-black text-indigo-600 dark:text-indigo-400 inline-flex items-center gap-1">
                        <span>+{toPersianDigits(rangeXpBreakdown.studyMinutesXp)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        ۴. حل تمرین ({toPersianDigits(rangeXpBreakdown.exercisesCount)} × {toPersianDigits(String(liveCoeffs.xpExerciseUnit).replace('.', '٫'))}):
                      </span>
                      <span className="font-black text-blue-600 dark:text-blue-400 inline-flex items-center gap-1">
                        <span>+{toPersianDigits(rangeXpBreakdown.exercisesXp)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 px-3 py-2 flex items-center justify-between">
                      <span className="text-slate-600 dark:text-slate-300">
                        ۵. پاداش کیفیت یادگیری (مجموع نمره‌ها {toPersianDigits(rangeXpBreakdown.qualityPointSum)} × {toPersianDigits(String(liveCoeffs.xpQualityPointMultiplier).replace('.', '٫'))}):
                      </span>
                      <span className="font-black text-purple-600 dark:text-purple-400 inline-flex items-center gap-1">
                        <span>+{toPersianDigits(rangeXpBreakdown.qualityBonusXp)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                    <div className="rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/60 px-3 py-2 flex items-center justify-between">
                      <span className="text-rose-800 dark:text-rose-300 font-bold">
                        ۶. جریمهٔ همین بازه
                      </span>
                      <span className="font-black text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                        <bdi dir="ltr">{toPersianDigits(-rangeXpBreakdown.penalty)}</bdi>
                        <XpCoinBadge size="xs" />
                      </span>
                    </div>
                  </div>

                  <div className="rounded-xl bg-violet-500/10 px-3 py-2 flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
                    <span>دریافتی {period.title} <b>{toPersianDigits(totalXp)}</b> <XpCoinBadge size="xs" /></span>
                    <span>تغییر خالص <bdi dir="ltr">{toPersianDigits(rangeXpBreakdown.net)}</bdi> <XpCoinBadge size="xs" /></span>
                    <span>کسر در ۷ روز اخیر {toPersianDigits(globalXpLedger.penalty7dXp)} · کل کسر {toPersianDigits(globalXpLedger.totalPenaltyXp)}</span>
                    <span>موجودی کل {toPersianDigits(globalXpLedger.netTotalXp)} <XpCoinBadge size="xs" /></span>
                  </div>
                </div>
              </div>
            )}

          </div>
        );
      })()}

      {/* Unified «روند پیشرفت من» (11 cards) + Trend Chart + Entertainment Control + Time Distribution */}
      <PerformanceAnalyticsView
        refreshTrigger={refreshTrigger}
        events={globalXpLedger.historyEvents}
        xpVelocityAnalysis={xpVelocityAnalysis}
        onPeriod={setPeriod}
      />

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-14 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5"
            />
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-5 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          {/* Section 6: جمع‌بندی و توصیه مشاوره‌ای */}
          <SmartAdvisoryAccordionCard allTimePlans={allTimePlans} />

          {/* Sections 7 & 8: در یک نگاه و گزارش تحلیلی هفتگی */}
          <WeeklyAnalyticalReport refreshTrigger={refreshTrigger} />
        </>
      )}

      {/* Coin / XP History Modal (Opened from «تاریخچه سکه‌ها» button in top banner) */}
      {isXpHistoryOpen &&
        isActive &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-950/60 p-3 sm:p-5 flex items-center justify-center"
            onClick={() => setIsXpHistoryOpen(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="تاریخچه سکه‌ها"
              dir="rtl"
              onClick={(e) => e.stopPropagation()}
              className="mp-modal-surface w-full max-w-2xl max-h-[85dvh] rounded-[24px] overflow-hidden flex flex-col text-slate-900 dark:text-white"
            >
              <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--mp-border)] flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="mp-icon-tile w-8 h-8 rounded-xl text-[var(--mp-brand-600)] dark:text-violet-300 flex items-center justify-center shrink-0">
                    <History className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-black flex items-center gap-1.5 truncate">
                      <span>تاریخچهٔ سکه‌ها</span>
                      <XpCoinBadge size="sm" />
                    </h2>
                    <div className="text-[11px] font-bold text-[var(--mp-ink-muted)] tabular-nums">
                      فعالیت در{' '}
                      <strong className="text-emerald-600 dark:text-emerald-400">
                        {toPersianDigits(globalXpLedger.totalActiveEducationalDays)} روز
                      </strong>{' '}
                      | جریمه در{' '}
                      <strong className="text-rose-600 dark:text-rose-400">
                        {toPersianDigits(globalXpLedger.totalMissedEducationalDays)} روز
                      </strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsXpHistoryOpen(false)}
                  aria-label="بستن تاریخچه سکه‌ها"
                  className="mp-btn-surface w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-3.5 sm:p-4 overflow-y-auto flex-1 space-y-2">
                {globalXpLedger.historyEvents.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700/70 p-6 text-center text-xs text-slate-500 dark:text-slate-400 font-bold">
                    هنوز تغییری در سکه‌ها ثبت نشده.
                  </div>
                ) : (
                  <>
                    {globalXpLedger.historyEvents.slice(0, historyLimit).map((ev) => {
                      const isPositive = ev.xpDelta >= 0;
                      const isStageChanged = ev.stageAfterNumber !== ev.stageBeforeNumber;

                      return (
                        <div
                          key={ev.id}
                          className={`w-full max-w-full min-w-0 box-border overflow-hidden rounded-xl border px-3 py-2.5 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 tabular-nums ${
                            ev.categoryType === 'پسرفت'
                              ? 'bg-rose-50/80 dark:bg-rose-950/35 border-rose-200 dark:border-rose-800/70'
                              : ev.categoryType === 'جریمه'
                              ? 'bg-amber-50/70 dark:bg-amber-950/25 border-amber-200/80 dark:border-amber-800/60'
                              : ev.categoryType === 'ارتقا'
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/70'
                              : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200/80 dark:border-slate-700/70'
                          }`}
                        >
                          <div className="space-y-1 min-w-0 flex-1 overflow-hidden">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black shrink-0 ${
                                  ev.categoryType === 'پسرفت'
                                    ? 'bg-rose-600 text-white'
                                    : ev.categoryType === 'جریمه'
                                    ? 'bg-amber-500 text-slate-950'
                                    : ev.categoryType === 'ارتقا'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-indigo-600/15 text-indigo-700 dark:text-indigo-300'
                                }`}
                              >
                                {isPositive ? (
                                  <ArrowUpRight className="w-3 h-3 shrink-0" />
                                ) : (
                                  <ArrowDownRight className="w-3 h-3 shrink-0" />
                                )}
                                <span>{ev.eventBadgeFa}</span>
                              </span>

                              <span className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                                تاریخ: {ev.jalaliDate}
                              </span>

                              {isStageChanged && (
                                <span className="text-[11px] font-black text-indigo-700 dark:text-indigo-300 break-words">
                                  <bdi dir="ltr">{ev.stageBeforeNameEn} → {ev.stageAfterNameEn}</bdi>
                                </span>
                              )}
                            </div>

                            <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 leading-relaxed break-words mp-prose-justify">
                              {ev.reasonFa}
                            </p>
                          </div>

                          <div className="flex sm:flex-col items-center sm:items-end justify-between gap-1 shrink-0 border-t sm:border-t-0 pt-1.5 sm:pt-0 border-slate-200/60 dark:border-slate-700/60">
                            <div
                              className={`text-xs font-black inline-flex items-center gap-1 whitespace-nowrap ${
                                isPositive
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-rose-600 dark:text-rose-400'
                              }`}
                            >
                              <span dir="ltr">
                                {isPositive
                                  ? `+${toPersianDigits(ev.xpDelta)}`
                                  : `-${toPersianDigits(Math.abs(ev.xpDelta))}`}
                              </span>
                              <XpCoinBadge size="xs" />
                            </div>
                            <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {toPersianDigits(ev.xpBefore)} ← {toPersianDigits(ev.xpAfter)}{' '}
                              <XpCoinBadge size="xs" />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                    {globalXpLedger.historyEvents.length > historyLimit && (
                      <button
                        type="button"
                        className="mp-btn-surface w-full py-2 rounded-xl text-xs font-bold cursor-pointer"
                        onClick={() => setHistoryLimit((limit) => limit + 40)}
                      >
                        دیدن روزهای قبل
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
