import type { DailyPerformanceEvaluation } from './analyticsEngine';
import type { DailyPlanItem } from '../types';
import { addDaysISO, getJalaliMonthRange, getPersianWeekdayIndex } from './jalali';
import { calculateEducationalCompositeScoreE, calculateExercisesIndexQ, calculateStudyTimeIndexT,
  calculateWeightedLearningQualityL, type XpLedgerHistoryEvent } from './analyticsEngine';
import { plannedMinutes } from './studyRecords';

export type Interval = 'day' | 'week' | 'month';
type Entry = Pick<XpLedgerHistoryEvent, 'dateIso' | 'xpDelta'>;
const cents = (n: number) => Math.round(n * 100);

export function earnedInRange(events: Entry[], start: string, end: string) {
  return events.reduce((sum, e) => e.dateIso >= start && e.dateIso <= end && e.xpDelta > 0
    ? sum + cents(e.xpDelta) : sum, 0) / 100;
}

export function buildTrend(events: Entry[], plans: DailyPlanItem[], start: string, end: string, interval: Interval) {
  function key(date: string) {
    if (interval === 'month') return getJalaliMonthRange(date).startIso;
    return interval === 'week' ? addDaysISO(date, -getPersianWeekdayIndex(date)) : date;
  }
  const buckets = new Map<string, {from:string; to:string; earned:number; net:number; rows: DailyPlanItem[]}>();
  for (let from = start; from <= end;) {
    const first = key(from);
    const last = interval === 'month' ? getJalaliMonthRange(from).endIso
      : interval === 'week' ? addDaysISO(first, 6) : from;
    const to = last < end ? last : end;
    buckets.set(first, { from, to, earned:0, net:0, rows:[] });
    from = addDaysISO(to, 1);
  }
  for (const { dateIso, xpDelta } of events) {
    if (dateIso < start || dateIso > end) continue;
    const b = buckets.get(key(dateIso))!;
    b.earned += Math.max(0, cents(xpDelta));
    b.net += cents(xpDelta);
  }
  for (const p of plans) {
    if (p.plan_date >= start && p.plan_date <= end) buckets.get(key(p.plan_date))!.rows.push(p);
  }
  return Array.from(buckets.values(), ({from, to, earned, net, rows}) => {
    let minutes = 0, count = 0, target = 0, expected = 0, logged = false;
    for (const p of rows) {
      expected += plannedMinutes(p);
      target += Math.max(0, Number(p.target_exercises || 0));
      if (!p.performance) continue;
      logged = true;
      minutes += Math.max(0, Number(p.performance.actual_minutes || 0));
      count += Math.max(0, Number(p.performance.exercises_count || 0));
    }
    const quality = calculateWeightedLearningQualityL(rows);
    const score = calculateEducationalCompositeScoreE(calculateStudyTimeIndexT(minutes, expected),
      calculateExercisesIndexQ(count, target), quality.scoreL0To100, logged);
    return {from, to, earned:earned/100, net:net/100, score, minutes, count, expected, target, quality:quality.weightedAverage0To10};
  });
}

/** Reuse report evaluations so the chart follows exactly the same dates, goals and scoring rules. */
export function reportTrend(events: Entry[], days: DailyPerformanceEvaluation[]) {
  const rows = days.map(d => ({
    from: d.dateIso, to: d.dateIso, earned: 0, net: 0,
    minutes: d.actualStudyMinutes, expected: d.predictedStudyMinutes,
    count: d.actualExercisesCount, target: d.targetExercisesCount,
    score: d.educationalCompositeE, quality: d.learningQuality0To10,
  }));
  const byDate = new Map(rows.map(row => [row.from, row]));
  for (const event of events) {
    const row = byDate.get(event.dateIso);
    if (!row) continue;
    row.net = cents(row.net + event.xpDelta) / 100;
    if (event.xpDelta > 0) row.earned = cents(row.earned + event.xpDelta) / 100;
  }
  return rows;
}

// Sum in hundredths so the figures reconcile with the ledger even for fractional XP.
export function trendTotals(points: readonly { earned: number; net: number }[]) {
  let earned = 0;
  let net = 0;
  for (const point of points) {
    earned += cents(point.earned);
    net += cents(point.net);
  }
  return { earned: earned / 100, deducted: (earned - net) / 100, net: net / 100 };
}

export function openingBalance(events: Entry[], start: string) {
  let total = 0;
  for (const e of events) if (e.dateIso < start) total += cents(e.xpDelta);
  return total / 100;
}
