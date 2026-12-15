import type { DailyPlanItem } from '../types.ts';
import type { DailyPerformanceEvaluation } from './analyticsEngine.ts';
import { closed } from './planDecision.ts';
import { uniquePlans } from './studyRecords.ts';

export const ACTIVITY_CHART_COLORS = {
  study: '#059669',
  plannedRemaining: '#7c3aed',
  entertainment: '#fb7185',
  rest: '#38bdf8',
  unused: '#94a3b8',
} as const;

export interface CapacityChartSlice {
  id: 'actual_study' | 'entertainment' | 'rest' | 'planned_remaining' | 'unused';
  label: string;
  minutes: number;
  ringMinutes: number;
  pctOfCapacity: number;
  color: string;
}

export interface DailyCapacityChartBreakdown {
  budgetMinutes: number;
  totalPlannedMinutes: number;
  actualStudyMinutes: number;
  entertainmentMinutes: number;
  restMinutes: number;
  /** Non-overlapping planned time not yet logged as actual time (zero double-counting) */
  remainingPlannedMinutes: number;
  unusedCapacityMinutes: number;
  /** Positive when total planned exceeds registered capacity */
  overPlannedMinutes: number;
  /** Positive when total committed (actual + remaining planned) exceeds capacity */
  overCommittedMinutes: number;
  /** Value driving the outer ring (over-planning or over-commitment) */
  outerRingOverMinutes: number;
  outerRingPctOfCapacity: number;
  usedCapacityPct: number;
  slices: CapacityChartSlice[];
}

/**
 * Computes a strictly non-overlapping breakdown of a day's registered capacity
 * so actual study, entertainment, rest, remaining planned, and unused capacity
 * are NEVER double-counted, and any over-planning above capacity is surfaced
 * cleanly for the second outer ring.
 */
export function computeDailyCapacityChartBreakdown(
  dayEval: Pick<
    DailyPerformanceEvaluation,
    | 'budgetMinutes'
    | 'totalPlannedAllMinutes'
    | 'actualStudyMinutes'
    | 'restrictedActualMinutes'
    | 'essentialActualMinutes'
  >,
  plans: DailyPlanItem[]
): DailyCapacityChartBreakdown | null {
  const budgetMinutes = Math.max(0, Math.round(Number(dayEval.budgetMinutes || 0)));
  if (budgetMinutes <= 0) return null;

  const activePlans = uniquePlans(plans).filter((p) => !closed(p));

  // Remaining planned minutes per activity = max(0, planned - actual) so logged actual
  // minutes are never counted a second time under "planned".
  let remainingPlannedMinutes = 0;
  for (const p of activePlans) {
    const planned = Math.max(0, Math.round(Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0)));
    const actual = Math.max(0, Math.round(Number(p.performance?.actual_minutes ?? 0)));
    if (planned > actual) {
      remainingPlannedMinutes += planned - actual;
    }
  }

  const actualStudyMinutes = Math.max(0, Math.round(Number(dayEval.actualStudyMinutes || 0)));
  const entertainmentMinutes = Math.max(0, Math.round(Number(dayEval.restrictedActualMinutes || 0)));
  const restMinutes = Math.max(0, Math.round(Number(dayEval.essentialActualMinutes || 0)));
  const totalPlannedMinutes = Math.max(0, Math.round(Number(dayEval.totalPlannedAllMinutes || 0)));

  const totalCommitted =
    actualStudyMinutes + entertainmentMinutes + restMinutes + remainingPlannedMinutes;
  const unusedCapacityMinutes = Math.max(0, budgetMinutes - totalCommitted);
  const overPlannedMinutes = Math.max(0, totalPlannedMinutes - budgetMinutes);
  const overCommittedMinutes = Math.max(0, totalCommitted - budgetMinutes);
  const outerRingOverMinutes = Math.max(overPlannedMinutes, overCommittedMinutes);

  // Allocate inner ring strictly up to budgetMinutes (Sum of ringMinutes === budgetMinutes)
  let capLeft = budgetMinutes;
  const take = (mins: number): number => {
    const alloc = Math.min(capLeft, Math.max(0, mins));
    capLeft -= alloc;
    return alloc;
  };

  const studyRing = take(actualStudyMinutes);
  const entRing = take(entertainmentMinutes);
  const restRing = take(restMinutes);
  const planRing = take(remainingPlannedMinutes);
  const unusedRing = capLeft;

  const pct = (m: number) => Math.round((m / budgetMinutes) * 100);

  const slices: CapacityChartSlice[] = [
    {
      id: 'actual_study',
      label: 'مطالعه واقعی',
      minutes: actualStudyMinutes,
      ringMinutes: studyRing,
      pctOfCapacity: pct(actualStudyMinutes),
      color: ACTIVITY_CHART_COLORS.study, // سبز — مطالعه
    },
    {
      id: 'planned_remaining',
      label: 'باقی‌مانده برنامه',
      minutes: remainingPlannedMinutes,
      ringMinutes: planRing,
      pctOfCapacity: pct(remainingPlannedMinutes),
      color: ACTIVITY_CHART_COLORS.plannedRemaining, // بنفش — باقی‌مانده برنامه‌ریزی‌شده
    },
    {
      id: 'entertainment',
      label: 'سرگرمی',
      minutes: entertainmentMinutes,
      ringMinutes: entRing,
      pctOfCapacity: pct(entertainmentMinutes),
      color: ACTIVITY_CHART_COLORS.entertainment, // قرمز — سرگرمی
    },
    {
      id: 'rest',
      label: 'استراحت و ضروری',
      minutes: restMinutes,
      ringMinutes: restRing,
      pctOfCapacity: pct(restMinutes),
      color: ACTIVITY_CHART_COLORS.rest, // آبی کم‌رنگ — استراحت و ضروری
    },
    {
      id: 'unused',
      label: 'ظرفیت استفاده‌نشده',
      minutes: unusedCapacityMinutes,
      ringMinutes: unusedRing,
      pctOfCapacity: pct(unusedCapacityMinutes),
      color: ACTIVITY_CHART_COLORS.unused, // خاکستری — ظرفیت استفاده‌نشده
    },
  ];

  const usedCapacityPct = Math.min(100, Math.round(((budgetMinutes - unusedCapacityMinutes) / budgetMinutes) * 100));
  const outerRingPctOfCapacity =
    outerRingOverMinutes > 0 ? Math.round((outerRingOverMinutes / budgetMinutes) * 100) : 0;

  return {
    budgetMinutes,
    totalPlannedMinutes,
    actualStudyMinutes,
    entertainmentMinutes,
    restMinutes,
    remainingPlannedMinutes,
    unusedCapacityMinutes,
    overPlannedMinutes,
    overCommittedMinutes,
    outerRingOverMinutes,
    outerRingPctOfCapacity,
    usedCapacityPct,
    slices,
  };
}
