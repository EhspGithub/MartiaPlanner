import React, {useSyncExternalStore} from 'react';

import { providers, listStudyModels, StudyError, testStudyConnection, type Provider } from '../services/studyProviders';
import { AppSelect } from './ui/AppSelect';

// Deliberately outside persisted settings, exports, and cloud sync.
const initial = {enabled:false, saved:false, provider:'' as Provider | '', model:'', token:'', models:{} as Record<string,string>};
let session = initial;
const listeners = new Set<() => void>();
function subscribe(fn:()=>void) {
  listeners.add(fn);
  return () => {listeners.delete(fn)};
}
function update(next:typeof initial, save=false) {
  session = {...next,saved:save};
  listeners.forEach(fn=>fn());
}
export function clearStudySession() { update(initial); }
export const useSession = () => useSyncExternalStore(subscribe,()=>session);
const samples = {openai:'sk-proj-…',gemini:'AQ.… / AIza…',claude:'sk-ant-api03-…'};
const field = 'w-full rounded-xl border border-slate-400/40 bg-transparent p-2';
export function OnlineSettings() {
  const s = useSession();
  const [result, setResult] = React.useState<{state:'busy'|'error'|'ok'; text:string} | null>(null);
  const active = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    setResult(null);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [s.provider, s.model, s.token, s.enabled]);

  async function testConnection() {
    if (!s.provider || !s.token || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const timer = setTimeout(() => controller.abort(), 30000);
    setResult({state:'busy', text:'در انتظار پاسخ مدل…'});
    try {
      await testStudyConnection(s.provider, s.model, s.token, controller.signal);
      if (active.current === controller) setResult({state:'ok', text:'اتصال موفق بود. مدل انتخابی با این کلید پاسخ داد.'});
    } catch (error) {
      if (active.current !== controller) return;
      const text = controller.signal.aborted ? 'در ۳۰ ثانیه پاسخی نرسید. دوباره تلاش کن.'
        : error instanceof StudyError ? error.message
        : !navigator.onLine ? 'دستگاه آفلاین است. اینترنت را وصل کن.'
        : 'پاسخی از سرویس نرسید. اتصال اینترنت یا محدودیت مرورگر را بررسی کن.';
      setResult({state:'error', text});
    } finally {
      clearTimeout(timer);
      if (active.current === controller) active.current = null;
    }
  }
  const [loading,setLoading] = React.useState(false);
  const [notice,setNotice] = React.useState('');
  const listing = React.useRef<AbortController|null>(null);
  React.useEffect(()=>{
    setLoading(false);
    setNotice('');
    return ()=>{listing.current?.abort(); listing.current=null;};
  },[s.token,s.provider,s.enabled]);

  async function refreshModels() {
    if (!s.provider || !s.token || listing.current) return;
    const ctrl = new AbortController();
    listing.current = ctrl;
    const timer = setTimeout(()=>ctrl.abort(),20000);
    setLoading(true);
    setNotice('');
    try {
      const models = await listStudyModels(s.provider,s.token,ctrl.signal);
      if (listing.current !== ctrl || session.provider!==s.provider || session.token!==s.token) return;
      const count = Object.keys(models).length;
      if (!count) {
        setNotice('مدل گفت‌وگویی پیدا نشد. فهرست قبلی حفظ شد.');
        return;
      }
      if (session.model && !Object.hasOwn(models,session.model) && !Object.hasOwn(providers[s.provider].models,session.model)) {
        update({...session,models,model:''});
      } else update({...session,models},session.saved);
      setNotice(count.toLocaleString('fa-IR')+' مدل دریافت شد. برای بررسی دسترسی و سهمیه، تست اتصال را بزن.');
    } catch(error) {
      if (listing.current===ctrl) setNotice(ctrl.signal.aborted?'زمان دریافت فهرست تمام شد.':
        error instanceof StudyError?error.message:'فهرست دریافت نشد. اینترنت و دسترسی سرویس را بررسی کن.');
    } finally {
      clearTimeout(timer);
      if (listing.current===ctrl) {listing.current=null;setLoading(false);}
    }
  }
  const selected = s.provider ? providers[s.provider] : null;
  const fallback = Object.entries<string>(selected?.models ?? {}).filter(([id])=>!Object.hasOwn(s.models,id));
  return <div className="space-y-3 text-sm leading-7">
    <label className="flex items-center gap-2 font-bold">
      <input type="checkbox" checked={s.enabled} onChange={e=>update(e.target.checked?{...s,enabled:true}:initial)}/>
      تحلیل آنلاین در این نشست
    </label>
    {s.enabled && <>
      <p>فقط از کلید شخصی خودت روی دستگاه مورد اعتماد استفاده کن. درخواست ممکن است هزینه داشته باشد. با خاموش کردن این گزینه یا بارگذاری دوباره، کلید پاک می‌شود.</p>
      <label className="block">سرویس هوش مصنوعی
        <AppSelect className={field + ' mt-1'} value={s.provider} onChange={val=>update({...initial,enabled:true,provider:val as Provider | ''})}>
          <option value="">انتخاب سرویس</option>
          {Object.entries(providers).map(([key,item])=><option value={key} key={key}>{item.label}</option>)}
        </AppSelect>
      </label>
      {selected && <>
        <label className="block">مدل
          <AppSelect className={field + ' mt-1'} value={s.model} onChange={val=>update({...s,model:val})}>
            <option value="">انتخاب مدل</option>
            {Object.keys(s.models).length>0 && <optgroup label="مدل‌های دریافتی از سرویس">
              {Object.entries(s.models).map(([id,label])=><option value={id} key={id}>{label}</option>)}
            </optgroup>}
            {fallback.length>0 && <optgroup label="مدل‌های پیشنهادی برنامه">
              {fallback.map(([id,label])=><option value={id} key={id}>{label}</option>)}
            </optgroup>}
          </AppSelect>
        </label>
        <p>{selected.guide}{' '}
          <a href={selected.keys} target="_blank" rel="noopener noreferrer" className="font-bold text-indigo-700 underline dark:text-indigo-300">
            دریافت کلید از {selected.label} ↗
          </a>
        </p>
        <label className="block">کلید API
          <input dir="ltr" className={field+' placeholder:text-slate-400'} placeholder={samples[s.provider as Provider]} type="password" autoComplete="off" value={s.token} onChange={e=>update({...s,token:e.target.value.trim(),models:{},model:Object.hasOwn(selected.models,s.model)?s.model:''})}/>
        </label>
        <button type="button" disabled={!s.token || loading} onClick={refreshModels} className="rounded-xl border border-teal-600 px-4 py-2 font-bold disabled:opacity-50">
          {loading?'در حال دریافت…':'دریافت مدل‌های سرویس'}
        </button>
        <p role="status" className="text-xs leading-6">{notice}</p>
      </>}
      {s.model && <>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!s.token || s.saved}
        onClick={()=>update(s,true)} className="rounded-xl bg-teal-700 text-white px-4 py-2 disabled:opacity-60">
        {s.saved?'ثبت شد':'ثبت تنظیمات'}
          </button>
          <button type="button" disabled={!s.token || result?.state==='busy'} onClick={testConnection}
            className="rounded-xl border border-teal-600 px-4 py-2 font-bold disabled:opacity-50">
            تست اتصال
          </button>
        </div>
        <p className="text-xs">تست یک پیام کوتاه بدون سوابق مطالعه می‌فرستد و ممکن است از سهمیهٔ API کم کند.</p>
        <div role="status" className={result?.state==='error'?'text-red-700 dark:text-red-300':result?.state==='ok'?'text-teal-700 dark:text-teal-300':''}>
          {result?.text}
        </div>
      </>}
      {s.saved && <p role="status">برای این نشست ثبت شد. در تحلیل هوشمند «آنلاین» را بزن.</p>}
    </>}
  </div>
}
