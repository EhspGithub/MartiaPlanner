import React from 'react';
import { Lock, KeyRound, ShoppingBag, Sparkles } from 'lucide-react';

interface DemoFeatureLockCardProps {
  featureTitle: string;
  description: string;
  compact?: boolean;
  onOpenActivate: () => void;
  onOpenBuy: () => void;
}

export const DemoFeatureLockCard: React.FC<DemoFeatureLockCardProps> = ({
  featureTitle,
  description,
  compact = false,
  onOpenActivate,
  onOpenBuy,
}) => {
  if (compact) {
    return (
      <div className="rounded-2xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/35 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
            <Lock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-100">
              {featureTitle} — ویژه نسخه کامل
            </div>
            <p className="text-[11px] sm:text-xs font-medium text-amber-800/90 dark:text-amber-200/85 mt-0.5 leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenActivate}
            className="mp-btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold text-white cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            فعال‌سازی
          </button>
          <button
            type="button"
            onClick={onOpenBuy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border border-amber-400/70 dark:border-amber-600/70 text-amber-900 dark:text-amber-200 hover:bg-amber-100/80 dark:hover:bg-amber-900/40 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            خرید لایسنس
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mp-card rounded-3xl p-5 sm:p-7 border border-amber-300/70 dark:border-amber-700/50 text-center space-y-4">
      <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400/20 to-indigo-500/20 border border-amber-400/40 flex items-center justify-center text-amber-600 dark:text-amber-300">
        <Lock className="w-7 h-7" />
      </div>

      <div className="space-y-1.5 max-w-lg mx-auto">
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200">
          <Sparkles className="w-3 h-3" />
          محدودیت نسخه دمو
        </span>
        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
          {featureTitle} در نسخه کامل فعال می‌شود
        </h3>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {description}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={onOpenActivate}
          className="mp-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold text-white cursor-pointer"
        >
          <KeyRound className="w-4 h-4" />
          وارد کردن کد فعال‌سازی
        </button>
        <button
          type="button"
          onClick={onOpenBuy}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-extrabold border border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          مشاهده بسته‌ها و خرید لایسنس
        </button>
      </div>
    </div>
  );
};
