import test from 'node:test';
import assert from 'node:assert/strict';
import * as a from '../src/utils/analyticsEngine.ts';
import { computeSubjectChapterAnalytics, generateSmartLearningInsights } from '../src/utils/chapterAnalytics.ts';
import { groupStudyPlans } from '../src/utils/studyRecords.ts';
import { describeStudyDay } from '../src/utils/learningFeedback.ts';
import { api, invalidateApiCache } from '../src/services/api.ts';

const today = '2026-12-13', yesterday = '2026-12-12', tomorrow = '2026-12-14';
const plan = (id='a', minutes=60, quality='8', extras={}) => ({
  id, plan_date:today, is_study:1, status:'completed', subject_id:'s', subject_name_snapshot:'علوم',
  unit_id:'u', unit_title_snapshot:'قدیمی', predicted_minutes:60,
  performance:{actual_minutes:minutes, learning_quality:quality, exercises_count:0}, ...extras
});
const day = (plans, goalConfig) => a.evaluateDayPerformance({dateIso:today,plans,goalConfig});
const period = (dateIsoList, plans=[plan()]) => a.evaluatePeriodPerformance({dateIsoList, plans, budgetsMap:new Map()});
const xp = allTimePlans => a.calculateSubjectProgression({subjectId:'s',subjectName:'علوم',allTimePlans,todayIso:today});
const chapters = allTimePlans => computeSubjectChapterAnalytics({
  subject:{id:'s',name:'علوم',units:[{id:'u',title:'انرژی',is_archived:0}]}, allTimePlans,
  startDate:yesterday,endDate:tomorrow,todayIso:today,timeframeLabel:'دو روز'
}).chapters;
const pending = plan('b',0,null,{performance:null,status:'pending'});
test('Persian, Arabic and zero ratings',()=>{
  assert.deepEqual(['۸٫۵','٧','0',0].map(a.parseLearningQuality0To10),[8.5,7,0,0]);
});
test('invalid ratings are missing',()=>{
  for(const q of ['',null,NaN,Infinity,'11','-1','9wrong','0x9']) assert.equal(a.parseLearningQuality0To10(q),null);
});
test('weighted by minutes with absent ratings omitted',()=>{
  assert.equal(day([plan('a',30,10),plan('b',90,6),plan('c',90,null)]).learningQuality0To10,7);
});
test('zero time cannot earn quality or completion XP',()=>{
  const rows=[plan('a',0,10)];
  assert.equal(day(rows).learningQuality0To10,null);
  assert.equal(day(rows).finalDailyScoreS,0);
  assert.equal(a.calculateXpFromPlans(rows).totalXp,0);
  assert.equal(xp(rows).grossSubjectXp,0);
});
test('no recorded study means absent score',()=>{
  assert.equal(day([pending]).finalDailyScoreS,null);
  assert.equal(a.calculateFinalDailyScoreS(null,100),null);
  assert.match(describeStudyDay(day([])).title,/هنوز/);
});
test('renormalized weights and real zero',()=>{
  assert.equal(a.calculateFinalDailyScoreS(85,80),84);
  assert.equal(a.calculateFinalDailyScoreS(0,null),0);
  assert.equal(a.calculateEducationalCompositeScoreE(100,null,80,true),91);
  assert.equal(a.calculateEducationalCompositeScoreE(100,0,80,true),64);
});
test('unplanned practice cannot trigger the default numeric target',()=>{
  for (const n of [0,1,50]) {
    const p=plan(); p.performance.exercises_count=n;
    const d=day([p],{target_exercises_count:50});
    assert.equal(d.exercisesIndexQ,null); assert.equal(d.finalDailyScoreS,91);
  }
});
test('explicit target, capped credit and uncapped totals',()=>{
  const p=plan('a',90,8,{target_exercises:10}); p.performance.exercises_count=16;
  const d=day([p]); assert.deepEqual([d.studyTimeIndexT,d.actualStudyMinutes,d.exercisesIndexQ,d.finalDailyScoreS],[100,90,100,94]);
});
test('time fallback and original zero',()=>{
  assert.equal(day([plan('a',30,8,{initial_predicted_minutes:0})],{target_study_minutes:90}).studyTimeIndexT,33);
});
test('pending plans are in the denominator and clearly indicated',()=>{
  const d=day([plan(),pending]); assert.equal(d.studyTimeIndexT,50); assert.match(describeStudyDay(d).description,/موقت/);
});
test('restricted time and opt-out weight',()=>{
  const p=plan('a',60,null,{is_study:0,category_id:'c',predicted_minutes:30});
  assert.equal(a.calculateRestrictedControlIndexC([p]).scoreC,50);
  assert.equal(a.calculateRestrictedControlIndexC([p],new Map([['c',{impact_weight:0}]])).scoreC,null);
});
test('duplicate ids and dates are counted once',()=>{
  assert.equal(period([today,today],[plan(),plan()]).totalStudyMinutes,60);
  assert.equal(xp([plan(),plan()]).totalStudyMinutes,60);
  assert.equal(a.calculateXpFromPlans([plan(),plan()]).totalXp,a.calculateXpFromPlans([plan()]).totalXp);
});
test('period cache uses interior dates and changed records',()=>{
  const first='2026-12-11';
  assert.equal(period([first,today,tomorrow]).totalStudyMinutes,60);
  assert.equal(period([first,yesterday,tomorrow]).totalStudyMinutes,0);
  assert.equal(period([first,today,tomorrow],[plan('a',15)]).totalStudyMinutes,15);
});
test('unlogged days excluded from score average but included in calendar mean',()=>{
  const d=period([yesterday,today]);assert.equal(d.averageFinalScoreS,91);assert.equal(d.avgDailyStudyMinutes,30);
});
test('future days have no effect on depth or earned XP',()=>{
  const result=xp([plan(),{...pending,plan_date:tomorrow}]);
  assert.equal(result.effectivenessMultiplier,1.04); assert.equal(result.grossSubjectXp,9.15);
  assert.equal(result.grossSubjectXp,xp([plan()]).grossSubjectXp);
});
test('namesakes stay separate and unmatched records remain accessible',()=>{
  const groups=groupStudyPlans([{id:'s',name:'علوم'},{id:'t',name:'علوم'}],[plan(),plan('b',60,8,{subject_id:null})]);
  assert.equal(groups.size,3);assert.equal(groups.get('s').plans.length,1);assert.equal(groups.get('t').plans.length,0);
});
test('chapter id takes priority over old title, no other subjects or future work',()=>{
  const [c]=chapters([plan(),plan('b',30,4,{subject_id:'t'}),plan('c',60,3,{plan_date:tomorrow})]);
  assert.equal(c.title,'انرژی'); assert.equal(c.actualMinutes,60);
});
test('two sessions on one day cannot establish a trend',()=>{
  const [c]=chapters([plan(),plan('b')]); assert.equal(c.ratedDays,1); assert.equal(c.status,'preliminary');
});
test('two rated days and weighted chapter quality',()=>{
  const [c]=chapters([plan(),plan('b',20,10,{plan_date:yesterday})]);assert.equal(c.ratedDays,2);assert.equal(c.weightedQuality0To10,8.5);assert.equal(c.status,'strong');
});
test('late response cannot replace new cache or release its pending request', async t=>{
  invalidateApiCache('all',true);
  const pending=[];
  t.mock.method(globalThis,'fetch',()=>new Promise(resolve=>pending.push(rows=>resolve(Response.json(rows)))));
  const old=api.getPlansByDate(today);await Promise.resolve();
  invalidateApiCache('plans',true);
  const updated=api.getPlansByDate(today);await Promise.resolve();
  pending[0]([plan()]);await old;
  const other=api.getPlansByDate(today);await Promise.resolve();assert.equal(pending.length,2);
  pending[1]([plan('new')]); await updated;
  assert.equal((await other)[0].id,'new');assert.equal((await api.getPlansByDate(today))[0].id,'new');
});
test('failed all-time fetch can be retried',async t=>{
  invalidateApiCache('all',true);
  let calls=0;
  t.mock.method(globalThis,'fetch',async()=>++calls===1?Response.json({error:'retry'},{status:500}):Response.json([plan()]));
  const load=()=>api.getPlansByRange('2020-01-01','2099-12-31');
  await assert.rejects(load(),/retry/);assert.equal((await load()).length,1);
  assert.equal((await api.getPlansByDate(yesterday)).length,0); assert.equal(calls,2);
});

test('worked example in guide: four science days, one missed',()=>{
  const science = [[105,7,8,115,9],[95,8,8,110,8],[95,8,7,110,8],[0,0,0,45,5]]
    .map(([m,q,n,p,t],i)=>plan('p'+i,m,q,{
      plan_date:'2026-12-'+(10+i),predicted_minutes:p,target_exercises:t,status:m?'completed':'pending',
      performance:m?{actual_minutes:m,exercises_count:n,learning_quality:q}:null
    }));
  const run=allTimePlans=>a.calculateSubjectProgression({subjectId:'s',subjectName:'علوم',allTimePlans,todayIso:tomorrow});
  const r=run(science);
  assert.deepEqual([r.weightedQuality0To10,r.educationalScoreE,r.effectivenessMultiplier,r.rawEffortXp,
    r.grossSubjectXp,r.subjectPenaltyXp,r.subjectXp],[7.6,77,0.96,33.1,31.78,1.27,30.51]);
  assert.equal(run(science.slice(0,3)).effectivenessMultiplier,1.01);
});
test('second guide example rounds each day before summing',()=>{
  const rows=Array.from({length:10},(_,i)=>plan(String(i),40,8,{
    plan_date:'2026-11-'+(10+i),predicted_minutes:50,target_exercises:5,
    performance:{actual_minutes:40,learning_quality:8,exercises_count:4}
  }));
  assert.equal(xp(rows).effectivenessMultiplier,1.04);
  assert.equal(xp(rows).subjectXp,95.7);
});
test('only the low-quality day gets the shallow study adjustment',()=>{
  const r=xp([plan('a',60,3),plan('b',60,9,{plan_date:yesterday})]);
  const round=x=>Math.round(x*100)/100;
  assert.equal(r.grossSubjectXp,round(round(7.8*r.effectivenessMultiplier*.65)+round(9*r.effectivenessMultiplier)));
});
test('custom weights invalidate the same interval',()=>{
  const run=w=>a.evaluatePeriodPerformance({plans:[plan()],dateIsoList:[today],budgetsMap:new Map(),
    weights:{studyTimeWeight:w,exercisesWeight:0,learningQualityWeight:1-w,educationalCompositeWeight:1,restrictedControlWeight:0}});
  assert.equal(run(1).averageFinalScoreS,100);assert.equal(run(0).averageFinalScoreS,80);
});
test('tied chapters never produce an arbitrary highest rated chapter',()=>{
  const run=q=>{
    const data=computeSubjectChapterAnalytics({subject:{id:'s',name:'علوم',units:['u','v'].map(id=>({id,title:id,is_archived:0}))},
      allTimePlans:[today,yesterday].flatMap(plan_date=>['u','v'].map(unit_id=>plan(plan_date+unit_id,60,unit_id==='u'?9:q,{unit_id,plan_date}))),
      startDate:yesterday,endDate:today,todayIso:today,timeframeLabel:'دو روز'});
    return generateSmartLearningInsights(data).insights.find(i=>i.id.startsWith('best-quality-'));
  };
  assert.equal(run(9),undefined);assert.equal(run(7)?.chapterId,'u');
});
