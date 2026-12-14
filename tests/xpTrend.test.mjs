import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateGlobalXpLedger } from '../src/utils/analyticsEngine.ts';
import { buildTrend, earnedInRange } from '../src/utils/xpTrend.ts';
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