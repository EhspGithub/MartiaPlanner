import { useEffect, useState } from 'react';

// Never reload an open form automatically when Workbox replaces the worker.
export function UpdateNotice() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator) || location.protocol === 'file:') return;
    const sw = navigator.serviceWorker;
    let previous = sw.controller;
    let checked = Date.now();
    const changed = () => {
      if (previous && sw.controller && previous !== sw.controller) setReady(true);
      previous = sw.controller;
    };
    const check = () => {
      if (document.hidden || !navigator.onLine || Date.now() - checked < 30 * 60_000) return;
      checked = Date.now();
      void sw.getRegistration().then(reg => reg?.update()).catch(() => {});
    };
    sw.addEventListener('controllerchange', changed);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('online', check);
    return () => {
      sw.removeEventListener('controllerchange', changed);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('online', check);
    };
  }, []);
  if (!ready) return null;
  return (
    <div role="status" className="mp-card m-2 flex flex-wrap items-center justify-center gap-3 rounded-2xl p-3 text-xs font-bold">
      <span>نسخهٔ تازه آماده است. اول تغییراتت را ذخیره کن.</span>
      <button className="rounded-xl bg-indigo-600 px-3 py-2 text-white" onClick={() => location.reload()}>بارگذاری مجدد</button>
      <button className="p-2" onClick={() => setReady(false)}>بعداً</button>
    </div>
  );
}
