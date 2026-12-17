import React, { useMemo, useState } from 'react';
import type { DailyPlanItem } from '../types.ts';
import type { DailyPerformanceEvaluation } from '../utils/analyticsEngine.ts';
import { computeDailyCapacityChartBreakdown } from '../utils/capacityChart.ts';
import { formatDurationPrimePersian, toPersianDigits } from '../utils/jalali.ts';
import { MetricHelp } from './ui/MetricHelp';

interface DailyCapacityDonutChartProps {
  dayEval: DailyPerformanceEvaluation;
  plans: DailyPlanItem[];
}

/**
 * Unified Dual-Ring Daily Capacity Donut Chart (Pure SVG — zero layout jitter)
 * - Inner primary ring = 100% of registered daily time capacity divided cleanly into:
 *   Actual Study (deep green), Remaining Planned (violet), Entertainment (red),
 *   Rest/Essential (blue), and Unused Capacity (gray) — ZERO double-counting.
 * - Outer secondary ring appears automatically whenever planned/committed time exceeds
 *   capacity, visualizing the exact over-planning ratio around the main ring.
 */
export const DailyCapacityDonutChart: React.FC<DailyCapacityDonutChartProps> = React.memo(
  ({ dayEval, plans }) => {
    const [hoveredSliceId, setHoveredSliceId] = useState<string | null>(null);

    const breakdown = useMemo(
      () => computeDailyCapacityChartBreakdown(dayEval, plans),
      [dayEval, plans]
    );

    if (!breakdown) return null;

    const hasOverRing = breakdown.outerRingOverMinutes > 0;
    const size = hasOverRing ? 196 : 172;
    const cx = size / 2;
    const cy = size / 2;
    const innerR = 64;
    const innerStroke = 18;
    const innerCirc = 2 * Math.PI * innerR;

    const outerR = 85;
    const outerStroke = 8;
    const outerCirc = 2 * Math.PI * outerR;
    const outerFillRatio = hasOverRing
      ? Math.min(1, breakdown.outerRingOverMinutes / breakdown.budgetMinutes)
      : 0;

    // Build SVG dash offsets in clockwise order starting at top (-90deg)
    let accumulatedLen = 0;
    const segments = breakdown.slices
      .filter((s) => s.ringMinutes > 0)
      .map((s) => {
        const segLen = (s.ringMinutes / breakdown.budgetMinutes) * innerCirc;
        const offset = -accumulatedLen;
        accumulatedLen += segLen;
        return { ...s, segLen, offset };
      });

    const activeSlice = hoveredSliceId
      ? breakdown.slices.find((s) => s.id === hoveredSliceId) || null
      : null;

    return (
      <div className="mp-card rounded-[22px] px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--mp-border)]">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-[var(--mp-ink-primary)]">
            <span>نمودار یکپارچه ظرفیت زمانی روز</span>
            <MetricHelp topic="capacityPlan" label="ظرفیت زمانی و تقسیم زمان" />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[var(--mp-ink-muted)] tabular-nums">
            <span>
              کل ظرفیت:{' '}
              <strong className="text-[var(--mp-ink-primary)]">
                {formatDurationPrimePersian(breakdown.budgetMinutes)}
              </strong>
            </span>
            <span>·</span>
            <span>
              کل برنامه‌ریزی‌شده:{' '}
              <strong className="text-[var(--mp-brand-600)] dark:text-violet-300">
                {formatDurationPrimePersian(breakdown.totalPlannedMinutes)}
              </strong>
            </span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          {/* Circular Dual-Ring SVG Chart */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center">
            <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
              <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                role="img"
                aria-label={`نمودار ظرفیت زمانی روز: کل ظرفیت ${formatDurationPrimePersian(breakdown.budgetMinutes)}`}
              >
                {/* Outer Ring Track + Over-planning Arc (only rendered when over-planned) */}
                {hasOverRing && (
                  <g transform={`rotate(-90 ${cx} ${cy})`}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={outerR}
                      fill="none"
                      stroke="rgba(249, 115, 22, 0.16)"
                      strokeWidth={outerStroke}
                    />
                    <circle
                      cx={cx}
                      cy={cy}
                      r={outerR}
                      fill="none"
                      stroke="#f97316"
                      strokeWidth={outerStroke}
                      strokeLinecap="round"
                      strokeDasharray={`${Math.max(6, outerFillRatio * outerCirc)} ${outerCirc}`}
                    />
                  </g>
                )}

                {/* Inner Primary Capacity Ring */}
                <g transform={`rotate(-90 ${cx} ${cy})`}>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={innerR}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.22)"
                    strokeWidth={innerStroke}
                  />
                  {segments.map((seg) => (
                    <circle
                      key={seg.id}
                      cx={cx}
                      cy={cy}
                      r={innerR}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={hoveredSliceId === seg.id ? innerStroke + 3 : innerStroke}
                      strokeDasharray={`${seg.segLen} ${innerCirc}`}
                      strokeDashoffset={seg.offset}
                      className="cursor-pointer transition-[stroke-width] duration-150"
                      onMouseEnter={() => setHoveredSliceId(seg.id)}
                      onMouseLeave={() => setHoveredSliceId(null)}
                      onClick={() =>
                        setHoveredSliceId((cur) => (cur === seg.id ? null : seg.id))
                      }
                    />
                  ))}
                </g>
              </svg>

              {/* Center Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
                {activeSlice ? (
                  <>
                    <span className="text-[10.5px] font-bold text-[var(--mp-ink-muted)] leading-tight">
                      {activeSlice.label}
                    </span>
                    <span className="text-[15px] font-black text-[var(--mp-ink-primary)] tabular-nums leading-tight mt-0.5">
                      {formatDurationPrimePersian(activeSlice.minutes)}
                    </span>
                    <span className="text-[10.5px] font-extrabold tabular-nums" style={{ color: activeSlice.color }}>
                      {toPersianDigits(activeSlice.pctOfCapacity)}٪ ظرفیت
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10.5px] font-bold text-[var(--mp-ink-muted)]">
                      ظرفیت روز
                    </span>
                    <span className="text-[17px] font-black text-[var(--mp-ink-primary)] tabular-nums leading-tight">
                      {formatDurationPrimePersian(breakdown.budgetMinutes)}
                    </span>
                    <span className="text-[10.5px] font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {toPersianDigits(breakdown.usedCapacityPct)}٪ تخصیص
                    </span>
                  </>
                )}
              </div>
            </div>

            {hasOverRing && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-orange-500/12 border border-orange-400/40 px-3 py-1 text-[11px] font-extrabold text-orange-700 dark:text-orange-300 tabular-nums">
                <span className="w-2.5 h-2.5 rounded-full bg-[#f97316] shrink-0" />
                <span>
                  حلقه دوم · مازاد بر ظرفیت: +{formatDurationPrimePersian(breakdown.outerRingOverMinutes)} (
                  {toPersianDigits(breakdown.outerRingPctOfCapacity)}٪ ظرفیت)
                </span>
              </div>
            )}
          </div>

          {/* Crisp Non-Overlapping Breakdown Legend */}
          <div className="lg:col-span-7 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {breakdown.slices.map((slice) => {
                const isSelected = hoveredSliceId === slice.id;
                return (
                  <button
                    key={slice.id}
                    type="button"
                    onMouseEnter={() => setHoveredSliceId(slice.id)}
                    onMouseLeave={() => setHoveredSliceId(null)}
                    onClick={() =>
                      setHoveredSliceId((cur) => (cur === slice.id ? null : slice.id))
                    }
                    className={`rounded-2xl border px-3 py-2 text-right flex items-center justify-between gap-2 transition-colors duration-150 cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-[var(--mp-surface-soft)] border-[var(--mp-border-strong)]'
                        : 'bg-[var(--mp-surface)] border-[var(--mp-border)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: slice.color }}
                      />
                      <span className="text-[11.5px] font-bold text-[var(--mp-ink-primary)] truncate">
                        {slice.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs font-black text-[var(--mp-ink-primary)]">
                        {formatDurationPrimePersian(slice.minutes)}
                      </span>
                      <span className="text-[10.5px] font-bold text-[var(--mp-ink-muted)]">
                        ({toPersianDigits(slice.pctOfCapacity)}٪)
                      </span>
                    </div>
                  </button>
                );
              })}

              {hasOverRing && (
                <div className="rounded-2xl border border-orange-400/50 bg-orange-50/70 dark:bg-orange-950/30 px-3 py-2 text-right flex items-center justify-between gap-2 tabular-nums">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-3 h-3 rounded-full bg-[#f97316] shrink-0" />
                    <span className="text-[11.5px] font-extrabold text-orange-800 dark:text-orange-200 truncate">
                      مازاد بر ظرفیت با احتساب برنامهٔ باقی‌مانده
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-xs font-black text-orange-700 dark:text-orange-300">
                      +{formatDurationPrimePersian(breakdown.outerRingOverMinutes)}
                    </span>
                    <span className="text-[10.5px] font-bold text-orange-600/90 dark:text-orange-300/80">
                      ({toPersianDigits(breakdown.outerRingPctOfCapacity)}٪)
                    </span>
                  </div>
                </div>
              )}
            </div>

            <p className="text-[10.5px] font-semibold text-[var(--mp-ink-muted)] leading-relaxed">
              زمان‌های انجام‌شده (مطالعه، سرگرمی و استراحت) از زمان برنامه‌ریزی‌شده تفکیک شده‌اند تا هیچ دقیقه‌ای دوباره‌شماری نشود.
            </p>
          </div>
        </div>
      </div>
    );
  }
);

DailyCapacityDonutChart.displayName = 'DailyCapacityDonutChart';
