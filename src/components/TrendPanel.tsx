import { useMemo, useState } from 'react';
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from 'recharts';
import { addDaysISO, formatDurationPrimePersian, formatJalaliCompact, getTodayISO, getPersianWeekdayIndex, getJalaliMonthRangeByOffset, isoToJalali, toPersianDigits } from '../utils/jalali';
import { buildTrend, type Interval } from '../utils/xpTrend';
import type { DailyPlanItem } from '../types';
import type { XpLedgerHistoryEvent } from '../utils/analyticsEngine';
import { ShamsiDateField } from './ShamsiDateField';
import { MartiaIcon3D } from './ui/MartiaIcon3D';

const metrics = { earned:'سکه‌های دریافتی', net:'تغییر خالص XP', score:'امتیاز درسی (E)', quality:'کیفیت یادگیری', minutes:'زمان مطالعه', count:'تست و تمرین' };
type Metric = keyof typeof metrics;
const intervals = { day:'روزانه', week:'هفتگی', month:'ماهانه' };
const empty: DailyPlanItem[] = [];

export function TrendPanel({events, plans = empty, start, end, subject}: {
  events: XpLedgerHistoryEvent[]; plans?: DailyPlanItem[]; start:string; end:string; subject?:string;
}) {
  const [metric, select] = useState<Metric>('earned');
  const [interval, group] = useState<Interval>('day');
  const [custom, set] = useState<{start:string; end:string}>();
  const today = getTodayISO();
  const until = custom?.end ?? end;
  const to = until > today && (custom?.start ?? start) <= today ? today : until;
  // Expand small selections to include comparison points, unless the user chose exact dates.
  const fallback = interval === 'day' ? addDaysISO(to,-13)
    : interval === 'week' ? addDaysISO(to, -49 - getPersianWeekdayIndex(to))
    : getJalaliMonthRangeByOffset(to,-5).startIso;
  const from = custom?.start ?? (start > fallback && start <= today ? fallback : start);
  const data = useMemo(() => from > today ? [] : buildTrend(events, plans, from, to, interval), [events, plans, from, to, interval, today]);
  const color = metric === 'earned' ? '#d97706' : metric === 'net' ? '#0d9488' : '#8860ed';
  const format = (v:number) => metric === 'minutes' ? formatDurationPrimePersian(v) : toPersianDigits(String(v).replace('.', '٫'));
  const label = (i:number) => {
    const p = data[i];
    return p.from === p.to ? formatJalaliCompact(p.from) : formatJalaliCompact(p.from) + ' تا ' + formatJalaliCompact(p.to);
  };
  const last = data.at(-1)?.[metric];
  const comparison = useMemo(() => {
    const cur = data.at(-1), prev = data.at(-2);
    if (!cur || !prev || interval === 'day') return prev;
    const offset = interval === 'week' ? getPersianWeekdayIndex(to) : isoToJalali(to).jd - 1;
    const first = interval === 'week' ? addDaysISO(cur.from, -7) : getJalaliMonthRangeByOffset(cur.from, -1).startIso;
    if (prev.from !== first) return undefined;
    const cutoff = addDaysISO(first, offset);
    if (cutoff >= prev.to) return prev;
    return buildTrend(events, plans, first, cutoff, interval)[0];
  }, [data, events, plans, interval, to]);
  const before = comparison?.[metric];
  const comparedTo = comparison && comparison.to !== data.at(-2)?.to ? 'بازهٔ مشابه قبلی' : 'دورهٔ قبل';
  const delta = last != null && before != null ? Math.round((last-before)*100)/100 : null;
  const unit = metric === 'score' ? ' از ۱۰۰' : metric === 'quality' ? ' از ۱۰' : metric === 'net' || metric === 'earned' ? ' XP' : '';
  return (
    <section data-trend className="mp-card scroll-mt-24 rounded-[22px] p-3 sm:p-5 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-black text-sm sm:text-base">
          <MartiaIcon3D name="coin" size={32} />{subject ? 'روند پیشرفت ' + subject : 'روند سکه‌های XP'}
        </h3>
        <div className="flex rounded-full bg-violet-500/10 p-1">
          {(Object.keys(intervals) as Interval[]).map(i =>
            <button type="button" key={i} aria-pressed={i===interval} onClick={()=>group(i)}
              className={'rounded-full px-3 py-1.5 font-bold text-xs ' + (interval===i ? 'mp-btn-primary text-white' : '')}>{intervals[i]}</button>)}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
        <select className="mp-input !w-auto rounded-xl px-2 py-1.5 border border-violet-400/40 bg-transparent text-xs" aria-label="شاخص نمودار" value={metric} onChange={e=>select(e.target.value as Metric)}>
          {(Object.keys(metrics) as Metric[]).slice(0, subject ? undefined : 2).map(k=><option className="bg-white text-slate-900" key={k} value={k}>{metrics[k]}</option>)}
        </select>
        <ShamsiDateField compact label="از" selectedIso={from} onSelectIso={v=>set({start:v,end:v>to?v:to})}/>
        <ShamsiDateField compact label="تا" selectedIso={to} onSelectIso={v=>set({start:v<from?v:from,end:v})}/>
        {custom && <button type="button" onClick={()=>set(undefined)}>بازگشت به بازهٔ پیشنهادی</button>}
      </div>
      <p className="text-xs text-[var(--mp-ink-secondary)]">
        {metric==='earned' ? 'سکه‌هایی که در هر دوره گرفتی، پیش از کسر جریمه.' : metric==='net' ? 'سکه‌های دریافتی هر دوره پس از کسر جریمه‌ها.' : 'هر نقطه از اطلاعات همان دوره حساب می‌شود.'}
        {interval !== 'day' && ' دوره‌های ابتدا و انتهای نمودار ممکن است کامل نباشند.'}
      </p>
      {data.some(p=>p[metric] != null) ? <>
        <div className="flex flex-wrap gap-2 items-center text-xs font-bold">
          <span>{label(data.length-1)}</span>
          <strong style={{color}} className="text-base"><bdi dir="ltr">{last == null ? '—' : format(last)}</bdi>{last != null && unit}</strong>
          {delta != null && <span className="rounded-xl px-2 py-1 bg-violet-500/10">
            {delta===0 ? 'بدون تغییر نسبت به ' + comparedTo : format(Math.abs(delta)) + (delta>0 ? ' بیشتر' : ' کمتر') + ' از ' + comparedTo}
          </span>}
        </div>
        <div dir="ltr" className="h-52 sm:h-60 text-[11px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{top:10,right:23,left:0,bottom:4}}>
              <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#9792b655"/>
              <XAxis dataKey="from" tickFormatter={formatJalaliCompact} minTickGap={25} tickLine={false} stroke="currentColor"/>
              <YAxis width={48} tickFormatter={format} allowDecimals={metric!=='minutes' && metric!=='count'} domain={metric==='quality'?[0,10]:metric==='score'?[0,100]:undefined} axisLine={false} tickLine={false} stroke="currentColor"/>
              <Tooltip content={({active,payload})=>{
                const p = payload?.[0]?.payload;
                return active && p ? <div dir="rtl" className="rounded-xl bg-slate-900 text-white p-3 font-bold">
                  {label(data.findIndex(row => row.from === p.from))}<div>{metrics[metric]} · <bdi dir="ltr">{format(p[metric])}</bdi>{unit}</div>
                </div> : null;
              }}/>
              {metric==='net' && <ReferenceLine y={0} stroke="#94a3b8"/>}
              <Line type="linear" dataKey={metric} stroke={color} strokeWidth={3} dot={data.length<65 || metric==='score' || metric==='quality' ? {r:2.8} : false} isAnimationActive={false}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </> : <p className="text-sm">برای این بازه هنوز اطلاعاتی ثبت نشده.</p>}
    </section>
  );
}
