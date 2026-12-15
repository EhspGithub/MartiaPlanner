import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTIVITY_CHART_COLORS, computeDailyCapacityChartBreakdown } from '../src/utils/capacityChart.ts';

function makePlan(overrides = {}) {
  return {
    id: overrides.id || 'p-1',
    plan_date: '2026-04-10',
    category_id: 'cat-study',
    category_title_snapshot: 'مطالعه',
    is_study: 1,
    subject_id: 's-1',
    subject_name_snapshot: 'ریاضی',
    unit_id: 'u-1',
    unit_title_snapshot: 'فصل ۱',
    study_type_id: 'st-1',
    study_type_title_snapshot: 'مطالعه',
    priority_code: 'A1',
    initial_predicted_minutes: 60,
    predicted_minutes: 60,
    target_exercises: 10,
    reminder_time: null,
    description: '',
    status: 'pending',
    custom_sort_order: 1,
    created_at: '2026-04-10T08:00:00.000Z',
    updated_at: '2026-04-10T08:00:00.000Z',
    performance: null,
    ...overrides,
  };
}

test('computeDailyCapacityChartBreakdown returns null when no positive budget is set', () => {
  const res = computeDailyCapacityChartBreakdown(
    {
      budgetMinutes: null,
      totalPlannedAllMinutes: 120,
      actualStudyMinutes: 60,
      restrictedActualMinutes: 0,
      essentialActualMinutes: 0,
    },
    []
  );
  assert.equal(res, null);

  const zeroRes = computeDailyCapacityChartBreakdown(
    {
      budgetMinutes: 0,
      totalPlannedAllMinutes: 120,
      actualStudyMinutes: 60,
      restrictedActualMinutes: 0,
      essentialActualMinutes: 0,
    },
    []
  );
  assert.equal(zeroRes, null);
});

test('computeDailyCapacityChartBreakdown prevents double-counting actual study and planned time', () => {
  const plans = [
    // Planned 90m, logged 60m actual -> only 30m remains planned
    makePlan({
      id: 'p-partial',
      initial_predicted_minutes: 90,
      predicted_minutes: 90,
      status: 'partial',
      performance: {
        id: 'perf-1',
        plan_id: 'p-partial',
        actual_minutes: 60,
        exercises_count: 10,
        learning_quality: '8',
        completion_status: 'partial',
        notes: '',
        recorded_at: '2026-04-10T12:00:00.000Z',
      },
    }),
    // Planned 60m, logged 75m actual -> 0m remains planned
    makePlan({
      id: 'p-over-done',
      initial_predicted_minutes: 60,
      predicted_minutes: 60,
      status: 'completed',
      performance: {
        id: 'perf-2',
        plan_id: 'p-over-done',
        actual_minutes: 75,
        exercises_count: 15,
        learning_quality: '9',
        completion_status: 'completed',
        notes: '',
        recorded_at: '2026-04-10T14:00:00.000Z',
      },
    }),
    // Pending 45m -> 45m remains planned
    makePlan({
      id: 'p-pending',
      initial_predicted_minutes: 45,
      predicted_minutes: 45,
      status: 'pending',
    }),
  ];

  const breakdown = computeDailyCapacityChartBreakdown(
    {
      budgetMinutes: 360,
      totalPlannedAllMinutes: 195,
      actualStudyMinutes: 135,
      restrictedActualMinutes: 30,
      essentialActualMinutes: 45,
    },
    plans
  );

  assert.ok(breakdown);
  assert.equal(breakdown.actualStudyMinutes, 135);
  assert.equal(breakdown.remainingPlannedMinutes, 75); // 30 + 0 + 45 (zero double counting!)
  assert.equal(breakdown.entertainmentMinutes, 30);
  assert.equal(breakdown.restMinutes, 45);
  // Total committed = 135 + 75 + 30 + 45 = 285 -> unused = 75
  assert.equal(breakdown.unusedCapacityMinutes, 75);
  assert.equal(breakdown.outerRingOverMinutes, 0);

  const ringSum = breakdown.slices.reduce((sum, s) => sum + s.ringMinutes, 0);
  assert.equal(ringSum, 360);
});

test('computeDailyCapacityChartBreakdown deduplicates duplicate plan ids and ignores cancelled plans', () => {
  const duplicatePlan = makePlan({ id: 'p-dup', initial_predicted_minutes: 60, predicted_minutes: 60 });
  const cancelledPlan = makePlan({
    id: 'p-cancel',
    initial_predicted_minutes: 120,
    predicted_minutes: 120,
    transfer_history_json: JSON.stringify([
      {
        from_date: '2026-04-10',
        transferred_at: '2026-04-10T18:00:00.000Z',
        kind: 'cancel',
        reason: 'تغییر برنامه',
      },
    ]),
  });

  const breakdown = computeDailyCapacityChartBreakdown(
    {
      budgetMinutes: 240,
      totalPlannedAllMinutes: 60,
      actualStudyMinutes: 0,
      restrictedActualMinutes: 0,
      essentialActualMinutes: 0,
    },
    [duplicatePlan, duplicatePlan, cancelledPlan]
  );

  assert.ok(breakdown);
  assert.equal(breakdown.remainingPlannedMinutes, 60);
  assert.equal(breakdown.unusedCapacityMinutes, 180);
  assert.equal(breakdown.outerRingOverMinutes, 0);
});

test('computeDailyCapacityChartBreakdown activates second outer ring when over-planned beyond capacity', () => {
  const plans = [
    makePlan({
      id: 'p-1',
      initial_predicted_minutes: 180,
      predicted_minutes: 180,
      status: 'completed',
      performance: {
        id: 'perf-1',
        plan_id: 'p-1',
        actual_minutes: 120,
        exercises_count: 20,
        learning_quality: '9',
        completion_status: 'completed',
        notes: '',
        recorded_at: '2026-04-10T11:00:00.000Z',
      },
    }),
    makePlan({
      id: 'p-2',
      initial_predicted_minutes: 150,
      predicted_minutes: 150,
      status: 'pending',
    }),
  ];

  // Budget = 240m, planned = 330m (+90m over capacity)
  const breakdown = computeDailyCapacityChartBreakdown(
    {
      budgetMinutes: 240,
      totalPlannedAllMinutes: 330,
      actualStudyMinutes: 120,
      restrictedActualMinutes: 30,
      essentialActualMinutes: 0,
    },
    plans
  );

  assert.ok(breakdown);
  assert.equal(breakdown.remainingPlannedMinutes, 210); // (180-120) + 150
  assert.equal(breakdown.unusedCapacityMinutes, 0);
  assert.equal(breakdown.overPlannedMinutes, 90);
  assert.equal(breakdown.overCommittedMinutes, 120); // 120 study + 30 ent + 210 rem = 360 vs 240
  assert.equal(breakdown.outerRingOverMinutes, 120);
  assert.equal(breakdown.outerRingPctOfCapacity, 50);

  // Inner ring MUST still sum strictly to budgetMinutes
  const ringSum = breakdown.slices.reduce((sum, s) => sum + s.ringMinutes, 0);
  assert.equal(ringSum, 240);

  // Unified activity category colors
  const colorById = Object.fromEntries(breakdown.slices.map((s) => [s.id, s.color]));
  assert.equal(colorById.actual_study, ACTIVITY_CHART_COLORS.study);
  assert.equal(colorById.planned_remaining, ACTIVITY_CHART_COLORS.plannedRemaining);
  assert.equal(colorById.entertainment, ACTIVITY_CHART_COLORS.entertainment);
  assert.equal(colorById.rest, ACTIVITY_CHART_COLORS.rest);
  assert.equal(colorById.unused, ACTIVITY_CHART_COLORS.unused);
});
