import test from 'node:test';
import assert from 'node:assert/strict';
import {dayBalance,decision,dueBefore,protectLog,checkMinutes,checkCapacity} from '../src/utils/dayBalance.ts';
import {evaluateDayPerformance,calculateRestrictedOverusePenaltyXp} from '../src/utils/analyticsEngine.ts';
import {getTodayISO} from '../src/utils/jalali.ts';
const date=getTodayISO();
function plan(id,n,actual,d={},study=false){
 return {id,plan_date:date,priority_code:'B1',category_id:study?'cat-study':'cat-'+id,
  activity_group_snapshot:study?'educational':'restricted',is_study:+study,
  initial_predicted_minutes:n,predicted_minutes:n,status:'completed',
  performance:{id:'p'+id,actual_minutes:actual,learning_quality:8,exercises_count:1,logged_at:id,balance_json:JSON.stringify(d)}};
}
const study=plan('s',120,90,{},true);
const evaluate=(plans,b=720)=>evaluateDayPerformance({dateIso:date,plans:[study,...plans],budgetConfig:{budget_minutes:b}});
test('daily total covers all cards, duplicated IDs and adjacent dates',()=>{
 const p=plan('phone',120,90),q=plan('tv',120,90);
 const a=evaluate([p,q,p,{...q,id:'other',plan_date:'2001-01-01'}]);
 const b=evaluate([plan('game',240,180)]);
 assert.equal(a.balance.actual,180);assert.equal(a.balance.limit,144);
 assert.equal(a.balance.unapproved,36);assert.equal(a.finalDailyScoreS,b.finalDailyScoreS);
 assert.equal(a.finalDailyScoreS,evaluate([]).finalDailyScoreS-3);
 assert.equal(evaluate([plan('game',240,110)]).finalDailyScoreS,evaluate([]).finalDailyScoreS);
});
test('permission covers only the selected record, not total capacity or other entries',()=>{
 const p=plan('game',180,180,{permission:true,capacity:720,restricted:true});
 const q=plan('phone',30,30,{permission:false});
 assert.equal(evaluate([p]).finalDailyScoreS,evaluate([]).finalDailyScoreS);
 assert.equal(evaluate([q,p]).balance.unapproved,30);
 assert.equal(evaluate([p,{...p,id:'z'}]).balance.permissions,2);
 assert.doesNotThrow(()=>checkMinutes(181,true,540));
 assert.throws(()=>checkMinutes(720,true,721));
 assert.throws(()=>checkMinutes(0,true,0));
 assert.throws(()=>protectLog(p,'remove'));
 assert.throws(()=>checkCapacity(date,720,null,[p]));
 assert.equal(calculateRestrictedOverusePenaltyXp([p,study]).rawPenaltyXp,0);
 assert.equal(calculateRestrictedOverusePenaltyXp([plan('s',1,100,{},true)]).rawPenaltyXp,0);
});
test('light days keep the same free budget and allow a larger share',()=>{
 const p=plan('tv',240,180,{capacity:720,relaxed:true});
 assert.equal(evaluate([p]).balance.limit,216);
 assert.equal(evaluate([p]).balance.excessPenalty,0);
 assert.equal(dayBalance([p],[p]).limit,216);
 assert.equal(dayBalance([],[]).limit,null);
});
test('only repeated due deferrals count, no stacked penalty for same event',()=>{
 const pending={...study,priority_code:'A1',status:'pending',performance:null,reminder_time:'12:00'};
 const t=new Date();t.setHours(10,0);
 assert.deepEqual(dueBefore(plan('x',1,1),[pending],t),[]);
 t.setHours(13);assert.deepEqual(dueBefore(plan('x',1,1),[pending],t),['s']);
 const p=plan('a',1,1,{deferred:['s','y']},true);
 const q=plan('b',1,1,{deferred:['s']},true);
 assert.equal(evaluate([p,p]).balance.orderPenalty,0);
 assert.equal(evaluate([p,q]).balance.orderPenalty,2);
 assert.equal(evaluate([p,plan('b',1,1,{deferred:['s'],exception:true},true)]).balance.orderPenalty,0);
 assert.equal(evaluate([p,plan('tv',200,200,{deferred:['s']})]).balance.orderPenalty,0);
 const score=evaluate([p,q,plan('tv',1,700)]).finalDailyScoreS;
 assert.ok(score>=0&&score<=100);
 assert.deepEqual(decision({...p,performance:null}),{});
});
