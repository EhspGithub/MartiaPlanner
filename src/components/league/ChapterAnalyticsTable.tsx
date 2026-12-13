import React, { useState } from 'react';
import { ChevronDown, ChevronLeft } from 'lucide-react';
import { formatStudyDurationFa, type ChapterAnalyticsItem } from '../../utils/chapterAnalytics.ts';
import { toPersianDigits } from '../../utils/jalali.ts';

export interface ChapterAnalyticsTableProps {
  chapters: ChapterAnalyticsItem[];
  onSelectChapter: (chapter: ChapterAnalyticsItem) => void;
}

function getStatusPillClass(status: ChapterAnalyticsItem['status']): string {
  switch (status) {
    case 'strong':
      return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300';
    case 'moderate':
      return 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300';
    case 'needs_attention':
      return 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300';
    case 'unrated':
      return 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300';
    default:
      return 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
  }
}

/**
 * Dual Responsive Chapter Comparison Table (Phase 4.3):
 * - Desktop (md+): Clean 8-column RTL table with row click to inspect chapter details
 * - Mobile (<md): Expandable summary cards preventing cramped horizontal columns
 */
export const ChapterAnalyticsTable: React.FC<ChapterAnalyticsTableProps> = ({
  chapters,
  onSelectChapter,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (chapters.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
        هنوز فصلی برای این کتاب تعریف نشده است.
      </div>
    );
  }

  return (
    <div className="min-w-0">
      {/* Mobile Expandable Summary Cards */}
      <div className="md:hidden space-y-2">
        {chapters.map((ch) => {
          const isExpanded = expandedId === ch.id;
          return (
            <div
              key={ch.id}
              className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/70 overflow-hidden"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : ch.id)}
                className="w-full p-3 flex items-center justify-between gap-2 text-right cursor-pointer"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                    {ch.title}
                  </div>
                  <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 tabular-nums">
                    {formatStudyDurationFa(ch.actualMinutes)}{' '}
                    • {toPersianDigits(ch.totalExercisesCount)} تست/تمرین
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${getStatusPillClass(
                      ch.status
                    )}`}
                  >
                    {ch.statusLabelFa}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 transition-transform ${
                      isExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {isExpanded && (
                <div className="px-3 pb-3 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-[11px] tabular-nums">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      تست: <strong>{toPersianDigits(ch.testsCount)}</strong>
                    </div>
                    <div>
                      تمرین: <strong>{toPersianDigits(ch.practiceExercisesCount)}</strong>
                    </div>
                    <div>
                      کیفیت:{' '}
                      <strong>
                        {ch.weightedQuality0To10 !== null
                          ? `${toPersianDigits(
                              String(ch.weightedQuality0To10).replace('.', '/')
                            )} از ۱۰`
                          : 'ثبت نشده'}
                      </strong>
                    </div>
                    <div>
                      جلسات: <strong>{toPersianDigits(ch.sessionsCount)}</strong>
                    </div>
                    <div className="col-span-2">
                      آخرین مطالعه: <strong>{ch.lastStudyJalali}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectChapter(ch)}
                    className="w-full py-1.5 rounded-xl bg-[var(--mp-brand-500)]/10 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)] text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>مشاهده جزئیات و روند فصل</span>
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Desktop 8-Column RTL Table */}
      <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/70">
        <table className="w-full text-right text-xs">
          <thead className="bg-slate-50/95 dark:bg-slate-800/60 text-[11px] font-extrabold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-2.5 px-3">نام فصل</th>
              <th className="py-2.5 px-2.5">زمان مطالعه</th>
              <th className="py-2.5 px-2.5">تست</th>
              <th className="py-2.5 px-2.5">تمرین</th>
              <th className="py-2.5 px-2.5">کیفیت یادگیری</th>
              <th className="py-2.5 px-2.5">جلسات</th>
              <th className="py-2.5 px-2.5">آخرین مطالعه</th>
              <th className="py-2.5 px-3">وضعیت</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
            {chapters.map((ch) => (
              <tr
                key={ch.id}
                onClick={() => onSelectChapter(ch)}
                className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
              >
                <td className="py-2.5 px-3 font-extrabold text-slate-900 dark:text-white">
                  {ch.title}
                </td>
                <td className="py-2.5 px-2.5 font-bold text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)] whitespace-nowrap">
                  {formatStudyDurationFa(ch.actualMinutes)}
                </td>
                <td className="py-2.5 px-2.5 font-bold text-blue-600 dark:text-blue-400">
                  {toPersianDigits(ch.testsCount)}
                </td>
                <td className="py-2.5 px-2.5 font-bold text-indigo-600 dark:text-indigo-400">
                  {toPersianDigits(ch.practiceExercisesCount)}
                </td>
                <td className="py-2.5 px-2.5 font-bold text-purple-700 dark:text-purple-300 whitespace-nowrap">
                  {ch.weightedQuality0To10 !== null
                    ? `${toPersianDigits(
                        String(ch.weightedQuality0To10).replace('.', '/')
                      )} از ۱۰`
                    : 'ثبت نشده'}
                </td>
                <td className="py-2.5 px-2.5 font-bold text-slate-700 dark:text-slate-300">
                  {toPersianDigits(ch.sessionsCount)}
                </td>
                <td className="py-2.5 px-2.5 font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                  {ch.lastStudyJalali}
                </td>
                <td className="py-2.5 px-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-extrabold whitespace-nowrap ${getStatusPillClass(
                      ch.status
                    )}`}
                  >
                    {ch.statusLabelFa}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
