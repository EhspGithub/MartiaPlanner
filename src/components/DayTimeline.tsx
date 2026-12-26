import './DayTimeline.css';
import {MiniResults} from './PlanReview';
import {Rocket,Flag,Bell,Info} from 'lucide-react';
import {shiftSelection,timelineTicks,type SelectionPart} from '../utils/timeline';
import React,{useRef,useState} from 'react';
import {BookOpen,Clock,Gamepad2,GripVertical,Pencil,Plus,Coffee,X} from 'lucide-react';
import type {DailyPlanItem as Plan,ActivityCategory,DailyTimeBudgetConfig} from '../types';
import {classifyPlanActivityGroup} from '../utils/analyticsEngine';
import {closed} from '../utils/planDecision';
import {toPersianDigits as fa,formatHoursAndMinutesPersian as duration,formatJalaliWeekdaySlash} from '../utils/jalali';
import {freeSlots,intersects,slotOn,progress,windowFor,stamp,clock,title,type Slot} from '../utils/timeline';

type Props={
  date:string;plans:Plan[];budget:DailyTimeBudgetConfig|null;categories:Map<string,ActivityCategory>;
  badge:(code:string)=>React.ReactNode;inspect?:(id:string)=>void;convert?:(plan:Plan)=>void;
  readOnly:boolean;create:(slot:Slot)=>void;edit:(p:Plan,start?:number)=>void;log:(p:Plan)=>void;
};
const px=1.6;
const status=(p:Plan)=>!p.performance?'آماده انجام':p.status==='completed'?'تکمیل‌شده':p.status==='partial'||!Number(p.is_study)?'ناقص':'در انتظار';
const heading=(p:Plan)=>title(p)+(Number(p.is_study)===1&&p.unit_title_snapshot?' · '+p.unit_title_snapshot:'');
const range=(s:Slot)=>stamp(s.start)+' تا '+stamp(s.end);
const styles={
  educational:{Icon:BookOpen,tile:'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-100',name:'آموزشی'},
  restricted:{Icon:Gamepad2,tile:'bg-amber-200 text-amber-950 dark:bg-amber-400 dark:text-amber-950',name:'سرگرمی'},
  essential:{Icon:Coffee,tile:'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-100',name:'ضروری'}
};
type Gesture={pointer:number;anchor:number;offset:number;plan?:Plan;gap?:Slot;part?:SelectionPart;original?:Slot};

export function DayTimeline({date,plans,budget,categories,readOnly,create,edit,log,badge,inspect,convert}:Props){
  const [scale,setScale]=useState<20|30|60>(()=>{
    try{const n=Number(localStorage.getItem('mp.timeline.scale'));if(n===20||n===30)return n}catch{}
    return 60;
  });
  const [detailId,showDetail]=useState('');
  const detail=plans.find(p=>p.id===detailId);
  const modal=useRef<HTMLDialogElement>(null);
  React.useEffect(()=>{if(detailId)modal.current?.showModal()},[detailId]);
  function action(p:Plan){
    const study=Number(p.is_study)===1;
    const subject=p.subject_id;
    const run=study&&subject&&inspect?()=>inspect(subject):
      !study&&!p.performance&&!readOnly&&convert&&p.plan_date===date?()=>convert(p):null;
    return run&&<button type="button" className="mp-btn-surface rounded-lg px-2 py-1 text-[11px] font-bold whitespace-nowrap"
      onClick={()=>{modal.current?.close();run()}}>{study?'تحلیل درس':'تغییر به درس'}</button>
  }
  const track=useRef<HTMLDivElement>(null);
  const drag=useRef<Gesture|null>(null);
  const scrollFrame=useRef(0);
  React.useEffect(()=>()=>cancelAnimationFrame(scrollFrame.current),[]);
  const [selection,select]=useState<Slot|null>(null);
  const [moving,setMoving]=useState<Plan|null>(null);
  const [message,warn]=useState('');
  const win=windowFor(budget);
  const own=plans.filter(p=>p.plan_date===date&&!closed(p));
  const waiting=own.filter(p=>p.scheduled_start==null);
  const blocks=React.useMemo(()=>plans.flatMap(plan=>{
    const slot=slotOn(plan,date);
    return slot&&intersects(slot,win)?[{...slot,plan}]:[];
  }).sort((a,b)=>a.start-b.start),[date,plans,win.start,win.end]);
  const gaps=React.useMemo(()=>freeSlots(win,blocks),[blocks,win.start,win.end]);
  const free=gaps.reduce((sum,g)=>sum+g.end-g.start,0);
  const ticks=timelineTicks(win,scale);
  const selectionGap=selection&&gaps.find(g=>selection.start>=g.start&&selection.end<=g.end);
  React.useEffect(()=>{
    if(selection&&!drag.current&&(!selectionGap||readOnly))select(null);
  },[selection,selectionGap,readOnly]);
  const place=(slot:Slot)=>({top:(Math.max(slot.start,win.start)-win.start)*px,
    height:(Math.min(slot.end,win.end)-Math.max(slot.start,win.start))*px});
  const point=(y:number)=>Math.min(win.end,Math.max(win.start,
    Math.round((win.start+(y-track.current!.getBoundingClientRect().top)/px)/5)*5));
  const clear=()=>{cancelAnimationFrame(scrollFrame.current);drag.current=null;select(null);setMoving(null);warn('')};
  function begin(e:React.PointerEvent<HTMLButtonElement>,gap?:Slot,plan?:Plan){
    if(readOnly||!e.isPrimary||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    clear();
    const at=point(e.clientY);
    const anchor=gap?Math.max(gap.start,Math.min(at,gap.end-5)):at;
    drag.current={pointer:e.pointerId,anchor,offset:at-(plan?.scheduled_start??0),plan,gap};
    setMoving(plan??null);
    select(plan?{start:plan.scheduled_start!,end:plan.scheduled_start!+plan.predicted_minutes}:
      {start:anchor,end:Math.min(gap!.end,anchor+30)});
  }
  function grab(e:React.PointerEvent<HTMLButtonElement>,part:SelectionPart){
    if(!selection||!selectionGap||readOnly||!e.isPrimary||e.button!==0)return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={pointer:e.pointerId,part,anchor:point(e.clientY),offset:0,original:selection,gap:selectionGap};
    warn('');
  }
  function cancel(){
    const original=drag.current?.original;
    clear();
    if(original)select(original);
  }
  function adjust(e:Pick<React.PointerEvent,'pointerId'|'clientY'>){
    const g=drag.current;
    if(!g||g.pointer!==e.pointerId)return;
    const at=point(e.clientY);
    if(g.part)return shiftSelection(g.original!,g.part,at-g.anchor,g.gap!);
    if(g.plan){
      const start=Math.max(win.start,Math.min(at-g.offset,win.end-g.plan.predicted_minutes));
      return {start,end:start+g.plan.predicted_minutes};
    }
    if(Math.abs(at-g.anchor)<4)return {start:g.anchor,end:Math.min(g.gap!.end,g.anchor+30)};
    const edge=Math.max(g.gap!.start,Math.min(g.gap!.end,at));
    return {start:Math.min(g.anchor,edge),end:Math.max(g.anchor,edge)};
  }
  function move({pointerId,clientY}:React.PointerEvent){
    if(pointerId!==drag.current?.pointer)return;
    cancelAnimationFrame(scrollFrame.current);
    const step=()=>{
      if(!track.current||!drag.current)return;
      const next=adjust({pointerId,clientY});
      if(next)select(next);
      const direction=clientY<85?-1:clientY>window.innerHeight-100?1:0;
      const bounds=track.current.getBoundingClientRect();
      if((direction<0&&bounds.top<65)||(direction>0&&bounds.bottom>window.innerHeight-75)){
        window.scrollBy({top:direction*7,behavior:'instant'});
        scrollFrame.current=requestAnimationFrame(step);
      }
    };
    step();
  }
  function finish(e:React.PointerEvent){
    const next=adjust(e);
    if(!next)return;
    const plan=drag.current?.plan;
    clear();
    if(next.end<=next.start)return;
    const hit=blocks.find(b=>b.plan.id!==plan?.id && intersects(b,next));
    if(hit){warn('تداخل با «'+title(hit.plan)+'» تا '+stamp(hit.end)+'؛ بازهٔ دیگری انتخاب کن.');return}
    if(next.end-next.start>720){warn('مدت هر فعالیت حداکثر ۱۲ ساعت است.');return}
    if(plan)edit(plan,next.start);
    else select(next);
  }
  const conflicts=React.useMemo(()=>{
    const overlaps=new Set<Plan>();
    let last:typeof blocks[number]|undefined;
    for(const b of blocks){
      if(last&&intersects(last,b)){overlaps.add(last.plan);overlaps.add(b.plan)}
      if(!last||b.end>last.end)last=b;
    }
    return blocks.filter(b=>overlaps.has(b.plan));
  },[blocks]);
  function summary(p:Plan){
    const {remaining,extra}=progress(p.predicted_minutes,p.performance?.actual_minutes||0);
    return <>
      <span>پیش‌بینی {duration(p.predicted_minutes)}</span>
      {Number(p.is_study)===1&&Number(p.target_exercises)>0&&<span>هدف تست {fa(p.target_exercises!)}</span>}
      {p.reminder_time&&<span className="inline-flex items-center gap-1"><Bell size={12} aria-label="یادآور"/>{fa(p.reminder_time)}</span>}
      <span>{extra?duration(extra)+' بیشتر':duration(remaining)+' مانده'}</span>
    </>
  }
  return <section aria-label="تایم‌لاین روز" className="mp-card rounded-[24px] p-3 sm:p-5 space-y-4 text-xs">
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <h3 className="flex items-center gap-2 text-sm font-black"><Clock size={18} className="text-violet-500"/>{range(win)}</h3>
      <label className="flex items-center gap-2 font-bold">مقیاس تایم‌لاین
        <select aria-label="مقیاس تایم‌لاین" className="mp-btn-surface rounded-xl px-2 py-2 font-bold" value={scale} onChange={e=>{
          const value=e.target.value;
          setScale(value==='20'?20:value==='30'?30:60);
          try{localStorage.setItem('mp.timeline.scale',value)}catch{}
        }}>
          <option value="20">۲۰ دقیقه</option><option value="30">۳۰ دقیقه</option><option value="60">۱ ساعت</option>
        </select>
      </label>
      <span className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2 font-bold">{duration(free)} جای خالی در جدول</span>
    </div>
    <div className="flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-semibold">
      <span><i className="inline-block size-2.5 rounded-full bg-[#059669] ml-1"/>انجام‌شده</span>
      <span><i className="inline-block size-2.5 rounded-full bg-[#7c3aed] ml-1"/>باقی‌مانده</span>
      <span><i className="inline-block size-2.5 rounded-full bg-amber-300 ml-1"/>سرگرمی</span>
      <span><i className="inline-block size-2.5 rounded-full bg-slate-300 ml-1"/>خالی</span>
    </div>
    {!readOnly&&<p className="text-[11px] leading-5 text-[var(--mp-ink-secondary)]">روی فضای خالی بزن یا بکش. وسط انتخاب را برای جابه‌جایی و دو سرش را برای تنظیم زمان بکش. برای جابه‌جایی فعالیت از دستگیره استفاده کن. از ستون ساعت‌ها اسکرول کن.</p>}
    {own.some(p=>p.scheduled_start!=null&&p.predicted_minutes<20)&&<div className="flex flex-wrap gap-2 items-center">
      <strong>بازه‌های کوتاه</strong>
      {own.filter(p=>p.scheduled_start!=null&&p.predicted_minutes<20).map(p=>
        <div key={p.id} className="mp-btn-surface rounded-xl flex items-center">
          <button type="button" onClick={()=>showDetail(p.id)} className="px-3 py-2">{title(p)} · {stamp(p.scheduled_start!)} · {duration(p.predicted_minutes)}</button>
          {!readOnly&&<button type="button" aria-label={'ویرایش '+title(p)} className="p-2" onClick={()=>edit(p)}><Pencil size={14}/></button>}
        </div>)}
    </div>}
    {waiting.length>0&&<div className="flex items-center gap-2 flex-wrap">
      <strong>بدون ساعت ({fa(waiting.length)})</strong>
      {waiting.map(p=><button key={p.id} type="button" onClick={()=>readOnly?showDetail(p.id):edit(p)} className="mp-btn-surface flex items-center gap-1.5 px-3 py-2 rounded-xl">
        <Pencil size={12}/>{title(p)} · {duration(p.predicted_minutes)}</button>)}
    </div>}
    {!!conflicts.length&&<div role="alert" className="text-rose-600 dark:text-rose-300">تداخل در برنامه‌های ذخیره‌شده
      {conflicts.map(b=><button className="underline mx-2" key={b.plan.id} disabled={readOnly||b.plan.plan_date!==date} onClick={()=>edit(b.plan)}>{title(b.plan)} {range(b)}</button>)}</div>}
    {message&&<button role="alert" className="sticky top-16 z-20 w-full rounded-xl bg-rose-100 text-rose-900 p-3" onClick={clear}>{message} ×</button>}
    <div className="pr-16 sm:pr-20 pt-5 pb-6">
      <div ref={track} data-timeline="" style={{height:(win.end-win.start)*px}} className="relative select-none rounded-xl bg-slate-100 dark:bg-slate-800"
        onPointerMove={move} onPointerUp={finish} onPointerCancel={cancel} onLostPointerCapture={e=>{if(drag.current?.pointer===e.pointerId)cancel()}}>
        <div className="absolute -right-3 inset-y-0 w-0.5 bg-gradient-to-b from-violet-500 to-teal-500 pointer-events-none"/>
        {ticks.map(t=><div key={t} data-tick={t} className="pointer-events-none absolute inset-x-0 border-t border-slate-300/80 dark:border-slate-600" style={{top:(t-win.start)*px}}>
          <span className="absolute left-full ml-[11px] -translate-x-1/2 -translate-y-1/2">
            {t===win.start||t===win.end?<span className={'grid place-items-center size-5 rounded-full shadow text-white '+(t===win.start?'bg-violet-600':'bg-teal-600')}>
              {t===win.start?<Rocket size={13} aria-label="شروع مسیر"/>:<Flag size={13} aria-label="پایان مسیر"/>}</span>:
              <span className="block size-2 rounded-full bg-violet-400 border border-white"/>}
          </span>
          <span className="absolute left-full ml-[22px] w-10 sm:w-12 text-center -translate-y-1/2 font-bold text-[11px] leading-3 tabular-nums">{fa(clock(t))}{t>=1440&&<small className="block text-violet-500">فردا</small>}</span>
        </div>)}
        {gaps.map(g=><button type="button" key={g.start} aria-label={'بازه خالی '+range(g)} disabled={readOnly}
          className="absolute inset-x-0 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-violet-500/10 cursor-crosshair touch-none"
          style={place(g)} onPointerDown={e=>begin(e,g)} onClick={e=>{if(e.detail===0&&!(e.nativeEvent as PointerEvent).pointerType&&!drag.current)select({start:g.start,end:Math.min(g.end,g.start+30)})}}>
            {g.end-g.start>=22&&<span className="flex items-center gap-1 text-[11px]">{!readOnly&&<Plus size={13}/>}خالی · {duration(g.end-g.start)}</span>}
        </button>)}
        {blocks.map(b=>{
          const p=b.plan,foreign=p.plan_date!==date;
          const {Icon,tile,name}=styles[classifyPlanActivityGroup(p,categories)];
          const {done}=progress(p.predicted_minutes,Number(p.performance?.actual_minutes||0));
          const height=place(b).height;
          const study=Number(p.is_study)===1;
          const times=range({start:Math.max(0,b.start),end:b.end});
          const label=heading(p)+' · '+times+' · '+status(p);
          const visibleDone=Math.max(0,Math.min(win.end,b.start+done)-Math.max(win.start,b.start));
          return <div key={p.id} data-slot={p.scheduled_start} style={place(b)} className="absolute inset-x-0 overflow-hidden rounded-xl ring-1 ring-inset ring-white/80 dark:ring-slate-800 mp-time-block">
            <div style={{top:visibleDone*px}} className="absolute inset-x-0 bottom-0 bg-[#7c3aed]/15 border-r-[5px] border-[#7c3aed]"/>
            <div data-done={done} style={{height:visibleDone*px}} className="absolute inset-x-0 top-0 bg-[#10b981]/20 border-r-[5px] border-[#059669]"/>
            <div className="mp-slot" data-study={study}>
              <div className="mp-slot-head">
                {badge(p.priority_code)}
                <button type="button" title={label} disabled={foreign} onClick={()=>height<32?showDetail(p.id):log(p)} className="min-w-0 flex-1 text-right font-extrabold truncate">
                  <span className={'inline-flex align-middle rounded-md p-0.5 ml-1 '+tile}><Icon size={13} aria-label={name}/></span>
                  {heading(p)} {foreign&&formatJalaliWeekdaySlash(p.plan_date)}
                </button>
                <span className="mp-slot-state">{status(p)}</span>
                <button type="button" title="جزئیات فعالیت" onClick={()=>showDetail(p.id)}><Info size={16}/></button>
                {!readOnly&&!foreign&&<>
                  <button type="button" title="ویرایش زمان" onClick={()=>edit(p)}><Pencil size={15}/></button>
                  <button type="button" title="جابه‌جایی" onPointerDown={e=>begin(e,undefined,p)} className="cursor-grab touch-none"><GripVertical size={18}/></button>
                </>}
              </div>
              <div className="mp-slot-data">
                <b>{times}</b><span className="mp-slot-mobile">{status(p)}</span>
                {summary(p)}
              </div>
              <div className="mp-slot-results">
                {study?<MiniResults compact plan={p}/>:<b>واقعی {duration(p.performance?.actual_minutes||0)}</b>}
                {action(p)}
              </div>
            </div>
          </div>
        })}
        {selection&&!readOnly&&<div data-selection={selection.start+'-'+selection.end}
          className="absolute z-10 inset-x-0 rounded-xl ring-2 ring-inset ring-violet-600 bg-violet-300/40 pointer-events-none"
          style={{...place(selection),backgroundImage:'repeating-linear-gradient(135deg,#8b5cf622 0 5px,transparent 5px 10px)'}}>
          {!moving&&<>
            <button type="button" aria-label="جابه‌جایی بازه" className="mp-drag inset-0 cursor-move" style={place(selection).height<28?{top:'50%',height:30,transform:'translateY(-50%)',left:56,right:56}:undefined} onPointerDown={e=>grab(e,'move')}>
              <GripVertical size={20} className="rotate-90 rounded bg-violet-700 text-white"/>
            </button>
            {(['start','end'] as const).map(part=><button type="button" key={part}
              aria-label={part==='start'?'تغییر شروع بازه':'تغییر پایان بازه'}
              className={'mp-drag w-14 h-9 cursor-ns-resize '+(part==='start'?'right-0 top-0 -translate-y-1/2':'left-0 bottom-0 translate-y-1/2')}
              onPointerDown={e=>grab(e,part)}><span className="bg-violet-700 rounded-full w-9 h-3 border-2 border-white shadow"/></button>)}
          </>}
          <div className={'absolute inset-x-0 flex justify-center '+(selection.start-win.start<55?'top-full mt-5':'bottom-full mb-5')}>
            <div className="flex items-center rounded-xl shadow-md bg-violet-700 text-white text-[11px] font-bold">
              {moving?<span className="p-2">{title(moving)} · {range(selection)}</span>:<>
                <button type="button" className="pointer-events-auto px-2 py-2" onClick={()=>{create(selection);clear()}}>ایجاد برنامه · {range(selection)} · {duration(selection.end-selection.start)}</button>
                <button type="button" aria-label="لغو انتخاب" className="pointer-events-auto p-2" onClick={clear}><X size={15}/></button>
              </>}
            </div>
          </div>
        </div>}
      </div>
    </div>
    {detail&&<dialog ref={modal} onClose={()=>showDetail('')} aria-label="جزئیات فعالیت" className="m-auto rounded-3xl w-[min(92vw,400px)] p-5 space-y-4 bg-white dark:bg-slate-900 text-inherit backdrop:bg-slate-950/40">
      <div className="flex items-center gap-2">{badge(detail.priority_code)}<strong className="flex-1 break-words">{heading(detail)}</strong>
        <button type="button" onClick={()=>modal.current?.close()} aria-label="بستن"><X size={18}/></button></div>
      <div className="flex flex-wrap gap-3">
        <b>{detail.scheduled_start==null?'بدون ساعت':range({start:detail.scheduled_start,end:detail.scheduled_start+detail.predicted_minutes})}</b>
        <b>{status(detail)}</b>{summary(detail)}
      </div>
      {Number(detail.is_study)===1?<MiniResults plan={detail}/>:<div>واقعی {duration(detail.performance?.actual_minutes||0)}</div>}
      <div className="flex flex-wrap gap-2">{action(detail)}
        {detail.plan_date===date&&<>
          <button type="button" className="mp-btn-primary rounded-xl p-2" onClick={()=>{modal.current?.close();log(detail)}}>عملکرد</button>
          {!readOnly&&<button type="button" className="mp-btn-surface rounded-xl p-2" onClick={()=>{modal.current?.close();edit(detail)}}>ویرایش برنامه</button>}
        </>}
      </div>
    </dialog>}
  </section>
}
