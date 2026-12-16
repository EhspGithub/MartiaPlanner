import test from 'node:test';
import assert from 'node:assert/strict';
import {eligible,newEvent} from '../cloud/parent-push/events.mjs';

const row=(n,recipients)=>({syncRevision:n,payloadJson:JSON.stringify({
  performance_logs:n===1?[]:[{id:'p',actual_minutes:n}],
  studentPerformanceIds:['p'],performanceRecipients:{p:recipients}
})});
test('notifications default off, opt-in applies to new logs only',()=>{
  assert.deepEqual(newEvent(row(1),row(2)),[]);
  assert.deepEqual(newEvent(row(1),row(2,[])),[]);
  assert.deepEqual(newEvent(row(1),row(2,['one'])),[{id:'p',recipients:['one']}]);
  assert.deepEqual(newEvent(row(2),row(3,['one'])),[]);
  assert.deepEqual(newEvent(row(1),{...row(2,['one']),isClosed:true}),[]);
});
test('only the selected active observer receives student events',()=>{
  const members=['student','parent','parent','counselor','manager'].map((role,i)=>({
    role,status:i===2?'disabled':'active',uid:String(i)
  }));
  assert.deepEqual(eligible(members,'0',['0','1','2','4']),['1']);
  assert.deepEqual(eligible(members,'0',['3']),['3']);
  assert.deepEqual(eligible(members,'1',['3']),[]);
  assert.deepEqual(eligible(members,'0',null),[]);
});
