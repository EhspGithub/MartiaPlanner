import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateGlobalXpLedger,
  calculateRestrictedOverusePenaltyXp,
  summarizeRewards,
} from '../src/utils/analyticsEngine.ts';
import {
  saveAnalyticsCoefficients,
  resetAllAnalyticsCoefficients,
} from '../src/utils/analyticsCoefficients.ts';

function studyPlan(dateIso, id = 'study-1') {
  return {
    id,
    plan_date: dateIso,
    category_id: 'cat-study',
    category_title_snapshot: 'درس',
    is_study: 1,
    activity_group_snapshot: 'educational',
    subject_id: 'subj-math',
    subject_name_snapshot: 'ریاضی',
    unit_id: 'subj-math-u1',
    unit_title_snapshot: 'فصل اول',
    study_type_id: 'st-homework',
    study_type_title_snapshot: 'تکلیف',
    priority_code: 'A1',
    initial_predicted_minutes: 100,
    predicted_minutes: 100,
    target_exercises: 10,
    reminder_time: null,
    description: '',
    status: 'completed',
    custom_sort_order: 1,
    created_at: `${dateIso}T08:00:00.000Z`,
    updated_at: `${dateIso}T08:00:00.000Z`,
    performance: {
      id: `perf-${id}`,
      plan_id: id,
      actual_minutes: 100,
      exercises_count: 10,
      learning_quality: '8',
      completion_status: 'completed',
      notes: '',
      logged_at: `${dateIso}T12:00:00.000Z`,
      updated_at: `${dateIso}T12:00:00.000Z`,
    },
  };
}

function gamePlan(dateIso, allowedMins, actualMins, id = 'game-1') {
  return {
    id,
    plan_date: dateIso,
    category_id: 'cat-game',
    category_title_snapshot: 'بازی',
    is_study: 0,
    activity_group_snapshot: 'restricted',
    subject_id: null,
    subject_name_snapshot: null,
    unit_id: null,
    unit_title_snapshot: null,
    study_type_id: null,
    study_type_title_snapshot: null,
    priority_code: 'C1',
    initial_predicted_minutes: allowedMins,
    predicted_minutes: allowedMins,
    target_exercises: null,
    reminder_time: null,
    description: '',
    status: 'completed',
    custom_sort_order: 2,
    created_at: `${dateIso}T13:00:00.000Z`,
    updated_at: `${dateIso}T13:00:00.000Z`,
    performance: {
      id: `perf-${id}`,
      plan_id: id,
      actual_minutes: actualMins,
      exercises_count: null,
      learning_quality: null,
      completion_status: 'completed',
      notes: '',
      logged_at: `${dateIso}T18:00:00.000Z`,
      updated_at: `${dateIso}T18:00:00.000Z`,
    },
  };
}

test('entertainment overuse within grace threshold (<= 15m) deducts zero coins', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const dateIso = '2026-12-10';
  const plans = [studyPlan(dateIso), gamePlan(dateIso, 120, 135)];

  const pen = calculateRestrictedOverusePenaltyXp(plans);
  assert.equal(pen.overuseMinutes, 15);
  assert.equal(pen.billableMinutes, 0);
  assert.equal(pen.rawPenaltyXp, 0);

  const ledger = evaluateGlobalXpLedger(plans, dateIso);
  assert.equal(ledger.totalPenaltyXp, 0);
  assert.equal(ledger.netTotalXp, ledger.grossTotalXp);
  assert.equal(ledger.historyEvents.filter((e) => e.eventBadgeFa === 'جریمه سرگرمی').length, 0);
});

test('entertainment overuse (4h actual vs 2h allowed) deducts mild proportional coins and logs transparent event', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const dateIso = '2026-12-10';
  const plans = [studyPlan(dateIso), gamePlan(dateIso, 120, 240)];

  // Overuse = 120m, grace = 15m -> billable = 105m -> (105 / 30) * 1.0 = 3.5 XP
  const pen = calculateRestrictedOverusePenaltyXp(plans);
  assert.equal(pen.overuseMinutes, 120);
  assert.equal(pen.billableMinutes, 105);
  assert.equal(pen.rawPenaltyXp, 3.5);
  assert.equal(pen.hitCap, false);

  const ledger = evaluateGlobalXpLedger(plans, dateIso);
  assert.equal(ledger.totalPenaltyXp, 3.5);
  assert.equal(ledger.netTotalXp, Math.round((ledger.grossTotalXp - 3.5) * 100) / 100);

  const entEvent = ledger.historyEvents.find((e) => e.id === `ev-ent-pen-${dateIso}`);
  assert.ok(entEvent);
  assert.equal(entEvent.eventBadgeFa, 'جریمه سرگرمی');
  assert.equal(entEvent.xpDelta, -3.5);

  const range = summarizeRewards(ledger, dateIso, dateIso);
  assert.equal(range.penalty, 3.5);
  assert.equal(range.net, Math.round((range.totalXp - 3.5) * 100) / 100);
});

test('heavy entertainment overuse respects daily cap and configurable zero-disable setting', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const dateIso = '2026-12-10';
  // 1h allowed, 6h actual -> 300m overuse -> 285m billable -> uncapped 9.5 XP -> capped at 5 XP
  const plans = [studyPlan(dateIso), gamePlan(dateIso, 60, 360)];

  const pen = calculateRestrictedOverusePenaltyXp(plans);
  assert.equal(pen.rawPenaltyXp, 5);
  assert.equal(pen.hitCap, true);

  const ledgerCapped = evaluateGlobalXpLedger(plans, dateIso);
  assert.equal(ledgerCapped.totalPenaltyXp, 5);
  assert.equal(ledgerCapped.netTotalXp, Math.round((ledgerCapped.grossTotalXp - 5) * 100) / 100);

  // Disabling via coefficients (rate = 0) completely turns off entertainment coin deduction
  saveAnalyticsCoefficients({ restrictedOverusePenaltyPer30Min: 0 });
  const ledgerDisabled = evaluateGlobalXpLedger(plans, dateIso);
  assert.equal(ledgerDisabled.totalPenaltyXp, 0);
  assert.equal(ledgerDisabled.netTotalXp, ledgerDisabled.grossTotalXp);
});

test('entertainment overuse penalty never drops coin balance below zero', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const dateIso = '2026-12-10';
  // Only entertainment plan (0 gross XP) -> 0 deducted, balance stays 0
  const plans = [gamePlan(dateIso, 60, 240)];
  const ledger = evaluateGlobalXpLedger(plans, dateIso);
  assert.equal(ledger.netTotalXp, 0);
  assert.equal(ledger.totalPenaltyXp, 0);
});
