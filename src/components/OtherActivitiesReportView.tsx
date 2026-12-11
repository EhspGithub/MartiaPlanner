import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import {
  Clock,
  AlertTriangle,
  Gamepad2,
  ShieldCheck,
} from 'lucide-react';
import type {
  DailyPlanItem,
  DailyTimeBudgetConfig,
  ActivityCategory,
} from '../types.ts';
import { api } from '../services/api.ts';
import {
  getTodayISO,
  addDaysISO,
  getPersianWeekDays,
  getJalaliMonthRangeByOffset,
  getDateRangeISOList,
  formatJalaliCompact,
  formatJalaliShortMonthDay,
  formatJalaliFull,
  toPersianDigits,
  formatDurationPrimePersian,
} from '../utils/jalali.ts';
import { evaluatePeriodPerformance } from '../utils/analyticsEngine.ts';
import type { AnalyticsFilterMode } from './ShamsiDateField.tsx';
import { ReportTimeframeBar } from './ReportTimeframeBar.tsx';

interface OtherActivitiesReportViewProps {
  categories: ActivityCategory[];
  refreshTrigger?: number;
}

/**
 * Standalone "گزارش سایر فعالیت‌ها" Menu View
 * Migrated cleanly from the former "فعالیت‌های تفریحی" tab of ReportsHubView,
 * reading from the exact same plans/budgets/categories data source without duplication.
 */
export const OtherActivitiesReportView: React.FC<OtherActivitiesReportViewProps> = ({
  categories,
  refreshTrigger = 0,
}) => {
  const todayIso = getTodayISO();

  const [filterMode, setFilterMode] = useState<AnalyticsFilterMode>('weekly');
  const [singleDate, setSingleDate] = useState<string>(todayIso);
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [monthOffset, setMonthOffset] = useState<number>(0);
  const [customStart, setCustomStart] = useState<string>(addDaysISO(todayIso, -6));
  const [customEnd, setCustomEnd] = useState<string>(todayIso);

  const [plans, setPlans] = useState<DailyPlanItem[]>([]);
  const [budgets, setBudgets] = useState<DailyTimeBudgetConfig[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);

  const activeDateRange = useMemo(() => {
    if (filterMode === 'daily') {
      return {
        start: singleDate,
        end: singleDate,
        label: `روزانه (${formatJalaliFull(singleDate)})`,
      };
    }
    if (filterMode === 'weekly') {
      const refIso = addDaysISO(todayIso, weekOffset * 7);
      const wDays = getPersianWeekDays(refIso);
      return {
        start: wDays[0].isoDate,
        end: wDays[6].isoDate,
        label: `هفتگی (${formatJalaliCompact(wDays[0].isoDate)} تا ${formatJalaliCompact(
          wDays[6].isoDate
        )})`,
      };
    }
    if (filterMode === 'monthly') {
      const mRange = getJalaliMonthRangeByOffset(todayIso, monthOffset);
      return {
        start: mRange.startIso,
        end: mRange.endIso,
        label: `ماهانه (${mRange.monthLabel})`,
      };
    }
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return {
      start: s,
      end: e,
      label: `بازه دلخواه (${formatJalaliCompact(s)} تا ${formatJalaliCompact(e)})`,
    };
  }, [filterMode, singleDate, weekOffset, monthOffset, customStart, customEnd, todayIso]);

  const dateIsoList = useMemo(
    () => getDateRangeISOList(activeDateRange.start, activeDateRange.end),
    [activeDateRange.start, activeDateRange.end]
  );

  useEffect(() => {
    let active = true;
    if (!hasLoadedOnceRef.current) {
      setLoading(true);
    }
    Promise.all([
      api.getPlansByRange(activeDateRange.start, activeDateRange.end),
      api.getTimeBudgetsByRange(activeDateRange.start, activeDateRange.end),
    ])
      .then(([plansRes, budgetsRes]) => {
        if (!active) return;
        setPlans(plansRes);
        setBudgets(budgetsRes);
        hasLoadedOnceRef.current = true;
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activeDateRange.start, activeDateRange.end, refreshTrigger]);

  const periodOverview = useMemo(() => {
    const budgetsMap = new Map<string, DailyTimeBudgetConfig>();
    for (const b of budgets) budgetsMap.set(b.plan_date, b);
    const categoriesMap = new Map<string, ActivityCategory>();
    for (const c of categories) categoriesMap.set(c.id, c);

    return evaluatePeriodPerformance({
      dateIsoList,
      plans,
      budgetsMap,
      categoriesMap,
    });
  }, [dateIsoList, plans, budgets, categories]);

  const chartData = useMemo(
    () =>
      periodOverview.dailyEvaluations.map((d) => ({
        label: formatJalaliShortMonthDay(d.dateIso),
        allowed: d.restrictedAllowedLoggedMinutes || d.restrictedPlannedMinutes,
        actual: d.restrictedActualMinutes,
        overuse: d.restrictedOveruseMinutes,
      })),
    [periodOverview.dailyEvaluations]
  );

  const xAxisProps =
    chartData.length > 3
      ? {
          angle: -35,
          textAnchor: 'end' as const,
          height: 54,
          tickMargin: 6,
          interval: 0,
          tickFormatter: (val: any) => toPersianDigits(val),
          tick: { fontSize: 10, fontWeight: 700 },
        }
      : {
          angle: 0,
          textAnchor: 'middle' as const,
          height: 36,
          tickMargin: 6,
          interval: 0,
          tickFormatter: (val: any) => toPersianDigits(val),
          tick: { fontSize: 11, fontWeight: 700 },
        };

  return (
    <div className="space-y-4 w-full max-w-full min-w-0 overflow-x-hidden">
      {/* Unified Compact Page Title Banner */}
      <div className="mp-hero-violet rounded-[22px] sm:rounded-[24px] text-white px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <Gamepad2 className="w-5 h-5 text-amber-300 shrink-0" />
            <h1 className="text-base sm:text-xl font-black tracking-tight whitespace-nowrap truncate">
              گزارش سایر فعالیت‌ها
            </h1>
          </div>
          <span className="text-[11px] sm:text-xs font-bold text-indigo-100/90 tabular-nums truncate">
            تحلیل فعالیت‌های تفریحی و غیردرسی · {activeDateRange.label}
          </span>
        </div>
      </div>

      {/* Unified Compact Timeframe Selector Bar */}
      <ReportTimeframeBar
        filterMode={filterMode}
        onChangeFilterMode={setFilterMode}
        singleDate={singleDate}
        onChangeSingleDate={setSingleDate}
        weekOffset={weekOffset}
        onChangeWeekOffset={setWeekOffset}
        monthOffset={monthOffset}
        onChangeMonthOffset={setMonthOffset}
        customStart={customStart}
        customEnd={customEnd}
        onChangeCustomStart={setCustomStart}
        onChangeCustomEnd={setCustomEnd}
        activeRangeHint={activeDateRange.label}
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-20 mp-card rounded-2xl p-4 martia-skeleton-shimmer"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4 min-w-0">
          {/* 4 Preserved Statistical Cards (Zero Unnecessary Shadows) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch">
            {/* Card 1: مجموع زمان سرگرمی در بازه */}
            <div className="h-full rounded-2xl border border-amber-200/80 dark:border-amber-900/50 bg-gradient-to-br from-amber-50/85 via-white to-amber-50/40 dark:from-amber-950/35 dark:via-slate-900 dark:to-amber-950/20 px-3.5 py-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums truncate">
                  <span>مجموع زمان سرگرمی در بازه: </span>
                  <span className="text-amber-700 dark:text-amber-300">
                    {formatDurationPrimePersian(periodOverview.totalRestrictedActualMinutes)}
                  </span>
                </div>
                <Gamepad2 className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums truncate">
                میانگین روزانه:{' '}
                <strong className="text-amber-700 dark:text-amber-300">
                  {formatDurationPrimePersian(periodOverview.avgDailyRestrictedActualMinutes)}
                </strong>
              </div>
            </div>

            {/* Card 2: مجموع سقف مجاز پیش‌بینی‌شده */}
            <div className="h-full rounded-2xl border border-sky-200/80 dark:border-sky-900/50 bg-gradient-to-br from-sky-50/85 via-white to-sky-50/40 dark:from-sky-950/35 dark:via-slate-900 dark:to-sky-950/20 px-3.5 py-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums truncate">
                  <span>مجموع سقف مجاز پیش‌بینی‌شده: </span>
                  <span className="text-sky-700 dark:text-sky-300">
                    {formatDurationPrimePersian(periodOverview.totalRestrictedAllowedMinutes)}
                  </span>
                </div>
                <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 truncate">
                بر اساس برنامه‌ریزی فعالیت‌های تفریحی
              </div>
            </div>

            {/* Card 3: مجموع تخطی از سقف مجاز */}
            <div className="h-full rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-gradient-to-br from-rose-50/85 via-white to-rose-50/40 dark:from-rose-950/35 dark:via-slate-900 dark:to-rose-950/20 px-3.5 py-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums truncate">
                  <span>مجموع تخطی از سقف مجاز: </span>
                  <span className="text-rose-700 dark:text-rose-300">
                    {formatDurationPrimePersian(periodOverview.totalRestrictedOveruseMinutes)}
                  </span>
                </div>
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 truncate">
                زمان مصرفی فراتر از سقف تعیین‌شده
              </div>
            </div>

            {/* Card 4: شاخص کنترل سرگرمی‌ها (C) */}
            <div className="h-full rounded-2xl border border-emerald-200/80 dark:border-emerald-900/50 bg-gradient-to-br from-emerald-50/85 via-white to-emerald-50/40 dark:from-emerald-950/35 dark:via-slate-900 dark:to-emerald-950/20 px-3.5 py-3 flex flex-col justify-between gap-1.5">
              <div className="flex items-center justify-between gap-2 min-w-0">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white tabular-nums truncate">
                  <span>شاخص کنترل سرگرمی‌ها (C): </span>
                  <span className="text-emerald-700 dark:text-emerald-300">
                    {periodOverview.averageRestrictedControlIndexC !== null
                      ? `${toPersianDigits(periodOverview.averageRestrictedControlIndexC)}٪`
                      : 'ثبت‌نشده'}
                  </span>
                </div>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              </div>
              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 truncate">
                میانگین پایبندی به سقف مجاز تفریحات
              </div>
            </div>
          </div>

          {/* Preserved Comparison Bar Chart (Zero Shadows, Clean Container Fit) */}
          <div className="mp-card rounded-[22px] p-4 sm:p-5 space-y-3 min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              مقایسه سقف مجاز، مصرف واقعی و تخطی فعالیت‌های تفریحی در بازه انتخابی
            </h2>
            <div className="h-72 w-full min-w-0" dir="ltr">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 10, right: 10, left: -15, bottom: 15 }}
                  barGap={3}
                  barCategoryGap="24%"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="label" {...xAxisProps} />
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
                    dataKey="allowed"
                    name="سقف مجاز"
                    fill="#38bdf8"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    dataKey="actual"
                    name="مصرف واقعی"
                    fill="#f59e0b"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                  <Bar
                    dataKey="overuse"
                    name="تخطی از سقف"
                    fill="#f43f5e"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={30}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
