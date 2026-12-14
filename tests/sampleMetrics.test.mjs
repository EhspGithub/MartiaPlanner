import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateOneWeekSampleData,
  WEEKLY_SAMPLE_END_ISO as todayIso,
} from '../src/utils/sampleDataGenerator.ts';
import {
  saveAnalyticsCoefficients,
  resetAllAnalyticsCoefficients,
  getAnalyticsCoefficients,
} from '../src/utils/analyticsCoefficients.ts';
import * as engine from '../src/utils/analyticsEngine.ts';
import { metricGraph } from '../src/components/MetricMap.tsx';

test('sample week recalculates daily and period scores, rewards and subject progress with saved settings', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const data = generateOneWeekSampleData({ subjects: [], categories: [], studyTypes: [] });
  const plans = data.plans.map((p) => ({
    ...p,
    performance: data.performances.find((f) => f.plan_id === p.id) ?? null,
  }));
  const initial = structuredClone(plans);
  const dateIsoList = data.timeBudgets.map((b) => b.plan_date).sort();
  assert.equal(dateIsoList.length, 7);
  const budgetsMap = new Map(data.timeBudgets.map((b) => [b.plan_date, b]));
  const goalsMap = new Map(data.studyGoals.map((g) => [g.goal_date, g]));
  const round2 = (x) => Math.round(x * 100) / 100;
  function check() {
    const c = getAnalyticsCoefficients();
    const graph = metricGraph(c);
    for (const [, , edges] of Object.values(graph)) for (const key in edges) assert.ok(graph[key], key);
    assert.equal(graph.E[2].T, 'وزن ' + c.studyTimeWeightPct);
    const p = engine.evaluatePeriodPerformance({ plans, dateIsoList, budgetsMap, goalsMap });
    const ledger = engine.evaluateGlobalXpLedger(plans, todayIso);
    const scores = [];
    let gross = 0,
      num = 0,
      time = 0;
    for (const d of p.dailyEvaluations) {
      const day = plans.filter((x) => x.plan_date === d.dateIso);
      const study = day.filter((x) => x.is_study && x.performance);
      const mins = study.reduce((s, x) => s + x.performance.actual_minutes, 0);
      const ex = study.reduce((s, x) => s + x.performance.exercises_count, 0);
      const rated = study.filter(
        (x) => x.performance.actual_minutes > 0 && x.performance.learning_quality != null,
      );
      const n = rated.reduce(
        (s, x) => s + x.performance.actual_minutes * Number(x.performance.learning_quality),
        0,
      );
      const m = rated.reduce((s, x) => s + x.performance.actual_minutes, 0);
      num += n;
      time += m;
      assert.equal(d.learningQualityIndexL, m ? Math.round((n / m) * 10) : null);
      const ratio = (a, b) => (study.length && b ? Math.min(100, Math.round((a / b) * 100)) : null);
      const T = ratio(mins, d.targetStudyMinutes),
        Q = ratio(ex, d.targetExercisesCount);
      assert.equal(d.studyTimeIndexT, T);
      assert.equal(d.exercisesIndexQ, Q);
      const avg = (items) => {
        const valid = items.filter(([x, w]) => x != null && w > 0);
        return valid.length
          ? Math.round(valid.reduce((s, [x, w]) => s + x * w, 0) / valid.reduce((s, [, w]) => s + w, 0))
          : null;
      };
      const E = avg([
        [T, c.studyTimeWeightPct],
        [Q, c.exercisesWeightPct],
        [d.learningQualityIndexL, c.learningQualityWeightPct],
      ]);
      const C = avg(
        d.restrictedItems.map((r) => [
          r.actualMinutes ? Math.min(100, Math.round((r.allowedMinutes / r.actualMinutes) * 100)) : 100,
          Math.max(1, r.allowedMinutes || r.actualMinutes) * r.impactWeight,
        ]),
      );
      assert.equal(d.educationalCompositeE, E);
      assert.equal(d.restrictedControlIndexC, C);
      const DS =
        E == null
          ? null
          : avg([
              [E, c.educationalCompositeWeightPct],
              [C, c.restrictedControlWeightPct],
            ]);
      assert.equal(d.finalDailyScoreS, DS);
      if (DS != null) scores.push(DS);
      const r = ledger.dailyRewards.get(d.dateIso);
      const total = round2(
        [
          r.completedCount * c.xpCompletedActivity,
          r.partialCount * c.xpPartialActivity,
          mins / c.xpStudyMinutesDivisor,
          ex * c.xpExerciseUnit,
          r.qualityPointSum * c.xpQualityPointMultiplier,
        ]
          .map(round2)
          .reduce((a, b) => a + b),
      );
      assert.equal(r.totalXp, total);
      gross += total;
    }
    assert.equal(
      p.averageFinalScoreS,
      Math.round((scores.reduce((a, b) => a + b) / scores.length) * 10) / 10,
    );
    assert.equal(p.weightedLearningQuality0To10, Math.round((num / time) * 10) / 10);
    assert.equal(ledger.grossTotalXp, round2(gross));
    assert.equal(ledger.netTotalXp, round2(gross - ledger.totalPenaltyXp));
    const subject = engine.calculateSubjectProgression({
      subjectId: plans.find((x) => x.subject_id).subject_id,
      subjectName: 'ریاضی',
      allTimePlans: plans,
      todayIso,
    });
    return [scores, ledger.netTotalXp, subject.subjectXp];
  }
  const original = check();
  saveAnalyticsCoefficients({
    studyTimeWeightPct: 80,
    xpCompletedActivity: 10,
    xpStudyMinutesDivisor: 25,
    xpSubjectActiveDayBonus: 3,
  });
  const updated = check();
  original.forEach((x, i) => assert.notDeepEqual(x, updated[i]));
  resetAllAnalyticsCoefficients();
  assert.deepEqual(check(), original);
  assert.deepEqual(plans, initial);
});

test('rest days preserve the missed-day streak, effective work resets it and today is exempt', (t) => {
  t.after(resetAllAnalyticsCoefficients);
  const days = [1, 2, 4, 5, 6, 7].map((day) => ({
    id: String(day),
    plan_date: '2026-11-0' + day,
    is_study: 1,
    predicted_minutes: 60,
    status: [1, 5].includes(day) ? 'completed' : 'pending',
    performance: [1, 5].includes(day)
      ? { actual_minutes: 60, exercises_count: 10, learning_quality: 8 }
      : null,
  }));
  const ledger = engine.evaluateGlobalXpLedger(days, '2026-11-07');
  assert.deepEqual(
    ledger.dailyPenalties.map((p) => [p.dateIso, p.streakDay, p.multiplierR]),
    [
      ['2026-11-02', 1, 1],
      ['2026-11-04', 2, 1.5],
      ['2026-11-06', 1, 1],
    ],
  );
});
