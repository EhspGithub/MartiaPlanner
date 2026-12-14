import { TrendPanel } from './TrendPanel';
import type { XpLedgerHistoryEvent } from '../utils/analyticsEngine';
import { describeStudyDay } from '../utils/learningFeedback.ts';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Clock,
  FileCheck2,
  Award,
  Trophy,
  Timer,
  Gamepad2,
  ArrowUpRight,
  ArrowDownRight,
  GitCompare,
  Sparkles,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import type { ActivityCategory, DailyStudyGoalConfig, DailyTimeBudgetConfig } from '../types.ts';
import { api } from '../services/api.ts';
import {
  getTodayISO,
  addDaysISO,
  getPersianWeekDays,
  getDateRangeISOList,
  formatJalaliCompact,
  formatJalaliShortMonthDay,
  formatJalaliFull,
  toPersianDigits,
  formatMinutesPersian,
  formatHoursAndMinutesPersian,
  formatDurationPrimePersian,
} from '../utils/jalali.ts';
import {
  evaluatePeriodPerformance,
  compareTwoPeriods,
  getLearningQualityDescriptor,
  getAnalyticsCoefficients,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT,
  type PeriodPerformanceSummary,
  type MetricComparisonDelta,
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
import { StatCard, InsightCallout } from './ui/DesignPrimitives.tsx';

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

interface ChartModeToggleProps {
  mode: ChartDisplayMode;
  onChange: (mode: ChartDisplayMode) => void;
}

const ChartModeToggle: React.FC<ChartModeToggleProps> = ({ mode, onChange }) => (
  <div className="inline-flex items-center gap-1 p-0.5 rounded-full bg-[#EFEAFF] dark:bg-slate-800/90 border border-[var(--mp-border-strong)] dark:border-slate-700/70 shrink-0">
    <button
      type="button"
      onClick={() => onChange('aggregate')}
      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 mode === 'aggregate'
 ? 'bg-white dark:bg-slate-900 text-[var(--mp-brand-700)] dark:text-violet-300 border border-[var(--mp-border-strong)] dark:border-slate-700'
 : 'text-slate-600 dark:text-slate-400 hover:text-[#EA580C] dark:hover:text-orange-400 border border-transparent'
 }`}
    >
      نمایش تجمیعی
    </button>
    <button
      type="button"
      onClick={() => onChange('daily')}
      className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap ${
 mode === 'daily'
 ? 'bg-white dark:bg-slate-900 text-[var(--mp-brand-700)] dark:text-violet-300 border border-[var(--mp-border-strong)] dark:border-slate-700'
 : 'text-slate-600 dark:text-slate-400 hover:text-[#EA580C] dark:hover:text-orange-400 border border-transparent'
 }`}
    >
      نمایش روزانه
    </button>
  </div>
);

export const PerformanceAnalyticsView: React.FC<{
  refreshTrigger?: number;
  events: XpLedgerHistoryEvent[];
  onPeriod: (range: {start:string; end:string; title:string}) => void;
}> = ({
  events, onPeriod,
  refreshTrigger = 0,
}) => {
  const todayIso = getTodayISO();

  const [filterMode, setFilterMode] = useState<AnalyticsFilterMode>('daily');
  const [singleDate, setSingleDate] = useState<string>(todayIso);
  const [isDailyCalendarOpen, setIsDailyCalendarOpen] = useState<boolean>(false);
  const calendarPopoverRef = useRef<HTMLDivElement | null>(null);

  const [weekRefDate, setWeekRefDate] = useState<string>(todayIso);
  const [customStart, setCustomStart] = useState<string>(addDaysISO(todayIso, -6));
  const [customEnd, setCustomEnd] = useState<string>(todayIso);

  // Section 4: All 6 charts have Daily/Aggregate mode, defaulting to 'aggregate'
  const [chart1Mode, setChart1Mode] = useState<ChartDisplayMode>('aggregate');
  const [chart2Mode, setChart2Mode] = useState<ChartDisplayMode>('aggregate');
  const [chart3Mode, setChart3Mode] = useState<ChartDisplayMode>('aggregate');
  const [chart4Mode, setChart4Mode] = useState<ChartDisplayMode>('aggregate');
  const [chart5Mode, setChart5Mode] = useState<ChartDisplayMode>('aggregate');
  const [chart6Mode, setChart6Mode] = useState<ChartDisplayMode>('aggregate');

  // Close daily calendar popover on outside click
  useEffect(() => {
    if (!isDailyCalendarOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(e.target as Node)
      ) {
        setIsDailyCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDailyCalendarOpen]);

  // Reset all charts to 'aggregate' default whenever timeframe selection changes (Section 4.2)
  useEffect(() => {
    setChart1Mode('aggregate');
    setChart2Mode('aggregate');
    setChart3Mode('aggregate');
    setChart4Mode('aggregate');
    setChart5Mode('aggregate');
    setChart6Mode('aggregate');
  }, [filterMode, singleDate, weekRefDate, customStart, customEnd]);

  // Period Comparison state (Section 10.9)
  const [showComparison, setShowComparison] = useState<boolean>(false);
  const [compStartA, setCompStartA] = useState<string>(addDaysISO(todayIso, -13));
  const [compEndA, setCompEndA] = useState<string>(addDaysISO(todayIso, -7));

  const [periodSummary, setPeriodSummary] = useState<PeriodPerformanceSummary | null>(null);
  const [comparisonSummaryA, setComparisonSummaryA] = useState<PeriodPerformanceSummary | null>(
    null
  );
  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);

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

  const liveCoeffs = useMemo(() => getAnalyticsCoefficients(), [coeffRevision]);

  // Load primary period data (and comparison period if enabled) silently after first paint
  useEffect(() => {
    let active = true;
    const fetchAll = async () => {
      try {
        if (!hasLoadedOnceRef.current) {
          setLoading(true);
        }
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
          const sA = compStartA <= compEndA ? compStartA : compEndA;
          const eA = compStartA <= compEndA ? compEndA : compStartA;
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
        hasLoadedOnceRef.current = true;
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

  // Daily Chart data preparation (Short MM/DD format e.g. ۰۸/۲۳ on X-axis per Section 6-1)
  const chartData = useMemo(() => {
    if (!periodSummary) return [];
    return periodSummary.dailyEvaluations.map((d) => ({
      date: d.dateIso,
      label: formatJalaliShortMonthDay(d.dateIso),
      fullLabel: d.jalaliFull,
      plannedStudyMins: d.predictedStudyMinutes,
      actualStudyMins: d.actualStudyMinutes,
      targetExercises: d.targetExercisesCount ?? 0,
      actualExercises: d.actualExercisesCount,
      quality0To10: d.learningQuality0To10,
      hasQuality: d.learningQuality0To10 !== null,
      scoreS: d.finalDailyScoreS,
      hasScoreS: d.finalDailyScoreS !== null,
      scoreE: d.educationalCompositeE,
      scoreC: d.restrictedControlIndexC,
      allowedRestrictedMins: d.restrictedPlannedMinutes,
      actualRestrictedMins: d.restrictedActualMinutes,
      overuseRestrictedMins: d.restrictedOveruseMinutes,
      budgetMins: d.budgetMinutes ?? 0,
      essentialActualMins: d.essentialActualMinutes,
      unallocatedBudgetMins: d.remainingActualBudgetMinutes ?? 0,
    }));
  }, [periodSummary]);

  // Section 4.5 & 6-1: Smart XAxis orientation based on column count in daily mode (short ۰۸/۲۳ dates)
  const isDailyXAxisRotated = chartData.length > 7;
  const dailyXAxisProps = isDailyXAxisRotated
    ? {
        angle: -45,
        textAnchor: 'end' as const,
        height: 44,
        tickMargin: 6,
        interval: 0,
        tick: { fontSize: 10, fontWeight: 700 },
      }
    : {
        angle: 0,
        textAnchor: 'middle' as const,
        height: 36,
        tickMargin: 6,
        interval: 0,
        tick: { fontSize: 11, fontWeight: 700 },
      };

  // Aggregate Data for Chart 1: Study Time (Total Actual vs Total Predicted)
  const aggregateStudyChartData = useMemo(() => {
    if (!periodSummary) return [];
    return [
      {
        name: 'مجموع مطالعه واقعی',
        minutes: periodSummary.totalStudyMinutes,
        color: '#7C3AED',
      },
      {
        name: 'مجموع پیش‌بینی‌شده',
        minutes: periodSummary.totalPredictedStudyMinutes,
        color: '#94A3B8',
      },
    ];
  }, [periodSummary]);

  // Aggregate Data for Chart 2: Exercises (Total Solved vs Total Target)
  const aggregateExercisesChartData = useMemo(() => {
    if (!periodSummary) return [];
    return [
      {
        name: 'مجموع تست حل‌شده',
        count: periodSummary.totalExercisesCount,
        color: '#3B82F6',
      },
      {
        name: 'مجموع تست هدف',
        count: periodSummary.totalTargetExercisesCount,
        color: '#94A3B8',
      },
    ];
  }, [periodSummary]);

  // Aggregate Data for Chart 3: Learning Quality (Weighted Average 0-10, Max Day, Min Day)
  const aggregateQualityChartData = useMemo(() => {
    if (!periodSummary) return [];
    const validQualityDays = periodSummary.dailyEvaluations
      .map((d) => d.learningQuality0To10)
      .filter((q): q is number => q !== null);
    const maxQ = validQualityDays.length > 0 ? Math.max(...validQualityDays) : null;
    const minQ = validQualityDays.length > 0 ? Math.min(...validQualityDays) : null;
    return [
      {
        name: 'میانگین وزنی کل بازه',
        score: periodSummary.weightedLearningQuality0To10,
        color: '#8B5CF6',
      },
      {
        name: 'بیشترین کیفیت روزانه',
        score: maxQ,
        color: '#10B981',
      },
      {
        name: 'کمترین کیفیت روزانه',
        score: minQ,
        color: '#F59E0B',
      },
    ];
  }, [periodSummary]);

  // Aggregate Data for Chart 4: Final Score S, Educational E, Restricted Control C (0-100 averages)
  const aggregateScoreChartData = useMemo(() => {
    if (!periodSummary) return [];
    const validEDays = periodSummary.dailyEvaluations
      .map((d) => d.educationalCompositeE)
      .filter((e): e is number => e !== null);
    const avgE =
      validEDays.length > 0
        ? Math.round((validEDays.reduce((a, b) => a + b, 0) / validEDays.length) * 10) / 10
        : null;
    return [
      {
        name: 'میانگین امتیاز نهایی (DS)',
        score: periodSummary.averageFinalScoreS,
        color: '#10B981',
      },
      {
        name: 'میانگین عملکرد آموزشی (E)',
        score: avgE,
        color: '#7C3AED',
      },
      {
        name: 'میانگین کنترل سرگرمی (C)',
        score: periodSummary.averageRestrictedControlIndexC,
        color: '#3B82F6',
      },
    ];
  }, [periodSummary]);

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
        color: '#7C3AED',
      },
      {
        name: 'تفریحی محدودشونده',
        value: restrictedMins,
        color: '#F59E0B',
      },
      {
        name: 'ضروری و استراحت',
        value: essentialMins,
        color: '#10b981',
      },
      {
        name: 'باقی‌مانده ظرفیت',
        value: unallocatedMins,
        color: '#94a3b8',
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
  }, [showComparison, comparisonSummaryA, periodSummary]);

  return (
    <div className="mp-shell rounded-[26px] p-4 sm:p-5 space-y-4">
      {/* =====================================================================
          SECTION 1: ANALYTICAL REPORTS HEADER & PILL CONTROLS
      ===================================================================== */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2">
            <MartiaIcon3D name="stats" size={28} />
            <h2 className="text-[15px] sm:text-[17px] font-black text-[var(--mp-ink-primary)] whitespace-nowrap">
              گزارش عملکرد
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
                  onClick={() => {
                    setFilterMode(tab.id);
                    if (tab.id === 'daily') {
                      setIsDailyCalendarOpen(false);
                    }
                  }}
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
              <span>مقایسه دو بازه زمانی</span>
            </button>
          </div>
        </div>

        {/* Sub-controls for Selected Filter Mode */}
        {filterMode !== 'monthly' && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-start gap-2.5">
            {filterMode === 'daily' && (
              <ShamsiDateField
                label="انتخاب روز:"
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full sm:w-auto mp-card p-2.5 rounded-[20px] text-xs">
                <ShamsiDateField
                  label="از تاریخ:"
                  selectedIso={customStart}
                  onSelectIso={(iso) => setCustomStart(iso)}
                  compact
                />
                <ShamsiDateField
                  label="تا تاریخ:"
                  selectedIso={customEnd}
                  onSelectIso={(iso) => setCustomEnd(iso)}
                  compact
                />
              </div>
            )}
          </div>
        )}

        {/* Comparison Period A Selector when showComparison is active */}
        {showComparison && (
          <div className="mp-card rounded-[20px] p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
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
          {filterMode === 'daily' && periodSummary.dailyEvaluations[0] && (
            <InsightCallout icon3d="insight" tone="aqua" {...describeStudyDay(periodSummary.dailyEvaluations[0])} />
          )}
          {/* =================================================================
              6 PASTEL 3D STATISTICAL SUMMARY CARDS
              - Desktop (lg+): 6 vertical centered cards in 1 crisp row
              - Mobile (<lg): 2×3 compact horizontal cards (label+value right, 3D icon left)
              - Zero shadows, 1px hairline borders, 100% real computed data preserved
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
          </div>

          {/* Real Actual vs Target Study Progress Callout (Rendered strictly from real data) */}
          {filterMode !== 'daily' && periodSummary.totalPredictedStudyMinutes > 0 && (() => {
            const actualMins = periodSummary.totalStudyMinutes;
            const targetMins = periodSummary.totalPredictedStudyMinutes;
            const pct = Math.min(100, Math.round((actualMins / Math.max(1, targetMins)) * 100));
            const remainingMins = Math.max(0, targetMins - actualMins);
            return (
              <InsightCallout
                icon3d={remainingMins === 0 ? 'completed' : 'insight'}
                tone={remainingMins === 0 ? 'mint' : 'aqua'}
                title={
                  remainingMins === 0
                    ? `آفرین! هدف مطالعه این بازه (${formatDurationPrimePersian(targetMins)}) به‌طور کامل محقق شد (${toPersianDigits(pct)}٪)`
                    : `فقط ${formatDurationPrimePersian(remainingMins)} تا تحقق کامل برنامه مطالعه این بازه (${toPersianDigits(pct)}٪)`
                }
                description={`مطالعه واقعی ثبت‌شده: ${formatDurationPrimePersian(actualMins)} از ${formatDurationPrimePersian(targetMins)} پیش‌بینی‌شده در ${activeDateRange.label}`}
              />
            );
          })()}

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
                    {formatJalaliCompact(compStartA)} تا {formatJalaliCompact(compEndA)})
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
                          {row.label}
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
            <TrendPanel events={events} start={activeDateRange.start} end={activeDateRange.end} />

          {/* =================================================================
              CHARTS GRID (SECTIONS 4, 5, 8)
              All charts feature Daily/Aggregate toggle (defaulting to Aggregate)
              and smart horizontal/vertical XAxis labels.
          ================================================================= */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
            {/* Chart 1: زمان مطالعه (پیش‌بینی در برابر واقعی) */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۱. زمان مطالعه (پیش‌بینی در برابر واقعی)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    مجموع واقعی: {formatHoursAndMinutesPersian(periodSummary.totalStudyMinutes)} ·
                    پیش‌بینی: {formatHoursAndMinutesPersian(periodSummary.totalPredictedStudyMinutes)}
                  </p>
                </div>

                <ChartModeToggle mode={chart1Mode} onChange={setChart1Mode} />
              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  {chart1Mode === 'aggregate' ? (
                    <BarChart
                      data={aggregateStudyChartData}
                      margin={{ top: 12, right: 15, left: -10, bottom: 10 }}
                      barCategoryGap="28%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      {/* 2 columns -> horizontal labels */}
                      <XAxis
                        dataKey="name"
                        angle={0}
                        textAnchor="middle"
                        height={36}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11, fontWeight: 700 }}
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
                        dataKey="minutes"
                        name="مجموع زمان"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={42}
                      >
                        {aggregateStudyChartData.map((entry, index) => (
                          <Cell key={`agg-study-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <BarChart
                      data={chartData}
                      margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                      barGap={4}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(val) => toPersianDigits(val)}
                        {...dailyXAxisProps}
                      />
                      <YAxis
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any, name?: any) => [
                          formatDurationPrimePersian(Number(val)),
                          String(name ?? ''),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                      <Bar
                        dataKey="plannedStudyMins"
                        name="زمان پیش‌بینی"
                        fill="var(--mp-ink-muted)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                      <Bar
                        dataKey="actualStudyMins"
                        name="زمان واقعی مطالعه"
                        fill="var(--mp-chart-primary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: تعداد تمرین و تست حل‌شده */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۲. تعداد تمرین و تست حل‌شده
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    مجموع تست‌ها: {toPersianDigits(periodSummary.totalExercisesCount)} · هدف تعیین‌شده:{' '}
                    {toPersianDigits(periodSummary.totalTargetExercisesCount)}
                  </p>
                </div>

                <ChartModeToggle mode={chart2Mode} onChange={setChart2Mode} />
              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  {chart2Mode === 'aggregate' ? (
                    <BarChart
                      data={aggregateExercisesChartData}
                      margin={{ top: 12, right: 15, left: -10, bottom: 10 }}
                      barCategoryGap="28%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="name"
                        angle={0}
                        textAnchor="middle"
                        height={36}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11, fontWeight: 700 }}
                      />
                      <YAxis
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          `${toPersianDigits(Number(val))} تست و تمرین`,
                          'مجموع بازه',
                        ]}
                      />
                      <Bar
                        dataKey="count"
                        name="تعداد تست/تمرین"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={42}
                      >
                        {aggregateExercisesChartData.map((entry, idx) => (
                          <Cell key={`agg-ex-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <BarChart
                      data={chartData}
                      margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                      barGap={4}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(val) => toPersianDigits(val)}
                        {...dailyXAxisProps}
                      />
                      <YAxis
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any, name?: any) => [
                          `${toPersianDigits(Number(val))} تست/تمرین`,
                          String(name ?? ''),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                      <Bar
                        dataKey="targetExercises"
                        name="تست هدف"
                        fill="#cbd5e1"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                      <Bar
                        dataKey="actualExercises"
                        name="تست حل‌شده واقعی"
                        fill="var(--mp-chart-secondary)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={34}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 3: روند کیفیت یادگیری وزنی (مقیاس ۰ تا ۱۰) */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۳. روند کیفیت یادگیری وزنی (مقیاس ۰ تا ۱۰)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    میانگین وزنی کل دوره:{' '}
                    {periodSummary.weightedLearningQuality0To10 !== null
                      ? `${toPersianDigits(periodSummary.weightedLearningQuality0To10)} از ۱۰`
                      : 'بدون ثبت کیفیت'}
                  </p>
                </div>

                <ChartModeToggle mode={chart3Mode} onChange={setChart3Mode} />
              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  {chart3Mode === 'aggregate' ? (
                    <BarChart
                      data={aggregateQualityChartData}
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
                        domain={[0, 10]}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          `${toPersianDigits(Number(val))} از ۱۰`,
                          'کیفیت یادگیری',
                        ]}
                      />
                      <Bar
                        dataKey="score"
                        name="کیفیت (از ۱۰)"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={42}
                      >
                        {aggregateQualityChartData.map((entry, idx) => (
                          <Cell key={`agg-q-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <LineChart
                      data={chartData}
                      margin={{ top: 10, right: 15, left: -15, bottom: 15 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(val) => toPersianDigits(val)}
                        {...dailyXAxisProps}
                      />
                      <YAxis
                        domain={[0, 10]}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          `${toPersianDigits(Number(val))} از ۱۰`,
                          'کیفیت یادگیری وزنی',
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                      <Line
                        type="monotone"
                        dataKey="quality0To10"
                        name="کیفیت یادگیری روزانه (۰ تا ۱۰)"
                        stroke="#9333ea"
                        strokeWidth={3}
                        dot={{ r: 4, fill: '#9333ea' }}
                        connectNulls
                      />
                    </LineChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 4: امتیاز نهایی روزانه (DS از ۱۰۰) */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۴. امتیاز نهایی روزانه (DS از ۱۰۰)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    ترکیب {toPersianDigits(liveCoeffs.educationalCompositeWeightPct)}٪ عملکرد آموزشی (E) و{' '}
                    {toPersianDigits(liveCoeffs.restrictedControlWeightPct)}٪ کنترل سرگرمی‌ها (C)
                  </p>
                </div>

                <ChartModeToggle mode={chart4Mode} onChange={setChart4Mode} />
              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  {chart4Mode === 'aggregate' ? (
                    <BarChart
                      data={aggregateScoreChartData}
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
                        domain={[0, 100]}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any) => [
                          `${toPersianDigits(Number(val))} از ۱۰۰`,
                          'میانگین در بازه',
                        ]}
                      />
                      <Bar
                        dataKey="score"
                        name="میانگین امتیاز (از ۱۰۰)"
                        radius={[8, 8, 0, 0]}
                        maxBarSize={42}
                      >
                        {aggregateScoreChartData.map((entry, idx) => (
                          <Cell key={`agg-score-${idx}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  ) : (
                    <ComposedChart
                      data={chartData}
                      margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(val) => toPersianDigits(val)}
                        {...dailyXAxisProps}
                      />
                      <YAxis
                        domain={[0, 100]}
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any, name?: any) => [
                          `${toPersianDigits(Number(val))} از ۱۰۰`,
                          String(name ?? ''),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                      <Bar
                        dataKey="scoreS"
                        name="امتیاز نهایی روز (DS)"
                        fill="#10b981"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={36}
                      />
                      <Line
                        type="monotone"
                        dataKey="scoreE"
                        name="امتیاز آموزشی (E)"
                        stroke="var(--mp-chart-primary)"
                        strokeWidth={2.5}
                        connectNulls
                        dot={{ r: 3 }}
                      />
                    </ComposedChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 5: کنترل فعالیت‌های تفریحی و محدودشونده */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۵. کنترل فعالیت‌های تفریحی و محدودشونده
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    مقایسه زمان مجاز با زمان مصرفی واقعی و میزان تخطی از سقف مجاز (گوشی، بازی، تلویزیون)
                  </p>
                </div>

                <ChartModeToggle mode={chart5Mode} onChange={setChart5Mode} />
              </div>

              <div className="h-56 sm:h-60 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  {chart5Mode === 'aggregate' ? (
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
                  ) : (
                    <BarChart
                      data={chartData}
                      margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                      barGap={3}
                      barCategoryGap="24%"
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis
                        dataKey="label"
                        tickFormatter={(val) => toPersianDigits(val)}
                        {...dailyXAxisProps}
                      />
                      <YAxis
                        tickFormatter={(val) => toPersianDigits(val)}
                        tick={{ fontSize: 11 }}
                      />
                      <Tooltip
                        formatter={(val: any, name?: any) => [
                          formatDurationPrimePersian(Number(val)),
                          String(name ?? ''),
                        ]}
                      />
                      <Legend wrapperStyle={{ fontSize: 11, paddingTop: 6 }} />
                      <Bar
                        dataKey="allowedRestrictedMins"
                        name="سقف مجاز (پیش‌بینی)"
                        fill="#38bdf8"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                      />
                      <Bar
                        dataKey="actualRestrictedMins"
                        name="مصرف واقعی سرگرمی"
                        fill="#f59e0b"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                      />
                      <Bar
                        dataKey="overuseRestrictedMins"
                        name="تخطی بیش از حد مجاز"
                        fill="#f43f5e"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={30}
                      />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 6 (Section 5): توزیع ظرف زمانی روز — Pie Chart FIRST, Bar Chart SECOND */}
            <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDE8FF] dark:border-slate-800 pb-2.5">
                <div>
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ۶. توزیع ظرف زمانی روز
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    تفکیک سهم آموزشی، تفریحی، ضروری و باقی‌مانده از ظرفیت کل بازه
                  </p>
                </div>

                <ChartModeToggle mode={chart6Mode} onChange={setChart6Mode} />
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
                    {chart6Mode === 'aggregate' ? (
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
                    ) : (
                      <BarChart
                        data={chartData}
                        margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                        barCategoryGap="24%"
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                        <XAxis
                          dataKey="label"
                          tickFormatter={(val) => toPersianDigits(val)}
                          {...dailyXAxisProps}
                        />
                        <YAxis
                          tickFormatter={(val) => toPersianDigits(val)}
                          tick={{ fontSize: 11 }}
                        />
                        <Tooltip
                          formatter={(val: any, name?: any) => [
                            formatDurationPrimePersian(Number(val)),
                            String(name ?? ''),
                          ]}
                        />
                        <Bar
                          dataKey="actualStudyMins"
                          stackId="budget"
                          name="آموزشی و مطالعه"
                          fill="var(--mp-chart-primary)"
                          maxBarSize={36}
                        />
                        <Bar
                          dataKey="actualRestrictedMins"
                          stackId="budget"
                          name="تفریحی محدودشونده"
                          fill="#f59e0b"
                          maxBarSize={36}
                        />
                        <Bar
                          dataKey="essentialActualMins"
                          stackId="budget"
                          name="ضروری و استراحت"
                          fill="#10b981"
                          maxBarSize={36}
                        />
                        <Bar
                          dataKey="unallocatedBudgetMins"
                          stackId="budget"
                          name="باقی‌مانده ظرفیت"
                          fill="#cbd5e1"
                          maxBarSize={36}
                        />
                      </BarChart>
                    )}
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
