import { useMemo, useState } from 'react';
import { LineChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, ReferenceLine } from 'recharts';
import { addDaysISO, formatDurationPrimePersian, formatJalaliCompact, formatJalaliShortMonthDay, toPersianDigits } from '../utils/jalali';
import { buildTrend, reportTrend, trendTotals, openingBalance } from '../utils/xpTrend';
import type { DailyPlanItem } from '../types';
import type { XpLedgerHistoryEvent, DailyPerformanceEvaluation } from '../utils/analyticsEngine';
import { XpCoinBadge } from './XpCoinBadge';
import { AppSelect } from './ui/AppSelect';

const metrics = {
  earned: 'سکه‌های پاداش XP', net: 'تغییر خالص سکه‌ها', minutes: 'زمان مطالعه',
  count: 'تست و تمرین', quality: 'کیفیت یادگیری', score: 'امتیاز آموزشی (E)',
};
export type TrendMetric = keyof typeof metrics;
const empty: DailyPlanItem[] = [];

export function TrendPanel({events, plans = empty, start, end, subject, days, selected, onSelect}: {
  events: XpLedgerHistoryEvent[]; plans?: DailyPlanItem[]; start:string; end:string; subject?:string;
  days?: DailyPerformanceEvaluation[]; selected?: TrendMetric; onSelect?: (m:TrendMetric) => void;
}) {
  const [localMetric, setLocalMetric] = useState<TrendMetric>('earned');
  const metric = selected ?? localMetric;
  const xp = metric === 'earned' || metric === 'net';
  const target = metric === 'minutes' ? 'expected' : metric === 'count' ? 'target' : null;
  const interval = days || end <= addDaysISO(start, 44) ? 'day' : end <= addDaysISO(start, 179) ? 'week' : 'month';
  const data = useMemo(() => days ? reportTrend(events, days) : buildTrend(events, plans, start, end, interval),
    [events, days, plans, start, end, interval]);
  const totals = useMemo(() => trendTotals(data), [data]);
  const opening = useMemo(() => subject ? null : openingBalance(events, start), [events, subject, start]);
  const color = metric === 'earned' ? '#d97706' : metric === 'net' ? '#0d9488' : '#8860ed';
  const format = (v:number) => metric === 'minutes' ? formatDurationPrimePersian(v) : toPersianDigits(String(v).replace('.', '٫'));
  const unit = metric === 'score' ? ' از ۱۰۰' : metric === 'quality' ? ' از ۱۰' : '';
  const label = (p:typeof data[number]) => p.from === p.to ? formatJalaliCompact(p.from)
    : formatJalaliCompact(p.from) + ' تا ' + formatJalaliCompact(p.to);
  const showTarget = target && data.some(p => p[target] != null && p[target] > 0);
  const last = data.at(-1);
  const value = last?.[metric];
  const dots = data.length <= 60 || metric === 'quality' || metric === 'score';
  return (
    <section data-trend className="mp-card scroll-mt-24 rounded-[22px] p-3 sm:p-5 space-y-3 min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-black text-sm sm:text-base">
          {xp && <XpCoinBadge size="lg" />}{subject ? 'روند پیشرفت ' + subject : '۱. روند ' + metrics[metric]}
        </h3>
        <AppSelect
          className="max-w-full rounded-xl px-3 py-2 border border-violet-400/40 bg-[var(--mp-surface)] text-xs font-bold min-w-[148px]"
          aria-label="شاخص نمودار"
          value={metric}
          onChange={val=>(onSelect ?? setLocalMetric)(val as TrendMetric)}
        >
          {Object.entries(metrics).map(([k,title])=><option key={k} value={k}>{title}</option>)}
        </AppSelect>
      </div>
      <div className="flex flex-wrap gap-2 items-center text-xs text-[var(--mp-ink-secondary)]">
        <span>{start === end ? formatJalaliCompact(start) : formatJalaliCompact(start) + ' تا ' + formatJalaliCompact(end)}</span>
        {interval !== 'day' && <span>{interval === 'week' ? 'هفتگی' : 'ماهانه'} در محدودهٔ انتخابی</span>}

        {showTarget && <span className="font-bold">خط پیوسته برای عملکرد واقعی و خط‌چین برای برنامه است.</span>}
      </div>
      {xp && last && (
        <div className="space-y-2 text-xs leading-6">
          <p className="text-[var(--mp-ink-secondary)]">
            {metric === 'earned'
              ? 'هر نقطه نشان می‌دهد چقدر پاداش گرفته‌ای. کسرها از این عدد کم نمی‌شوند.'
              : 'هر نقطه نشان می‌دهد موجودی چقدر تغییر کرده است. بالای صفر یعنی افزایش و پایین صفر یعنی کاهش. این عدد با موجودی کل فرق دارد.'}
          </p>
          <dl className="grid grid-cols-3 gap-1.5 text-center" aria-label="حساب سکه‌های بازه">
            {([['earned','پاداش'],['deducted','کسر'],['net','تغییر خالص']] as const).map(([key,title]) => (
              <div key={key} className={'rounded-xl px-1 py-2 min-w-0 ' + (key === metric
                ? metric === 'net' ? 'bg-teal-500/15 ring-1 ring-teal-600' : 'bg-amber-400/15 ring-1 ring-amber-500'
                : 'bg-slate-400/10')}>
                <dt>{title}</dt>
                <dd dir="ltr" className="text-sm font-black tabular-nums break-words">
                  {key === 'net' && totals.net > 0 ? '+' : ''}{format(totals[key])}
                </dd>
              </div>
            ))}
          </dl>
          {metric === 'net' && opening !== null && (
            <p>موجودی ابتدای بازه <b>{format(opening)}</b> · پایان بازه <b>{format(Math.round((opening + totals.net) * 100) / 100)}</b></p>
          )}
          <p className="text-[var(--mp-ink-secondary)]">{totals.deducted === 0
            ? 'در این بازه کسری نداشتی، پس پاداش و تغییر خالص برابرند.'
            : 'تغییر خالص از کم کردن کسرها از مجموع پاداش‌های همین بازه به دست می‌آید.'}</p>
        </div>
      )}
      {!last || !data.some(p=>p[metric] != null) ? <p className="text-sm">برای این شاخص در این بازه اطلاعاتی ثبت نشده.</p> : <>
        {!xp && data.length === 1 && <p className="flex items-center gap-1 text-sm font-bold">
          {metrics[metric]} <bdi dir="ltr">{format(value!)}</bdi>{unit}
          {target && showTarget && <span>از {format(last[target]!)}</span>}
        </p>}
        <div dir="ltr" className="h-48 sm:h-56 text-[11px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{top:10,right:23,left:0,bottom:4}}>
              <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#9792b655"/>
              <XAxis dataKey="from" tickFormatter={formatJalaliShortMonthDay} minTickGap={24} tickLine={false} stroke="currentColor"/>
              <YAxis width={48} tickFormatter={format} allowDecimals={metric!=='minutes' && metric!=='count'}
                domain={metric==='quality'?[0,10]:metric==='score'?[0,100]:undefined} axisLine={false} tickLine={false} stroke="currentColor"/>
              <Tooltip content={({active,payload})=>{
                const p: typeof data[number] | undefined = payload?.[0]?.payload;
                return active && p ? <div dir="rtl" className="rounded-xl bg-slate-900 text-white p-3 font-bold">
                  {label(p)}
                  {!xp && <div>{metrics[metric]} · <bdi dir="ltr">{p[metric] == null ? '—' : format(p[metric])}</bdi>{unit}</div>}
                  {xp && <div>پاداش {format(p.earned)} · کسر {format(Math.round((p.earned - p.net) * 100) / 100)} · خالص <bdi dir="ltr">{format(p.net)}</bdi></div>}
                  {target && showTarget && <div>برنامه · {p[target] == null ? '—' : format(p[target])}</div>}
                </div> : null;
              }}/>
              {metric==='net' && <ReferenceLine y={0} stroke="#94a3b8"/>}
              {target && showTarget && <Line type="monotone" dataKey={target} stroke="#0ea5e9" strokeDasharray="5 4"
                strokeWidth={2} dot={dots ? {r:3} : false} isAnimationActive={false}/>}
              <Line type="monotone" dataKey={metric} stroke={color} strokeWidth={3} dot={dots ? {r:3} : false} isAnimationActive={false}/>
            </LineChart>
          </ResponsiveContainer>
        </div>
      </>}
    </section>
  );
}
