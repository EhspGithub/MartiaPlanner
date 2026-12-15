import { XpExplanation } from './XpExplanation';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Sliders,
  RotateCcw,
  Save,
  Search,
  CheckCircle2,
  AlertTriangle,
  GitBranch,
  Calculator,
  Info,
  X,
  Sparkles,
  ChevronDown,
  BookOpen,
  Table2,
  ArrowLeft,
} from 'lucide-react';
import { toPersianDigits } from '../utils/jalali.ts';
import {
  COEFFICIENT_GROUPS_META, coefficientConflict, weightGroups,
  COEFFICIENT_METADATA_CATALOG,
  DEFAULT_ANALYTICS_COEFFICIENTS,
  getAnalyticsCoefficients,
  saveAnalyticsCoefficients,
  resetAllAnalyticsCoefficients,
  validateCoefficientValue,
  ANALYTICS_COEFFICIENTS_CHANGED_EVENT,
  type AnalyticsCoefficientsConfig,
} from '../utils/analyticsCoefficients.ts';
import { firebaseCloudSync } from '../services/firebaseCloudSync.ts';
import { useBackHandler } from '../utils/backNavigationManager.ts';

export interface CoefficientsSettingsPanelProps {
  onCoefficientsUpdated?: () => void;
  highlightedCoeffKey?: keyof AnalyticsCoefficientsConfig | null;
  onNavigateToDefinition?: (definitionId: string) => void;
  onNavigateToTableRow?: (rowId: string) => void;
}

export const CoefficientsSettingsPanel: React.FC<CoefficientsSettingsPanelProps> = ({
  onCoefficientsUpdated,
  highlightedCoeffKey,
  onNavigateToDefinition,
  onNavigateToTableRow,
}) => {
  const [savedConfig, setSavedConfig] = useState<AnalyticsCoefficientsConfig>(() =>
    getAnalyticsCoefficients()
  );
  const [draftValues, setDraftValues] = useState<Record<keyof AnalyticsCoefficientsConfig, string>>(
    () => {
      const initial = getAnalyticsCoefficients();
      const map = {} as Record<keyof AnalyticsCoefficientsConfig, string>;
      for (const item of COEFFICIENT_METADATA_CATALOG) {
        map[item.key] = String(initial[item.key]);
      }
      return map;
    }
  );
  const [errorsMap, setErrorsMap] = useState<
    Partial<Record<keyof AnalyticsCoefficientsConfig, string>>
  >({});
  const [searchQuery, setSearchQuery] = useState('');
  const [groups, setGroups] = useState<Set<string>>(() => new Set([COEFFICIENT_GROUPS_META[0].id]));
  const savingKey = React.useRef<keyof AnalyticsCoefficientsConfig | null>(null);
  function saveChecked(updates: Partial<AnalyticsCoefficientsConfig>, key?: keyof AnalyticsCoefficientsConfig) {
    const error = coefficientConflict({ ...getAnalyticsCoefficients(), ...updates });
    if (error) { showTempBanner('error', error); return false; }
    savingKey.current = key ?? null;
    try { saveAnalyticsCoefficients(updates); }
    catch { showTempBanner('error', 'ذخیره نشد. فضای ذخیره‌سازی مرورگر را بررسی کن.'); return false; }
    finally { savingKey.current = null; }
    return true;
  }
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());
  const [confirmResetAllOpen, setConfirmResetAllOpen] = useState<boolean>(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [canManageCoefficients, setCanManageCoefficients] = useState<boolean>(
    () => firebaseCloudSync.getStatus().permissions.canManageCoefficients
  );

  useEffect(() => {
    return firebaseCloudSync.subscribeStatus((st) => {
      setCanManageCoefficients(st.permissions.canManageCoefficients);
    });
  }, []);

  useBackHandler(confirmResetAllOpen, 220, () => setConfirmResetAllOpen(false), true);

  useEffect(() => {
    const syncFromStorage = () => {
      const latest = getAnalyticsCoefficients();
      setSavedConfig({ ...latest });
      const nextDrafts = {} as Record<keyof AnalyticsCoefficientsConfig, string>;
      for (const item of COEFFICIENT_METADATA_CATALOG) {
        nextDrafts[item.key] = String(latest[item.key]);
      }
      const key = savingKey.current;
      setDraftValues(prev => key ? { ...prev, [key]: nextDrafts[key] } : nextDrafts);
      setErrorsMap(prev => key ? { ...prev, [key]: undefined } : {});
    };
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, syncFromStorage);
    return () => {
      window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, syncFromStorage);
    };
  }, []);

  useEffect(() => {
    if (!highlightedCoeffKey) return;
    setSearchQuery('');
    const target = COEFFICIENT_METADATA_CATALOG.find(item => item.key === highlightedCoeffKey);
    if (target) setGroups(prev => new Set(prev).add(target.groupId));
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      next.add(highlightedCoeffKey);
      return next;
    });
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`coeff-card-${highlightedCoeffKey}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [highlightedCoeffKey]);

  const showTempBanner = (type: 'success' | 'error', message: string) => {
    setStatusBanner({ type, message });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.message === message ? null : prev));
    }, 4500);
  };

  const handleInputChange = (key: keyof AnalyticsCoefficientsConfig, rawVal: string) => {
    setDraftValues((prev) => ({ ...prev, [key]: rawVal }));
    const validation = validateCoefficientValue(key, rawVal);
    setErrorsMap((prev) => {
      const next = { ...prev };
      if (!validation.valid && validation.errorFa) {
        next[key] = validation.errorFa;
      } else {
        delete next[key];
      }
      return next;
    });
  };

  const handleSaveSingle = (key: keyof AnalyticsCoefficientsConfig) => {
    if (!canManageCoefficients) {
      showTempBanner('error', 'تغییر یا بازگردانی ضرایب محاسباتی فقط برای مدیر فضای کاری مجاز است.');
      return;
    }
    const rawVal = draftValues[key];
    const validation = validateCoefficientValue(key, rawVal);
    if (!validation.valid) {
      setErrorsMap((prev) => ({
        ...prev,
        [key]: validation.errorFa || 'مقدار نامعتبر است.',
      }));
      showTempBanner('error', validation.errorFa || 'مقدار واردشده خارج از محدوده مجاز است.');
      return;
    }
    const meta = COEFFICIENT_METADATA_CATALOG.find((m) => m.key === key);
    if (!saveChecked({ [key]: validation.numericValue }, key)) return;
    onCoefficientsUpdated?.();
    showTempBanner(
      'success',
      `ضریب «${meta?.titleFa || key}» با موفقیت روی ${toPersianDigits(
        validation.numericValue
      )} ذخیره و در تمام محاسبات اعمال شد.`
    );
  };

  const handleResetSingle = (key: keyof AnalyticsCoefficientsConfig) => {
    if (!canManageCoefficients) {
      showTempBanner('error', 'تغییر یا بازگردانی ضرایب محاسباتی فقط برای مدیر فضای کاری مجاز است.');
      return;
    }
    const meta = COEFFICIENT_METADATA_CATALOG.find((m) => m.key === key);
    if (!saveChecked({ [key]: DEFAULT_ANALYTICS_COEFFICIENTS[key] }, key)) return;
    onCoefficientsUpdated?.();
    showTempBanner(
      'success',
      `ضریب «${meta?.titleFa || key}» به مقدار پیش‌فرض (${toPersianDigits(
        DEFAULT_ANALYTICS_COEFFICIENTS[key]
      )}) بازگردانی شد.`
    );
  };

  const handleSaveAllChanges = () => {
    if (!canManageCoefficients) {
      showTempBanner('error', 'تغییر یا بازگردانی ضرایب محاسباتی فقط برای مدیر فضای کاری مجاز است.');
      return;
    }
    const newErrors: Partial<Record<keyof AnalyticsCoefficientsConfig, string>> = {};
    const updates: Partial<AnalyticsCoefficientsConfig> = {};

    for (const item of COEFFICIENT_METADATA_CATALOG) {
      const v = validateCoefficientValue(item.key, draftValues[item.key]);
      if (!v.valid) {
        newErrors[item.key] = v.errorFa || 'مقدار نامعتبر';
      } else {
        updates[item.key] = v.numericValue;
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrorsMap(newErrors);
      showTempBanner(
        'error',
        `لطفاً خطای ${toPersianDigits(
          Object.keys(newErrors).length
        )} ضریب خارج از محدوده مجاز را اصلاح کنید.`
      );
      return;
    }

    if (!saveChecked(updates)) return;
    onCoefficientsUpdated?.();
    showTempBanner(
      'success',
      'تمامی ضرایب با موفقیت ذخیره شدند و شاخص‌های روزانه، دروس، XP و جدول جامع بلافاصله به‌روزرسانی گردیدند.'
    );
  };

  const handleConfirmResetAll = () => {
    if (!canManageCoefficients) {
      setConfirmResetAllOpen(false);
      showTempBanner('error', 'تغییر یا بازگردانی ضرایب محاسباتی فقط برای مدیر فضای کاری مجاز است.');
      return;
    }
    try { resetAllAnalyticsCoefficients(); }
    catch {
      setConfirmResetAllOpen(false);
      showTempBanner('error', 'بازنشانی نشد. فضای ذخیره‌سازی مرورگر را بررسی کن.');
      return;
    }
    setConfirmResetAllOpen(false);
    onCoefficientsUpdated?.();
    showTempBanner(
      'success',
      'تمامی ۴۲ ضریب و آستانه محاسباتی به مقادیر استاندارد اولیه بازگردانی شدند.'
    );
  };

  const toggleDetails = (key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return COEFFICIENT_METADATA_CATALOG.filter((item) => {
      if (!q) return true;
      return (
        item.titleFa.toLowerCase().includes(q) ||
        item.symbol.toLowerCase().includes(q) ||
        item.descriptionFa.toLowerCase().includes(q) ||
        item.rationaleFa.includes(q) || item.impactExplanationFa.includes(q) ||
        item.relatedMetrics.some((r) => r.toLowerCase().includes(q)) ||
        item.usedInFormulas.some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [searchQuery]);

  useEffect(() => {
    if (searchQuery.trim()) setGroups(new Set(filteredItems.map(item => item.groupId)));
  }, [filteredItems, searchQuery]);

  const modifiedCount = useMemo(() => {
    return COEFFICIENT_METADATA_CATALOG.filter(
      (item) => savedConfig[item.key] !== item.defaultValue
    ).length;
  }, [savedConfig]);

  const unsavedChangesCount = useMemo(() => {
    return COEFFICIENT_METADATA_CATALOG.filter((item) => {
      const v = validateCoefficientValue(item.key, draftValues[item.key]);
      return v.valid && v.numericValue !== savedConfig[item.key];
    }).length;
  }, [draftValues, savedConfig]);

  return (
    <div dir="rtl" className="space-y-6">
      {!canManageCoefficients && (
        <div className="rounded-2xl border border-amber-200 dark:border-amber-800/80 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            تنظیم ضرایب و شاخص‌های محاسباتی فقط برای نقش «مدیر فضای کاری» مجاز است. شما می‌توانید مقادیر و فرمول‌ها را مشاهده کنید، اما امکان ویرایش یا بازگردانی ضرایب برای دانش‌آموز/والدین غیرفعال است.
          </span>
        </div>
      )}
      {/* Top Overview & Global Actions Card */}
      <div className="rounded-3xl border border-indigo-200/90 dark:border-indigo-900/70 bg-gradient-to-l from-indigo-950 via-indigo-900 to-violet-950 text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-xl bg-white/15 border border-white/20 text-xs font-extrabold text-amber-300">
              <Sliders className="w-4 h-4 shrink-0" />
              <span>موتور مرکزی تنظیم ضرایب و آستانه‌های محاسباتی</span>
            </div>
            <h3 className="text-base sm:text-lg font-black text-white">
              مدیریت یکپارچه ضرایب فرمول‌ها، وزن شاخص‌ها، پاداش XP و جریمه‌ها
            </h3>
            <p className="text-xs text-indigo-100/90 leading-relaxed max-w-3xl">
              تغییر هر ضریب در این بخش بدون دستکاری یا حذف داده‌های خام ثبت‌شده شما، بلافاصله تمام محاسبات صفحه عملکرد، صفحه دروس، ترازنامه XP و سطح ۳۹ مرحله‌ای، گزارش نمونه یک‌هفته‌ای و جدول جامع راهنما را بر اساس ضرایب جدید بازمحاسبه می‌کند.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={!canManageCoefficients}
              onClick={handleSaveAllChanges}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-45 text-slate-950 font-black text-xs sm:text-sm transition-colors duration-150 cursor-pointer"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>
                ذخیره همه تغییرات
                {unsavedChangesCount > 0 ? ` (${toPersianDigits(unsavedChangesCount)})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmResetAllOpen(true)}
              disabled={!canManageCoefficients || (modifiedCount === 0 && unsavedChangesCount === 0)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 disabled:opacity-45 text-white border border-white/25 font-extrabold text-xs sm:text-sm transition-colors duration-150 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>بازگردانی همه ضرایب به مقادیر اولیه</span>
            </button>
          </div>
        </div>

        {/* Quick Status Row */}
        <div className="mt-4 pt-3.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-indigo-100 font-bold">
              <span>کل ضرایب قابل‌تنظیم:</span>
              <strong className="font-black text-white">
                {toPersianDigits(COEFFICIENT_METADATA_CATALOG.length)} ضریب
              </strong>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl font-bold ${
 modifiedCount > 0
 ? 'bg-amber-400/20 text-amber-200 border border-amber-300/30'
 : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/30'
 }`}
            >
              <span>ضرایب سفارشی‌شده فعلی:</span>
              <strong className="font-black">
                {modifiedCount > 0
                  ? `${toPersianDigits(modifiedCount)} مورد تغییریافته`
                  : 'همه روی مقادیر پیش‌فرض استاندارد'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Status Notification Banner */}
      {statusBanner && (
        <div
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-xs sm:text-sm font-extrabold transition-colors duration-150 ${
 statusBanner.type === 'success'
 ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
 : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
 }`}
        >
          <div className="flex items-center gap-2.5">
            {statusBanner.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            )}
            <span>{statusBanner.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Confirmation Modal for Reset All Coefficients */}
      {confirmResetAllOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60">
          <div className="mp-modal-surface w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">
                  بازگردانی همه ضرایب به مقادیر اولیه؟
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  داده‌های برنامه‌ریزی و عملکرد شما کاملاً محفوظ می‌مانند.
                </p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
              با تأیید این گزینه، تمامی ۴۲ ضریب و آستانه محاسباتی به مقادیر پیش‌فرض استاندارد سامانه بازگردانده می‌شوند و تمام شاخص‌ها بر اساس مقادیر استاندارد بازمحاسبه خواهند شد.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetAllOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 cursor-pointer"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmResetAll}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
              >
                بله، بازگردانی همه به پیش‌فرض
              </button>
            </div>
          </div>
        </div>
      )}

      <XpExplanation />

      {/* Search Bar Only (Group filter pills removed per UX simplification) */}
      <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="جستجو در نام ضریب، نماد (مثل w_T، XP_comp، α_depth)، فرمول یا شاخص‌های وابسته..."
            className="w-full pr-10 pl-9 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <p className="text-xs leading-6 text-slate-600 dark:text-slate-300">اعداد اولیه پیشنهاد طراحی‌اند و برای همهٔ دانش‌آموزان معیار قطعی نیستند. سهم هر وزن از تقسیم آن بر جمع وزن‌های دارای داده به دست می‌آید. برای مقایسهٔ دو هفته، هر دو را با تنظیم یکسان ببین.</p>
      {!filteredItems.length && <p className="py-4 text-center text-sm">ضریبی با این عبارت پیدا نشد.</p>}
      {COEFFICIENT_GROUPS_META.map((group) => {
        const groupItems = filteredItems.filter((item) => item.groupId === group.id);
        if (groupItems.length === 0) return null;
        const open = groups.has(group.id);
        return (
          <div
            key={group.id}
            className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
          >
            {/* Group Header */}
            <button type="button" aria-expanded={open} onClick={() => {
              setGroups(prev => {
                const next = new Set(prev);
                if (open) next.delete(group.id);
                else next.add(group.id);
                return next;
              });
            }} className="w-full text-right px-4 py-4 bg-slate-50 dark:bg-slate-800 flex items-center gap-3">
              <ChevronDown className={open ? 'rotate-180 shrink-0' : 'shrink-0'} size={18}/>
              <div>
                <h4 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  {toPersianDigits(group.titleFa)}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {toPersianDigits(group.subtitleFa)}
                </p>
              </div>
              <span className="self-start sm:self-center px-2.5 py-1 rounded-xl bg-indigo-100/80 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-200 text-xs font-extrabold shrink-0">
                {toPersianDigits(groupItems.length)} ضریب
              </span>
            </button>

            {/* Coefficients List in this Group */}
            {open && <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {groupItems.map((item) => {
                const currentSaved = savedConfig[item.key];
                const draftStr = draftValues[item.key] ?? String(currentSaved);
                const errText = errorsMap[item.key];
                const isModifiedFromDefault = currentSaved !== item.defaultValue;
                const validation = validateCoefficientValue(item.key, draftStr);
                const hasUnsavedEdit =
                  validation.valid && validation.numericValue !== currentSaved;
                const isExpanded = expandedKeys.has(item.key);
                const isHighlighted = highlightedCoeffKey === item.key;

                return (
                  <div
                    key={item.key}
                    id={`coeff-card-${item.key}`}
                    className={`p-4 sm:p-5 transition-colors duration-150 ${
 isHighlighted
 ? 'ring-2 ring-inset ring-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/35'
 : isModifiedFromDefault
 ? 'bg-amber-50/35 dark:bg-amber-950/15'
 : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/30'
 }`}
                  >
                    <div className="flex flex-col xl:flex-row xl:items-start xl:justify-between gap-4">
                      {/* Right Column: Title, Symbol, Description & Metadata */}
                      <div className="space-y-2 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <code
                            dir="ltr"
                            className="px-2.5 py-1 rounded-xl bg-indigo-100/90 dark:bg-indigo-950/80 border border-indigo-200 dark:border-indigo-800 font-mono text-xs font-black text-indigo-800 dark:text-indigo-200"
                          >
                            {item.symbol}
                          </code>
                          <h5 className="text-sm font-black text-slate-900 dark:text-white">
                            {toPersianDigits(item.titleFa)}
                          </h5>
                          <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold">
                            واحد: {item.unitLabelFa}
                          </span>
                          {isModifiedFromDefault && (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-800 text-[11px] font-extrabold">
                              سفارشی‌شده
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                          {toPersianDigits(item.descriptionFa)}
                        </p>

                      <p className="text-xs leading-6"><b>منطق مقدار اولیه · </b>{item.rationaleFa}</p>
                      {weightGroups.filter(keys => keys.includes(item.key)).map(keys => {
                        const total = keys.reduce((sum, key) => sum + savedConfig[key], 0);
                        return <p key={item.key} className="text-xs font-bold text-teal-700 dark:text-teal-300">سهم فعلی با دادهٔ کامل {toPersianDigits(Math.round(currentSaved * 1000 / total) / 10)}٪</p>;
                      })}
                      <div className="grid sm:grid-cols-2 gap-3 text-xs leading-6 rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                        <div><b>ارتباط با</b><ul className="divide-y divide-slate-400/20">{item.relatedMetrics.map(rel => <li className="py-1" key={rel}>{rel}</li>)}</ul></div>
                        <div><b>مشاهده در تعاریف</b><ul className="divide-y divide-slate-400/20">
                          {item.relatedDefinitionIds.map(link => <li key={link.id}><button type="button" className="text-right py-1 text-indigo-700 dark:text-indigo-300 hover:underline" onClick={() => onNavigateToDefinition?.(link.id)}>{link.labelFa}</button></li>)}
                        </ul></div>
                      </div>
                      <div>
                            {onNavigateToTableRow && (
                              <button
                                type="button"
                                onClick={() => onNavigateToTableRow(`coeff-row-${item.key}`)}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 text-[11px] font-extrabold transition-colors duration-150 cursor-pointer"
                                title="مشاهده ردیف این ضریب در جدول جامع شاخص‌ها"
                              >
                                <Table2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                                <span>مشاهده در جدول جامع</span>
                                <ArrowLeft className="w-3 h-3 shrink-0" />
                              </button>
                            )}
                          </div>

                        {/* Expandable Formula & Impact Details */}
                        <button
                          type="button"
                          aria-expanded={isExpanded} onClick={() => toggleDetails(item.key)}
                          className="inline-flex items-center gap-1 text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400 hover:underline pt-1 cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" />
                          <span>
                            {isExpanded
                              ? 'بستن فرمول و تحلیل اثر تغییر ضریب'
                              : 'مشاهده فرمول و اثر افزایش یا کاهش این ضریب'}
                          </span>
                          <ChevronDown
                            className={`w-3.5 h-3.5 transition-transform ${
 isExpanded ? 'rotate-180' : ''
 }`}
                          />
                        </button>

                        {isExpanded && (
                          <div className="mt-2 p-3.5 rounded-2xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/80 space-y-2 text-xs">
                            <div className="flex items-start gap-2">
                              <Calculator className="w-4 h-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                              <div>
                                <span className="font-extrabold text-slate-800 dark:text-slate-200">
                                  فرمول‌های استفاده‌کننده:{' '}
                                </span>
                                  {item.usedInFormulas.map(formula => <code key={formula} dir="ltr" className="block text-left text-indigo-700 dark:text-indigo-300 [overflow-wrap:anywhere]">{formula}</code>)}
                              </div>
                            </div>
                            <div className="flex items-start gap-2">
                              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                              <div className="text-slate-700 dark:text-slate-300 leading-relaxed">
                                <span className="font-extrabold text-slate-800 dark:text-slate-200">
                                  اثر تغییر ضریب بر نتایج:{' '}
                                </span>
                                {toPersianDigits(item.impactExplanationFa)}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Left Column: Current/Default Badges, Range, Input Field & Per-Item Actions */}
                      <div className="w-full xl:w-[340px] shrink-0 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                            <div className="text-slate-500 dark:text-slate-400 font-bold">
                              مقدار فعلی
                            </div>
                            <div className="font-black text-indigo-700 dark:text-indigo-300 text-xs mt-0.5 tabular-nums">
                              {toPersianDigits(currentSaved)}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                            <div className="text-slate-500 dark:text-slate-400 font-bold">
                              پیش‌فرض
                            </div>
                            <div className="font-black text-slate-800 dark:text-slate-200 text-xs mt-0.5 tabular-nums">
                              {toPersianDigits(item.defaultValue)}
                            </div>
                          </div>
                          <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-700">
                            <div className="text-slate-500 dark:text-slate-400 font-bold">
                              محدوده مجاز
                            </div>
                            <div
                              dir="ltr"
                              className="font-black text-slate-700 dark:text-slate-300 text-xs mt-0.5 tabular-nums"
                            >
                              [{toPersianDigits(item.min)} .. {toPersianDigits(item.max)}]
                            </div>
                          </div>
                        </div>

                        {/* Input + Save + Reset Row */}
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="relative min-w-0 flex-1">
                            <input
                              type="number"
                              step={item.step}
                              min={item.min}
                              max={item.max}
                              dir="ltr"
                              disabled={!canManageCoefficients}
                              value={draftStr}
                              onChange={(e) => handleInputChange(item.key, e.target.value)}
                              aria-label={item.titleFa}
                              className={`w-full px-3 py-2 rounded-xl text-xs sm:text-sm font-black text-center tabular-nums bg-white dark:bg-slate-900 border transition-colors focus:outline-none disabled:opacity-60 ${
 errText
 ? 'border-rose-500 text-rose-700 dark:text-rose-300 focus:ring-2 focus:ring-rose-500/30'
 : hasUnsavedEdit
 ? 'border-amber-500 text-amber-800 dark:text-amber-200 focus:ring-2 focus:ring-amber-500/30'
 : 'border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:border-indigo-500'
 }`}
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSaveSingle(item.key)}
                            disabled={!canManageCoefficients || Boolean(errText) || !hasUnsavedEdit}
                            title="ذخیره و اعمال این ضریب"
                            className="px-3 py-2 rounded-xl text-xs font-extrabold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white transition-colors duration-150 shrink-0 cursor-pointer"
                          >
                            اعمال
                          </button>

                          <button
                            type="button"
                            onClick={() => handleResetSingle(item.key)}
                            disabled={
                              !canManageCoefficients ||
                              (!isModifiedFromDefault &&
                                draftStr === String(item.defaultValue))
                            }
                            title="بازگردانی این ضریب به مقدار پیش‌فرض"
                            className="px-2.5 py-2 rounded-xl text-xs font-extrabold bg-slate-200/80 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-40 text-slate-700 dark:text-slate-200 transition-colors duration-150 shrink-0 cursor-pointer inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>پیش‌فرض</span>
                          </button>
                        </div>

                        {/* Validation Error Message */}
                        {errText && (
                          <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-rose-600 dark:text-rose-400">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{toPersianDigits(errText)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>}
          </div>
        );
      })}
    </div>
  );
};
