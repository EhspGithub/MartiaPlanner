import React, { useState, useRef, useEffect } from 'react';
import {
  KeyRound,
  ShoppingBag,
  Sparkles,
  Copy,
  Check,
  Upload,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowRight,
  Fingerprint,
  Smartphone,
  Lock,
} from 'lucide-react';
import {
  LICENSE_TIERS,
  LICENSE_PURCHASE_INFO,
  DEMO_LIMITS,
  type LicenseTierId,
} from '../config/licenseConfig.ts';
import {
  activateLicenseKey,
  acknowledgeDemoMode,
  buildOrderMessageForSupport,
  type ActiveLicenseState,
} from '../services/licenseService.ts';
import { toPersianDigits } from '../utils/jalali.ts';
import martiaIconUrl from '../assets/martia-icon.png?inline';

export type LicenseGateInitialTab = 'menu' | 'buy' | 'activate';

interface LicenseGateModalProps {
  variant: 'fullscreen' | 'modal';
  initialTab?: LicenseGateInitialTab;
  licenseState: ActiveLicenseState;
  onClose?: () => void;
  onDemoContinue?: () => void;
  onActivated?: () => void;
}

export const LicenseGateModal: React.FC<LicenseGateModalProps> = ({
  variant,
  initialTab = 'menu',
  licenseState,
  onClose,
  onDemoContinue,
  onActivated,
}) => {
  const [activeTab, setActiveTab] = useState<LicenseGateInitialTab>(initialTab);
  const [selectedTier, setSelectedTier] = useState<Exclude<LicenseTierId, 'demo'>>('family');
  const [licenseInput, setLicenseInput] = useState<string>('');
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);
  const [copiedOrder, setCopiedOrder] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (variant !== 'modal' || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, onClose]);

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

  const handleEnterDemo = () => {
    acknowledgeDemoMode();
    if (onDemoContinue) onDemoContinue();
    else if (onClose) onClose();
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
      setSuccessMsg(
        `لایسنس ${result.payload?.customerName || ''} با موفقیت فعال شد! تمامی امکانات برنامه باز شدند.`
      );
      window.setTimeout(() => {
        if (onActivated) onActivated();
        else if (onClose) onClose();
      }, 950);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleImportLicenseFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '').trim();
      setLicenseInput(content);
    };
    reader.onerror = () => {
      setErrorMsg('خواندن فایل لایسنس ناموفق بود.');
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const cardBody = (
    <div
      dir="rtl"
      className="mp-card w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200/80 dark:border-slate-700/80 overflow-hidden flex flex-col max-h-[90dvh]"
    >
      {/* Top Banner */}
      <div className="mp-header-orange px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={martiaIconUrl}
            alt="مارتیا پلنر"
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl object-contain shrink-0"
          />
          <div className="min-w-0">
            <h2 className="mp-header-text-main text-base sm:text-lg font-black text-white truncate">
              {variant === 'fullscreen' ? 'خوش آمدید به مارتیا پلنر' : 'فعال‌سازی و خرید لایسنس'}
            </h2>
            <p className="mp-header-text-muted text-[11px] sm:text-xs font-bold text-white/85 truncate">
              سیستم لایسنس آفلاین اختصاصی دستگاه (بدون نیاز به اینترنت)
            </p>
          </div>
        </div>
        {variant === 'modal' && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="mp-header-control w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
        {/* Persistent Device ID Strip */}
        <div className="rounded-2xl bg-slate-100/90 dark:bg-slate-800/70 border border-slate-200/90 dark:border-slate-700/80 px-3.5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
              <Fingerprint className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                شناسه اختصاصی این دستگاه
              </div>
              <div
                dir="ltr"
                className="font-mono text-[11px] sm:text-xs font-black tracking-wide text-slate-900 dark:text-white select-all break-all"
              >
                {licenseState.deviceId}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCopyDeviceId}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            {copiedId ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                کپی شد
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                کپی شناسه
              </>
            )}
          </button>
        </div>

        {/* Navigation Pills when inside sub-views */}
        {activeTab !== 'menu' && (
          <div className="flex items-center justify-between gap-2">
            {variant === 'fullscreen' ? (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg(null);
                  setSuccessMsg(null);
                  setActiveTab('menu');
                }}
                className="inline-flex items-center gap-1.5 text-xs font-extrabold text-indigo-600 dark:text-indigo-300 hover:underline cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
                بازگشت به گزینه‌های شروع
              </button>
            ) : (
              <div className="inline-flex rounded-2xl p-1 bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setActiveTab('activate')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                    activeTab === 'activate'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  فعال‌سازی با کد
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('buy')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                    activeTab === 'buy'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  خرید لایسنس
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: Main 3-Choice Launch Menu */}
        {activeTab === 'menu' && (
          <div className="space-y-4">
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              برای شروع یکی از گزینه‌های زیر را انتخاب کنید. می‌توانید ابتدا نسخه دمو را رایگان بررسی کنید و هر زمان خواستید بدون پاک شدن اطلاعات، نسخه کامل را فعال نمایید.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Option 1: Demo */}
              <button
                type="button"
                onClick={handleEnterDemo}
                className="text-right rounded-2xl p-4 border-2 border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60 hover:border-indigo-400 dark:hover:border-indigo-500 transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-900/40 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    مشاهده نسخه دمو
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    تجربه رایگان برنامه‌ریزی، عملکرد و تا {toPersianDigits(DEMO_LIMITS.maxActiveSubjects)} درس فعال
                  </p>
                </div>
                <span className="text-xs font-extrabold text-amber-700 dark:text-amber-300">
                  ورود رایگان ←
                </span>
              </button>

              {/* Option 2: Buy License */}
              <button
                type="button"
                onClick={() => setActiveTab('buy')}
                className="text-right rounded-2xl p-4 border-2 border-indigo-200 dark:border-indigo-700/80 bg-indigo-50/50 dark:bg-indigo-950/30 hover:border-indigo-500 transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
                    <ShoppingBag className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    خرید لایسنس
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    مشاهده بسته‌های دانش‌آموز و خانوادگی، ارسال شناسه دستگاه و دریافت کد
                  </p>
                </div>
                <span className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
                  مشاهده بسته‌ها ←
                </span>
              </button>

              {/* Option 3: Activate */}
              <button
                type="button"
                onClick={() => setActiveTab('activate')}
                className="text-right rounded-2xl p-4 border-2 border-emerald-200 dark:border-emerald-700/80 bg-emerald-50/50 dark:bg-emerald-950/30 hover:border-emerald-500 transition flex flex-col justify-between gap-3 cursor-pointer"
              >
                <div className="space-y-2">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300 flex items-center justify-center">
                    <KeyRound className="w-5 h-5" />
                  </div>
                  <div className="text-sm font-black text-slate-900 dark:text-white">
                    فعال‌سازی برنامه
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    فایل لایسنس (<span dir="ltr">.lic</span>) یا کد فعال‌سازی دارید؟ همین الان وارد کنید
                  </p>
                </div>
                <span className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300">
                  وارد کردن لایسنس ←
                </span>
              </button>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/70 p-3.5 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                امکانات محدود در نسخه دمو: حداکثر {toPersianDigits(DEMO_LIMITS.maxActiveSubjects)} درس فعال، و قفل بودن فضای ابری چنددستگاهی، ارسال پیامک روزانه و خروجی پشتیبان.
              </span>
            </div>
          </div>
        )}

        {/* TAB 2: Buy License & Order Guide */}
        {activeTab === 'buy' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LICENSE_TIERS.map((tier) => {
                const isSelected = selectedTier === tier.id;
                return (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() => setSelectedTier(tier.id as Exclude<LicenseTierId, 'demo'>)}
                    className={`text-right rounded-2xl p-3.5 border-2 transition cursor-pointer ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/40'
                        : 'border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 hover:border-indigo-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                        {tier.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-200 shrink-0">
                        {tier.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {tier.accessSummary}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* 4-step manual purchase flow */}
            <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-800/70 bg-indigo-50/40 dark:bg-indigo-950/25 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-indigo-950 dark:text-indigo-100">
                <Smartphone className="w-4 h-4 text-indigo-600 dark:text-indigo-300" />
                مراحل خرید و دریافت فوری لایسنس
              </div>
              <ol className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 list-decimal list-inside leading-relaxed">
                <li>بسته دلخواه خود را از بالا انتخاب کنید و دکمه «کپی متن سفارش» را بزنید.</li>
                <li>متن کپی‌شده (حاوی شناسه اختصاصی دستگاه شما) را به پشتیبانی ارسال و مبلغ را واریز کنید.</li>
                <li>تصویر رسید واریز را برای پشتیبانی بفرستید تا کد فعال‌سازی امضاشده همین دستگاه صادر شود.</li>
                <li>کد یا فایل لایسنس دریافتی را در بخش «فعال‌سازی برنامه» وارد کنید.</li>
              </ol>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {LICENSE_PURCHASE_INFO.contactChannels.map((ch) => (
                  <div
                    key={ch.label}
                    className="rounded-xl bg-white/85 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 p-2.5"
                  >
                    <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
                      {ch.label}
                    </div>
                    <div className="text-xs font-black text-slate-900 dark:text-white mt-0.5 select-all">
                      {ch.value}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyOrderMessage}
                  className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer"
                >
                  {copiedOrder ? (
                    <>
                      <Check className="w-4 h-4" />
                      متن سفارش + شناسه دستگاه کپی شد
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      کپی متن آماده سفارش برای ارسال به پشتیبانی
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('activate')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold border border-emerald-400/70 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  کد را دریافت کردم — فعال‌سازی
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Activate License */}
        {activeTab === 'activate' && (
          <div className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="mp-license-code-input"
                className="block text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100"
              >
                فایل لایسنس (<span dir="ltr">.lic</span>) را انتخاب کنید یا محتوای آن را اینجا جای‌گذاری نمایید
              </label>
              <textarea
                id="mp-license-code-input"
                dir="ltr"
                rows={4}
                value={licenseInput}
                onChange={(e) => {
                  setLicenseInput(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder='{"payload":"eyJ2ZXJzaW9uIjoxLC4uLn0","signature":"..."}'
                className="w-full rounded-2xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3.5 py-3 text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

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

            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isVerifying || !licenseInput.trim()}
                  onClick={() => void handleActivate()}
                  className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold text-white disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {isVerifying ? 'در حال بررسی امضا...' : 'تأیید و فعال‌سازی آفلاین'}
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".lic,.mplic,.json,.txt"
                  onChange={handleImportLicenseFile}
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

              {variant === 'fullscreen' && (
                <button
                  type="button"
                  onClick={handleEnterDemo}
                  className="text-xs font-bold text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 cursor-pointer"
                >
                  فعلاً با نسخه دمو ادامه می‌دهم
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  if (variant === 'fullscreen') {
    return (
      <div className="min-h-screen w-full bg-student-canvas flex items-center justify-center p-3 sm:p-6">
        {cardBody}
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      {cardBody}
    </div>
  );
};
