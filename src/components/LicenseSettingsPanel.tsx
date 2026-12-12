import React, { useState, useRef } from 'react';
import {
  KeyRound,
  ShieldCheck,
  Fingerprint,
  Copy,
  Check,
  Upload,
  ShoppingBag,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Trash2,
  Lock,
  Unlock,
  Clock,
  Smartphone,
  Eye,
} from 'lucide-react';
import {
  LICENSE_TIERS,
  LICENSE_PURCHASE_INFO,
  DEMO_LIMITS,
  type LicenseTierId,
} from '../config/licenseConfig.ts';
import {
  activateLicenseKey,
  clearStoredLicense,
  setDemoPreviewMode,
  buildOrderMessageForSupport,
  type ActiveLicenseState,
} from '../services/licenseService.ts';
import { toPersianDigits, formatJalaliNumeric } from '../utils/jalali.ts';

interface LicenseSettingsPanelProps {
  licenseState: ActiveLicenseState;
}

export const LicenseSettingsPanel: React.FC<LicenseSettingsPanelProps> = ({ licenseState }) => {
  const [selectedTier, setSelectedTier] = useState<Exclude<LicenseTierId, 'demo'>>('family');
  const [licenseInput, setLicenseInput] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [copiedOrder, setCopiedOrder] = useState<boolean>(false);
  const [confirmClear, setConfirmClear] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const copyText = async (text: string, onDone: () => void) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      onDone();
    } catch {
      // Clipboard blocked
    }
  };

  const handleCopyDeviceId = () => {
    void copyText(licenseState.deviceId, () => {
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2200);
    });
  };

  const handleCopyOrderMessage = () => {
    const msg = buildOrderMessageForSupport(licenseState.deviceId, selectedTier);
    void copyText(msg, () => {
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 2500);
    });
  };

  const handleActivate = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsVerifying(true);
    try {
      const result = await activateLicenseKey(licenseInput);
      if (!result.valid) {
        setErrorMsg(result.errorMessage || 'کد فعال‌سازی معتبر نیست.');
        return;
      }
      setLicenseInput('');
      setSuccessMsg(
        `لایسنس «${result.payload?.customerName || 'نسخه کامل'}» با امضای دیجیتال Ed25519 تأیید و فعال شد.`
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      setLicenseInput(String(reader.result || '').trim());
    };
    reader.onerror = () => setErrorMsg('خطا در خواندن فایل لایسنس.');
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleResetToDemo = () => {
    clearStoredLicense();
    setConfirmClear(false);
    setSuccessMsg(null);
    setErrorMsg(null);
  };

  const formatIsoJalali = (iso: string | null | undefined): string => {
    if (!iso) return '—';
    const d = iso.slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      return formatJalaliNumeric(d);
    }
    return iso;
  };

  return (
    <div className="space-y-5">
      {/* 1. Current License Status Card */}
      <div
        className={`mp-card rounded-3xl p-4 sm:p-6 border-2 ${
          !licenseState.isDemoEnforced
            ? 'border-emerald-300/80 dark:border-emerald-700/70'
            : 'border-amber-300/80 dark:border-amber-700/70'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                !licenseState.isDemoEnforced
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              }`}
            >
              {!licenseState.isDemoEnforced ? (
                <ShieldCheck className="w-6 h-6" />
              ) : (
                <Sparkles className="w-6 h-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  {licenseState.isLicensed
                    ? 'نسخه کامل با لایسنس فعال است'
                    : !licenseState.isDemoEnforced
                    ? 'نسخه اصلی (بدون محدودیت دمو)'
                    : licenseState.isDemoPreview
                    ? 'حالت پیش‌نمایش نسخه دمو فعال است'
                    : 'نسخه دمو (آزمایشی) فعال است'}
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                    !licenseState.isDemoEnforced
                      ? 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-200'
                      : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  {licenseState.tierLabel}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                {licenseState.isLicensed
                  ? 'اعتبارسنجی آفلاین با امضای دیجیتال Ed25519 تأیید شده است و بدون نیاز به اینترنت کار می‌کند.'
                  : !licenseState.isDemoEnforced
                  ? 'این بیلد نسخه اصلی (Full Edition) است و تمام امکانات بدون قفل در اختیار شماست. در بیلد تجاری مخزن دمو (VITE_APP_EDITION=demo)، قفل دمو به‌طور خودکار فعال می‌شود.'
                  : 'در حالت دمو می‌توانید برنامه را رایگان آزمایش کنید. برای باز شدن تمام امکانات، لایسنس اختصاصی همین دستگاه را فعال نمایید.'}
              </p>
            </div>
          </div>

          {licenseState.isLicensed && (
            <div className="shrink-0">
              {!confirmClear ? (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  حذف لایسنس از این دستگاه
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleResetToDemo}
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-rose-600 text-white cursor-pointer"
                  >
                    تأیید بازگشت به دمو
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-600 cursor-pointer"
                  >
                    انصراف
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Active License Metadata Grid */}
        {licenseState.isLicensed && licenseState.payload && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-700/70">
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 p-3">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">دارنده لایسنس</div>
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5 truncate">
                {licenseState.payload.customerName}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 p-3">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">نقش مجاز</div>
              <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white mt-0.5">
                {licenseState.roleLabel} ({toPersianDigits(licenseState.payload.maxDevices)} دستگاه)
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 p-3">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">شناسه لایسنس</div>
              <div dir="ltr" className="text-xs font-mono font-black text-slate-900 dark:text-white mt-0.5 truncate text-right">
                {licenseState.payload.licenseId}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 p-3">
              <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3" />
                وضعیت اعتبار
              </div>
              <div className="text-xs sm:text-sm font-black text-emerald-700 dark:text-emerald-300 mt-0.5">
                {licenseState.isPerpetual
                  ? 'دائمی (بدون انقضا)'
                  : `${toPersianDigits(licenseState.daysRemaining ?? 0)} روز باقیمانده (${formatIsoJalali(licenseState.payload.expiresAt)})`}
              </div>
            </div>
          </div>
        )}

        {licenseState.storedError && !licenseState.isLicensed && (
          <div className="mt-3 rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{licenseState.storedError}</span>
          </div>
        )}

        {/* Developer-only Demo Preview Controls (NEVER rendered in commercial `demo` builds) */}
        {licenseState.appEdition === 'full' && !licenseState.isLicensed && (
          <div className="mt-4 pt-4 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <Eye className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
              <span>ابزار تست تجربه مشتری در نسخه اصلی (مخفی در بیلد دمو):</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {!licenseState.isDemoPreview ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDemoPreviewMode(true, false)}
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold border border-amber-400/80 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 cursor-pointer"
                  >
                    پیش‌نمایش قفل‌های دمو
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoPreviewMode(true, true)}
                    className="px-3 py-1.5 rounded-xl text-xs font-extrabold border border-indigo-300 dark:border-indigo-700 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 cursor-pointer"
                  >
                    پیش‌نمایش صفحه خوش‌آمدگویی دمو
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setDemoPreviewMode(false)}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 text-white hover:bg-emerald-700 cursor-pointer"
                >
                  بازگشت به حالت اصلی (Full)
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 2. Device Unique Identifier Card */}
      <div className="mp-card rounded-3xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Fingerprint className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                شناسه اختصاصی دستگاه (Device ID)
              </div>
              <div
                dir="ltr"
                className="font-mono text-xs sm:text-sm font-black tracking-wide text-slate-900 dark:text-white select-all break-all mt-0.5"
              >
                {licenseState.deviceId}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCopyDeviceId}
            className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-extrabold text-white cursor-pointer shrink-0"
          >
            {copiedId ? (
              <>
                <Check className="w-4 h-4" />
                شناسه کپی شد
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                کپی شناسه دستگاه
              </>
            )}
          </button>
        </div>
        <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          این شناسه به‌صورت اختصاصی برای همین دستگاه تولید شده است. هنگام خرید یا تمدید، این شناسه را همراه رسید پرداخت ارسال کنید؛ لایسنس صادرشده فقط روی همین دستگاه معتبر خواهد بود.
        </p>
      </div>

      {/* 3. Activate / Replace License Form */}
      <div className="mp-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              {licenseState.isLicensed ? 'به‌روزرسانی یا جایگزینی لایسنس' : 'فعال‌سازی نسخه کامل'}
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              فایل لایسنس (<span dir="ltr">.lic</span>) را انتخاب کنید یا محتوای JSON آن را در کادر زیر جای‌گذاری نمایید
            </p>
          </div>
        </div>

        <textarea
          dir="ltr"
          rows={3}
          value={licenseInput}
          onChange={(e) => {
            setLicenseInput(e.target.value);
            setErrorMsg(null);
          }}
          placeholder='{"payload":"eyJ2ZXJzaW9uIjoxLC4uLn0","signature":"..."}'
          className="w-full rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 py-3 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />

        {errorMsg && (
          <div className="rounded-2xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={isVerifying || !licenseInput.trim()}
            onClick={() => void handleActivate()}
            className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {isVerifying ? 'در حال اعتبارسنجی...' : 'تأیید و فعال‌سازی'}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".lic,.mplic,.json,.txt"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-extrabold border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            انتخاب فایل لایسنس (.lic)
          </button>
        </div>
      </div>

      {/* 4. Demo vs Full Feature Comparison */}
      <div className="mp-card rounded-3xl p-4 sm:p-6 space-y-3">
        <h4 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
          {!licenseState.isDemoEnforced ? (
            <Unlock className="w-4 h-4 text-emerald-600" />
          ) : (
            <Lock className="w-4 h-4 text-amber-600" />
          )}
          مقایسه وضعیت امکانات (دمو در برابر نسخه کامل)
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
          {[
            {
              title: 'ثبت دروس فعال',
              demo: `حداکثر ${toPersianDigits(DEMO_LIMITS.maxActiveSubjects)} درس`,
              full: 'نامحدود',
            },
            {
              title: 'فضای ابری و همگام‌سازی والدین',
              demo: 'قفل در دمو',
              full: 'فعال و لحظه‌ای',
            },
            {
              title: 'ارسال پیامک گزارش روزانه',
              demo: 'قفل در دمو',
              full: 'فعال (۵ درگاه)',
            },
            {
              title: 'پشتیبان‌گیری و خروجی JSON',
              demo: 'قفل در دمو',
              full: 'فعال و کامل',
            },
          ].map((row) => (
            <div
              key={row.title}
              className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 px-3.5 py-2.5 flex items-center justify-between gap-2"
            >
              <span className="font-bold text-slate-800 dark:text-slate-100">{row.title}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                  !licenseState.isDemoEnforced
                    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-100 dark:bg-amber-900/40 text-amber-800 dark:text-amber-300'
                }`}
              >
                {!licenseState.isDemoEnforced ? row.full : row.demo}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* 5. Packages & Manual Purchase Instructions */}
      <div className="mp-card rounded-3xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
              بسته‌های لایسنس و راهنمای خرید
            </h4>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {LICENSE_PURCHASE_INFO.deliveryEta}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {LICENSE_TIERS.map((tier) => {
            const isSelected = selectedTier === tier.id;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id as Exclude<LicenseTierId, 'demo'>)}
                className={`text-right rounded-2xl p-4 border-2 transition cursor-pointer space-y-2 ${
                  isSelected
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/35'
                    : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 hover:border-indigo-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    {tier.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200">
                    {tier.badge}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                  {tier.accessSummary}
                </p>
                <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                  {tier.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-1.5">
                      <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-black text-slate-800 dark:text-slate-100">
            <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
            {LICENSE_PURCHASE_INFO.supportTitle}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {LICENSE_PURCHASE_INFO.paymentNote}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {LICENSE_PURCHASE_INFO.contactChannels.map((ch) => (
              <div
                key={ch.label}
                className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5"
              >
                <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                  {ch.label}
                </div>
                <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5 select-all">
                  {ch.value}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{ch.hint}</div>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopyOrderMessage}
            className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer"
          >
            {copiedOrder ? (
              <>
                <Check className="w-4 h-4" />
                متن سفارش کپی شد
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                کپی متن آماده سفارش (شامل شناسه دستگاه و بسته انتخابی)
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
