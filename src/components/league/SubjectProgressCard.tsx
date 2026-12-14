import React from 'react';
import {
  BookOpen,
  Clock,
  FileCheck2,
  PenTool,
  CalendarDays,
  Award,
  Layers,
  CheckCircle2,
  Flame,
  Gauge,
  History,
  TrendingDown,
} from 'lucide-react';
import type { SubjectLevelProgress } from '../../utils/analyticsEngine.ts';
import type { SubjectPeriodSummary } from '../../utils/chapterAnalytics.ts';
import { toPersianDigits } from '../../utils/jalali.ts';
import { formatStudyDurationFa } from '../../utils/chapterAnalytics.ts';
import { LeagueLevelBadge3D } from './LeagueLevelBadge3D.tsx';

export interface SubjectProgressCardProps {
  progression: SubjectLevelProgress;
  periodSummary: SubjectPeriodSummary;
  subjectColorHex: string;
  compact?: boolean;
}

const STEP_ROMAN: Record<1 | 2 | 3, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

/**
 * Subject Identity, League Rank, XP Progress Bar, M-Depth, Continuity & 8 Performance Stat Cards
 * Reads 100% of XP / Level / M-Depth / Continuity values from `SubjectLevelProgress` (unchanged formulas).
 */
export const SubjectProgressCard: React.FC<SubjectProgressCardProps> = ({
  progression,
  periodSummary,
  subjectColorHex,
  compact = false,
}) => {
  const sp = progression.stageProgress;
  const rankEnglishRoman = `${sp.levelNameEn} ${STEP_ROMAN[sp.stepNumber]}`;
  const continuityBadgeClass =
    progression.continuityStatus === 'critical'
      ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
      : progression.continuityStatus === 'warning'
      ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-800'
      : progression.continuityStatus === 'attention'
      ? 'bg-yellow-50 dark:bg-yellow-950/40 text-amber-700 dark:text-amber-300 border-yellow-200 dark:border-yellow-800'
      : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';

  const statCards = [
    {
      label: 'مطالعه واقعی',
      value: formatStudyDurationFa(periodSummary.totalActualMinutes),
      icon: Clock,
      tint: 'text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)]',
    },
    {
      label: 'تعداد تست',
      value: toPersianDigits(periodSummary.totalTestsCount),
      icon: FileCheck2,
      tint: 'text-blue-600 dark:text-blue-400',
    },
    {
      label: 'تعداد تمرین',
      value: toPersianDigits(periodSummary.totalPracticeCount),
      icon: PenTool,
      tint: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      label: 'جلسات مطالعه',
      value: `${toPersianDigits(periodSummary.totalSessionsCount)} جلسه`,
      icon: BookOpen,
      tint: 'text-sky-600 dark:text-sky-400',
    },
    {
      label: 'روزهای فعال',
      value: `${toPersianDigits(periodSummary.activeDaysCount)} روز`,
      icon: CalendarDays,
      tint: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      label: 'کیفیت یادگیری',
      value:
        periodSummary.avgQuality0To10 !== null
          ? `${toPersianDigits(String(periodSummary.avgQuality0To10).replace('.', '/'))} از ۱۰`
          : 'ثبت نشده',
      icon: Award,
      tint: 'text-purple-600 dark:text-purple-400',
    },
    {
      label: 'فصل‌های مطالعه‌شده',
      value:
        periodSummary.definedChaptersCount > 0
          ? `${toPersianDigits(periodSummary.studiedDefinedChaptersCount)} از ${toPersianDigits(
              periodSummary.definedChaptersCount
            )}`
          : toPersianDigits(periodSummary.studiedDefinedChaptersCount),
      icon: Layers,
      tint: 'text-amber-600 dark:text-amber-400',
    },
    {
      label: 'پوشش کتاب',
      value:
        periodSummary.bookCoveragePct !== null
          ? `${toPersianDigits(periodSummary.bookCoveragePct)}٪`
          : '—',
      icon: CheckCircle2,
      tint: 'text-teal-600 dark:text-teal-400',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Header Row: Subject Name + Icon + Grade */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: subjectColorHex }}
          >
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
              تحلیل {progression.subjectName}
            </h3>
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
              پایه {progression.gradeLevel} • {sp.levelNameFa} ({sp.stepLabelFa})
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-extrabold shrink-0 ${continuityBadgeClass}`}
          title={progression.continuityStatusReasonFa}
        >
          <Flame className="w-3.5 h-3.5 shrink-0" />
          <span>{progression.continuityStatusLabelFa}</span>
        </span>
      </div>

      {/* Rank Shield + XP Progress Bar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-900/60 p-3.5 sm:p-4 space-y-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <LeagueLevelBadge3D
            levelNumber={sp.level}
            stepNumber={sp.stepNumber}
            showStepRoman
            size="md"
          />

          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  dir="ltr"
                  className="px-2.5 py-0.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white"
                >
                  {rankEnglishRoman}
                </span>
                <span className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                  {sp.stageNameFa}
                </span>
              </div>

              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">
                {sp.isMaxStage ? (
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {toPersianDigits(progression.subjectXp)} XP (تکمیل مسیر!)
                  </span>
                ) : (
                  <span>
                    <strong className="text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)]">
                      {toPersianDigits(progression.subjectXp)}
                    </strong>{' '}
                    از {toPersianDigits(sp.nextLevelTargetXp)} XP
                  </span>
                )}
              </div>
            </div>

            {/* Smooth Animated Progress Bar */}
            <div className="relative h-5 w-full rounded-full bg-slate-200/90 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-500 ease-out flex items-center justify-end px-2.5"
                style={{
                  width: `${Math.max(sp.progressPercentage > 0 ? 10 : 0, Math.min(100, sp.progressPercentage))}%`,
                  background:
                    'linear-gradient(90deg, var(--mp-brand-500) 0%, var(--mp-brand-600) 100%)',
                }}
              >
                {sp.progressPercentage >= 18 && (
                  <span className="text-[10.5px] font-black text-white tabular-nums leading-none">
                    {toPersianDigits(sp.progressPercentage)}٪
                  </span>
                )}
              </div>
              {sp.progressPercentage < 18 && (
                <span className="absolute inset-0 flex items-center justify-center text-[10.5px] font-black text-slate-700 dark:text-slate-200 tabular-nums">
                  {toPersianDigits(sp.progressPercentage)}٪
                </span>
              )}
            </div>

            {/* Remaining XP & Secondary League Indicators (M-Depth, Last Study, Penalty) */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums">
              <span>
                {sp.isMaxStage ? (
                  <strong className="text-emerald-600 dark:text-emerald-400">
                    قله نهایی ۳۹ پله تکمیل شده است
                  </strong>
                ) : (
                  <>
                    باقی‌مانده تا{' '}
                    <span dir="ltr" className="font-extrabold text-slate-800 dark:text-slate-200">
                      {sp.nextStageNameEn}
                    </span>
                    :{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {toPersianDigits(sp.xpRemainingToNextLevel)} XP
                    </strong>
                  </>
                )}
              </span>

              <div className="flex flex-wrap items-center gap-2">
                <span
                  title="ضریب امتیاز تجربهٔ درس، نه درصد تسلط بر فصل"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-[10.5px] font-extrabold text-slate-700 dark:text-slate-200"
                >
                  <Gauge className="w-3 h-3 text-[var(--mp-brand-600)]" />
                  <span dir="ltr">
                    M-Depth: {progression.grossSubjectXp > 0 ? toPersianDigits(progression.effectivenessMultiplier.toFixed(2).replace('.', '/')) + '×' : '—'}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                  <History className="w-3 h-3" />
                  <span>آخرین مطالعه: {progression.lastEffectiveStudyJalali}</span>
                </span>
              </div>
            </div>

            {progression.subjectPenaltyXp > 0 && (
              <div className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                <TrendingDown className="w-3.5 h-3.5" />
                <span>
                  XP کسرشده بابت وقفه/نوبت ازدست‌رفته: {toPersianDigits(progression.subjectPenaltyXp)}- XP
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Performance Mini-Stat Grid (4 cols desktop / 2 cols mobile) */}
      <div
        className={`grid gap-2 ${
 compact ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
 }`}
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/70 px-3 py-2.5 flex flex-col justify-between gap-1 min-w-0"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 truncate">
                  {card.label}
                </span>
                <Icon className={`w-3.5 h-3.5 shrink-0 ${card.tint}`} />
              </div>
              <div className="text-xs sm:text-[13px] font-black text-slate-900 dark:text-white tabular-nums truncate">
                {card.value}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
