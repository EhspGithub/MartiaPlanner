import React from 'react';
import { BookOpen, ChevronLeft, AlertCircle } from 'lucide-react';
import {
  formatStudyDurationFa,
  type ChapterAnalyticsItem,
  type ChapterMetricKey,
} from '../../utils/chapterAnalytics.ts';
import { toPersianDigits } from '../../utils/jalali.ts';

export interface ChapterAnalyticsChartProps {
  chapters: ChapterAnalyticsItem[];
  metric: ChapterMetricKey;
  onSelectChapter: (chapter: ChapterAnalyticsItem) => void;
}

function getNumericMetricValue(c: ChapterAnalyticsItem, metric: ChapterMetricKey): number | null {
  switch (metric) {
    case 'study_minutes':
      return c.actualMinutes;
    case 'tests_and_exercises':
      return c.totalExercisesCount;
    case 'tests_count':
      return c.testsCount;
    case 'exercises_count':
      return c.practiceExercisesCount;
    case 'learning_quality':
      return c.weightedQuality0To10;
    case 'sessions_count':
      return c.sessionsCount;
    case 'study_days':
      return c.studyDaysCount;
    case 'review_count':
      return c.reviewCount;
    case 'chapter_progress_pct':
      return c.chapterProgressPct;
    case 'last_study':
      return c.daysSinceLastStudy !== null ? Math.max(0, 30 - Math.min(30, c.daysSinceLastStudy)) : null;
  }
}

function formatRealMetricValue(c: ChapterAnalyticsItem, metric: ChapterMetricKey): string {
  switch (metric) {
    case 'study_minutes':
      return formatStudyDurationFa(c.actualMinutes);
    case 'tests_and_exercises':
      return `${toPersianDigits(c.totalExercisesCount)} مورد`;
    case 'tests_count':
      return `${toPersianDigits(c.testsCount)} تست`;
    case 'exercises_count':
      return `${toPersianDigits(c.practiceExercisesCount)} تمرین`;
    case 'learning_quality':
      return c.weightedQuality0To10 !== null
        ? `${toPersianDigits(String(c.weightedQuality0To10).replace('.', '/'))} از ۱۰`
        : 'ثبت نشده';
    case 'sessions_count':
      return `${toPersianDigits(c.sessionsCount)} جلسه`;
    case 'study_days':
      return `${toPersianDigits(c.studyDaysCount)} روز`;
    case 'review_count':
      return `${toPersianDigits(c.reviewCount)} مرور`;
    case 'chapter_progress_pct':
      return c.chapterProgressPct !== null ? `${toPersianDigits(c.chapterProgressPct)}٪` : '—';
    case 'last_study':
      return c.lastStudyJalali;
  }
}

/**
 * Modern Horizontal Bar Chart for Chapter Comparison (Phase 4.2):
 * - For counts & study time: bar length scales relative to max among chapters, value shows REAL unit (hours/mins or count) — NEVER relative bar % as mastery!
 * - For quality (0..10) & progress % (0..100): fixed absolute 0..10 / 0..100 scale.
 * - Clicking any row opens ChapterDetailsPanel.
 */
export const ChapterAnalyticsChart: React.FC<ChapterAnalyticsChartProps> = ({
  chapters,
  metric,
  onSelectChapter,
}) => {
  if (chapters.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
        هنوز فصلی برای این کتاب تعریف نشده است.
      </div>
    );
  }

  const isFixedScale0To10 = metric === 'learning_quality';
  const isFixedScale0To100 = metric === 'chapter_progress_pct';
  const isRecencyScale = metric === 'last_study';

  const maxValue = Math.max(
    1,
    ...chapters.map((c) => {
      const v = getNumericMetricValue(c, metric);
      return v !== null && v > 0 ? v : 0;
    })
  );

  return (
    <div className="space-y-2">
      {chapters.map((chapter) => {
        const rawVal = getNumericMetricValue(chapter, metric);
        let widthPct = 0;
        if (rawVal !== null && rawVal > 0) {
          if (isFixedScale0To10) {
            widthPct = Math.min(100, Math.round((rawVal / 10) * 100));
          } else if (isFixedScale0To100) {
            widthPct = Math.min(100, Math.round(rawVal));
          } else if (isRecencyScale) {
            widthPct = Math.min(100, Math.max(8, Math.round((rawVal / 30) * 100)));
          } else {
            widthPct = Math.min(100, Math.max(6, Math.round((rawVal / maxValue) * 100)));
          }
        }

        const formattedVal = formatRealMetricValue(chapter, metric);
        const isUnstudied = chapter.status === 'not_studied';
        const isVirtual = chapter.kind === 'unspecified' || chapter.kind === 'multi_chapter';

        return (
          <button
            key={chapter.id}
            type="button"
            onClick={() => onSelectChapter(chapter)}
            className="group w-full text-right rounded-2xl border border-slate-200/75 dark:border-slate-800 bg-white/85 dark:bg-slate-900/65 hover:border-[var(--mp-brand-500)]/60 hover:bg-slate-50/90 dark:hover:bg-slate-800/75 px-3 py-2.5 transition-all cursor-pointer"
          >
            <div className="grid grid-cols-1 sm:grid-cols-[minmax(125px,1.15fr)_minmax(110px,1.5fr)_auto] items-center gap-2 sm:gap-3">
              {/* Chapter Name + Status */}
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                    isVirtual
                      ? 'bg-amber-100/80 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                      : isUnstudied
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      : 'bg-[var(--mp-brand-500)]/12 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)]'
                  }`}
                >
                  {isVirtual ? (
                    <AlertCircle className="w-3.5 h-3.5" />
                  ) : (
                    <BookOpen className="w-3.5 h-3.5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {chapter.title}
                  </div>
                  <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 truncate">
                    {chapter.statusLabelFa}
                    {metric === 'learning_quality' && chapter.validQualityRatingsCount > 0
                      ? ` • ${toPersianDigits(chapter.validQualityRatingsCount)} ارزیابی`
                      : ''}
                  </div>
                </div>
              </div>

              {/* Horizontal Comparison Bar */}
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-400 ease-out"
                    style={{
                      width: `${widthPct}%`,
                      background:
                        metric === 'learning_quality'
                          ? 'linear-gradient(90deg, #9333ea 0%, #6366f1 100%)'
                          : metric === 'tests_and_exercises' || metric === 'tests_count'
                          ? 'linear-gradient(90deg, #2563eb 0%, #0ea5e9 100%)'
                          : 'linear-gradient(90deg, var(--mp-brand-500) 0%, var(--mp-brand-600) 100%)',
                    }}
                  />
                </div>
              </div>

              {/* Exact Real Value + Drill-down chevron */}
              <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                <span className="text-xs font-black text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap">
                  {formattedVal}
                </span>
                <ChevronLeft className="w-3.5 h-3.5 text-slate-400 group-hover:text-[var(--mp-brand-600)] group-hover:-translate-x-0.5 transition-all shrink-0" />
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
};
