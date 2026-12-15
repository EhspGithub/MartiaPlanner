import test from 'node:test';
import assert from 'node:assert/strict';
import { decide, closed, history, unresolved } from '../src/utils/planDecision.ts';
import { studyAdvice, answer } from '../src/utils/studyAdvice.ts';
import { localSQLiteFallback as local } from '../src/services/localSqliteFallback.ts';
import { calculateXpFromPlans } from '../src/utils/analyticsEngine.ts';
const d = '2026-05-10',
  tomorrow = '2026-05-11';
const task = (id, done = false) => ({
  id,
  plan_date: d,
  subject_id: 'math',
  priority_code: id,
  is_study: 1,
  initial_predicted_minutes: 50,
  predicted_minutes: 50,
  target_exercises: 25,
  status: done ? 'completed' : 'pending',
  performance: done ? { actual_minutes: 45, exercises_count: 18, learning_quality: '8' } : null,
  custom_sort_order: 1,
});
const move = { kind: 'move', from: d, to: tomorrow, reason: 'کمبود وقت' };
test('identical completion counts can represent different priority patterns', () => {
  const a = [task('A1', true), task('B1', true), task('C1', true)];
  const b = [...a, task('A2'), task('B2')];
  const adv = studyAdvice(b, d, d, tomorrow, '', [{ plan_date: d, budget_minutes: 200 }]);
  assert.deepEqual(
    adv.groups.map((g) => g.percent),
    [50, 50, 100],
  );
  assert.equal(adv.gaps, 1);
  assert.match(adv.load, /۱ روز/);
  assert.equal(studyAdvice(b, d, d, d).gaps, 0);
  assert.deepEqual(
    studyAdvice(a, d, d, tomorrow).groups.map((g) => g.percent),
    [100, 100, 100],
  );
  assert.equal(studyAdvice(b, d, d, d, 'science').n, 0);
  assert.equal(studyAdvice(b, tomorrow, tomorrow, tomorrow).n, 0);
  assert.equal(answer(adv, 'وضعیت اولویت‌ها؟'), adv.priority + ' ' + adv.next);
  assert.equal(calculateXpFromPlans([a[0]]).totalXp, 11.1);
});
test('a decision retains its original day, rejects repeats and never moves performance', () => {
  const p = task('A1');
  for (const to of [d, '2026-02-30', undefined, '2024-01-01'])
    assert.throws(() => decide(p, { ...move, to }, d, 2));
  assert.throws(() => decide(task('A1', true), move, d, 2));
  assert.throws(() => decide(p, { ...move, reason: '' }, d, 2));
  const moved = { ...p, ...decide(p, move, d, 2) };
  assert.throws(() => decide(moved, move, d, 2));
  assert.equal(history(moved)[0].from_date, d);
  assert.equal(unresolved(moved), true);
  const adv = studyAdvice([moved], d, d, tomorrow);
  assert.match(adv.causes, /کمبود وقت/);
  assert.equal(adv.groups[0].total, 0);
});
test('illness and cancelled plans stay in history but do not become priority failures or rewards', () => {
  for (const kind of ['cancel', 'skip']) {
    const p = task('A1');
    Object.assign(
      p,
      decide(p, { kind, from: d, reason: kind === 'skip' ? 'بیماری' : 'تغییر برنامه' }, d, 1),
    );
    assert.equal(unresolved(p), false);
    assert.equal(closed(p).kind, kind);
    assert.throws(() => decide(p, move, d, 2));
    const a = studyAdvice([p, task('C1', true)], d, d, tomorrow);
    assert.equal(a.gaps, 0);
    assert.equal(a.excluded, 1);
    assert.equal(calculateXpFromPlans([p]).totalXp, 0);
  }
});
test('offline move and restore keep one row and both decisions', (t) => {
  const old = globalThis.window;
  t.after(() => {
    globalThis.window = old;
  });
  const map = new Map();
  globalThis.window = {
    localStorage: {
      get length() {
        return map.size;
      },
      key: (i) => [...map.keys()][i],
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, v),
      removeItem: (k) => map.delete(k),
    },
  };
  const { performance, ...raw } = task('A1');
  local.importBackup({ app: 'MartiaPlanner', subjects: [], daily_plans: [raw], performance_logs: [] });
  local.resolvePlan('A1', move);
  assert.throws(() => local.resolvePlan('A1', move));
  local.resolvePlan('A1', { kind: 'skip', from: tomorrow, reason: 'بیماری' });
  const saved = local.exportBackup();
  local.importBackup(saved);
  const roundtrip = local.exportBackup();
  assert.equal(roundtrip.daily_plans.length, 1);
  assert.equal(roundtrip.performance_logs.length, 0);
  assert.equal(history(roundtrip.daily_plans[0]).length, 2);
  assert.equal(roundtrip.plan_history_audit.length, 1);
});
