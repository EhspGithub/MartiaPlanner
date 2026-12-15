import test from 'node:test';
import assert from 'node:assert/strict';
import { THEME_PRESETS, normalizeAppearancePreferences } from '../src/utils/appearancePreferences.ts';
import { buildTrend, openingBalance, trendTotals } from '../src/utils/xpTrend.ts';
import { localSQLiteFallback } from '../src/services/localSqliteFallback.ts';
import { smartMergeBackupPayloads } from '../src/services/mergePayloads.ts';
import { gatewayAccepted } from '../src/utils/smsResponse.ts';
import { LOCAL_DATA_KEY } from '../src/utils/updateSafety.ts';

test('calm is the fallback and an explicit legacy selection is preserved', () => {
  assert.equal(THEME_PRESETS[0].id, 'calm-mint');
  for (const x of [null, {}, {themePresetId:'unknown'}])
    assert.equal(normalizeAppearancePreferences(x).themePresetId, 'calm-mint');
  for (const {id} of THEME_PRESETS)
    assert.equal(normalizeAppearancePreferences({themePresetId:id}).themePresetId,id);
});

test('rewards, deductions and net use the same range across chart intervals', () => {
  const entries = [8.12,-3.02,2,-8,50].map((xpDelta,i) => ({xpDelta,dateIso:'2026-03-0'+(1+i)}));
  for (const interval of ['day','week','month']) {
    const points = buildTrend(entries,[],'2026-03-01','2026-03-04',interval);
    assert.deepEqual(trendTotals(points),{earned:10.12,deducted:11.02,net:-0.9});
  }
  assert.equal(openingBalance(entries,'2026-03-03'),5.1);
  assert.deepEqual(trendTotals([]),{earned:0,deducted:0,net:0});
});

test('a successful HTTP status alone cannot confirm SMS acceptance', () => {
  for (const [provider,yes,no] of [
    ['smsir',{status:1},{status:0}],
    ['kavenegar',{return:{status:200}},{return:{status:400}}],
    ['melipayamak',{RetStatus:1},{RetStatus:0}],
    ['farazsms',{status:'OK'},{status:'ERROR'}],
    ['custom',{success:true},{success:false}],
  ]) {
    assert.equal(gatewayAccepted(provider, JSON.stringify(yes)),true);
    assert.equal(gatewayAccepted(provider, JSON.stringify(no)),false);
    assert.equal(gatewayAccepted(provider, '<html>offline</html>'),false);
  }
});

const plan = {id:'p',plan_date:'2026-02-01',predicted_minutes:60};
const audit = {id:'a',plan_id:'p',previous_predicted_minutes:60,new_predicted_minutes:90,changed_at:'2026-02-01',reason:'test'};
const backup = {app:'MartiaPlanner',subjects:[],daily_plans:[plan],performance_logs:[{id:'log',plan_id:'p',actual_minutes:42}],
  plan_history_audit:[audit], daily_study_goals:[{goal_date:'2026-02-01',target_study_minutes:75}]};

test('cloud merge deduplicates audit records and skips deleted plans', () => {
  const remote = {...backup,plan_history_audit:[audit,{...audit,id:'b'},{...audit,id:'c',plan_id:'gone'}]};
  const {mergedPayload} = smartMergeBackupPayloads(backup,remote);
  assert.deepEqual(mergedPayload.plan_history_audit.map(r=>r.id).sort(),['a','b']);
});

test('local restore round-trips history and restores previous keys if quota is exceeded', t => {
  const data = new Map([['martia_daily_goal_celebrated_2026-01-01','1']]);
  let quota = false;
  const original = globalThis.window;
  t.after(()=>{globalThis.window=original});
  globalThis.window = { localStorage: {
    get length(){return data.size}, key:i=>Array.from(data.keys())[i],
    getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k),
    setItem(k,v){if(quota && k===LOCAL_DATA_KEY)throw Error('quota');data.set(k,v)},
  }};
  localSQLiteFallback.importBackup(backup);
  const exported = localSQLiteFallback.exportBackup();
  assert.deepEqual(exported.plan_history_audit,backup.plan_history_audit);
  assert.deepEqual(exported.performance_logs,backup.performance_logs);
  assert.equal(data.get('martia_daily_goal_celebrated_2026-01-01'),'1');
  const before = new Map(data);
  assert.throws(()=>localSQLiteFallback.importBackup({...backup,daily_plans:[]}));
  assert.throws(()=>localSQLiteFallback.importBackup({...backup,performance_logs:'bad'}));
  quota=true;
  assert.throws(()=>localSQLiteFallback.importBackup({...backup,performance_logs:[],daily_study_goals:[]}));
  assert.deepEqual(data,before);
  assert.deepEqual(localSQLiteFallback.exportBackup().performance_logs,backup.performance_logs);
});
