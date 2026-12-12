import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Wrench,
  CheckCircle2,
  Copy,
  Check,
  ShieldAlert,
  Database,
  RefreshCw,
  RotateCcw,
  Download,
} from 'lucide-react';
import {
  firebaseCloudSync,
  FIREBASE_CONFIG_METADATA,
  SUPABASE_SETUP_SQL_SCRIPT,
  SUPABASE_MIGRATION_VERSION,
  extractSupabaseProjectRef,
  type CloudSyncStatus,
  type CloudProviderType,
} from '../services/firebaseCloudSync.ts';
import {
  SUPABASE_SETUP_SQL_PART1,
  SUPABASE_SETUP_SQL_PART2,
} from '../services/supabaseSchemaSql.ts';
import { FIRESTORE_RULES_CONTENT } from '../services/firestoreRulesExport.ts';
import {
  getCloudInfrastructureSnapshot,
  isSupabaseServiceRoleKey,
} from '../config/cloudInfrastructure.ts';

interface CloudInfrastructureDrawerProps {
  open: boolean;
  onClose: () => void;
  status: CloudSyncStatus;
}

export const CloudInfrastructureDrawer: React.FC<CloudInfrastructureDrawerProps> = ({
  open,
  onClose,
  status,
}) => {
  const infra = getCloudInfrastructureSnapshot();
  const [sbUrlInput, setSbUrlInput] = useState<string>(status.supabaseUrl);
  const [sbKeyInput, setSbKeyInput] = useState<string>(status.supabaseAnonKey);
  const [publicUrlInput, setPublicUrlInput] = useState<string>(infra.publicAppUrl);
  const [showSql, setShowSql] = useState<boolean>(status.needsSupabaseTableSetup);
  const [copiedSqlKey, setCopiedSqlKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSbUrlInput(status.supabaseUrl);
    setSbKeyInput(status.supabaseAnonKey);
    if (status.needsSupabaseTableSetup) setShowSql(true);
  }, [status.supabaseUrl, status.supabaseAnonKey, status.needsSupabaseTableSetup]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  if (!open) return null;

  const supabaseRef = extractSupabaseProjectRef(sbUrlInput || status.supabaseUrl);

  const handleSelectProvider = async (provider: CloudProviderType) => {
    setBusy(true);
    setNotice(null);
    await firebaseCloudSync.setProvider(provider);
    setBusy(false);
    setNotice({
      type: 'success',
      text:
        provider === 'supabase'
          ? 'زیرساخت فعال به Supabase تغییر یافت.'
          : 'زیرساخت فعال به Firebase تغییر یافت.',
    });
  };

  const handleSaveSupabase = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!sbUrlInput.trim() || !sbKeyInput.trim()) {
      setNotice({ type: 'error', text: 'وارد کردن Project URL و کلید عمومی (Publishable / Anon Key) الزامی است.' });
      return;
    }
    if (isSupabaseServiceRoleKey(sbKeyInput)) {
      setNotice({
        type: 'error',
        text: 'خطای امنیتی: هرگز از Service Role Key یا Secret Key در کلاینت استفاده نکنید! فقط Publishable / Anon Key مجاز است.',
      });
      return;
    }
    setBusy(true);
    const ok = await firebaseCloudSync.setSupabaseCredentials(sbUrlInput, sbKeyInput);
    if (publicUrlInput.trim()) {
      firebaseCloudSync.setPublicAppRedirectUrl(publicUrlInput);
    }
    setBusy(false);
    if (ok) {
      setNotice({
        type: 'success',
        text: 'پیکربندی عمومی Supabase با موفقیت ذخیره شد. مطمئن شوید Anonymous Sign-Ins فعال و اسکریپت Migration 001 اجرا شده باشد.',
      });
    } else {
      setNotice({
        type: 'error',
        text: 'ذخیره تنظیمات ناموفق بود. آدرس HTTPS و کلید عمومی معتبر وارد کنید.',
      });
    }
  };

  const handleCopySql = async (key: string, sqlText: string) => {
    try {
      await navigator.clipboard.writeText(sqlText);
      setCopiedSqlKey(key);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        copyTimerRef.current = null;
        setCopiedSqlKey(null);
      }, 2200);
    } catch {}
  };

  const handleDownloadTextFile = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    try {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {}
  };

  const handleDownloadSqlFile = () => {
    handleDownloadTextFile(`${SUPABASE_MIGRATION_VERSION}.sql`, SUPABASE_SETUP_SQL_SCRIPT, 'text/sql;charset=utf-8');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-3 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="تنظیمات فنی زیرساخت ابری"
    >
      <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-[24px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-950/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center shrink-0">
              <Wrench className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                تنظیمات زیرساخت ابری (ویژه توسعه‌دهنده / مدیر فنی)
              </h3>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                کاربران عادی، دانش‌آموزان و والدین نیازی به تغییر این بخش ندارند.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 p-4 sm:p-5 space-y-5 overflow-y-auto">
          {/* Security Notice */}
          <div className="rounded-2xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>
              فقط تنظیمات عمومی کلاینت (Project URL / Publishable Key / Firebase Web Config) مجاز به ذخیره در این بخش هستند.
              هرگز کلیدهای محرمانه (<code>service_role</code>، <code>sb_secret_</code> یا Firebase Admin SDK) را در کلاینت قرار ندهید.
            </span>
          </div>

          {notice && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
                notice.type === 'success'
                  ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              }`}
            >
              {notice.text}
            </div>
          )}

          {/* Provider Choice */}
          <div className="space-y-2.5">
            <label className="block text-xs font-black text-slate-800 dark:text-slate-200">
              انتخاب سرویس زیرساخت ابری
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSelectProvider('supabase')}
                className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${
                  status.provider === 'supabase'
                    ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 ring-2 ring-emerald-500/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">Supabase</span>
                  {status.provider === 'supabase' && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  PostgreSQL + RLS + Anonymous Auth + RPC اتمیک با Rate Limiting سمت سرور
                </p>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSelectProvider('firebase')}
                className={`text-right rounded-2xl border p-3.5 transition-all cursor-pointer ${
                  status.provider === 'firebase'
                    ? 'border-amber-500 bg-amber-50/60 dark:bg-amber-950/30 ring-2 ring-amber-500/20'
                    : 'border-slate-200 dark:border-slate-700 hover:border-amber-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-slate-900 dark:text-white">Firebase</span>
                  {status.provider === 'firebase' && <CheckCircle2 className="w-4 h-4 text-amber-600" />}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  Cloud Firestore + Anonymous Auth + قوانین امنیتی RBAC و همگام‌سازی لحظه‌ای
                </p>
              </button>
            </div>
          </div>

          {/* Supabase Technical Panel */}
          {status.provider === 'supabase' ? (
            <div className="space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-emerald-600" />
                  <span>پیکربندی پروژه Supabase</span>
                </span>
                <span className="text-[11px] font-bold text-slate-500">
                  منبع فعلی:{' '}
                  {infra.supabaseSource === 'env'
                    ? 'متغیر محیطی ساخت (ENV)'
                    : infra.supabaseSource === 'runtime_admin'
                    ? 'تنظیم دستی مدیر فنی'
                    : 'تنظیم نشده'}
                </span>
              </div>

              <form onSubmit={handleSaveSupabase} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                      Project URL
                    </label>
                    <input
                      type="url"
                      dir="ltr"
                      value={sbUrlInput}
                      onChange={(e) => setSbUrlInput(e.target.value)}
                      placeholder="https://xxxxx.supabase.co"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                      Publishable / Anon Key (عمومی)
                    </label>
                    <input
                      type="password"
                      dir="ltr"
                      value={sbKeyInput}
                      onChange={(e) => setSbKeyInput(e.target.value)}
                      placeholder="sb_publishable_... یا eyJ..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-extrabold text-slate-700 dark:text-slate-300">
                    آدرس عمومی وب‌اپ برای لینک تأیید ایمیل / OAuth (اختیاری)
                  </label>
                  <input
                    type="url"
                    dir="ltr"
                    value={publicUrlInput}
                    onChange={(e) => setPublicUrlInput(e.target.value)}
                    placeholder="https://ehspgithub.github.io/MartiaPlanner"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-mono"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowSql((p) => !p)}
                      className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                    >
                      {showSql ? 'پنهان کردن اسکریپت Migration SQL' : `مشاهده اسکریپت SQL (${SUPABASE_MIGRATION_VERSION})`}
                    </button>
                    {infra.supabaseSource === 'runtime_admin' && (
                      <button
                        type="button"
                        onClick={() => {
                          firebaseCloudSync.resetRuntimeSupabaseCredentials();
                          setNotice({ type: 'success', text: 'تنظیمات دستی پاک شد و مقادیر پیش‌فرض ساخت بازیابی گردید.' });
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>بازنشانی</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-black cursor-pointer disabled:opacity-50"
                  >
                    {busy ? 'در حال ذخیره...' : `ذخیره تنظیمات Supabase ${supabaseRef ? `(${supabaseRef})` : ''}`}
                  </button>
                </div>
              </form>

              {showSql && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-slate-950 text-emerald-200 p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <span>Migration: {SUPABASE_MIGRATION_VERSION}.sql (اجرا در Supabase SQL Editor)</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleCopySql('part1', SUPABASE_SETUP_SQL_PART1)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-emerald-200 cursor-pointer"
                      >
                        {copiedSqlKey === 'part1' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSqlKey === 'part1' ? 'بخش ۱ کپی شد' : 'کپی بخش ۱ (جداول و RLS)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopySql('part2', SUPABASE_SETUP_SQL_PART2)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-2 py-1 text-emerald-200 cursor-pointer"
                      >
                        {copiedSqlKey === 'part2' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSqlKey === 'part2' ? 'بخش ۲ کپی شد' : 'کپی بخش ۲ (توابع RPC)'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopySql('full', SUPABASE_SETUP_SQL_SCRIPT)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 hover:bg-emerald-600 px-2.5 py-1 text-white cursor-pointer"
                      >
                        {copiedSqlKey === 'full' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedSqlKey === 'full' ? 'کل SQL کپی شد' : 'کپی کل SQL'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleDownloadSqlFile}
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 hover:bg-indigo-600 px-2 py-1 text-white cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>دانلود .sql</span>
                      </button>
                    </div>
                  </div>
                  <pre dir="ltr" className="text-[10px] leading-relaxed max-h-56 overflow-auto font-mono whitespace-pre">
                    {SUPABASE_SETUP_SQL_SCRIPT}
                  </pre>
                </div>
              )}
            </div>
          ) : (
            /* Firebase Technical Panel */
            <div className="space-y-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-4 text-xs">
              <div className="font-black text-slate-800 dark:text-slate-100">
                پیکربندی پروژه Firebase متصل
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500">Project ID</div>
                  <div dir="ltr" className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {FIREBASE_CONFIG_METADATA.projectId || '—'}
                  </div>
                </div>
                <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2.5">
                  <div className="text-[10px] text-slate-500">Firestore Database ID</div>
                  <div dir="ltr" className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                    {FIREBASE_CONFIG_METADATA.firestoreDatabaseId || '(default)'}
                  </div>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                اطلاعات عمومی Firebase از فایل <code>firebase-applet-config.json</code> (یا متغیرهای <code>VITE_FIREBASE_*</code>) خوانده می‌شود.
                برای عملکرد خودکار بدون الزام ورود گوگل، مطمئن شوید گزینه <strong>Anonymous</strong> در Firebase Authentication فعال و فایل <code>firestore.rules</code> منتشر شده است.
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopySql('fb-rules', FIRESTORE_RULES_CONTENT)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-3.5 py-2 text-xs font-black cursor-pointer"
                >
                  {copiedSqlKey === 'fb-rules' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSqlKey === 'fb-rules' ? 'کل firestore.rules کپی شد' : 'کپی کامل firestore.rules'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadTextFile('firestore.rules', FIRESTORE_RULES_CONTENT)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-extrabold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>دانلود firestore.rules</span>
                </button>
              </div>
            </div>
          )}

          {/* Diagnostics */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 text-[11px] text-slate-600 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <div>
                محیط اجرا: <code dir="ltr" className="font-mono">{status.runtimeEnvironment}</code> •
                وضعیت زیرساخت: <strong>{status.isInfrastructureConfigured ? 'آماده' : 'نیاز به تنظیم'}</strong>
              </div>
              {status.cloudUser && (
                <div>
                  شناسه نشست: <code dir="ltr" className="font-mono">{status.cloudUser.uid.slice(0, 14)}...</code> (
                  {status.cloudUser.isAnonymous ? 'هویت خودکار ناشناس' : status.cloudUser.email || 'متصل'})
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => void firebaseCloudSync.ensureCloudAuthSession()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>آزمون نشست ابری</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
