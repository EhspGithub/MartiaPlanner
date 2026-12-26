import test from 'node:test';
import assert from 'node:assert/strict';
import {shiftSelection,timelineTicks,checkSlot,checkWindow,clock,durationTo,freeSlots,minute,progress,resolveStart,slotOn,windowFor} from '../src/utils/timeline.ts';
import {localSQLiteFallback as local} from '../src/services/localSqliteFallback.ts';
import {smartMergeBackupPayloads} from '../src/services/mergePayloads.ts';
import {evaluateGlobalXpLedger} from '../src/utils/analyticsEngine.ts';
import {getTodayISO,addDaysISO} from '../src/utils/jalali.ts';

const date=getTodayISO(),next=addDaysISO(date,1);
const day={plan_date:date,budget_minutes:420,window_start:900,input_unit:'hours'};
const plan={id:'one',plan_date:date,scheduled_start:540,predicted_minutes:90,priority_code:'A2',category_title_snapshot:'درس'};
test('HH:MM start, derived end, manual duration, exact start and midnight',()=>{
  assert.equal(clock(minute('09:00')+90),'10:30');
  assert.equal(durationTo(540,minute('10:45')),105);
  assert.equal(durationTo(1425,15),30);
  assert.equal(durationTo(1470,90),60);
  assert.equal(minute('00:00'),0);
  assert.equal(minute('24:01'),null);
  assert.deepEqual(windowFor({budget_minutes:420}),{start:0,end:1440});
  assert.deepEqual(windowFor(day),{start:900,end:1320});
  assert.equal(clock(windowFor({...day,budget_minutes:540}).end),'00:00');
});
test('touching allowed, collision in either direction, edit ignores itself',()=>{
  for(const [start,length] of [[600,60],[500,70],[540,90],[530,120]])assert.throws(()=>checkSlot(date,start,length,null,[plan]),/هم‌پوشانی/);
  for(const start of [480,630])checkSlot(date,start,60,null,[plan]);
  checkSlot(date,540,90,null,[plan],plan.id);
  checkSlot(date,null,60,day,[plan]);
  assert.throws(()=>checkSlot(date,1290,60,day,[]));
  assert.throws(()=>checkWindow(date,day,[plan]));
  assert.throws(()=>checkSlot(date,-1,60,null,[]));
});
test('overnight window owns the activity, next calendar date still conflicts',()=>{
  const budget={window_start:1320,budget_minutes:300};
  const start=resolveStart('00:30',windowFor(budget));
  assert.equal(start,1470);
  const night={...plan,scheduled_start:start};
  assert.deepEqual(slotOn(night,next),{start:30,end:120});
  assert.throws(()=>checkSlot(next,45,15,null,[night]));
  assert.throws(()=>checkSlot(date,start,90,budget,[{...plan,scheduled_start:60,plan_date:next}]));
  checkSlot(next,120,30,null,[night]);
  assert.throws(()=>checkWindow(date,{budget_minutes:null},[night]));
});
test('free space uses interval union, visual progress does not expand planned slot',()=>{
  assert.deepEqual(freeSlots(windowFor(day),[{start:890,end:920},{start:980,end:1000},{start:990,end:1100}]),
    [{start:920,end:980},{start:1100,end:1320}]);
  assert.deepEqual(progress(90,70),{done:70,remaining:20,extra:0});
  assert.deepEqual(progress(90,110),{done:90,remaining:0,extra:20});
});
test('offline storage: creation, transfer collision, update, XP, old backup and merge',t=>{
  const oldWindow = globalThis.window;
  t.after(() => {
    globalThis.window = oldWindow;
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
  const old=local.createPlan({plan_date:date,category_id:'cat-rest',predicted_minutes:10,priority_code:'A1'});
  const legacy=local.exportBackup();
  for(const p of legacy.daily_plans)delete p.scheduled_start;
  local.importBackup(legacy);
  local.saveTimeBudget(day);
  const make=(start,category_id,priority_code,plan_date=date)=>local.createPlan({plan_date,scheduled_start:start,category_id,priority_code,predicted_minutes:90,reminder_time:'08:30'});
  const study=make(900,'cat-study','A3'),phone=make(1080,'cat-phone','A2');
  assert.throws(()=>make(960,'cat-rest','A1'));
  assert.throws(()=>local.updatePlan(phone.id,{scheduled_start:950}));
  make(1090,'cat-rest','A1',next);
  assert.throws(()=>local.resolvePlan(phone.id,{kind:'move',from:date,to:next,reason:'تغییر برنامه'}));
  local.savePerformance(study.id,{actual_minutes:70,completion_status:'completed',learning_quality:8,exercises_count:10});
  const xp=()=>evaluateGlobalXpLedger(local.getPlansByDate(date),date).netTotalXp;
  const before=xp();
  const moved=local.updatePlan(study.id,{scheduled_start:960});
  assert.equal(moved.priority_code,'A3');
  assert.equal(moved.reminder_time,'08:30');
  assert.equal(moved.performance.actual_minutes,70);
  const snapshot=local.exportBackup();
  const {mergedPayload}=smartMergeBackupPayloads(snapshot,structuredClone(snapshot));
  local.importBackup(mergedPayload);
  assert.equal(local.getTimeBudget(date).window_start,900);
  const rows=local.getPlansByDate(date);
  assert.equal(rows.length,3);
  assert.equal(rows.find(p=>p.id===study.id).scheduled_start,960);
  assert.ok(rows.find(p=>p.id===old.id).scheduled_start==null);
  assert.equal(xp(),before);
});

test('scale starts at the exact window and keeps the final destination',()=>{
  const win={start:905,end:1025};
  assert.deepEqual(timelineTicks(win,20),[905,925,945,965,985,1005,1025]);
  assert.deepEqual(timelineTicks(win,30),[905,935,965,995,1025]);
  assert.deepEqual(timelineTicks(win,60),[905,965,1025]);
  assert.deepEqual(timelineTicks({start:1435,end:1476},20),[1435,1455,1476]);
});
test('selection moves intact, resizes independently and stays inside a free slot',()=>{
  const gap={start:1120,end:1200},initial={start:1140,end:1170};
  assert.deepEqual(shiftSelection(initial,'move',40,gap),{start:1170,end:1200});
  assert.deepEqual(shiftSelection(initial,'move',-50,gap),{start:1120,end:1150});
  assert.deepEqual(shiftSelection(initial,'end',15,gap),{start:1140,end:1185});
  assert.deepEqual(shiftSelection(initial,'start',50,gap),{start:1165,end:1170});
  assert.deepEqual(shiftSelection(initial,'end',-50,gap),{start:1140,end:1145});
  assert.deepEqual(shiftSelection(initial,'end',900,{start:0,end:2000}),{start:1140,end:1860});
});
