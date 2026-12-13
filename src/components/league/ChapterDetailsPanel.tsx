import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import {
  X,
  Clock,
  FileCheck2,
  Award,
  RotateCcw,
  CalendarDays,
  BookOpen,
  Lightbulb,
  History,
} from 'lucide-react';
import type { ChapterAnalyticsItem } from '../../utils/chapterAnalytics.ts';
import {
  toPersianDigits,
  formatHoursAndMinutesPersian,
} from '../../utils/jalali.ts';
import { useBackHandler } from '../../utils/backNavigationManager.ts';

export interface ChapterDetailsPanelProps {
  chapter: ChapterAnalyticsItem | null;
  subjectName: string;
  onClose: () => void;
}

function buildChapterSuggestion(chapter: ChapterAnalyticsItem): string {
  if (chapter.sessionsCount === 0) {
    return `هنوز مطالعه‌ای برای «${chapter.title}» در این بازه ثبت نشده است. یک جلسه کوتاه ۳۰ دقیقه‌ای برای شروع این فصل در برنامه‌ریزی روزانه اضافه کن.`;
  }
  if (chapter.weightedQuality0To10 === null) {
    return `فعالیت‌های «${chapter.title}» ثبت شده‌اند اما هنوز نمره کیفیت یادگیری وارد نشده است. ثبت کیفیت پس از هر جلسه به تحلیل دقیق‌تر تسلطت کمک می‌کند.`;
  }
  if (chapter.weightedQuality0To10 < 6) {
    return `کیفیت یادگیری ثبت‌شده در «${chapter.title}» (${toPersianDigits(
      String(chapter.weightedQuality0To10).replace('.', '/')
    )} از ۱۰) نشان می‌دهد بهتر است پیش از تست‌های جدید، مفاهیم پایه این فصل را دوباره مرور کنی.`;
  }
  if (chapter.daysSinceLastStudy !== null && chapter.daysSinceLastStudy >= 10) {
    return `${toPersianDigits(
      chapter.daysSinceLastStudy
    )} روز از آخرین مطالعه «${chapter.title}» گذشته است. یک مرور کوتاه و حل ۱۰ تست زمان‌دار باعث تثبیت کامل آن می‌شود.`;
  }
  if (chapter.reviewCount === 0 && chapter.sessionsCount >= 2) {
    return `مطالعه اولیه «${chapter.title}» خوب پیش رفته؛ ثبت یک جلسه «مرور» در روزهای آینده ماندگاری مطالب را چند برابر می‌کند.`;
  }
  return `روند تو در «${chapter.title}» عالی و متعادل است! ادامه مرورهای دوره‌ای جایگاهت را در لیگ دروس تثبیت می‌کند.`;
}

/**
 * Chapter Deep-Dive Modal / Drawer:
 * - Study time trend + Learning quality trend (valid ratings only)
 * - Tests/exercises, reviews, supplementary books & test ranges
 * - Complete session history + contextual study/review suggestion
 */
export const ChapterDetailsPanel: React.FC<ChapterDetailsPanelProps> = ({
  chapter,
  subjectName,
  onClose,
}) => {
  const isOpen = chapter !== null;

  useBackHandler(isOpen, 420, onClose, true);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!chapter) return null;

  const qualityPoints = chapter.dailyTimeline.filter((pt) => pt.quality0To10 !== null);
  const suggestion = buildChapterSuggestion(chapter);

  const modalContent = (
    <div
      className="fixed inset-0 z-[95] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir="rtl"
        className="mp-card w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--mp-brand-500)]/12 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                {chapter.title}
              </h3>
              <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 truncate">
                درس {subjectName} • وضعیت: {chapter.statusLabelFa}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جزئیات فصل"
            className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1">
          {/* 5 Summary Mini Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <Clock className="w-3 h-3 text-[var(--mp-brand-600)]" />
                <span>زمان واقعی</span>
              </div>
              <div className="text-xs font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {chapter.actualMinutes > 0
                  ? formatHoursAndMinutesPersian(chapter.actualMinutes)
                  : '۰ دقیقه'}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <FileCheck2 className="w-3 h-3 text-blue-600" />
                <span>تست و تمرین</span>
              </div>
              <div className="text-xs font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {toPersianDigits(chapter.totalExercisesCount)} ({toPersianDigits(chapter.testsCount)}{' '}
                تست)
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <Award className="w-3 h-3 text-purple-600" />
                <span>کیفیت یادگیری</span>
              </div>
              <div className="text-xs font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {chapter.weightedQuality0To10 !== null
                  ? `${toPersianDigits(
                      String(chapter.weightedQuality0To10).replace('.', '/')
                    )} از ۱۰`
                  : 'ثبت نشده'}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <RotateCcw className="w-3 h-3 text-emerald-600" />
                <span>دفعات مرور</span>
              </div>
              <div className="text-xs font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {toPersianDigits(chapter.reviewCount)} نوبت
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700/70 p-2.5 col-span-2 sm:col-span-1">
              <div className="flex items-center gap-1 text-[10px] font-bold text-slate-500 dark:text-slate-400">
                <CalendarDays className="w-3 h-3 text-amber-600" />
                <span>آخرین فعالیت</span>
              </div>
              <div className="text-xs font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {chapter.lastStudyJalali}
              </div>
            </div>
          </div>

          {/* Contextual Study / Review Suggestion */}
          <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-start gap-2.5">
            <Lightbulb className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs font-bold text-emerald-950 dark:text-emerald-100 leading-relaxed">
              {suggestion}
            </div>
          </div>

          {/* Study Time & Learning Quality Trends */}
          {chapter.dailyTimeline.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-2">
                <div className="text-xs font-black text-slate-800 dark:text-slate-100">
                  روند زمانی مطالعه فصل (دقیقه)
                </div>
                <div className="h-44 w-full" dir="ltr">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chapter.dailyTimeline}
                      margin={{ top: 6, right: 6, left: -18, bottom: 2 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                      <YAxis tickFormatter={(v) => toPersianDigits(v)} tick={{ fontSize: 10 }} />
                      <Tooltip
                        formatter={(v: any) => [
                          formatHoursAndMinutesPersian(Number(v)),
                          'مطالعه واقعی',
                        ]}
                      />
                      <Bar
                        dataKey="actualMinutes"
                        fill="var(--mp-brand-500)"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-3.5 space-y-2">
                <div className="text-xs font-black text-slate-800 dark:text-slate-100">
                  روند کیفیت یادگیری ثبت‌شده (از ۱۰)
                </div>
                {qualityPoints.length === 0 ? (
                  <div className="h-44 flex items-center justify-center text-xs font-bold text-slate-500 dark:text-slate-400 text-center px-3">
                    کیفیت یادگیری برای جلسات این فصل ثبت نشده است.
                  </div>
                ) : (
                  <div className="h-44 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart
                        data={qualityPoints}
                        margin={{ top: 6, right: 8, left: -18, bottom: 2 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--mp-chart-grid)" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                        <YAxis domain={[0, 10]} tickFormatter={(v) => toPersianDigits(v)} tick={{ fontSize: 10 }} />
                        <Tooltip
                          formatter={(v: any) => [
                            `${toPersianDigits(String(v).replace('.', '/'))} از ۱۰`,
                            'کیفیت یادگیری',
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey="quality0To10"
                          stroke="#9333ea"
                          strokeWidth={2.5}
                          dot={{ r: 3.5 }}
                          connectNulls
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Supplementary Books & Test Ranges */}
          {(chapter.supplementaryBooks.length > 0 || chapter.testRanges.length > 0) && (
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-1.5 text-xs">
              {chapter.supplementaryBooks.length > 0 && (
                <div>
                  <span className="font-bold text-slate-500 dark:text-slate-400">کتاب‌های کمک‌آموزشی: </span>
                  <strong className="text-slate-900 dark:text-white">
                    {chapter.supplementaryBooks.join('، ')}
                  </strong>
                </div>
              )}
              {chapter.testRanges.length > 0 && (
                <div>
                  <span className="font-bold text-slate-500 dark:text-slate-400">بازه تست‌های کارشده: </span>
                  <strong className="text-blue-700 dark:text-blue-300 tabular-nums">
                    {toPersianDigits(chapter.testRanges.join(' | '))}
                  </strong>
                </div>
              )}
            </div>
          )}

          {/* Session History */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-black text-slate-900 dark:text-white">
                <History className="w-4 h-4 text-[var(--mp-brand-600)]" />
                <span>تاریخچه جلسات مطالعه ({toPersianDigits(chapter.sessions.length)} جلسه)</span>
              </div>
            </div>

            {chapter.sessions.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                هنوز جلسه ثبت‌شده‌ای برای این فصل در بازه انتخاب‌شده وجود ندارد.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-slate-900/60">
                {chapter.sessions.map((s) => (
                  <div
                    key={s.planId}
                    className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-black text-slate-900 dark:text-white tabular-nums">
                          {s.dateJalali}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10.5px] font-bold text-slate-700 dark:text-slate-300">
                          {s.studyTypeTitle}
                        </span>
                        {s.isReview && (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                            مرور
                          </span>
                        )}
                      </div>
                      {(s.description || s.notes) && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                          {s.notes || s.description}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-extrabold tabular-nums shrink-0">
                      <span className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                        {formatHoursAndMinutesPersian(s.actualMinutes)}
                      </span>
                      {s.totalExercisesCount > 0 && (
                        <span className="px-2 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300">
                          {toPersianDigits(s.totalExercisesCount)} تست/تمرین
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300">
                        {s.quality0To10 !== null
                          ? `کیفیت ${toPersianDigits(String(s.quality0To10).replace('.', '/'))}`
                          : 'کیفیت ثبت نشده'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
