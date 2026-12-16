import { interpretation, relatedSettings } from '../utils/metricGuide';
import { metricGraph } from '../utils/metricGraph';
import React, { useState, useSyncExternalStore } from 'react';
import {
  getAnalyticsCoefficients, COEFFICIENT_METADATA_CATALOG,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT as event,
} from '../utils/analyticsCoefficients';
import { toPersianDigits as fa } from '../utils/jalali';
import { AppSelect } from './ui/AppSelect';

function subscribe(refresh: () => void) {
  window.addEventListener(event, refresh);
  return () => window.removeEventListener(event, refresh);
}
function useSettings() {
  return useSyncExternalStore(subscribe, getAnalyticsCoefficients, getAnalyticsCoefficients);
}

export function PenaltyRule() {
  const c = useSettings();
  return (
    <p className="rounded-xl bg-amber-500/10 px-3">
      {fa(
        `روز مؤثر یعنی تحقق دست‌کم ${c.effectiveDayFulfillmentThresholdPct}٪ برنامه، یا حداقل ${c.effectiveDayMinStudyMinutes} دقیقه با یک کار درسی کامل یا ناقص دارای تلاش و کیفیت ثبت‌نشده یا حداقل ${c.effectiveDayMinQualityScore} از ده. پایه برابر ${c.globalBasePenaltyRatePct}٪ میانگین پاداش مثبت روزهای مؤثر قبلی (بدون سابقه، میانگین ${c.globalFallbackAvgDailyXp}) در محدودهٔ ${c.globalBasePenaltyMinXp} تا ${c.globalBasePenaltyMaxXp} است. ضریب تکرار از یک شروع می‌شود و هر بار ${c.globalStreakEscalationStep} تا سقف ${c.globalStreakEscalationCap} بیشتر می‌شود.`,
      )}
    </p>
  );
}

export function MetricMap() {
  const settings = useSettings();
  const graph = metricGraph(settings);
  const [overview, setOverview] = useState(false);
  const [id, select] = useState('E');
  const related = COEFFICIENT_METADATA_CATALOG.filter(item=>relatedSettings[id]?.includes(item.key));
  const [zoom, setZoom] = useState(1);
  const view = React.useRef<HTMLDivElement>(null);
  const [title, rule, inputs] = graph[id];
  const before = Object.entries(inputs);
  const after = Object.entries(graph).flatMap(([key, [, , edges]]) => (edges[id] ? [[key, edges[id]]] : []));
  const height = Math.max(2, before.length, after.length) * 78;
  const center = height / 2;
  const width = 980;
  React.useEffect(() => {
    const el = view.current;
    if (el) el.scrollTo((width * zoom - el.clientWidth) / 2, (height * zoom - el.clientHeight) / 2);
  }, [id, zoom, height]);
  const drag = React.useRef<{ x: number; y: number } | null>(null);
  // Expand each dependency once. Shared inputs remain clickable references.
  const expanded = new Set<string>();
  const outputs = new Set(Object.values(graph).flatMap(([, , edges]) => Object.keys(edges)));
  function branch(key: string, via?: string): React.ReactNode {
    const [name, , edges] = graph[key];
    const children = expanded.has(key) ? [] : Object.entries(edges);
    expanded.add(key);
    return (
      <li key={key} className="relative py-1">
        <div className="flex items-center gap-2">
          {via && (
            <span className="text-[11px] text-teal-700 dark:text-teal-300 border-b border-teal-400 px-2">
              → {fa(via)}
            </span>
          )}
          <button
            type="button"
            className="rounded-lg border border-indigo-300 bg-indigo-50 dark:bg-indigo-950 px-3 py-2 font-bold"
            onClick={() => {
              select(key);
              setOverview(false);
            }}
          >
            {name}
          </button>
        </div>
        {children.length > 0 && (
          <ul className="mr-4 pr-3 border-r-2 border-teal-400/60">
            {children.map(([k, v]) => branch(k, v))}
          </ul>
        )}
      </li>
    );
  }
  return (
    <section className="rounded-3xl border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-900 p-4 space-y-3 min-w-0">
      <h2 className="font-extrabold">۳. نقشهٔ ارتباط شاخص‌ها و ضرایب فعلی</h2>
      <p className="text-xs leading-6">
        از راست به چپ بخوان. روی هر گره بزن تا مسیرهای ورودی و خروجی آن را ببینی. برای جابه‌جایی، زمینه را
        بکش. وزن هر ورودی بر مجموع وزن‌های معتبر تقسیم می‌شود.
      </p>
      <div className="flex flex-wrap gap-2 items-center text-sm font-bold">
        <button
          type="button"
          aria-expanded={overview}
          className="rounded-xl bg-indigo-700 text-white p-2"
          onClick={() => setOverview(!overview)}
        >
          همهٔ مسیرها
        </button>
        <AppSelect
          aria-label="مرکز نقشه"
          className="max-w-full rounded-xl bg-indigo-50 dark:bg-slate-800 border border-indigo-200/70 dark:border-slate-700 px-3 py-2 text-sm font-bold"
          value={id}
          onChange={(val) => {
            select(val);
            setOverview(false);
          }}
        >
          {Object.entries(graph).map(([key, [name]]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </AppSelect>
        <button
          type="button"
          className="size-10 rounded-xl border"
          aria-label="کوچک‌نمایی"
          onClick={() => setZoom((z) => Math.max(0.3, z - 0.1))}
        >
          −
        </button>
        <button type="button" className="p-2" aria-label="اندازهٔ اصلی" onClick={() => setZoom(1)}>
          {fa(Math.round(zoom * 100))}٪
        </button>
        <button
          type="button"
          className="size-10 rounded-xl border"
          aria-label="بزرگ‌نمایی"
          onClick={() => setZoom((z) => Math.min(2, z + 0.1))}
        >
          +
        </button>
        <button
          type="button"
          className="p-2 text-indigo-600 dark:text-indigo-300"
          onClick={() => setZoom(Math.min(1, (view.current?.clientWidth || width) / width))}
        >
          نمای کامل مسیر
        </button>
      </div>
      {overview && (
        <div className="overflow-auto max-h-96 rounded-xl border p-3">
          <p className="text-xs mb-2">
            زیر هر نتیجه، ورودی‌های آن را ببین. شاخه‌های مشترک فقط بار اول باز می‌شوند. با انتخاب هر عنوان به
            جزئیات آن برو.
          </p>
          <ul className="w-max text-xs whitespace-nowrap" style={{ zoom }}>
            {Object.keys(graph)
              .filter((key) => !outputs.has(key))
              .map((key) => branch(key))}
          </ul>
        </div>
      )}
      <div
        className="bg-indigo-50 dark:bg-indigo-950 rounded-xl px-4 py-2 text-sm leading-7"
        aria-live="polite"
      >
        <b>{title}</b>
          <p className="my-1 text-sm leading-7">{interpretation[id]}</p>
          <p><bdi dir="rtl">{fa(rule)}</bdi></p>
          <Formula id={id} />
          {related.length>0 && <details key={id} className="mt-2 text-start">
            <summary className="cursor-pointer font-bold">ضرایب مؤثر ({fa(related.length)})</summary>
            {related.map(item=><div className="mt-2 border-t border-slate-400/25 pt-2" key={item.key}>
              <b>{item.titleFa} · <bdi>{fa(settings[item.key])}</bdi> {item.unitLabelFa}</b>
              <p>{item.descriptionFa} {item.impactExplanationFa}</p>
            </div>)}
          </details>}
      </div>
      <div
        ref={view}
        dir="ltr"
        tabIndex={0}
        aria-label="مسیر محاسبه"
        className="max-h-96 overflow-auto cursor-grab rounded-xl bg-slate-50 dark:bg-slate-950 select-none"
        style={{
          backgroundImage: 'radial-gradient(#94a3b845 1px, transparent 1px)',
          backgroundSize: '16px 16px',
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || (e.target as HTMLElement).closest('button')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = {
            x: e.clientX + e.currentTarget.scrollLeft,
            y: e.clientY + e.currentTarget.scrollTop,
          };
        }}
        onLostPointerCapture={() => (drag.current = null)}
        onPointerMove={(e) => {
          if (drag.current) e.currentTarget.scrollTo(drag.current.x - e.clientX, drag.current.y - e.clientY);
        }}
      >
        <div style={{ width: width * zoom, height: height * zoom, overflow: 'hidden' }}>
          <div
            className="relative text-xs font-bold"
            style={{ width, height, transform: 'scale(' + zoom + ')', transformOrigin: 'top left' }}
          >
            <div
              dir="rtl"
              className="absolute bg-indigo-700 text-white rounded-2xl flex items-center justify-center text-center shadow-lg"
              style={{ left: 400, width: 180, height: 70, top: center - 35 }}
            >
              {title}
            </div>
            {[before, after].map((list, side) =>
              list.map(([key, label], i) => {
                const y = center + (i - (list.length - 1) / 2) * 78;
                const end = center + ((i - (list.length - 1) / 2) * 54) / list.length;
                const color = side ? '#0d9488' : '#818cf8';
                return (
                  <React.Fragment key={key}>
                    <svg
                      className="absolute inset-0 pointer-events-none"
                      width={width}
                      height={height}
                      aria-hidden
                    >
                      <path
                        d={
                          side
                            ? `M400 ${end} C350 ${end} 370 ${y} 310 ${y} H204`
                            : `M776 ${y} H670 C610 ${y} 630 ${end} 580 ${end}`
                        }
                        fill="none"
                        stroke={color}
                        strokeWidth="2"
                      />
                      <path d={`M${side ? 204 : 580} ${side ? y : end} l9 -4 v8 Z`} fill={color} />
                    </svg>
                    <span
                      dir="rtl"
                      className="absolute text-center bg-slate-50 dark:bg-slate-950 rounded px-1 text-[11px]"
                      style={{ left: side ? 211 : 617, top: y - 26, width: 151 }}
                    >
                      {fa(label)}
                    </span>
                    <button
                      type="button"
                      dir="rtl"
                      title={fa(graph[key][1])}
                      className="absolute border-2 rounded-xl bg-white dark:bg-slate-900 hover:shadow-md"
                      style={{
                        left: side ? 14 : 776,
                        width: 190,
                        height: 54,
                        top: y - 27,
                        borderColor: color,
                      }}
                      onClick={() => select(key)}
                    >
                      {graph[key][0]}
                    </button>
                  </React.Fragment>
                );
              }),
            )}
          </div>
        </div>
      </div>
      <details className="text-xs leading-7">
        <summary className="cursor-pointer font-bold">فهرست مسیرها و ضرایب این گره</summary>
        {[before, after].map((list, i) => (
          <div key={i}>
            <b>{i ? 'اثر بر' : 'ورودی از'}</b>
            {list.map(([key, label]) => (
              <button
                type="button"
                className="block text-right text-indigo-700 dark:text-indigo-300"
                key={key}
                onClick={() => select(key)}
              >
                {graph[key][0]} · {fa(label)}
              </button>
            ))}
          </div>
        ))}
      </details>
    </section>
  );
}

function Formula({id}:{id:string}) {
  const ratios: Record<string,string[]> = {
    T:['T','۱۰۰ × زمان مطالعه','هدف زمان'],
    Q:['Q','۱۰۰ × تمرین انجام‌شده','هدف تمرین'],
    Qw:['Qw','جمع (زمان × کیفیت)','زمان نمره‌دار'],
    share:['سهم مطالعه','۱۰۰ × زمان مطالعه','ظرفیت روز'],
    subjectShare:['سهم درس','۱۰۰ × زمان درس','کل مطالعه'],
    E:['E','Σ (wᵢ × xᵢ)','Σ wᵢ'], Es:['Eₛ','Σ (wᵢ × xᵢ)','Σ wᵢ'],
    DS:['DS','Σ (wᵢ × xᵢ)','Σ wᵢ'], C:['C','Σ (wᵢ × xᵢ)','Σ wᵢ'],
    F:['Fd','Σ (wᵢ × xᵢ)','Σ wᵢ'], mastery:['Mastery','Σ (wᵢ × xᵢ)','Σ wᵢ'],
    period:['امتیاز بازه','جمع امتیاز روزها','تعداد روزهای معتبر'],
  };
  if(!ratios[id]) return null;
  const [symbol,top,bottom]=ratios[id];
  const capped=id==='T'||id==='Q';
  return <div className="my-2 text-center">
    <div dir="ltr" className="inline-flex max-w-full items-center gap-2 rounded-xl bg-sky-500/10 px-3 py-2 text-sm">
      <bdi>{symbol==='Qw'?<>Q<sub>w</sub></>:symbol==='Fd'?<>F<sub>d</sub></>:symbol}</bdi>
      <span>{capped?'= min(100,':'='}</span>
      <span className="inline-grid text-center">
        <bdi className="border-b border-current pb-1">{top}</bdi><bdi className="pt-1">{bottom}</bdi>
      </span>{capped&&')'}
    </div>
    {top.includes('Σ')&&<p>هر x مقدار یک ورودی و w وزن آن است. فقط ورودی‌های معتبر را حساب کن.</p>}
  </div>
}
