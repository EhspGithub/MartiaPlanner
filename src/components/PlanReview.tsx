import React, { useState, useEffect } from 'react';
import type { DailyPlanItem as Plan } from '../types';
import { history, unresolved, reasons, type Decision } from '../utils/planDecision';
import { api } from '../services/api';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';
import {
  getTodayISO,
  addDaysISO,
  formatJalaliWeekdaySlash as day,
  toPersianDigits as fa,
} from '../utils/jalali';
import { calculateXpFromPlans, parseLearningQuality0To10 } from '../utils/analyticsEngine';
import { useBackHandler } from '../utils/backNavigationManager.ts';
import { AppSelect } from './ui/AppSelect';

const field = 'rounded-xl bg-[var(--mp-surface)] border border-slate-400/40 p-2.5 text-sm min-w-0';
const key = 'martia_review_time',
  custom = 'martia_review_reasons';
const title = (p: Plan) =>
  [
    p.subject_name_snapshot || p.category_title_snapshot,
    p.unit_title_snapshot,
    p.study_type_title_snapshot,
  ]
    .filter(Boolean)
    .join(' · ');
function extras(): string[] {
  try {
    const list = JSON.parse(safeGetItem(custom) || '[]');
    return Array.isArray(list) ? list.filter((r) => typeof r === 'string') : [];
  } catch {
    return [];
  }
}
export function ReasonSettings() {
  const [list, set] = useState(extras),
    [text, write] = useState(''),
    [editing, edit] = useState('');
  const save = (v: string[]) => {
    if (safeSetItem(custom, JSON.stringify(v))) set(v);
  };
  return (
    <section className="mp-card rounded-2xl p-4 space-y-3 text-sm">
      <h3 className="font-black">علت‌های انجام نشدن فعالیت</h3>
      <p className="text-xs leading-6">
        علت‌های پایه برای مقایسهٔ گزارش‌ها ثابت‌اند. گزینه‌های شخصی این دستگاه را می‌توانی اضافه یا حذف
        کنی. سوابق قبلی حفظ می‌شوند.
      </p>
      <div className="flex gap-2 flex-wrap">
        {[...reasons, ...list].map((r) => (
          <span className="bg-teal-500/10 px-3 py-2 rounded-xl break-all" key={r}>
            {r}{' '}
            {list.includes(r) && (
              <>
                <button
                  className="mx-2 underline"
                  onClick={() => {
                    edit(r);
                    write(r);
                  }}
                >
                  ویرایش
                </button>
                <button
                  aria-label={'حذف ' + r}
                  onClick={() => {
                    save(list.filter((x) => x !== r));
                    edit('');
                    write('');
                  }}
                >
                  ×
                </button>
              </>
            )}
          </span>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim() && ![...list, ...reasons].includes(text.trim())) {
            save(editing ? list.map((r) => (r === editing ? text.trim() : r)) : [...list, text.trim()]);
            write('');
            edit('');
          }
        }}
      >
        <input
          className={field + ' flex-1'}
          placeholder="علت جدید"
          maxLength={48}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <button className="rounded-xl bg-teal-700 text-white px-3">
          {editing ? 'ذخیره' : 'افزودن علت'}
        </button>
        {editing && (
          <button
            type="button"
            onClick={() => {
              edit('');
              write('');
            }}
          >
            انصراف
          </button>
        )}
      </form>
    </section>
  );
}
export function DecisionDialog({
  plan,
  onClose,
  onSave,
}: {
  plan: Plan;
  onClose: () => void;
  onSave: (d: Decision) => Promise<void>;
}) {
  const [kind, choose] = useState<Decision['kind']>('move'),
    [reason, set] = useState(''),
    [to, pick] = useState(''),
    [error, fail] = useState(''),
    [busy, wait] = useState(false);
  const min = plan.plan_date < getTodayISO() ? getTodayISO() : addDaysISO(plan.plan_date, 1);
  useBackHandler(true, 350, onClose, true);
  return (
    <div className="fixed inset-0 z-[150] bg-slate-950/60 p-3 flex items-center justify-center">
      <form
        role="dialog"
        aria-label="تعیین تکلیف"
        className="mp-modal-surface w-full max-w-md p-4 rounded-3xl space-y-4 max-h-[84dvh] overflow-auto text-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          if (kind !== 'cancel' && !reason) {
            fail('لطفاً علت را انتخاب کن.');
            return;
          }
          fail('');
          wait(true);
          try {
            await onSave({
              kind,
              from: plan.plan_date,
              to: kind === 'move' ? to : undefined,
              reason: kind === 'cancel' ? 'تغییر برنامه' : reason,
            });
          } catch (err) {
            fail((err as Error).message);
            wait(false);
          }
        }}
      >
        <h3 className="font-black">تعیین تکلیف · {title(plan)}</h3>
        <div className="grid grid-cols-3 gap-1">
          {(['move', 'skip', 'cancel'] as const).map((k, i) => (
            <button
              type="button"
              key={k}
              aria-pressed={kind === k}
              onClick={() => choose(k)}
              className="py-3 text-xs font-bold bg-slate-400/10 rounded-xl aria-pressed:bg-teal-700 aria-pressed:text-white"
            >
              {['انتقال', 'انجام نشد', 'لغو برنامه'][i]}
            </button>
          ))}
        </div>
        {kind === 'move' && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {Array.from({ length: 6 }, (_, i) => addDaysISO(min, i)).map((d) => (
                <button
                  type="button"
                  className="p-2 rounded-xl text-xs bg-slate-400/10 aria-pressed:bg-teal-700 aria-pressed:text-white"
                  key={d}
                  aria-pressed={to === d}
                  onClick={() => pick(d)}
                >
                  {day(d)}
                </button>
              ))}
            </div>
            <label className="block">
              تاریخ مقصد{' '}
              <input
                className={field + ' w-full'}
                required
                type="date"
                min={min}
                value={to}
                onChange={(e) => pick(e.target.value)}
              />
            </label>
            {to && <p>{day(to)}</p>}
          </>
        )}
        {kind === 'cancel' ? (
          <p>به علت تغییر برنامه لغو می‌شود. سابقهٔ اصلی برای گزارش‌ها محفوظ می‌ماند.</p>
        ) : (
          <label className="block">
            علت {kind === 'move' ? 'انتقال' : 'انجام نشدن'}
            <AppSelect
              required
              className={field + ' w-full mt-1'}
              value={reason}
              onChange={(val) => {
                set(val);
                if (val) fail('');
              }}
            >
              <option value="">انتخاب کن</option>
              {[...reasons, ...extras()].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </AppSelect>
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-3">
          <button disabled={busy} className="bg-teal-700 text-white p-3 rounded-xl flex-1">
            {busy ? 'در حال ثبت…' : 'ثبت تصمیم'}
          </button>
          <button disabled={busy} type="button" onClick={onClose}>
            انصراف
          </button>
        </div>
      </form>
    </div>
  );
}
export function MiniResults({ plan: p, compact=false }: { plan: Plan; compact?:boolean }) {
  const perf = p.performance,
    q = parseLearningQuality0To10(perf?.learning_quality ?? null);
  const count = perf?.exercises_count || 0,
    goal = p.target_exercises || 0;
  function bar(label:string, value:number, target:number, color:string) {
    return <div className="space-y-1 text-xs font-bold">
      <div>{compact&&label==='تمرین'?'تست':label} {perf?fa(value):'—'} {target ? 'از ' + fa(target) : '· بدون هدف'} {label==='زمان' && 'دقیقه'}</div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-400/20">
        <div className={'h-full rounded-full '+color} style={{width:(target ? Math.min(100,100*value/target):0)+'%'}}/>
      </div>
    </div>
  }
  return <div dir="rtl" data-mini={compact||undefined} className="col-span-full w-full grid grid-cols-[2fr_1fr] gap-2 items-center">
    <div className="space-y-3">{bar('زمان',perf?.actual_minutes||0,p.predicted_minutes,'bg-indigo-500')}{bar('تمرین',count,goal,'bg-sky-500')}</div>
    <div className="grid justify-items-center gap-1">
      <div title="کیفیت یادگیری از ۱۰" aria-label="کیفیت یادگیری" className="rounded-full p-1" style={{background:'conic-gradient(#14b8a6 '+(q??0)*10+'%,#94a3b840 0)'}}>
        <div className="grid place-items-center rounded-full bg-white dark:bg-slate-900 size-10 font-black text-sm">{q==null?'—':fa(q)}</div>
      </div>
      {perf&&<bdi dir="ltr" className="text-xs font-black text-amber-700 dark:text-amber-300" title="پاداش همین فعالیت">🪙 {fa(calculateXpFromPlans([p]).totalXp)} XP</bdi>}
    </div>
  </div>;
}
export function ReviewList({
  date,
  plans,
  open,
  log,
  readOnly,
  focus,
}: {
  date: string;
  plans: Plan[];
  open: (p: Plan) => void;
  log: (p: Plan) => void;
  readOnly: boolean;
  focus: number;
}) {
  const [all, set] = useState<Plan[]>([]);
  useEffect(() => {
    let live = true;
    api
      .getPlansByRange('2020-01-01', '2099-12-31')
      .then((rows) => {
        if (live) set(rows);
      })
      .catch(() => set([]));
    return () => {
      live = false;
    };
  }, [date, plans]);
  const past = all
    .filter((p) => p.transfer_history_json)
    .flatMap((p) =>
      history(p)
        .filter((e) => e.from_date === date && e.to_date)
        .map((e) => title(p) + ' ← ' + day(e.to_date!) + (e.reason ? ' · ' + e.reason : '')),
    );
  const pending = plans
    .filter(unresolved)
    .sort((a, b) => (a.priority_rank ?? 99) - (b.priority_rank ?? 99));
  const ref = React.useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (focus && ref.current) {
      ref.current.open = true;
      const el = ref.current;
      const timer = setTimeout(() => el.scrollIntoView({ block: 'start' }), 80);
      return () => clearTimeout(timer);
    }
  }, [focus]);
  return (
    <div className="text-xs space-y-2">
      {past.map((t, i) => (
        <p key={i} className="bg-teal-500/10 rounded-xl p-3">
          منتقل شد · {t}
        </p>
      ))}
      <details ref={ref} className="scroll-mt-24 mp-card rounded-2xl p-3">
        <summary className="font-bold cursor-pointer">
          در انتظار تعیین تکلیف · {fa(pending.length)}
        </summary>
        {pending.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap gap-3 items-center py-3 border-b border-slate-400/20"
          >
            <span className="flex-1">
              {p.priority_code} · {title(p)}
            </span>
            {!readOnly && (
              <>
                <button onClick={() => log(p)}>ثبت عملکرد</button>
                <button
                  disabled={p.id.startsWith('temp-plan-')}
                  onClick={() => open(p)}
                  className="p-2 rounded-lg bg-teal-700 text-white"
                >
                  تعیین تکلیف
                </button>
              </>
            )}
          </div>
        ))}
        <label className="mt-2 block">
          یادآوری پایان روز با زنگ فعال{' '}
          <input
            type="time"
            className={field}
            defaultValue={safeGetItem(key) || '21:00'}
            onChange={(e) => {
              if (e.target.value) {
                safeSetItem(key, e.target.value);
                window.dispatchEvent(new Event('review-time'));
              }
            }}
          />
        </label>
      </details>
    </div>
  );
}
export function ReviewReminder({
  enabled,
  refresh,
  go,
  account,
}: {
  account: string;
  enabled: boolean;
  refresh: number;
  go: () => void;
}) {
  const [notice, set] = useState('');
  const navigate = React.useRef(go);
  navigate.current = go;
  useEffect(() => {
    set('');
    if (!enabled) return;
    let live = true,
      n: Notification | undefined;
    async function check() {
      const now = new Date(),
        date = getTodayISO(),
        time = now.toTimeString().slice(0, 5),
        end = safeGetItem(key) || '21:00';
      const final = time >= end;
      const left =
        Number(end.slice(0, 2)) * 60 + Number(end.slice(3)) - now.getHours() * 60 - now.getMinutes();
      if (!final && (left > 180 || left < 60)) return;
      const stamp = 'martia_last_review_' + account + '_' + (final ? 'end' : 'priority');
      if (safeGetItem(stamp) === date) return;
      const plans = await api.getPlansByDate(date);
      const count = plans.filter((p) => unresolved(p) && (final || /^A/.test(p.priority_code))).length;
      if (!live || !count || safeGetItem(stamp) === date) return;
      safeSetItem(stamp, date);
      const msg =
        fa(count) +
        (final
          ? ' فعالیت امروز هنوز تعیین تکلیف نشده است.'
          : ' کار مهم باقی مانده؛ دوست داری یکی را شروع کنی؟');
      set(msg);
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          n = new Notification('M Planner', { body: msg, tag: 'martia-review' });
          n.onclick = () => {
            window.focus();
            set('');
            navigate.current();
          };
        } catch {}
      }
    }
    const tick = () => void check().catch(() => {});
    tick();
    const t = setInterval(tick, 30000);
    window.addEventListener('review-time', tick);
    return () => {
      live = false;
      clearInterval(t);
      n?.close();
      window.removeEventListener('review-time', tick);
    };
  }, [enabled, refresh, account]);
  return notice ? (
    <aside
      role="status"
      className="fixed z-[90] top-3 inset-x-3 mx-auto max-w-md bg-teal-800 text-white text-sm p-4 rounded-2xl flex items-center justify-between shadow-xl"
    >
      <button
        onClick={() => {
          set('');
          go();
        }}
      >
        {notice} · بررسی
      </button>
      <button aria-label="بستن یادآوری" onClick={() => set('')} className="p-2">
        ×
      </button>
    </aside>
  ) : null;
}
