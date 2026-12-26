import type {DailyPlanItem, DailyTimeBudgetConfig} from '../types';
import {toPersianDigits} from './jalali';
import {closed} from './planDecision';

type Plan = Pick<DailyPlanItem,'id'|'plan_date'|'scheduled_start'|'predicted_minutes'|'transfer_history_json'|'category_title_snapshot'|'subject_name_snapshot'> & Partial<Pick<DailyPlanItem,'performance'>>;
type Budget = Pick<DailyTimeBudgetConfig,'window_start'|'budget_minutes'>;
export type Slot={start:number;end:number};
export const clock=(minutes:number)=>[Math.floor(minutes/60)%24,minutes%60].map(n=>String(n).padStart(2,'0')).join(':');
export const stamp=(minutes:number)=>toPersianDigits(clock(minutes))+(minutes>=1440?' فردا':'');
export function minute(value:string) {
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [h,m]=value.split(':').map(Number);
  return h*60+m;
}
export function windowFor(budget?:Budget|null):Slot {
  // A legacy capacity is a free-time allowance, not a window starting at midnight.
  if(budget?.window_start==null || !budget.budget_minutes) return {start:0,end:1440};
  return {start:budget.window_start,end:budget.window_start+budget.budget_minutes};
}
export function resolveStart(time:string,window:Slot){
  const start=minute(time);
  return start!==null && start<window.start && window.end>1440 ? start+1440 : start;
}
export function durationTo(start:number,end:number){
  return (end-start%1440+1440)%1440;
}
export const intersects=(a:Slot,b:Slot)=>a.start<b.end && b.start<a.end;
export function slotOn(plan:Plan,date:string):Slot|null {
  if(plan.scheduled_start==null || closed(plan as DailyPlanItem))return null;
  const start=plan.scheduled_start+(Date.parse(plan.plan_date)-Date.parse(date))/60000;
  return {start,end:start+Number(plan.predicted_minutes)};
}
export function checkWindow(date:string,budget:Budget,plans:Plan[]) {
  const start=budget.window_start;
  if(start!=null && (!Number.isInteger(start)||start<0||start>=1440||!budget.budget_minutes))
    throw Error('برای ساعت شروع، ظرفیت روز را هم وارد کن.');
  const win=windowFor(budget);
  for(const plan of plans){
    if(plan.plan_date!==date) continue;
    const slot=slotOn(plan,date);
    if(slot && (slot.start<win.start || slot.start>=win.end || (start!=null && slot.end>win.end)))
      throw Error('بازهٔ جدید، فعالیت «'+title(plan)+'» را پوشش نمی‌دهد. ابتدا ساعت آن را ویرایش کن.');
  }
}
export const title=(p:Plan)=>p.subject_name_snapshot || p.category_title_snapshot || 'فعالیت';
export function checkSlot(date:string,start:number|null|undefined,minutes:number,budget:Budget|null|undefined,plans:Plan[],id?:string){
  if(start==null)return;
  const win=windowFor(budget);
  const end=start+minutes;
  if(!Number.isInteger(start)||!Number.isInteger(minutes)||minutes<1||minutes>720)
    throw Error('زمان شروع و مدت فعالیت را بررسی کن. مدت باید بین ۱ تا ۷۲۰ دقیقه باشد.');
  if(start<win.start || start>=win.end || (budget?.window_start!=null && end>win.end))
    throw Error('زمان فعالیت باید در بازهٔ '+stamp(win.start)+' تا '+stamp(win.end)+' باشد.');
  for(const p of plans){
    if(p.id===id)continue;
    const other=slotOn(p,date);
    if(other && intersects({start,end},other))
      throw Error('این زمان با «'+title(p)+'» هم‌پوشانی دارد. پایان آن '+stamp(other.end)+' است.');
  }
}
export function progress(minutes:number,actual:number){
  return {done:Math.min(minutes,actual),remaining:Math.max(0,minutes-actual),extra:Math.max(0,actual-minutes)};
}
export function freeSlots(win:Slot,blocks:Slot[]) {
  const gaps:Slot[]=[];
  let cursor=win.start;
  for(const b of [...blocks].sort((a,b)=>a.start-b.start)){
    if(!intersects(win,b))continue;
    if(cursor<b.start)gaps.push({start:cursor,end:b.start});
    cursor=Math.max(cursor,b.end);
  }
  if(cursor<win.end)gaps.push({start:cursor,end:win.end});
  return gaps;
}

export type SelectionPart='start'|'end'|'move';
export function shiftSelection(slot:Slot,part:SelectionPart,delta:number,gap:Slot):Slot {
  const {start,end}=slot;
  const min=Math.min(5,end-start);
  const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b));
  if(part==='start')return {start:clamp(start+delta,Math.max(gap.start,end-720),end-min),end};
  if(part==='end')return {start,end:clamp(end+delta,start+min,Math.min(gap.end,start+720))};
  const shift=clamp(delta,gap.start-start,gap.end-end);
  return {start:start+shift,end:end+shift};
}
export function timelineTicks(win:Slot,scale:20|30|60){
  const ticks=[win.start];
  for(let t=win.start+scale;t<=win.end-16;t+=scale)ticks.push(t);
  return [...ticks,win.end];
}
