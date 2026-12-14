import { useSyncExternalStore } from 'react';
import { CircleCheck, CloudDownload, LoaderCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { checkUpdate, nativeInvoke, refreshWeb, type UpdateInfo } from '../services/appUpdate.ts';
import { hasPendingWrites } from '../services/api.ts';
import { snapshotBeforeInstall } from '../utils/updateSafety.ts';
import { APP_VERSION } from '../version.ts';

const messages = {
  idle: 'برای دیدن آخرین نسخه و تغییرات آن، به‌روزرسانی را بررسی کنید.',
  installed: 'به‌روزرسانی با موفقیت انجام شد.',
  incomplete: 'نسخهٔ قبلی هنوز در حال اجراست. اگر نصب را لغو کردید، دوباره بررسی کنید.',
  checking: 'در حال بررسی نسخه‌های منتشرشده…',
  current: 'برنامه به‌روز است.',
  available: 'نسخهٔ جدید آمادهٔ دریافت است.',
  downloading: 'در حال دریافت و بررسی فایل نصب…',
  backup: 'در حال تهیهٔ نسخهٔ پشتیبان روی همین دستگاه…',
  launching: 'در حال شروع به‌روزرسانی…',
  opened: 'نصب را در پنجرهٔ سیستم تأیید کنید. پس از پایان نصب، برنامه را دوباره باز کنید.',
  permission: 'اجازهٔ نصب را در تنظیمات اندروید فعال کنید، سپس به برنامه برگردید و ادامه دهید.',
  error: '',
};
const errors: Record<string,string> = {
  network: 'ارتباط برقرار نشد. اتصال اینترنت را بررسی و دوباره تلاش کنید.',
  limit: 'تعداد درخواست‌ها زیاد است. کمی بعد دوباره امتحان کنید.',
  release: 'فایل معتبر این نسخه هنوز در دسترس نیست. کمی بعد دوباره بررسی کنید.',
  integrity: 'فایل دریافت‌شده معتبر نیست. نصب متوقف شد.',
  disk: 'ذخیرهٔ فایل ممکن نشد. فضای خالی دستگاه را بررسی کنید.',
  installer: 'نصب‌کننده باز نشد. مجوز نصب را بررسی کنید و نسخهٔ فعلی را حذف نکنید.',
  backup: 'ذخیره یا بررسی اطلاعات کامل نشد. برای محافظت از داده‌ها، نصب متوقف شد.',
  platform: 'نصب خودکار روی این دستگاه پشتیبانی نمی‌شود.',
  web: 'نسخهٔ جدید بارگذاری نشد. دوباره تلاش کنید.',
};
interface State { phase: keyof typeof messages; info?: UpdateInfo; progress?: number; error?: string }
const targetKey = 'martia_update_target';
function initialState(): State {
  try {
    const target = localStorage.getItem(targetKey);
    if (target) {
      localStorage.removeItem(targetKey);
      return {phase: target === APP_VERSION ? 'installed' : 'incomplete'};
    }
  } catch { /* Storage availability is checked again before installation. */ }
  return {phase: 'idle'};
}
let state: State = initialState();
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
function set(next: State) {
  state = next;
  listeners.forEach(fn => fn());
}
const busy = (phase: State['phase']) => ['checking','downloading','backup','launching'].includes(phase);

// A tab change must not start another download or discard an Android permission request.
async function runUpdate() {
  if (busy(state.phase)) return;
  const info = state.info;
  let poll: number | undefined;
  try {
    if (!info?.available || state.phase === 'opened' || state.phase === 'error') {
      set({phase: 'checking'});
      const result = await checkUpdate();
      set({phase: result.available ? 'available' : 'current', info: result});
      return;
    }
    if (info.platform === 'portable') {
      window.open(info.download, '_blank', 'noopener,noreferrer');
      return;
    }
    const invoke = nativeInvoke();
    if (info.platform !== 'web') {
      if (!invoke) throw Error('platform');
      set({phase: 'downloading', progress: 0, info});
      poll = window.setInterval(() => {
        invoke<number>('update_progress').then(progress => {
          if (state.phase === 'downloading' && state.info === info) set({...state, progress});
        }).catch(() => {});
      }, 350);
      await invoke('prepare_update', {version: info.version});
    }
    set({phase: 'backup', info});
    await snapshotBeforeInstall(hasPendingWrites).catch(() => { throw Error('backup'); });
    set({phase: 'launching', info});
    // Confirm success only after the target build actually starts.
    let result: string;
    try {
      localStorage.setItem(targetKey, info.version);
      if (info.platform === 'web') return await refreshWeb();
      result = await invoke!<string>('launch_update');
      if (result === 'permission') localStorage.removeItem(targetKey);
    } catch (error) {
      try { localStorage.removeItem(targetKey); } catch { throw Error('backup'); }
      throw error;
    }
    set({phase: result === 'permission' ? 'permission' : 'opened', info});
  } catch (error) {
    const key = error instanceof Error ? error.message : String(error);
    set({phase: 'error', error: errors[key] || errors.network});
  } finally { window.clearInterval(poll); }
}

export function UpdatePanel() {
  const {phase, info, progress, error} = useSyncExternalStore(subscribe, () => state);
  const active = busy(phase);
  const portable = info?.platform === 'portable';
  const label = phase === 'permission' ? 'ادامهٔ نصب' : phase === 'error' ? 'تلاش دوباره' :
    info?.available && phase !== 'opened' ? (portable ? 'دریافت فایل جدید' : 'به‌روزرسانی') : 'بررسی به‌روزرسانی';
  const Icon = phase === 'current' || phase === 'installed' ? CircleCheck : CloudDownload;
  return (
    <section dir="rtl" className="mp-card mx-auto max-w-2xl rounded-[22px] p-5 sm:p-7 space-y-5 text-right">
      <div className="flex items-center gap-3">
        <span className="grid place-items-center rounded-2xl size-12 bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300">
          <Icon aria-hidden="true" />
        </span>
        <div>
          <h3 className="text-base font-black">به‌روزرسانی برنامه</h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">MartiaPlanner</span>
        </div>
      </div>
      <dl className="grid grid-cols-2 rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 py-4 text-center">
        {['نسخهٔ فعلی','آخرین نسخه'].map((title, i) => (
          <div key={title} className={i ? 'border-r border-slate-300 dark:border-slate-600' : ''}>
            <dt className="text-xs font-bold text-slate-600 dark:text-slate-300">{title}</dt>
            <dd dir="ltr" className={'mt-2 font-black text-xl tabular-nums ' + (i && info?.available ? 'text-sky-600 dark:text-sky-300' : '')}>
              {i ? info?.version ?? '—' : APP_VERSION}
            </dd>
          </div>
        ))}
      </dl>
      <p role="status" className={'text-sm font-bold leading-7 ' + (error ? 'text-rose-600 dark:text-rose-300' : '')}>
        {error || messages[phase]}
      </p>
      {phase === 'downloading' && <div className="flex items-center gap-3 text-sm">
        <progress aria-label="درصد دریافت" className="flex-1 min-w-0 h-2 accent-sky-600" value={progress} max={100} />
        <bdi>{progress}%</bdi>
      </div>}
      {info?.available && <div className="text-sm leading-7 space-y-2">
        <h4 className="font-black">تغییرات نسخهٔ جدید</h4>
        {info.changes.length ? <ul className="list-disc pr-5 marker:text-sky-500">
          {info.changes.map((line, i) => <li key={i}>{line}</li>)}
        </ul> : <p>توضیحات این نسخه در دسترس نیست.</p>}
      </div>}
      <button type="button" disabled={active} onClick={runUpdate}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white py-3.5 text-sm font-black disabled:opacity-70">
        {active ? <LoaderCircle className="size-5 animate-spin" /> : <RefreshCw className="size-4" />}
        {active ? 'لطفاً صبر کنید' : label}
      </button>
      <p className="flex gap-2 text-xs leading-6 text-slate-600 dark:text-slate-300">
        <ShieldCheck className="size-5 shrink-0 text-emerald-600" />
        {portable ? 'پیش از باز کردن فایل جدید از اطلاعات خود خروجی پشتیبان بگیرید و آن را در فایل جدید بازیابی کنید.' :
          'پیش از نصب، یک نسخهٔ پشتیبان محلی تهیه می‌شود. برای به‌روزرسانی، برنامهٔ فعلی را حذف نکنید.'}
      </p>
    </section>
  );
}
