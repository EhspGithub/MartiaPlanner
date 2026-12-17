import React from 'react';
import type {DailyPlanItem} from '../types';
import type {XpLedgerHistoryEvent} from '../utils/analyticsEngine';
import {formatHoursAndMinutesPersian, formatJalaliWeekdaySlash, toPersianDigits} from '../utils/jalali';
import {PlannerDialog} from './ui/PlannerDialog';

function LogTime({logged,updated}:{logged?:string|null;updated?:string|null}) {
  const format=(time:Date)=>time.toLocaleString('fa-IR',{dateStyle:'short',timeStyle:'short'});
  const start=new Date(logged||'');
  const end=new Date(updated||'');
  return <div className="text-slate-500 dark:text-slate-400">
    {Number.isFinite(start.getTime()) && <div>ثبت عملکرد در {format(start)}</div>}
    {end>start && <div>آخرین ویرایش در {format(end)}</div>}
  </div>;
}

const xp = (n:number) => toPersianDigits(String(Number(n.toFixed(2))).replace('.', '٫'));

export function PlannerXpCards({earnedXp, deductedXp, onOpen}: {
  earnedXp:number; deductedXp:number; onOpen:(mode:'earned'|'deducted')=>void;
}) {
  const row = 'flex items-center justify-between gap-1 rounded-lg border px-1.5 md:px-2.5 py-1 whitespace-nowrap font-bold tabular-nums text-[clamp(9px,2.65vw,11px)] md:text-xs';
  return (
    <div aria-label="وضعیت XP روز انتخاب‌شده" className="flex flex-col justify-center gap-1 md:gap-1.5 md:px-3 md:border-x border-white/15 shrink-0 md:min-w-[144px]">
      <button type="button" aria-haspopup="dialog" onClick={()=>onOpen('earned')}
        className={row+' bg-emerald-400/16 border-emerald-300/30 text-emerald-100 cursor-pointer hover:bg-emerald-400/30 focus-visible:outline-white'}>
        <span><bdi>XP</bdi> کسب‌شده:</span><bdi className="font-black text-emerald-200">{xp(earnedXp)}</bdi>
      </button>
      <button type="button" aria-haspopup="dialog" onClick={()=>onOpen('deducted')}
        className={row+' bg-rose-400/16 border-rose-300/30 text-rose-100 cursor-pointer hover:bg-rose-400/30 focus-visible:outline-white'}>
        <span><bdi>XP</bdi> کسرشده:</span><bdi className="font-black text-rose-200">{xp(deductedXp)}</bdi>
      </button>
    </div>
  );
}

export function PlannerXpDetails({date, plans, total, rewards, penalties, mode, onClose}: {
  rewards:NonNullable<XpLedgerHistoryEvent['sources']>;
  mode:'earned'|'deducted'; penalties:XpLedgerHistoryEvent[];
  date:string; plans:DailyPlanItem[]; total:number; onClose:()=>void;
}) {
  if(mode==='deducted') return (
    <PlannerDialog title="جزئیات XP کسرشده" onClose={onClose}>
      <div className="p-4 space-y-3 text-xs leading-6">
        <div className="flex flex-wrap justify-between gap-2 rounded-2xl p-3 bg-rose-50 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200 font-bold">
          <span>{formatJalaliWeekdaySlash(date)}</span>
          <span>مجموع <bdi dir="ltr">{xp(total)} XP</bdi></span>
        </div>
        {!penalties.length && <p>برای این روز هیچ سکه‌ای کسر نشده است.</p>}
        {penalties.map(event=><article key={event.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3">
          <div className="flex justify-between font-black gap-2">
            <h3>{event.id.startsWith('ev-ent-pen-')?'سرگرمی بیشتر از برنامه':'کمبود فعالیت درسی در پایان روز'}</h3>
            <bdi dir="ltr" className="text-rose-600 dark:text-rose-300">{xp(event.xpDelta)} XP</bdi>
          </div>
          <p>{event.reasonFa}</p>
          {event.sources?.map(source=>{
            const plan=plans.find(p=>p.id===source.planId);

            return <div key={source.planId} className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <strong>{plan?.subject_name_snapshot || plan?.category_title_snapshot || 'فعالیت'}</strong>
              {source.overuseMinutes!=null && <span> · {formatHoursAndMinutesPersian(source.overuseMinutes)} اضافه</span>}
              <LogTime logged={source.loggedAt} updated={source.updatedAt}/>
            </div>;
          })}
          <p className="text-slate-500 dark:text-slate-400">موجودی قبل {xp(event.xpBefore)} و بعد از کسر {xp(event.xpAfter)} سکه</p>
        </article>)}
      </div>
    </PlannerDialog>
  );
  // The ledger rounds each component once per day, not once per log.
  const rows = rewards.flatMap(source=>{
    const plan=plans.find(p=>p.id===source.planId);
    return plan && source.reward ? [{plan,reward:source.reward}] : [];
  });
  const difference = (Math.round(total*100)-rows.reduce((n,r)=>n+Math.round(r.reward.totalXp*100),0))/100;
  return (
    <PlannerDialog title="جزئیات XP کسب‌شده" onClose={onClose}>
      <div className="p-4 space-y-3 text-xs leading-6">
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 p-3 text-emerald-800 dark:text-emerald-200 flex flex-wrap justify-between gap-2 font-bold">
          <span>{formatJalaliWeekdaySlash(date)}</span>
          <span>مجموع <bdi dir="ltr" className="text-sm font-black">{xp(total)} XP</bdi></span>
        </div>
        {!rows.length && <p>برای این روز هنوز سکه‌ای نگرفته‌ای.</p>}
        {rows.map(({plan, reward:r})=>{

          const parts: [string,number][] = [
            ['انجام کامل',r.completedActivitiesXp],['انجام بخشی از فعالیت',r.partialActivitiesXp],
            ['زمان مطالعه',r.studyMinutesXp],['تمرین و تست',r.exercisesXp],['کیفیت یادگیری',r.qualityBonusXp]
          ];
          return <article key={plan.id} className="rounded-2xl border border-slate-200 dark:border-slate-700 p-3">
            <div className="flex items-start gap-2 justify-between font-black">
              <h3 className="break-words min-w-0">{[plan.subject_name_snapshot || plan.category_title_snapshot || 'فعالیت',plan.unit_title_snapshot,plan.study_type_title_snapshot].filter(Boolean).join(' · ')}</h3>
              <bdi className="shrink-0 text-emerald-600 dark:text-emerald-300" dir="ltr">{xp(r.totalXp)} XP</bdi>
            </div>
            <LogTime logged={plan.performance?.logged_at} updated={plan.performance?.updated_at}/>
            <dl className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {parts.filter(([,value])=>value>0).map(([label,value])=><div key={label} className="flex justify-between">
                <dt>{label}</dt><dd dir="ltr" className="tabular-nums">{xp(value)} XP</dd>
              </div>)}
            </dl>
          </article>
        })}
        {!!difference && <p>اختلاف گرد کردن امتیازها در مجموع روز <bdi dir="ltr">{difference>0?'+':''}{xp(difference)} XP</bdi></p>}
      </div>
    </PlannerDialog>
  );
}
