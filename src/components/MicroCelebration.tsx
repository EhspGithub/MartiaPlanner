import React, { useState, useEffect } from 'react';
import {
  Gift,
  Trophy,
  Sparkles,
  CheckCircle2,
  Clock,
  FileCheck2,
  Award,
  X,
} from 'lucide-react';
import {
  toPersianDigits,
  formatHoursAndMinutesPersian,
  formatJalaliWeekdaySlash,
} from '../utils/jalali.ts';
import { useBackHandler } from '../utils/backNavigationManager.ts';

/**
 * Lightweight, zero-layout-shift localized confetti / petal burst (~1.35s)
 * Rendered strictly inside a completed activity card's bounding box (`overflow-hidden`).
 * Uses pure GPU-accelerated CSS transforms so it never blocks the main thread or shifts layout.
 */
interface ConfettiParticleSpec {
  id: number;
  leftPct: number;
  delayMs: number;
  durationMs: number;
  driftPx: number;
  rotateDeg: number;
  color: string;
  shape: 'petal' | 'dot' | 'ribbon';
  sizePx: number;
}

const PARTICLE_SPECS: ConfettiParticleSpec[] = [
  { id: 1, leftPct: 8, delayMs: 0, durationMs: 1250, driftPx: 14, rotateDeg: 140, color: '#6366f1', shape: 'petal', sizePx: 8 },
  { id: 2, leftPct: 15, delayMs: 60, durationMs: 1350, driftPx: -18, rotateDeg: -160, color: '#10b981', shape: 'ribbon', sizePx: 9 },
  { id: 3, leftPct: 22, delayMs: 25, durationMs: 1200, driftPx: 12, rotateDeg: 210, color: '#f59e0b', shape: 'dot', sizePx: 7 },
  { id: 4, leftPct: 29, delayMs: 90, durationMs: 1400, driftPx: -12, rotateDeg: -130, color: '#ec4899', shape: 'petal', sizePx: 9 },
  { id: 5, leftPct: 36, delayMs: 15, durationMs: 1300, driftPx: 20, rotateDeg: 185, color: '#8b5cf6', shape: 'ribbon', sizePx: 8 },
  { id: 6, leftPct: 43, delayMs: 75, durationMs: 1280, driftPx: -16, rotateDeg: -195, color: '#06b6d4', shape: 'petal', sizePx: 8 },
  { id: 7, leftPct: 50, delayMs: 0, durationMs: 1380, driftPx: 10, rotateDeg: 165, color: '#f43f5e', shape: 'dot', sizePx: 7 },
  { id: 8, leftPct: 57, delayMs: 45, durationMs: 1260, driftPx: -20, rotateDeg: -145, color: '#10b981', shape: 'petal', sizePx: 9 },
  { id: 9, leftPct: 64, delayMs: 85, durationMs: 1360, driftPx: 16, rotateDeg: 220, color: '#f59e0b', shape: 'ribbon', sizePx: 8 },
  { id: 10, leftPct: 71, delayMs: 30, durationMs: 1240, driftPx: -14, rotateDeg: -175, color: '#6366f1', shape: 'petal', sizePx: 8 },
  { id: 11, leftPct: 78, delayMs: 65, durationMs: 1390, driftPx: 18, rotateDeg: 150, color: '#a855f7', shape: 'dot', sizePx: 7 },
  { id: 12, leftPct: 85, delayMs: 20, durationMs: 1310, driftPx: -15, rotateDeg: -210, color: '#14b8a6', shape: 'petal', sizePx: 9 },
  { id: 13, leftPct: 92, delayMs: 50, durationMs: 1270, driftPx: -10, rotateDeg: 175, color: '#f97316', shape: 'ribbon', sizePx: 8 },
  { id: 14, leftPct: 26, delayMs: 110, durationMs: 1340, driftPx: 15, rotateDeg: -155, color: '#3b82f6', shape: 'petal', sizePx: 8 },
  { id: 15, leftPct: 48, delayMs: 95, durationMs: 1320, driftPx: -14, rotateDeg: 190, color: '#eab308', shape: 'petal', sizePx: 9 },
  { id: 16, leftPct: 74, delayMs: 105, durationMs: 1290, driftPx: 12, rotateDeg: -165, color: '#ec4899', shape: 'ribbon', sizePx: 8 },
];

export const CardMicroConfettiOverlay: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-3xl"
    >
      {/* Subtle golden-emerald completion shimmer ring */}
      <div className="absolute inset-0 rounded-3xl ring-2 ring-emerald-400/60 dark:ring-emerald-400/50 animate-pulse" />

      {PARTICLE_SPECS.map((p) => {
        const borderRadius =
          p.shape === 'petal'
            ? '75% 15% 75% 15%'
            : p.shape === 'dot'
            ? '9999px'
            : '3px';
        const heightPx = p.shape === 'ribbon' ? Math.round(p.sizePx * 1.45) : p.sizePx;

        return (
          <span
            key={p.id}
            className="martia-confetti-particle absolute -top-3"
            style={
              {
                left: `${p.leftPct}%`,
                width: `${p.sizePx}px`,
                height: `${heightPx}px`,
                backgroundColor: p.color,
                borderRadius,
                animationDelay: `${p.delayMs}ms`,
                animationDuration: `${p.durationMs}ms`,
                '--confetti-drift': `${p.driftPx}px`,
                '--confetti-rot': `${p.rotateDeg}deg`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
};

/**
 * Daily Goal Achievement Spring Gift Badge & Compact Stats Modal/Card
 * When the user reaches their daily goal, a gift/achievement badge pops with a spring animation
 * and can open (or automatically present) a compact celebration card with that day's statistics.
 */
export interface DailyGoalAchievementStats {
  dateIso: string;
  completedTasks: number;
  totalTasks: number;
  actualStudyMinutes: number;
  predictedStudyMinutes: number;
  totalExercises: number;
  finalDailyScoreS: number | null;
  educationalCompositeE: number | null;
  learningQuality0To10: number | null;
}

interface DailyGoalAchievementRewardProps {
  stats: DailyGoalAchievementStats;
  isGoalReached: boolean;
  celebrationEnabled: boolean;
  autoPopOpen: boolean;
  onDismissAutoPop: () => void;
}

export const DailyGoalAchievementReward: React.FC<DailyGoalAchievementRewardProps> = ({
  stats,
  isGoalReached,
  celebrationEnabled,
  autoPopOpen,
  onDismissAutoPop,
}) => {
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);

  useEffect(() => {
    if (autoPopOpen) {
      setIsModalOpen(true);
    }
  }, [autoPopOpen]);

  const handleCloseModal = () => {
    setIsModalOpen(false);
    onDismissAutoPop();
  };

  useBackHandler(isModalOpen, 210, handleCloseModal, true);

  if (!isGoalReached) return null;

  return (
    <>
      {/* Interactive Spring Gift / Achievement Badge Banner */}
      <div
        onClick={() => setIsModalOpen(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsModalOpen(true);
          }
        }}
        className={`group relative overflow-hidden rounded-[22px] border border-amber-300/80 dark:border-amber-700/70 bg-gradient-to-l from-[#FFFBEB] via-[#FEF9E7] to-[#F7F4FF] dark:from-amber-950/45 dark:via-emerald-950/35 dark:to-indigo-950/45 px-4 py-2.5 shadow-[0_8px_22px_-8px_rgba(217,119,6,0.20)] hover:shadow-[0_12px_26px_-8px_rgba(217,119,6,0.28)] transition-all cursor-pointer flex items-center justify-between gap-3 ${
          celebrationEnabled ? 'martia-spring-pop' : ''
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`relative w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-slate-950 flex items-center justify-center shrink-0 shadow-[0_6px_14px_-3px_rgba(245,158,11,0.45)] ${
              celebrationEnabled ? 'martia-gift-spring-icon' : ''
            }`}
          >
            <Gift className="w-5 h-5 stroke-[2.4]" />
            <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-white dark:border-slate-900 flex items-center justify-center">
              <Sparkles className="w-2 h-2 text-white" />
            </span>
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-[13.5px] font-black text-[#1E1846] dark:text-white truncate">
                تبریک! هدف برنامه‌ریزی این روز با موفقیت محقق شد
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold shrink-0">
                <Trophy className="w-3 h-3" />
                دستاورد روزانه
              </span>
            </div>
            <p className="text-[11px] font-bold text-[#665F8A] dark:text-slate-300 truncate mt-0.5 tabular-nums">
              {toPersianDigits(stats.completedTasks)} از {toPersianDigits(stats.totalTasks)} مأموریت تکمیل شد •{' '}
              {formatHoursAndMinutesPersian(stats.actualStudyMinutes)} مطالعه مفید — برای مشاهده کارت جایزه کلیک کنید
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-gradient-to-b from-[#FDE68A] to-[#FCD34D] dark:bg-amber-400/20 border border-amber-400/50 px-3.5 py-1.5 text-[11px] font-black text-amber-950 dark:text-amber-200 shadow-xs group-hover:brightness-105 transition-all whitespace-nowrap">
          مشاهده دستاورد
        </span>
      </div>

      {/* Compact Daily Achievement Modal / Card */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
          onClick={handleCloseModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-sm rounded-3xl border border-amber-300/80 dark:border-amber-700/70 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden ${
              celebrationEnabled ? 'martia-spring-modal' : ''
            }`}
          >
            {/* Subtle localized petal burst inside the achievement modal header */}
            <CardMicroConfettiOverlay active={celebrationEnabled} />

            {/* Top Gradient Banner with Spring Gift / Trophy */}
            <div className="relative bg-gradient-to-l from-indigo-900 via-violet-800 to-indigo-900 text-white px-5 pt-6 pb-5 text-center">
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="بستن کارت دستاورد"
                className="absolute top-3.5 left-3.5 p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div
                className={`mx-auto w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/30 ring-4 ring-white/20 ${
                  celebrationEnabled ? 'martia-gift-spring-icon' : ''
                }`}
              >
                <Gift className="w-8 h-8 stroke-[2.2]" />
              </div>

              <div className="mt-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-extrabold">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>نشان تحقق هدف روزانه</span>
              </div>

              <h3 className="text-base sm:text-lg font-black text-white mt-1.5">
                آفرین! به هدف امروز رسیدی
              </h3>
              <p className="text-xs font-bold text-indigo-200 mt-0.5 tabular-nums">
                {formatJalaliWeekdaySlash(stats.dateIso)}
              </p>
            </div>

            {/* Compact Day Statistics Grid */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                {/* Stat 1: Study Time */}
                <div className="rounded-2xl bg-indigo-50/75 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>زمان مطالعه مفید</span>
                    <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <div className="text-sm font-black text-indigo-700 dark:text-indigo-300 mt-1">
                    {formatHoursAndMinutesPersian(stats.actualStudyMinutes)}
                  </div>
                </div>

                {/* Stat 2: Completed Tasks */}
                <div className="rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-800/60 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>مأموریت‌های تکمیل‌شده</span>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <div className="text-sm font-black text-emerald-700 dark:text-emerald-300 mt-1">
                    {toPersianDigits(stats.completedTasks)} از {toPersianDigits(stats.totalTasks)}
                  </div>
                </div>

                {/* Stat 3: Solved Tests / Exercises */}
                <div className="rounded-2xl bg-blue-50/75 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>تست و تمرین حل‌شده</span>
                    <FileCheck2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div className="text-sm font-black text-blue-700 dark:text-blue-300 mt-1">
                    {toPersianDigits(stats.totalExercises)} تست
                  </div>
                </div>

                {/* Stat 4: Daily Score / Quality */}
                <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/60 p-3 flex flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    <span>امتیاز نهایی روز (DS)</span>
                    <Trophy className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="text-sm font-black text-amber-700 dark:text-amber-300 mt-1">
                    {stats.finalDailyScoreS !== null
                      ? `${toPersianDigits(stats.finalDailyScoreS)}٪`
                      : stats.educationalCompositeE !== null
                      ? `${toPersianDigits(stats.educationalCompositeE)}٪`
                      : '۱۰۰٪'}
                  </div>
                </div>
              </div>

              {stats.learningQuality0To10 !== null && (
                <div className="rounded-xl bg-purple-50/70 dark:bg-purple-950/35 border border-purple-200/70 dark:border-purple-800/50 px-3 py-2 flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                    <Award className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>میانگین کیفیت یادگیری امروز:</span>
                  </span>
                  <span className="font-black text-purple-700 dark:text-purple-300 tabular-nums">
                    {toPersianDigits(String(stats.learningQuality0To10).replace('.', '/'))} از ۱۰
                  </span>
                </div>
              )}

              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full rounded-2xl bg-gradient-to-l from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white py-2.5 px-4 text-xs sm:text-sm font-black shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
              >
                ادامه با انگیزه!
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
