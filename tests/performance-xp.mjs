import test from 'node:test';
import assert from 'node:assert/strict';
import {getTodayISO,addDaysISO} from '../src/utils/jalali.ts';
import {localSQLiteFallback as local} from '../src/services/localSqliteFallback.ts';
import {smartMergeBackupPayloads} from '../src/services/mergePayloads.ts';
import {evaluateDayPerformance,evaluateGlobalXpLedger,summarizeRewards,calculateRestrictedOverusePenaltyXp} from '../src/utils/analyticsEngine.ts';
import {saveAnalyticsCoefficients,resetAllAnalyticsCoefficients} from '../src/utils/analyticsCoefficients.ts';

const today=getTodayISO(), tomorrow=addDaysISO(today,1), yesterday=addDaysISO(today,-1);
const make=(id,minutes,quality=7,category='study',planned=60,status='completed',permission=false,date=today)=>({
 id,plan_date:date,category_id:'cat-'+category,category_title_snapshot:category,
 is_study:+(category==='study'),status,predicted_minutes:planned,initial_predicted_minutes:planned,
 performance:{id:'log-'+id,plan_id:id,actual_minutes:minutes,learning_quality:quality,
 exercises_count:0,logged_at:today+'T09:00:00Z',completion_status:status,
 balance_json:category==='phone'?JSON.stringify({capacity:420,restricted:true,permission}):null}});
const lesson=make('math',60), phone=make('phone',400,null,'phone',120);
const ledger=plans=>evaluateGlobalXpLedger(plans,today);
const day=(plans,date=today)=>summarizeRewards(ledger(plans),date,date);
for(const [name,minutes,status,expected] of [['A',60,'completed',7.6],['B',90,'completed',8.2],['C',30,'partial',4.5]]){
 test(name+' study reward reconciles with source',()=>{
  const p=make('s',minutes,7,'study',60,status);
  const event=ledger([p]).historyEvents[0];
  assert.equal(day([p]).totalXp,expected);
  assert.equal(event.sources[0].reward.totalXp,expected);
  assert.equal(event.sources[0].performanceId,p.performance.id);
 });
}
test('D L O actual time, independent XP cap and today balance',()=>{
 const plans=[lesson,phone,phone];
 const d=evaluateDayPerformance({plans,dateIso:today,budgetConfig:{budget_minutes:420}});
 assert.deepEqual([d.totalPlannedAllMinutes,d.totalActualAllMinutes,d.actualOverBudgetMinutes],[180,460,40]);
 const result=ledger(plans);
 assert.deepEqual([result.grossTotalXp,result.totalPenaltyXp,result.netTotalXp],[7.6,5,2.6]);
 const event=result.historyEvents.find(e=>e.xpDelta<0);
 assert.equal(event.sources[0].overuseMinutes,280);
 assert.equal(event.sources[0].planId,'phone');
 assert.equal(day(plans).penalty,5);
});
test('E permission-only edit invalidates cache in both directions',()=>{
 const allowed=make('phone',400,null,'phone',120,'completed',true);
 for(const [p,expected] of [[phone,5],[allowed,0],[phone,5]])assert.equal(day([lesson,p]).penalty,expected);
 assert.equal(day([lesson,allowed,make('tv',60,null,'phone',30)]).penalty,0.5);
});
test('F grace applied once across multiple activities',()=>{
 const rows=[lesson,...['one','two','three'].map(id=>make(id,30,null,'phone',20))];
 assert.equal(day(rows).penalty,0.5);
 assert.equal(ledger(rows).historyEvents.find(e=>e.xpDelta<0).sources.length,3);
 assert.equal(day([phone]).penalty,0);
 assert.equal(day([make('s',1,0,'study',60,'partial'),phone]).penalty,2.52);
});
test('G empty logs give no reward, exercises alone remain valid',()=>{
 const p=make('empty',0,9,'study',60,'partial');
 assert.equal(day([p,make('rest',0,null,'rest')]).totalXp,0);
 assert.equal(day([{...p,performance:{...p.performance,exercises_count:5}}]).totalXp,3.5);
});
test('J K future excluded, past log belongs to plan day',()=>{
 const past={...lesson,plan_date:yesterday};
 const result=ledger([past,past,{...lesson,id:'future',plan_date:tomorrow}]);
 assert.equal(result.dailyRewards.has(tomorrow),false);
 assert.equal(day([past]).totalXp,0);
 assert.equal(day([past],yesterday).totalXp,7.6);
});
test('H I J K L M N O offline storage, repeated save, deletion, restore and merge',()=>{
 const create=(category_id,plan_date=today)=>local.createPlan({category_id,plan_date,priority_code:'A1',predicted_minutes:60,description:''});
 const log=(plan,minutes,quality=7)=>local.savePerformance(plan.id,{actual_minutes:minutes,learning_quality:quality,completion_status:'completed',notes:''});
 const later=create('cat-study',tomorrow);
 assert.throws(()=>log(later,60),/گذشته/);
 assert.equal(local.getPlansByDate(tomorrow).find(p=>p.id===later.id).performance,null);
 const past=create('cat-study',yesterday);
 log(past,60);assert.equal(day(local.getPlansByDate(yesterday),yesterday).totalXp,7.6);
 const study=create('cat-study'),fun=create('cat-phone');
 const first=log(study,60);assert.equal(log(study,90,8).performance.id,first.performance.id);
 assert.equal(day(local.getPlansByDate(today)).totalXp,8.4);
 log(study,60);log(fun,400);
 local.saveTimeBudget({plan_date:today,budget_minutes:420,input_unit:'minutes'});
 assert.equal(day(local.getPlansByDate(today)).penalty,5);
 const before=local.exportBackup();
 assert.equal(before.performance_logs.filter(p=>p.plan_id===study.id).length,1);
 local.deletePlan(fun.id);local.deletePlan(fun.id);
 const after=local.exportBackup();
 const merged=smartMergeBackupPayloads(after,before).mergedPayload;
 assert.ok(!merged.performance_logs.some(p=>p.plan_id===fun.id));
 assert.ok(!merged.daily_plans.some(p=>p.id===fun.id));
 assert.equal(day(local.getPlansByDate(today)).penalty,0);
 local.deletePlan(study.id);
 assert.equal(day(local.getPlansByDate(today)).totalXp,0);
 const replacement=create('cat-study');log(replacement,60);
 assert.equal(day(local.getPlansByDate(today)).totalXp,7.6);
 for(const category of ['cat-rest','cat-food','cat-tv']){
   const p=create(category); log(p,5);local.deletePlan(p.id);
   assert.ok(!local.exportBackup().performance_logs.some(row=>row.plan_id===p.id));
 }
});
test('custom coefficients invalidate cached rewards and penalties',t=>{
 t.after(resetAllAnalyticsCoefficients);
 saveAnalyticsCoefficients({restrictedOverusePenaltyPer30Min:0,xpCompletedActivity:6});
 assert.equal(calculateRestrictedOverusePenaltyXp([phone]).rawPenaltyXp,0);
 assert.equal(day([lesson,phone]).totalXp,8.6);
});
test('end-of-day deduction is separate and reversible after backfill',()=>{
 const earned={...lesson,id:'earned',plan_date:addDaysISO(today,-2)};
 const missed={...lesson,plan_date:yesterday,status:'pending',performance:null};
 const penalty=ledger([earned,missed]).historyEvents.find(e=>e.xpDelta<0);
 assert.equal(penalty.id,'ev-pen-'+yesterday);
 assert.equal(penalty.sources[0].planId,missed.id);
 assert.equal(penalty.sources[0].loggedAt,null);
 assert.equal(day([earned,{...lesson,plan_date:yesterday}],yesterday).penalty,0);
 assert.equal(ledger([earned,{...missed,plan_date:today}]).totalPenaltyXp,0);
});
test('editing a capped penalty updates the one daily event and keeps timestamps',()=>{
 const changed={...phone,performance:{...phone.performance,actual_minutes:150,updated_at:today+'T10:00:00Z'}};
 const penalties=ledger([lesson,changed,changed]).historyEvents.filter(e=>e.xpDelta<0);
 assert.equal(penalties.length,1);
 assert.equal(penalties[0].xpDelta,-0.5);
 assert.equal(penalties[0].sources[0].updatedAt,changed.performance.updated_at);
 assert.equal(penalties[0].sources[0].loggedAt,phone.performance.logged_at);
});
