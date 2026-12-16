import { useSession } from './OnlineStudy';
import { providers, requestAdvice, StudyError, type Turn } from '../services/studyProviders';
import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Send } from 'lucide-react';
import type { DailyPlanItem, DailyTimeBudgetConfig } from '../types';
import { api } from '../services/api';
import { studyAdvice, answer } from '../utils/studyAdvice';
import {
  getTodayISO,
  getPersianWeekDays,
  getJalaliMonthRange,
  formatJalaliCompact,
  toPersianDigits as fa,
} from '../utils/jalali';
import { AppSelect } from './ui/AppSelect';

const input =
  'min-w-0 max-w-full rounded-xl border border-slate-400/40 bg-[var(--mp-surface)] p-2.5 text-sm';
function Chat({ data }: { data: ReturnType<typeof studyAdvice> }) {
  const s = useSession();
  const [online,toggle] = useState(false);
  const [local,setLocal] = useState<Turn[]>([]);
  const [remote,setRemote] = useState<Turn[]>([]);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [text,write] = useState('');
  const pending = React.useRef<AbortController|null>(null);
  const items = online ? remote : local;
  const disabled = busy || (online && !s.saved);
  const stop = () => {
    pending.current?.abort();
    pending.current = null;
  };
  useEffect(() => stop, [s]);
  const send = async (q: string) => {
    const question = q.trim();
    if (!question || pending.current || disabled) return;
    const user: Turn = {role:'user',content:question};
    setError('');
    write('');
    if (!online) {
      setLocal([...local.slice(-38),user,{role:'assistant',content:answer(data,question)}]);
      return;
    }
    if (!s.provider) return;
    const ctrl = new AbortController();
    pending.current = ctrl;
    const timer = setTimeout(()=>ctrl.abort(),60000);
    setBusy(true);
    const context = [data.stats,data.learning,data.trend].join('\n');
    try {
      const content = await requestAdvice(s.provider,s.model,s.token,context,[...remote.slice(-12),user],ctrl.signal);
      if (pending.current === ctrl) setRemote([...remote.slice(-38),user,{role:'assistant',content}]);
    } catch (e) {
      if (pending.current !== ctrl) return;
      write(question);
      setError(ctrl.signal.aborted ? 'زمان انتظار تمام شد. دوباره تلاش کن.' :
        e instanceof StudyError ? e.message : 'اتصال برقرار نشد. اینترنت یا محدودیت اتصال مرورگر به سرویس را بررسی کن.');
    } finally {
      clearTimeout(timer);
      if (pending.current === ctrl) {
        pending.current = null;
        setBusy(false);
      }
    }
  };
  const bottom = React.useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (items.length) bottom.current?.scrollIntoView({ block: 'nearest' });
  }, [items,busy]);
  return (
    <section className="mp-card p-4 rounded-3xl space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">دربارهٔ همین بازه بپرس</h3>
        <div className="flex rounded-2xl bg-slate-400/10 p-1">
          {[false,true].map(mode=><button key={String(mode)} type="button" aria-pressed={online===mode}
            className={'rounded-xl px-4 py-2 text-sm '+(online===mode?'bg-teal-700 text-white':'')}
            onClick={()=>{
              if(online===mode) return;
              stop(); setBusy(false); setError(''); write(''); toggle(mode);
            }}>{mode?'آنلاین':'محلی'}</button>)}
        </div>
      </div>
      {online && <p className="text-xs leading-6">{s.saved && s.provider ? <>
        <bdi dir="ltr">{providers[s.provider].label} · {s.model}</bdi>
        {' '}با هر پیام، خلاصهٔ مطالعه، کیفیت و روند این بازه و حداکثر ۶ پرسش و پاسخ آنلاین قبلی فرستاده می‌شود. اطلاعات شخصی ننویس.
      </> : 'اول در تنظیمات ← تحلیل هوشمند، سرویس و مدل را انتخاب و کلید را ثبت کن.'}</p>}
      <div
        aria-live="polite"
        className="space-y-2 max-h-72 overflow-y-auto text-sm leading-7 break-words"
      >
        {items.map((m,i)=><p key={i} dir="auto" className={'whitespace-pre-wrap '+(m.role==='user'
          ? 'w-fit max-w-[90%] bg-teal-700 text-white px-3 rounded-xl'
          : 'ms-5 p-2 bg-slate-400/10 rounded-xl')}>{m.content}</p>)}
        {busy && <p>در انتظار پاسخ…</p>}
        {error && <p role="alert" className="text-red-600 dark:text-red-300">{error}</p>}
        <div ref={bottom} />
      </div>
      <div className="flex flex-wrap gap-2">
        {['اولویت‌ها چطور بود؟', 'روند مطالعه', 'علت‌ها', online?'برای فردا برنامهٔ مطالعه بده':'چه پیشنهادی داری؟'].map((q) => (
          <button
            key={q}
            disabled={disabled}
            onClick={() => online ? write(q) : send(q)}
            className="bg-teal-500/10 rounded-full px-3 py-2 text-xs"
          >
            {q}
          </button>
        ))}
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
      >
        <input
          aria-label="پرسش"
          disabled={disabled}
          maxLength={online?1500:300}
          className={input + ' flex-1'}
          placeholder="مثلاً چقدر تمرین کردم؟"
          value={text}
          onChange={(e) => write(e.target.value)}
        />
        <button
          aria-label="ارسال پرسش"
          disabled={disabled || !text.trim()}
          className="rounded-xl p-3 bg-teal-700 text-white disabled:opacity-50"
        >
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}
export default function SmartStudy({ refresh }: { refresh: number }) {
  const today = getTodayISO(),
    week = getPersianWeekDays(today)[0].isoDate;
  const [range, choose] = useState('هفتگی'),
    [from, start] = useState(week),
    [to, end] = useState(today),
    [subject, select] = useState('');
  const [budgets, load] = useState<DailyTimeBudgetConfig[]>([]);
  const [plans, set] = useState<DailyPlanItem[]>(),
    [error, fail] = useState(false);
  useEffect(() => {
    let live = true;
    fail(false);
    set(undefined);
    Promise.all([
      api.getPlansByRange('2020-01-01', '2099-12-31'),
      api.getTimeBudgetsByRange('2020-01-01', today).catch(() => []),
    ])
      .then(([rows, times]) => {
        if (live) {
          load(times);
          set(rows);
        }
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [refresh, today]);
  const subjects = useMemo(
    () =>
      new Map(
        (plans || [])
          .filter((p) => p.is_study && p.subject_id)
          .map((p) => [p.subject_id!, p.subject_name_snapshot]),
      ),
    [plans],
  );
  const a =
    range === 'دلخواه'
      ? from
      : range === 'امروز'
        ? today
        : range === 'هفتگی'
          ? week
          : range === 'ماهانه'
            ? getJalaliMonthRange(today).startIso
            : '2020-01-01';
  const b = range === 'دلخواه' ? to : today;
  const data = useMemo(
    () => studyAdvice(plans || [], a, b, today, subject, budgets),
    [plans, a, b, today, subject, budgets],
  );
  return (
    <div className="max-w-4xl mx-auto space-y-4 text-sm leading-7 text-[var(--mp-ink-primary)]">
      <section className="mp-card p-4 md:p-6 rounded-3xl space-y-4">
        <h2 className="flex items-center gap-2 font-black text-lg">
          <Sparkles className="text-teal-600" />
          تحلیل هوشمند
        </h2>
        <p className="text-xs leading-6">
          گزارش روی دستگاهت آماده می‌شود. برای گفت‌وگو می‌توانی حالت محلی یا آنلاین را انتخاب کنی.
        </p>
        <div className="flex gap-1 flex-wrap">
          {['امروز', 'هفتگی', 'ماهانه', 'دلخواه', 'کل دوره'].map((r) => (
            <button
              key={r}
              aria-pressed={r === range}
              className={
                'rounded-xl px-3 py-2 font-bold ' +
                (r === range ? 'bg-teal-700 text-white' : 'bg-slate-400/10')
              }
              onClick={() => choose(r)}
            >
              {r}
            </button>
          ))}
        </div>
        {range === 'دلخواه' && (
          <div className="flex gap-2 flex-wrap">
            <label>
              از{' '}
              <input
                type="date"
                className={input}
                value={from}
                max={today}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              تا{' '}
              <input
                className={input}
                type="date"
                value={to}
                max={today}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </div>
        )}
        <AppSelect
          className={input + ' w-full'}
          value={subject}
          aria-label="درس تحلیل"
          onChange={(val) => select(val)}
        >
          <option value="">همهٔ درس‌ها</option>
          {[...subjects].map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </AppSelect>
      </section>
      {error ? (
        <p role="alert">خواندن سوابق ممکن نشد.</p>
      ) : !plans ? (
        'در حال بررسی…'
      ) : !a || !b || a > b || b > today ? (
        <p role="alert">بازهٔ معتبر تا امروز انتخاب کن.</p>
      ) : (
        <>
          <Chat key={[range, a, b, subject].join(':')} data={data} />
          <section className="mp-card rounded-3xl p-4 md:p-6 space-y-3">
            <h3 className="font-black">
              {range === 'کل دوره'
                ? 'کل دوره'
                : formatJalaliCompact(a) + ' تا ' + formatJalaliCompact(b)}{' '}
              · {subjects.get(subject) || 'همهٔ درس‌ها'}
            </h3>
            <p>{data.stats}</p>
            <p className="bg-teal-500/10 p-3 rounded-2xl">{data.summary}</p>
            <h4 className="font-bold">تکمیل اولویت‌ها</h4>
            <div className="grid grid-cols-3 gap-2">
              {data.groups.map((g) => (
                <div className="rounded-xl bg-slate-400/10 p-2 text-center text-xs" key={g.code}>
                  <b>
                    {g.code} · {g.percent == null ? '—' : fa(g.percent) + '٪'}
                  </b>
                  <div className="my-2 h-1.5 rounded bg-slate-400/20">
                    <div
                      className="h-full rounded bg-teal-500"
                      style={{ width: (g.percent || 0) + '%' }}
                    />
                  </div>
                  {fa(g.count)} از {fa(g.total)}
                </div>
              ))}
            </div>
            <p className="text-xs leading-6">
              امروز هنوز باز است. موارد لغو و بیماری ({fa(data.excluded)}) در درصد اولویت‌ها لحاظ
              نشده‌اند. ترتیب واقعی اجرا از زمان ثبت قابل تشخیص نیست.
            </p>
            <p>{data.causes}</p>
          </section>
        </>
      )}
    </div>
  );
}
