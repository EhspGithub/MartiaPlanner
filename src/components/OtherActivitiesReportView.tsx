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
import { BannerIllustration3D, StatCard } from './ui/DesignPrimitives.tsx';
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
      {/* Unified Compact Page Title Banner with 3D Gaming & Music Illustration */}
      <div className="mp-hero-violet relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-center justify-between gap-3 min-w-0">
          <div className="min-w-0 space-y-1">
            <h1 className="text-[17px] sm:text-xl font-black tracking-tight whitespace-nowrap truncate flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-amber-300 shrink-0" />
              <span>فعالیت غیردرسی</span>
            </h1>
            <p className="text-[11px] sm:text-xs font-semibold text-white/88 tabular-nums truncate">
              تحلیل فعالیت‌های تفریحی، استراحت و غیردرسی · {activeDateRange.label}
            </p>
          </div>
          <BannerIllustration3D primary="gaming" secondary="music" size="sm" />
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
          {/* 4 Soft Pastel 3D Statistical Cards (Zero Shadows) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3 items-stretch">
            <StatCard
              icon3d="gaming"
              tone="peach"
              layout="horizontal"
              label="زمان سرگرمی" help="recreation"
              value={formatDurationPrimePersian(periodOverview.totalRestrictedActualMinutes)}
              sublabel={`میانگین روزانه: ${formatDurationPrimePersian(periodOverview.avgDailyRestrictedActualMinutes)}`}
            />

            <StatCard
              icon3d="clock"
              tone="sky"
              layout="horizontal"
              label="زمان مجاز" help="allowance"
              value={formatDurationPrimePersian(periodOverview.totalRestrictedAllowedMinutes)}
              sublabel="طبق برنامهٔ سرگرمی‌ها"
            />

            <StatCard
              icon3d="priority"
              tone="rose"
              layout="horizontal"
              label="زمان اضافه" help="excess"
              value={formatDurationPrimePersian(periodOverview.totalRestrictedOveruseMinutes)}
              sublabel="بیشتر از زمان مجاز"
            />

            <StatCard
              icon3d="completed"
              tone="mint"
              layout="horizontal"
              label="کنترل سرگرمی (C)" help="periodControl"
              value={
                periodOverview.averageRestrictedControlIndexC !== null
                  ? `${toPersianDigits(periodOverview.averageRestrictedControlIndexC)}٪`
                  : 'ثبت‌نشده'
              }
              sublabel="میانگین امتیاز کنترل روزانه"
            />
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
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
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
