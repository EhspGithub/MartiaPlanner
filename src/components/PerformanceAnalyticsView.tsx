import { XpCoinBadge } from './XpCoinBadge';
import { TrendPanel, type TrendMetric } from './TrendPanel';
import React, { useState, useEffect, useMemo } from 'react';
import { earnedInRange } from '../utils/xpTrend';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  ArrowUpRight,
  ArrowDownRight,
  GitCompare,
} from 'lucide-react';
import type { ActivityCategory, DailyStudyGoalConfig, DailyTimeBudgetConfig } from '../types.ts';
import { api } from '../services/api.ts';
import {
  getTodayISO,
  addDaysISO,
  getPersianWeekDays,
  getDateRangeISOList,
  formatJalaliCompact,
  formatJalaliFull,
  toPersianDigits,
  formatDurationPrimePersian,
} from '../utils/jalali.ts';
import {
  evaluatePeriodPerformance,
  compareTwoPeriods,
  getLearningQualityDescriptor,
  computeSafeDelta,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT,
  type PeriodPerformanceSummary,
  type MetricComparisonDelta,
  type XpLedgerHistoryEvent,
  type XpVelocityAndProgressAnalysis,
} from '../utils/analyticsEngine.ts';
import {
  CompactJalaliCalendar,
  ShamsiDateField,
  type CompactJalaliCalendarProps,
  type ShamsiDateFieldProps,
  type AnalyticsFilterMode,
  type ChartDisplayMode,
} from './ShamsiDateField.tsx';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';
import { StatCard, PASTEL_TONE_CLASS } from './ui/DesignPrimitives.tsx';
import { MetricHelp } from './ui/MetricHelp';
import { ACTIVITY_CHART_COLORS } from '../utils/capacityChart.ts';

export {
  CompactJalaliCalendar,
  ShamsiDateField,
  type CompactJalaliCalendarProps,
  type ShamsiDateFieldProps,
  type AnalyticsFilterMode,
  type ChartDisplayMode,
};

function formatDeltaBadgeText(delta: MetricComparisonDelta): string {
  if (delta.baseValue === null || delta.targetValue === null) return 'بدون داده کافی';
  if (delta.isBaseZero) {
    return delta.targetValue === 0 ? '۰٪ تغییر' : 'افزایش از صفر';
  }
  if (delta.percentChange === null) return '—';
  const sign = delta.percentChange > 0 ? '+' : '';
  return `${sign}${toPersianDigits(delta.percentChange)}٪`;
}

export const PerformanceAnalyticsView: React.FC<{
  refreshTrigger?: number;
  events: XpLedgerHistoryEvent[];
  xpVelocityAnalysis?: XpVelocityAndProgressAnalysis;
  onPeriod: (range: {start:string; end:string; title:string}) => void;
}> = ({
  events, xpVelocityAnalysis, onPeriod,
  refreshTrigger = 0,
}) => {
  const todayIso = getTodayISO();

  const [filterMode, setFilterMode] = useState<AnalyticsFilterMode>('daily');
  const [singleDate, setSingleDate] = useState<string>(todayIso);
  const [weekRefDate, setWeekRefDate] = useState<string>(todayIso);
  const [customStart, setCustomStart] = useState<string>(addDaysISO(todayIso, -6));
  const [customEnd, setCustomEnd] = useState<string>(todayIso);

  // Period Comparison state (Section 10.9)
  const [showComparison, setShowComparison] = useState<boolean>(false);
  const [compStartA, setCompStartA] = useState<string>(addDaysISO(todayIso, -13));
  const [compEndA, setCompEndA] = useState<string>(addDaysISO(todayIso, -7));

  const [baseStart, baseEnd] = compStartA <= compEndA ? [compStartA, compEndA] : [compEndA, compStartA];
  const [periodSummary, setPeriodSummary] = useState<PeriodPerformanceSummary | null>(null);
  const [comparisonSummaryA, setComparisonSummaryA] = useState<PeriodPerformanceSummary | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [metric, setMetric] = useState<TrendMetric>('earned');

  // Compute active date range for primary period (Period B)
  const activeDateRange = useMemo(() => {
    if (filterMode === 'daily') {
      return {
        start: singleDate,
        end: singleDate,
        label: `روزانه (${formatJalaliFull(singleDate)})`,
      };
    }
    if (filterMode === 'weekly') {
      const wDays = getPersianWeekDays(weekRefDate);
      const weekEnd = wDays[0].isoDate <= todayIso && todayIso < wDays[6].isoDate ? todayIso : wDays[6].isoDate;
      return {
        start: wDays[0].isoDate,
        end: weekEnd,
        label: `هفتگی (${formatJalaliCompact(wDays[0].isoDate)} تا ${formatJalaliCompact(
          weekEnd
        )})`,
      };
    }
    if (filterMode === 'monthly') {
      const start = addDaysISO(todayIso, -29);
      return {
        start,
        end: todayIso,
        label: `ماهانه ۳۰ روزه (${formatJalaliCompact(start)} تا ${formatJalaliCompact(todayIso)})`,
      };
    }
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return {
      start: s,
      end: e,
      label: `بازه دلخواه (${formatJalaliCompact(s)} تا ${formatJalaliCompact(e)})`,
    };
  }, [filterMode, singleDate, weekRefDate, customStart, customEnd, todayIso]);

  useEffect(() => {
    const {start, end} = activeDateRange;
    const title = filterMode === 'daily' ? (start === todayIso ? 'امروز' : formatJalaliCompact(start))
      : filterMode === 'weekly' ? (start <= todayIso && end === todayIso ? 'این هفته' : 'هفتهٔ انتخابی')
      : filterMode === 'monthly' ? '۳۰ روز اخیر' : 'بازهٔ انتخابی';
    onPeriod({ start, end, title });
  }, [activeDateRange, filterMode, todayIso, onPeriod]);

  // Automatically sync default comparison period A when primary range changes
  useEffect(() => {
    const dates = getDateRangeISOList(activeDateRange.start, activeDateRange.end);
    const len = Math.max(1, dates.length);
    setCompEndA(addDaysISO(activeDateRange.start, -1));
    setCompStartA(addDaysISO(activeDateRange.start, -len));
  }, [activeDateRange.start, activeDateRange.end]);

  const [coeffRevision, setCoeffRevision] = useState<number>(0);

  useEffect(() => {
    const onCoeffsChanged = () => setCoeffRevision((r) => r + 1);
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onCoeffsChanged);
    return () => window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, onCoeffsChanged);
  }, []);


  // Do not display results from a previous selection during a range change.
  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      try {
        setLoading(true);
        const datesB = getDateRangeISOList(activeDateRange.start, activeDateRange.end);
        const [plansB, budgetsListB, goalsListB, bootstrap] = await Promise.all([
          api.getPlansByRange(activeDateRange.start, activeDateRange.end),
          api.getTimeBudgetsByRange(activeDateRange.start, activeDateRange.end),
          api.getDailyGoalsByRange(activeDateRange.start, activeDateRange.end),
          api.getBootstrap(),
        ]);

        if (!active) return;
        const budgetsMapB = new Map<string, DailyTimeBudgetConfig>();
        for (const b of budgetsListB) {
          budgetsMapB.set(b.plan_date, b);
        }
        const goalsMapB = new Map<string, DailyStudyGoalConfig>();
        for (const g of goalsListB) {
          goalsMapB.set(g.goal_date, g);
        }
        const categoriesMap = new Map<string, ActivityCategory>();
        for (const c of bootstrap?.categories || []) {
          categoriesMap.set(c.id, c);
        }

        const summaryB = evaluatePeriodPerformance({
          dateIsoList: datesB,
          plans: plansB,
          budgetsMap: budgetsMapB,
          goalsMap: goalsMapB,
          categoriesMap,
        });
        setPeriodSummary(summaryB);

        if (showComparison) {
          const sA = baseStart;
          const eA = baseEnd;
          const datesA = getDateRangeISOList(sA, eA);
          const [plansA, budgetsListA, goalsListA] = await Promise.all([
            api.getPlansByRange(sA, eA),
            api.getTimeBudgetsByRange(sA, eA),
            api.getDailyGoalsByRange(sA, eA),
          ]);
          if (!active) return;
          const budgetsMapA = new Map<string, DailyTimeBudgetConfig>();
          for (const b of budgetsListA) {
            budgetsMapA.set(b.plan_date, b);
          }
          const goalsMapA = new Map<string, DailyStudyGoalConfig>();
          for (const g of goalsListA) {
            goalsMapA.set(g.goal_date, g);
          }
          const summaryA = evaluatePeriodPerformance({
            dateIsoList: datesA,
            plans: plansA,
            budgetsMap: budgetsMapA,
            goalsMap: goalsMapA,
            categoriesMap,
          });
          setComparisonSummaryA(summaryA);
        } else {
          setComparisonSummaryA(null);
        }
      } catch {
        if (active) { setPeriodSummary(null); setComparisonSummaryA(null); }
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchAll();
    return () => {
      active = false;
    };
  }, [activeDateRange.start, activeDateRange.end, showComparison, showComparison && compStartA, showComparison && compEndA, refreshTrigger, coeffRevision]);

  // Aggregate Data for Chart 5: Restricted Activities (Total Allowed, Actual, Overuse)
  const aggregateRestrictedChartData = useMemo(() => {
    if (!periodSummary) return [];
    return [
      {
        name: 'مجموع سقف مجاز',
        minutes: periodSummary.totalRestrictedAllowedMinutes,
        color: '#38BDF8',
      },
      {
        name: 'مجموع مصرف واقعی',
        minutes: periodSummary.totalRestrictedActualMinutes,
        color: '#F59E0B',
      },
      {
        name: 'مجموع تخطی از سقف',
        minutes: periodSummary.totalRestrictedOveruseMinutes,
        color: '#F43F5E',
      },
    ];
  }, [periodSummary]);

  // Aggregate & Pie Data for Chart 6: Time Budget Distribution (aligned strictly to budgeted days)
  const budgetCategoriesData = useMemo(() => {
    if (!periodSummary) return [];
    const budgetedDays = periodSummary.dailyEvaluations.filter(
      (d) => d.budgetMinutes !== null && d.budgetMinutes > 0
    );
    const useBudgeted = budgetedDays.length > 0;
    const studyMins = useBudgeted
      ? budgetedDays.reduce((s, d) => s + d.actualStudyMinutes, 0)
      : periodSummary.totalStudyMinutes;
    const restrictedMins = useBudgeted
      ? budgetedDays.reduce((s, d) => s + d.restrictedActualMinutes, 0)
      : periodSummary.totalRestrictedActualMinutes;
    const essentialMins = useBudgeted
      ? budgetedDays.reduce((s, d) => s + d.essentialActualMinutes, 0)
      : periodSummary.totalEssentialActualMinutes;
    const unallocatedMins = useBudgeted
      ? budgetedDays.reduce((s, d) => s + Math.max(0, d.remainingActualBudgetMinutes ?? 0), 0)
      : periodSummary.totalUnallocatedMinutesOnBudgetedDays;
    return [
      {
        name: 'آموزشی و مطالعه',
        value: studyMins,
        color: ACTIVITY_CHART_COLORS.study,
      },
      {
        name: 'تفریحی محدودشونده',
        value: restrictedMins,
        color: ACTIVITY_CHART_COLORS.entertainment,
      },
      {
        name: 'ضروری و استراحت',
        value: essentialMins,
        color: ACTIVITY_CHART_COLORS.rest,
      },
      {
        name: 'باقی‌مانده ظرفیت',
        value: unallocatedMins,
        color: ACTIVITY_CHART_COLORS.unused,
      },
    ];
  }, [periodSummary]);

  const budgetDistributionPie = useMemo(
    () => budgetCategoriesData.filter((item) => item.value > 0),
    [budgetCategoriesData]
  );

  // Period Comparison Metrics (10.9)
  const comparisonRows = useMemo(() => {
    if (!showComparison || !comparisonSummaryA || !periodSummary) return [];
    const comp = compareTwoPeriods(comparisonSummaryA, periodSummary);
    return [
      {
        key: 'xp', label: 'سکه‌های پاداش XP', unit: '', higherIsBetter: true,
        delta: computeSafeDelta(
          earnedInRange(events, baseStart, baseEnd),
          earnedInRange(events, activeDateRange.start, activeDateRange.end), 2),
      },
      {
        key: 'studyTime',
        label: 'مجموع ساعت مطالعه',
        unit: 'دقیقه',
        delta: comp.studyMinutesDelta,
        higherIsBetter: true,
      },
      {
        key: 'exercises',
        label: 'تعداد تست و تمرین حل‌شده',
        unit: 'تست',
        delta: comp.exercisesCountDelta,
        higherIsBetter: true,
      },
      {
        key: 'quality',
        label: 'میانگین کیفیت یادگیری (۰ تا ۱۰)',
        unit: 'از ۱۰',
        delta: comp.learningQualityDelta,
        higherIsBetter: true,
      },
      {
        key: 'finalScore',
        label: 'میانگین امتیاز نهایی (۰ تا ۱۰۰)',
        unit: 'امتیاز',
        delta: comp.finalScoreDelta,
        higherIsBetter: true,
      },
      {
        key: 'budgetShare',
        label: 'سهم مطالعه از ظرف زمانی',
        unit: 'درصد',
        delta: comp.studyBudgetShareDelta,
        higherIsBetter: true,
      },
      {
        key: 'restricted',
        label: 'زمان مصرفی سرگرمی‌های محدودشونده',
        unit: 'دقیقه',
        delta: comp.restrictedTimeDelta,
        higherIsBetter: false,
      },
    ];
  }, [showComparison, comparisonSummaryA, periodSummary, events, baseStart, baseEnd, activeDateRange]);

  return (
    <div className="mp-shell rounded-[26px] p-4 sm:p-5 space-y-4">
      {/* =====================================================================
          SECTION 1: ANALYTICAL REPORTS HEADER & PILL CONTROLS
      ===================================================================== */}
      <div className="mp-report-header rounded-[20px] bg-gradient-to-l from-violet-600/15 via-indigo-400/10 to-cyan-400/15 p-2.5">
        <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <MartiaIcon3D name="stats" size={28} />
            <h2 className="text-[15px] sm:text-[17px] font-black text-[var(--mp-ink-primary)] whitespace-nowrap">
              روند پیشرفت من
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            {/* 4 Pill Timeframe Mode Buttons (Zero , crisp 1px hairline border) */}
            <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-[var(--mp-surface-soft)] rounded-full border border-[var(--mp-border)]">
              {(
                [
                  { id: 'daily', label: 'روزانه' },
                  { id: 'weekly', label: 'هفتگی' },
                  { id: 'monthly', label: 'ماهانه' },
                  { id: 'custom', label: 'بازه دلخواه' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-extrabold rounded-full transition-colors duration-150 cursor-pointer whitespace-nowrap text-center ${
 filterMode === tab.id
 ? 'mp-btn-primary'
 : 'text-[var(--mp-ink-secondary)] hover:text-[var(--mp-ink-primary)]'
 }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Toggle Period Comparison Pill */}
            <button
              type="button"
              onClick={() => setShowComparison((prev) => !prev)}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-[11px] sm:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 showComparison
 ? 'mp-btn-primary'
 : 'mp-btn-surface text-[var(--mp-ink-primary)]'
 }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>مقایسه دو بازه</span>
            </button>
          </div>

        {/* Sub-controls for Selected Filter Mode */}
        {filterMode !== 'monthly' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-start gap-2.5">
            {filterMode === 'daily' && (
              <ShamsiDateField
                compact
                selectedIso={singleDate}
                onSelectIso={(iso) => setSingleDate(iso)}
              />
            )}

            {filterMode === 'weekly' && (
              <div className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto text-[11px] sm:text-xs">
                <button
                  type="button"
                  onClick={() => setWeekRefDate(addDaysISO(weekRefDate, -7))}
                  className="mp-btn-surface px-3 py-1.5 rounded-full font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center"
                >
                  هفته قبل
                </button>
                <button
                  type="button"
                  onClick={() => setWeekRefDate(todayIso)}
                  className={`px-3.5 py-1.5 rounded-full font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center ${
 weekRefDate === todayIso
 ? 'mp-btn-primary'
 : 'mp-btn-surface text-[var(--mp-brand-500)]'
 }`}
                >
                  هفته جاری
                </button>
                <button
                  type="button"
                  onClick={() => setWeekRefDate(addDaysISO(weekRefDate, 7))}
                  className="mp-btn-surface px-3 py-1.5 rounded-full font-bold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center"
                >
                  هفته بعد
                </button>
              </div>
            )}

            {/* Custom Date Range Selector */}
            {filterMode === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs">
                <ShamsiDateField
                  label="از" shortFormat hideTodaySuffix hideChevron
                  selectedIso={customStart}
                  onSelectIso={(iso) => setCustomStart(iso)}
                  compact
                />
                <ShamsiDateField
                  label="تا" shortFormat hideTodaySuffix hideChevron
                  selectedIso={customEnd}
                  onSelectIso={(iso) => setCustomEnd(iso)}
                  compact
                />
              </div>
            )}
          </div>
        )}
        </div>
        {/* Comparison Period A Selector when showComparison is active */}
        {showComparison && (
          <div className="mp-card rounded-[20px] mt-2 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
            <div className="flex items-center gap-2 font-extrabold text-[var(--mp-brand-600)] dark:text-[#DDD6FE]">
              <GitCompare className="w-4 h-4 text-[var(--mp-brand-600)] dark:text-violet-300" />
              <span>انتخاب بازه اول (دوره پایه جهت مقایسه با بازه فعلی):</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full sm:w-auto">
              <ShamsiDateField
                label="از تاریخ:"
                selectedIso={compStartA}
                onSelectIso={(iso) => setCompStartA(iso)}
                compact
              />
              <ShamsiDateField
                label="تا تاریخ:"
                selectedIso={compEndA}
                onSelectIso={(iso) => setCompEndA(iso)}
                compact
              />
            </div>
          </div>
        )}
      </div>

      {!loading && !periodSummary ? <p role="alert">گزارش بارگذاری نشد. دوباره تلاش کن.</p> : loading || !periodSummary ? (
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-24 lg:h-32 mp-card rounded-[20px] p-3.5 opacity-60"
            />
          ))}
        </div>
      ) : (
        <>
          {/* =================================================================
              UNIFIED 11 PASTEL 3D PROGRESS & PERFORMANCE CARDS («روند پیشرفت من»)
              - Row 1 (Cards 1–6): 6 Core Period Performance Cards
              - Row 2 (Cards 7–11): 5 Velocity & Progress Cards transferred from accordion
                (Card 11 spans 2 columns on Desktop 6-col & Mobile 2-col for perfect visual balance)
              - Both removed callouts (question-solving suggestion & study goal gap) omitted per spec
          ================================================================= */}
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5 sm:gap-3 items-stretch">
            <StatCard
              icon3d="study"
              tone="sky"
              label="زمان مطالعه"
              help="study"
              value={formatDurationPrimePersian(periodSummary.totalStudyMinutes)}
              sublabel={filterMode === 'daily' ? 'زمان واقعی ثبت‌شده' : `میانگین روزانه: ${formatDurationPrimePersian(periodSummary.avgDailyStudyMinutes)}`}
            />

            <StatCard
              icon3d="practice"
              tone="cream"
              label="تمرین و تست"
              help="practice"
              value={toPersianDigits(periodSummary.totalExercisesCount)}
              sublabel={
                periodSummary.totalTargetExercisesCount > 0
                  ? `هدف: ${toPersianDigits(periodSummary.totalTargetExercisesCount)}`
                  : `میانگین: ${toPersianDigits(
                      Math.round(
                        periodSummary.totalExercisesCount / Math.max(1, periodSummary.daysCount)
                      )
                    )} در روز`
              }
            />

            <StatCard
              icon3d="learning"
              tone="lavender"
              label="کیفیت یادگیری"
              help="quality"
              value={
                periodSummary.weightedLearningQuality0To10 !== null
                  ? `${toPersianDigits(
                      String(periodSummary.weightedLearningQuality0To10).replace('.', '٫')
                    )} از ۱۰`
                  : 'ثبت‌نشده'
              }
              sublabel={getLearningQualityDescriptor(periodSummary.weightedLearningQuality0To10)}
            />

            <StatCard
              icon3d="trophy"
              tone="mint"
              label="امتیاز عملکرد"
              help={filterMode === 'daily' ? 'performance' : 'period'}
              value={
                periodSummary.averageFinalScoreS !== null
                  ? toPersianDigits(periodSummary.averageFinalScoreS)
                  : '—'
              }
              sublabel={filterMode === 'daily' ? (periodSummary.validScoreDaysCount ? 'از ۱۰۰' : 'داده کافی نیست') : `از ۱۰۰ · ${toPersianDigits(periodSummary.validScoreDaysCount)} روز فعال`}
            />

            <StatCard
              icon3d="time-share"
              tone="aqua"
              label="سهم مطالعه"
              help="share"
              value={
                periodSummary.studyShareOfBudgetPct !== null
                  ? `${toPersianDigits(periodSummary.studyShareOfBudgetPct)}٪`
                  : 'ثبت‌نشده'
              }
              sublabel={
                periodSummary.totalBudgetMinutesOnValidDays > 0
                  ? `ظرفیت: ${formatDurationPrimePersian(periodSummary.totalBudgetMinutesOnValidDays)}`
                  : 'بدون ظرف زمانی'
              }
            />

            <StatCard
              icon3d="gaming"
              tone="peach"
              label="زمان تفریح"
              help="recreation"
              value={formatDurationPrimePersian(periodSummary.totalRestrictedActualMinutes)}
              sublabel={
                periodSummary.averageRestrictedControlIndexC !== null
                  ? `کنترل (C): ${toPersianDigits(periodSummary.averageRestrictedControlIndexC)}٪`
                  : `روزانه: ${formatDurationPrimePersian(periodSummary.avgDailyRestrictedActualMinutes)}`
              }
            />

            {/* Row 2: 5 Transferred Velocity & Progress Cards (aligned in icon offset, height & single-line values with Row 1) */}
            {xpVelocityAnalysis && (() => {
              const weeklyTrendText = xpVelocityAnalysis.trendLabelPersian.replace(' از هفتهٔ قبل', '');
              const isLongTrendText = weeklyTrendText.length > 13;
              const weeklyTrendToneClass =
                xpVelocityAnalysis.trendBadgeTone === 'emerald'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : xpVelocityAnalysis.trendBadgeTone === 'amber'
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-indigo-700 dark:text-indigo-300';

              const nextLevelValueText =
                xpVelocityAnalysis.estimatedDaysToNextLevel === null
                  ? 'نامشخص'
                  : xpVelocityAnalysis.estimatedDaysToNextLevel === 0
                  ? 'آخرین پله'
                  : `حدود ${toPersianDigits(xpVelocityAnalysis.estimatedDaysToNextLevel)} روز`;

              return (
                <>
                  <StatCard
                    icon3d="streak"
                    tone="cream"
                    label="سکهٔ روزانه در ۷ روز"
                    help="pace"
                    alignTopDesktop
                    valueClassName="text-[13.5px] sm:text-[14.5px] lg:text-[13.5px] xl:text-[15px] font-black text-amber-700 dark:text-amber-300 whitespace-nowrap truncate"
                    sublabelClassName="whitespace-nowrap truncate"
                    value={
                      <span className="inline-flex items-center justify-center gap-1 whitespace-nowrap">
                        <span>{toPersianDigits(xpVelocityAnalysis.dailyRate7dEffective)}</span>
                        <XpCoinBadge size="xs" />
                      </span>
                    }
                    sublabel={
                      <span title={`۱۴ روز: ${toPersianDigits(xpVelocityAnalysis.dailyRate14dCalendar)} · ۳۰ روز: ${toPersianDigits(xpVelocityAnalysis.dailyRate30dCalendar)}`}>
                        ۱۴ روز: {toPersianDigits(xpVelocityAnalysis.dailyRate14dCalendar)} · ۳۰ روز: {toPersianDigits(xpVelocityAnalysis.dailyRate30dCalendar)}
                      </span>
                    }
                  />

                  <StatCard
                    icon3d="growth"
                    tone="mint"
                    label="تغییر هفتگی"
                    help="trend"
                    alignTopDesktop
                    valueClassName={`${
                      isLongTrendText
                        ? 'text-[10.5px] sm:text-[11.5px] lg:text-[11px] xl:text-[12px]'
                        : 'text-[12.5px] sm:text-[13.5px] lg:text-[12.5px] xl:text-[14px]'
                    } font-extrabold ${weeklyTrendToneClass} whitespace-nowrap truncate`}
                    sublabelClassName="whitespace-nowrap truncate"
                    value={
                      <span title={weeklyTrendText} className="whitespace-nowrap">
                        {weeklyTrendText}
                      </span>
                    }
                    sublabel="نسبت به هفتهٔ قبل"
                  />

                  <StatCard
                    icon3d="medal"
                    tone="lavender"
                    label="امتیاز آموزشی هفته"
                    help="studyWeek"
                    alignTopDesktop
                    valueClassName="text-[13px] sm:text-[14px] lg:text-[13px] xl:text-[14.5px] font-black text-violet-700 dark:text-violet-300 whitespace-nowrap truncate"
                    sublabelClassName="whitespace-nowrap truncate"
                    value={
                      xpVelocityAnalysis.avgEducationalScore7d !== null
                        ? `${toPersianDigits(xpVelocityAnalysis.avgEducationalScore7d)} از ۱۰۰`
                        : 'بدون امتیاز'
                    }
                    sublabel={`روزهای فعال ۷ روز: ${toPersianDigits(xpVelocityAnalysis.activeDays7d)}`}
                  />

                  <StatCard
                    icon3d="hourglass"
                    tone="sky"
                    label="تا پلهٔ بعد"
                    help="next"
                    alignTopDesktop
                    valueClassName="text-[12.5px] sm:text-[13.5px] lg:text-[12.5px] xl:text-[14px] font-extrabold text-sky-700 dark:text-sky-300 whitespace-nowrap truncate"
                    sublabelClassName="whitespace-nowrap truncate"
                    value={
                      <span title={nextLevelValueText} className="whitespace-nowrap">
                        {nextLevelValueText}
                      </span>
                    }
                    sublabel={
                      <span title={xpVelocityAnalysis.estimatedNextLevelTextPersian}>
                        {xpVelocityAnalysis.estimatedNextLevelTextPersian}
                      </span>
                    }
                  />

                  {/* Card 11: Weekly Study Alignment & Feedback (2-col balanced span, height-matched to Row 1) */}
                  <div
                    className={`col-span-2 lg:col-span-2 ${
                      xpVelocityAnalysis.hasPerformanceDropWarning
                        ? PASTEL_TONE_CLASS.peach
                        : PASTEL_TONE_CLASS.mint
                    } rounded-[20px] px-3 py-2.5 sm:px-3.5 sm:py-3 lg:py-2 lg:px-3.5 flex items-start justify-between gap-2.5 text-right min-w-0`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1 text-[11.5px] sm:text-[12.5px] font-black text-[var(--mp-ink-primary)] leading-tight">
                        <span className="truncate">{xpVelocityAnalysis.alignmentTitlePersian}</span>
                        <MetricHelp topic="feedback" label="نتیجهٔ مطالعهٔ این هفته" />
                      </div>
                      <p className="text-[11px] font-semibold text-[var(--mp-ink-secondary)] leading-snug line-clamp-2">
                        {xpVelocityAnalysis.warningHeadlinePersian ||
                          xpVelocityAnalysis.alignmentDescriptionPersian}
                      </p>
                      {xpVelocityAnalysis.recoveryChallengeTextPersian && (
                        <p
                          title={xpVelocityAnalysis.recoveryChallengeTextPersian}
                          className="text-[10.5px] font-extrabold text-[var(--mp-brand-700)] dark:text-violet-300 leading-tight truncate"
                        >
                          {xpVelocityAnalysis.recoveryChallengeTextPersian}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 flex items-center justify-center">
                      <MartiaIcon3D
                        name={xpVelocityAnalysis.hasPerformanceDropWarning ? 'priority' : 'insight'}
                        size={38}
                      />
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          {/* =================================================================
              SECTION 10.9: PERIOD-TO-PERIOD COMPARISON PANEL
          ================================================================= */}
          {showComparison && comparisonRows.length > 0 && (
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <GitCompare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                    <span>مقایسه تحلیلی دو بازه زمانی (تغییر مطلق و تغییر درصدی)</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    مقایسه بازه فعلی ({activeDateRange.label}) با بازه قبلی (
                    {formatJalaliCompact(baseStart)} تا {formatJalaliCompact(baseEnd)})
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {comparisonRows.map((row) => {
                  const d = row.delta;
                  const displayValue = (n:number) => row.unit === 'دقیقه'
                    ? formatDurationPrimePersian(n) : toPersianDigits(n) + ' ' + row.unit;
                  const abs = d.absoluteChange ?? 0;
                  const isGood = row.higherIsBetter ? abs >= 0 : abs <= 0;
                  return (
                    <div
                      key={row.key}
                      className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-2.5 tabular-nums"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                          {row.label} {row.key === 'xp' && <XpCoinBadge size="xs" />}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[11px] font-extrabold px-2 py-0.5 rounded-lg ${
 isGood
 ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
 : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300'
 }`}
                        >
                          {abs >= 0 ? (
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          ) : (
                            <ArrowDownRight className="w-3.5 h-3.5" />
                          )}
                          {formatDeltaBadgeText(d)}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-1">
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2 border border-slate-200/60 dark:border-slate-800">
                          <span className="text-[10px] text-slate-400 block">بازه قبلی (اول)</span>
                          <span className="font-bold text-slate-700 dark:text-slate-300">
                            {d.baseValue !== null
                              ? displayValue(d.baseValue)
                              : 'بدون داده'}
                          </span>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2 border border-indigo-200/60 dark:border-indigo-900/50">
                          <span className="text-[10px] text-indigo-500 block">بازه فعلی (دوم)</span>
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {d.targetValue !== null
                              ? displayValue(d.targetValue)
                              : 'بدون داده'}
                          </span>
                        </div>
                      </div>

                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        تغییر مطلق:{' '}
                        {d.absoluteChange !== null
                            ? (abs > 0 ? '+' : abs < 0 ? '−' : '') + displayValue(Math.abs(abs))
                          : '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
            <TrendPanel events={events} start={activeDateRange.start} end={activeDateRange.end}
              days={periodSummary.dailyEvaluations} selected={metric} onSelect={setMetric} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۲. کنترل سرگرمی
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    مقایسه زمان مجاز با زمان مصرفی واقعی و میزان تخطی از سقف مجاز (گوشی، بازی، تلویزیون)
                  </p>
                </div>

              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={aggregateRestrictedChartData}
                      margin={{ top: 12, right: 15, left: -15, bottom: 10 }}
                      barCategoryGap="28%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="name"
                        angle={0}
                        textAnchor="middle"
                        height={36}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 10, fontWeight: 700 }}
                      />
                      <YAxis
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          formatDurationPrimePersian(Number(val)),
                          'مجموع بازه',
                        ]}
                      />
                      <Bar
                        dataKey="minutes"
                        name="مجموع زمان"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={42}
                      >
                        {aggregateRestrictedChartData.map((entry, idx) => (
                          <Cell key={`agg-rest-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 6 (Section 5): توزیع ظرف زمانی روز — Pie Chart FIRST, Bar Chart SECOND */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۳. تقسیم زمان در این بازه
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    تفکیک سهم آموزشی، تفریحی، ضروری و باقی‌مانده از ظرفیت کل بازه
                  </p>
                </div>

              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                {/* FIRST: Pie Chart (نمودار دایره‌ای) */}
                <div className="sm:col-span-5 space-y-2">
                  {budgetDistributionPie.length > 0 ? (
                    <>
                      <div className="h-38 w-full" dir="ltr">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={budgetDistributionPie}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={32}
                              outerRadius={58}
                              paddingAngle={3}
                            >
                              {budgetDistributionPie.map((entry, idx) => (
                                <Cell key={idx} fill={entry.color} />
                              ))}
                            </Pie>
                            <Tooltip
                              formatter={(val: any, name?: any) => [
                                formatDurationPrimePersian(Number(val)),
                                String(name ?? ''),
                              ]}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="space-y-1 text-[11px] tabular-nums">
                        {budgetDistributionPie.map((item) => (
                          <div key={item.name} className="flex items-center justify-between">
                            <span className="flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                              <span
                                className="w-2.5 h-2.5 rounded-full inline-block"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.name}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {formatDurationPrimePersian(item.value)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-400 text-center py-8">
                      هنوز فعالیتی در این بازه ثبت نشده است.
                    </p>
                  )}
                </div>

                {/* SECOND: Bar Chart (نمودار ستونی) */}
                <div className="sm:col-span-7 h-56 sm:h-60 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={budgetCategoriesData}
                        margin={{ top: 10, right: 10, left: -15, bottom: 10 }}
                        barCategoryGap="26%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                        {/* 4 columns -> horizontal labels */}
                        <XAxis
                          dataKey="name"
                          angle={0}
                          textAnchor="middle"
                          height={36}
                          tickFormatter={(val) => toPersianDigits(val)}
                          tick={{ fontSize: 10, fontWeight: 700 }}
                        />
                        <YAxis
                          tickFormatter={(val) => toPersianDigits(val)}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(val: any) => [
                            formatDurationPrimePersian(Number(val)),
                            'مجموع زمان در بازه',
                          ]}
                        />
                        <Bar
                          dataKey="value"
                          name="مجموع زمان"
                          radius={[8, 8, 0, 0]}
                          maxBarSize={38}
                        >
                          {budgetCategoriesData.map((entry, idx) => (
                            <Cell key={`agg-b-${idx}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
