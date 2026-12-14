import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { newer, releaseChanges, checkUpdate } from '../src/services/appUpdate.ts';
import { parseLocalData, snapshotBeforeInstall } from '../src/utils/updateSafety.ts';

test('only stable numerically newer releases are eligible', () => {
  assert.equal(newer('2.0.0', '1.99.99'), true);
  assert.equal(newer('1.10.0', '1.9.9'), true);
  assert.equal(newer('1.9.0', '1.10.0'), false);
  assert.equal(newer('1.42.1', '1.42.1'), false);
  for (const tag of ['1.2.3-beta', 'v1.2.3', '1.2.3/other', '1.2', '1.02.3']) {
    assert.throws(() => newer(tag));
  }
  assert.deepEqual(releaseChanges('## [2.0.0]\n- change\n## [1.0.0]\n- old','2.0.0'), ['change']);
});

test('an unexpected asset URL or absent digest blocks the native update', async t => {
  const original = globalThis.window;
  t.after(() => { globalThis.window = original; });
  globalThis.window = {__TAURI_INTERNALS__: {invoke: async () => 'android'}};
  const demo = process.env.VITE_APP_EDITION === 'demo';
  const name = (demo ? 'MartiaPlanner-Demo' : 'MartiaPlanner') + '-Android-v99.0.0.apk';
  const asset = {name, state:'uploaded', digest:'sha256:'+'0'.repeat(64), browser_download_url:'https://example.org/'+name};
  t.mock.method(globalThis, 'fetch', async url => url.includes('raw.githubusercontent.com')
    ? new Response('## [99.0.0]\n- change')
    : Response.json({tag_name:'v99.0.0',draft:false,prerelease:false,assets:[asset]}));
  await assert.rejects(checkUpdate(), /release/);
  asset.browser_download_url = 'https://github.com/EhspGithub/MartiaPlanner'+(demo ? '-demo' : '')+'/releases/download/v99.0.0/'+name;
  assert.deepEqual((await checkUpdate()).changes, ['change']);
  delete asset.digest;
  await assert.rejects(checkUpdate(), /release/);
});

test('older local records survive validation and invalid snapshots block installation', async () => {
  const legacy = {version:1,categories:[],studyTypes:[],priorities:[],subjects:[],units:[],plans:[{id:'p'}],performances:[{plan_id:'p',actual_minutes:43}]};
  assert.deepEqual(parseLocalData(JSON.stringify(legacy)), legacy);
  for (const raw of ['{', '{}', 'null', JSON.stringify({...legacy,version:999})]) {
    assert.throws(() => parseLocalData(raw));
  }
  await assert.rejects(snapshotBeforeInstall(() => true), /unsaved/);
});

test('native SQLite upgrade preserves plans, subjects, performance history and goals', () => {
  const db = new DatabaseSync(':memory:');
  try {
    const source = readFileSync(new URL('../src-tauri/src/lib.rs', import.meta.url), 'utf8');
    const migrations = Array.from(source.matchAll(/sql:\s*"([\s\S]*?)",\s*kind:/g), m => m[1]);
    assert.ok(migrations.length >= 2);
    db.exec(migrations[0]);
    db.exec(`
      INSERT INTO activity_categories(id,title) VALUES ('c','درس');
      INSERT INTO subjects(id,name,created_at) VALUES ('s','ریاضی','now');
      INSERT INTO daily_plans(id,plan_date,category_id,category_title_snapshot,subject_id,priority_code,
        initial_predicted_minutes,predicted_minutes,created_at,updated_at)
        VALUES ('p','2026-02-02','c','درس','s','A',60,55,'now','now');
      INSERT INTO performance_logs(id,plan_id,actual_minutes,logged_at,updated_at)
        VALUES ('log','p',43,'now','now');
      INSERT INTO daily_study_goals(id,goal_date,title,created_at) VALUES ('g','2026-02-02','هدف','now');
    `);
    for (const sql of migrations.slice(1)) db.exec(sql);
    assert.equal(db.prepare('SELECT name FROM subjects').get().name,'ریاضی');
    assert.equal(db.prepare('SELECT predicted_minutes FROM daily_plans').get().predicted_minutes,55);
    assert.equal(db.prepare('SELECT actual_minutes FROM performance_logs').get().actual_minutes,43);
    assert.equal(db.prepare('SELECT title FROM daily_study_goals').get().title,'هدف');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
  } finally { db.close(); }
});
