import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGlobalXpLedger, summarizeRewards, computeSafeDelta, evaluatePeriodPerformance } from '../src/utils/analyticsEngine.ts';
import { buildTrend, earnedInRange, reportTrend } from '../src/utils/xpTrend.ts';
import { formatDurationPrimePersian, getJalaliMonthRange, addDaysISO } from '../src/utils/jalali.ts';

const plan = date => ({id:date, plan_date:date, is_study:1, status:'completed', predicted_minutes:60,
  performance:{actual_minutes:60, learning_quality:'8', exercises_count:10}});
test('lifetime includes older XP, excludes future, no duplicate days',()=>{
  const today='2026-12-13', old='2025-02-10';
  const ledger=evaluateGlobalXpLedger([plan(old),plan(old),plan(today),plan('2027-01-01')],today);
  const earned=earnedInRange(ledger.historyEvents,today,today);
  assert.ok(earned>0);
  assert.equal(ledger.currentStageProgress.allTimeXp,earned*2);
  assert.equal(ledger.historyEvents.length,2);
});
test('Friday and Saturday split, partial weeks, signed net and zero days',()=>{
  const events=[{dateIso:'2026-12-11',xpDelta:1.1},{dateIso:'2026-12-12',xpDelta:2.2},{dateIso:'2026-12-13',xpDelta:-3}];
  const rows=buildTrend(events,[],'2026-12-11','2026-12-14','week');
  assert.deepEqual(rows.map(r=>[r.earned,r.net]),[[1.1,1.1],[2.2,-0.8]]);
  assert.equal(buildTrend(events,[],'2026-12-11','2026-12-14','day').at(-1).earned,0);
});
test('Jalali boundary and missing grades',()=>{
  const end=getJalaliMonthRange('2026-03-10').endIso;
  const rows=buildTrend([], [plan(end)],end,addDaysISO(end,1),'month');
  assert.equal(rows.length,2);
  assert.equal(rows[0].quality,8);
  assert.ok(rows[0].score>0);
  assert.equal(rows[1].score,null);
});
test('duration with padded minutes',()=>{
  assert.equal(formatDurationPrimePersian(185),'\u2066۳:۰۵′\u2069');
  assert.equal(formatDurationPrimePersian(5),'\u2066۰:۰۵′\u2069');
});
test('selected date rewards reconcile with the ledger and keep daily rounding', () => {
  const dates = ['2026-12-05','2026-12-06','2026-12-07'];
  const plans = dates.map(plan);
  plans[1].performance.actual_minutes = 17;
  plans[2].performance = null;
  plans[2].status = 'pending';
  const ledger = evaluateGlobalXpLedger([...plans,plans[0]],'2026-12-14');
  const past = summarizeRewards(ledger,dates[1],dates[1]);
  assert.equal(past.actualStudyMinutes,17);
  assert.equal(past.completedCount,1);
  assert.equal(past.penalty,0);
  const full = summarizeRewards(ledger,dates[0],dates[2]);
  assert.equal(full.completedCount,2);
  assert.equal(full.totalXp,earnedInRange(ledger.historyEvents, dates[0],dates[2]));
  assert.ok(full.penalty>0);
  assert.equal(full.net,ledger.netTotalXp);
  assert.equal(summarizeRewards(ledger,'2026-12-14','2026-12-14').totalXp,0);
  assert.equal(computeSafeDelta(0.23,0.24,2).absoluteChange,0.01);
});
test('monthly trend follows the report, including unrated days and original plan', () => {
  const dates=Array.from({length:30},(_,i)=>addDaysISO('2026-11-15',i));
  const plans=[plan(dates[2]),plan(dates[8])];
  plans[0].initial_predicted_minutes=75;
  const summary=evaluatePeriodPerformance({dateIsoList:dates,plans,budgetsMap:new Map()});
  const ledger=evaluateGlobalXpLedger(plans,dates.at(-1));
  const points=reportTrend(ledger.historyEvents,summary.dailyEvaluations);
  assert.deepEqual(points.map(p=>p.from),dates);
  assert.equal(points[0].quality,null);
  assert.equal(points[2].quality,8);
  assert.equal(points[2].expected,75);
  assert.equal(points[2].count,10);
  assert.equal(points.reduce((n,p)=>n+p.minutes,0),summary.totalStudyMinutes);
  assert.equal(points.reduce((n,p)=>n+p.earned,0),ledger.grossTotalXp);
});
