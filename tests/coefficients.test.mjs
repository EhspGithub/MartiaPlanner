import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  COEFFICIENT_METADATA_CATALOG as catalog,
  DEFAULT_ANALYTICS_COEFFICIENTS as defaults,
  getAnalyticsCoefficients, saveAnalyticsCoefficients as save, resetAllAnalyticsCoefficients,
  weightGroups, METRIC_DEFINITION_TO_TABLE_ROW_MAP as links,
} from '../src/utils/analyticsCoefficients.ts';
import * as engine from '../src/utils/analyticsEngine.ts';

test.afterEach(resetAllAnalyticsCoefficients);
test('every adjustable coefficient has a default, a rationale, a formula and reachable guide links', () => {
  const read = name => readFileSync(new URL('../src/components/' + name + '.tsx', import.meta.url), 'utf8');
  const guide = read('MetricsDefinitionsView');
  const table = read('ComprehensiveMetricsTable');
  assert.equal(catalog.length, 42);
  assert.deepEqual(catalog.map(m => m.key).sort(), Object.keys(defaults).sort());
  for (const item of catalog) {
    assert.equal(item.defaultValue, defaults[item.key]);
    assert.ok(item.rationaleFa && item.usedInFormulas.length && item.impactExplanationFa && item.relatedDefinitionIds.length, item.key);
    for (const {id} of item.relatedDefinitionIds) assert.ok(guide.includes("id: '" + id + "'"), id);
  }
  for (const [id,row] of Object.entries(links)) {
    assert.ok(guide.includes("id: '" + id + "'"), id);
    assert.ok(table.includes("id: '" + row + "'"), row);
  }
});

test('invalid weight, penalty and alert combinations are rejected atomically', () => {
  for (const change of [
    ...weightGroups.filter(group => !group.includes('educationalCompositeWeightPct')).map(keys => Object.fromEntries(keys.map(key => [key,0]))),
    {globalBasePenaltyMinXp:5, globalBasePenaltyMaxXp:2},
    {subjectBasePenaltyMinXp:3, subjectBasePenaltyMaxXp:1},
    {subjectAttentionDaysThreshold:12}, {xpPartialActivity:6}
  ]) {
    assert.throws(() => save(change), RangeError);
    assert.deepEqual(getAnalyticsCoefficients(), defaults);
  }
});

test('real scores use active weights and exclude missing components', () => {
  save({studyTimeWeightPct:60, learningQualityWeightPct:20, educationalCompositeWeightPct:60, restrictedControlWeightPct:40});
  const e = engine.calculateEducationalCompositeScoreE(100,null,40,true);
  assert.equal(e,85);
  assert.equal(engine.calculateFinalDailyScoreS(e,50),71);
  assert.equal(engine.calculateFinalDailyScoreS(e,null),85);
  assert.equal(engine.calculateFinalDailyScoreS(null,80),null);
});

test('rescaling weights below one preserves subject depth, daily ledger and weekly velocity', () => {
  const todayIso = '2026-12-13';
  const allTimePlans = Array.from({length:7}, (_,i)=>({
    id:String(i), plan_date:'2026-12-'+String(i+7).padStart(2,'0'), subject_id:'s',
    is_study:1, predicted_minutes:60, status:'completed',
    performance:{actual_minutes:60, exercises_count:i, learning_quality:8}
  }));
  const original = structuredClone(allTimePlans);
  function results() {
    const ledger = engine.evaluateGlobalXpLedger(allTimePlans,todayIso);
    const levelProgress = engine.calculateUserLevelProgress(ledger.netTotalXp,allTimePlans,todayIso);
    const subject = engine.calculateSubjectProgression({allTimePlans,todayIso,subjectId:'s',subjectName:'علوم'});
    const speed = engine.analyzeXpVelocityAndProgress({allTimePlans,todayIso,levelProgress});
    return [subject.effectivenessMultiplier,subject.subjectXp,ledger.totalActiveEducationalDays,speed.dailyRate7dEffective];
  }
  const before = results();
  save(Object.fromEntries(weightGroups.slice(2).flat().map(key=>[key,defaults[key]/200])));
  assert.deepEqual(results(),before);
  assert.deepEqual(allTimePlans,original);
});
