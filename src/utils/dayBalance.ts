import type {DailyPlanItem as Plan} from '../types';
import {plannedMinutes,uniquePlans} from './studyRecords';
import {getTodayISO} from './jalali';

export interface Decision {
  capacity?: number;
  relaxed?: boolean;
  permission?: boolean;
  deferred?: string[];
  exception?: boolean;
  restricted?: boolean;
}

export function decision(plan:Plan):Decision {
  try { return JSON.parse(plan.performance?.balance_json || '{}') || {}; }
  catch { return {}; }
}

export function dueBefore(plan:Plan, pending:Plan[], now=new Date()) {
  if(plan.plan_date!==getTodayISO()) return [];
  const time=now.toTimeString().slice(0,5);
  return pending.filter(p=>p.plan_date===plan.plan_date && p.id!==plan.id &&
    p.priority_code[0]<plan.priority_code[0] && p.status!=='completed' &&
    (!p.reminder_time || p.reminder_time<=time)).map(p=>p.id);
}

export function dayBalance(all:Plan[], restricted:Plan[], capacity?:number|null, relaxed?:boolean) {
  const ordered=uniquePlans(all).sort((a,b)=>(a.performance?.logged_at||'').localeCompare(b.performance?.logged_at||'')||a.id.localeCompare(b.id));
  const decisions=ordered.map(decision);
  const saved=decisions.slice().reverse().find(d=>d.capacity);
  const available=Math.min(1440,Math.max(0,Number(capacity===undefined?saved?.capacity:capacity)||0));
  const light=relaxed??saved?.relaxed??false;
  const limit=available?Math.floor(available*(light?30:20)/100):null;
  const ids=new Set(restricted.map(p=>p.id));
  let planned=0,actual=0,unapproved=0,permissions=0,misses=0;
  ordered.forEach((plan,i)=>{
    const d=decisions[i];
    const minutes=Math.max(0,Number(plan.performance?.actual_minutes)||0);
    let charged=false;
    if(ids.has(plan.id)){
      planned+=plannedMinutes(plan);
      const excess=limit===null?0:Math.max(0,actual+minutes-limit)-Math.max(0,actual-limit);
      actual+=minutes;
      if(d.permission===true && minutes>0) permissions++;
      else if(excess>0){unapproved+=excess;charged=true;}
    }
    if(!charged && minutes>0 && !d.exception && Array.isArray(d.deferred) && d.deferred.length) misses++;
  });
  const overPlan=limit!==null && planned>limit;
  const excessPenalty=limit?Math.min(10,Math.ceil(10*unapproved/limit)):0;
  const orderPenalty=Math.min(6,Math.max(0,misses-1)*2);
  return {available,light,limit,planned,actual,unapproved,permissions,misses,overPlan,excessPenalty,orderPenalty};
}


// A performance entry belongs to its original plan and day, even after a sync.
export function protectLog(plan:Plan|null, action:'remove'|'edit'|'changeGroup') {
  if(!plan?.performance) return;
  const d=decision(plan);
  if(action==='changeGroup' || ((d.restricted || d.deferred?.length) &&
     (action==='remove'||plan.plan_date<getTodayISO())))
    throw Error('برای حفظ سابقه، حذف یا تغییر نوع این فعالیت ممکن نیست. زمان واقعی را همان روز اصلاح کن.');
}

export function checkPerformanceDate(date:string, today=getTodayISO()) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || date>today)
    throw Error('ثبت عملکرد فقط برای امروز و روزهای گذشته امکان‌پذیر است.');
}

export function checkMinutes(minutes:number, completed:boolean, other:number, previous=0) {
  if(!Number.isInteger(minutes)||minutes<0||minutes>720||(completed && minutes===0))
    throw Error('برای فعالیت کامل، زمان واقعی باید بیشتر از صفر باشد.');
  // Capacity is a planning target. Real logs can exceed it, but not a full day.
  if(minutes>previous && minutes+other>1440)throw Error('مجموع زمان واقعی نمی‌تواند بیش از ۲۴ ساعت باشد.');
}

export function checkCapacity(date:string,previous:number|null|undefined,next:number|null,plans:Plan[]){
  const day=plans.filter(p=>p.plan_date===date);
  if(day.some(p=>decision(p).restricted) && previous && previous!==next && (!next||date<getTodayISO()))
    throw Error('برای حفظ ارزیابی روز، ظرفیت ثبت‌شده را نمی‌توان حذف کرد یا بعد از پایان روز تغییر داد.');
}

export function checkPlanned(plans: Pick<Plan,'id'|'plan_date'|'predicted_minutes'>[], date:string,
    capacity:number|null|undefined, minutes:number,id?:string) {
  const day=plans.filter(p=>p.plan_date===date);
  const old=day.find(p=>p.id===id);
  const total=day.reduce((sum,p)=>p.id===id?sum:sum+Number(p.predicted_minutes),0);
  if(minutes>Number(old?.predicted_minutes||0) && total+minutes>(capacity||1440))
    throw Error('مجموع فعالیت‌ها از ظرفیت آزاد روز بیشتر است.');
}
