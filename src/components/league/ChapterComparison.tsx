import { MetricHelp, type HelpKey } from '../ui/MetricHelp';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BarChart3,
  Table2,
  Clock,
  FileCheck2,
  Award,
  ChevronDown,
  ArrowUpDown,
} from 'lucide-react';
import {
  sortChaptersForDisplay,
  type ChapterAnalyticsItem,
  type ChapterMetricKey,
  type ChapterSortMode,
  type SubjectChapterAnalyticsResult,
} from '../../utils/chapterAnalytics.ts';
import { ChapterAnalyticsChart } from './ChapterAnalyticsChart.tsx';
import { ChapterAnalyticsTable } from './ChapterAnalyticsTable.tsx';
import { AppSelect } from '../ui/AppSelect';

const chapterHelp: Record<ChapterMetricKey, HelpKey> = {
  study_minutes: 'study', tests_and_exercises: 'practice', learning_quality: 'quality',
  tests_count: 'tests', exercises_count: 'exercises', sessions_count: 'sessions',
  study_days: 'active', last_study: 'last', review_count: 'reviews', chapter_progress_pct: 'completion',
};

function chapterHighlight(chapters: ChapterAnalyticsItem[], metric: ChapterMetricKey) {
  const fields = {
    study_minutes: 'actualMinutes', tests_and_exercises: 'totalExercisesCount',
    learning_quality: 'weightedQuality0To10', tests_count: 'testsCount', exercises_count: 'practiceExercisesCount',
  } as const;
  if (!(metric in fields)) return null;
  const field = fields[metric as keyof typeof fields];
  const eligible = chapters.filter(c => c.kind === 'unit' && c.sessionsCount > 0 &&
    (metric !== 'learning_quality' || (c.ratedDays >= 2 && c.weightedQuality0To10 !== null)));
  if (eligible.length < 2) return null;
  const high = Math.max(...eligible.map(c => c[field] ?? 0));
  const top = eligible.filter(c => c[field] === high);
  if (!high || top.length === eligible.length) return null;
  return top.map(c => c.title).join('، ');
}

export interface ChapterComparisonProps {
  analytics: SubjectChapterAnalyticsResult;
  onSelectChapter: (chapter: ChapterAnalyticsItem) => void;
}

const PRIMARY_METRICS: ReadonlyArray<{
  key: ChapterMetricKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'study_minutes', label: 'زمان مطالعه', icon: Clock },
  { key: 'tests_and_exercises', label: 'تست و تمرین', icon: FileCheck2 },
  { key: 'learning_quality', label: 'کیفیت یادگیری', icon: Award },
];

const EXTRA_METRICS: ReadonlyArray<{ key: ChapterMetricKey; label: string }> = [
  { key: 'tests_count', label: 'تعداد تست' },
  { key: 'exercises_count', label: 'تعداد تمرین' },
  { key: 'sessions_count', label: 'تعداد جلسات مطالعه' },
  { key: 'study_days', label: 'تعداد روزهای مطالعه' },
  { key: 'last_study', label: 'آخرین تاریخ مطالعه' },
  { key: 'review_count', label: 'تعداد دفعات مرور' },
  { key: 'chapter_progress_pct', label: 'درصد پیشرفت فصل' },
];

/**
 * Chapter Comparison & Analytics Section (Phase 4):
 * - 3 primary direct tabs (زمان مطالعه / تست و تمرین / کیفیت یادگیری) + «شاخص‌های بیشتر» dropdown
 * - Chart (Horizontal Bar) & Table view toggle
 * - Sort selector: ترتیب فصل‌های کتاب | بیشترین به کمترین | کمترین به بیشترین
 */
export const ChapterComparison: React.FC<ChapterComparisonProps> = ({
  analytics,
  onSelectChapter,
}) => {
  const [activeMetric, setActiveMetric] = useState<ChapterMetricKey>('study_minutes');
  const [viewMode, setViewMode] = useState<'chart' | 'table'>('chart');
  const [sortMode, setSortMode] = useState<ChapterSortMode>('book_order');
  const [isExtraOpen, setIsExtraOpen] = useState<boolean>(false);
  const extraRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isExtraOpen) return;
    const onDown = (e: MouseEvent) => {
      if (extraRef.current && !extraRef.current.contains(e.target as Node)) {
        setIsExtraOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [isExtraOpen]);

  const sortedChapters = useMemo(
    () => sortChaptersForDisplay(analytics.chapters, activeMetric, sortMode),
    [analytics.chapters, activeMetric, sortMode]
  );

  const highlight = chapterHighlight(analytics.chapters, activeMetric);
  const activeExtra = EXTRA_METRICS.find((m) => m.key === activeMetric) || null;
  const metricLabel = activeExtra?.label ?? PRIMARY_METRICS.find(m => m.key === activeMetric)?.label ?? 'مقایسهٔ فصل‌ها';

  return (
    <div className="space-y-3 min-w-0">
      {/* Section Header + View Switcher + Sort Control */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)] shrink-0" />
          <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
            مقایسه فصل‌ها
          </h4>
          <MetricHelp topic={chapterHelp[activeMetric]} label={metricLabel} />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Sort Selector */}
          <div className="relative inline-flex items-center">
            <ArrowUpDown className="w-3 h-3 text-slate-400 absolute right-2.5 pointer-events-none z-10" />
            <AppSelect
              aria-label="مرتب‌سازی فصل‌ها"
              value={sortMode}
              onChange={(val) => setSortMode(val as ChapterSortMode)}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pr-7 pl-2.5 py-1.5 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 min-w-[138px]"
            >
              <option value="book_order">ترتیب کتاب</option>
              <option value="desc">بیشترین به کمترین</option>
              <option value="asc">کمترین به بیشترین</option>
            </AppSelect>
          </div>

          {/* Chart / Table Toggle */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('chart')}
              aria-label="نمای نمودار"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
 viewMode === 'chart'
 ? 'mp-btn-primary text-white'
 : 'text-slate-600 dark:text-slate-300'
 }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>نمودار</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-label="نمای جدول"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition-colors ${
 viewMode === 'table'
 ? 'mp-btn-primary text-white'
 : 'text-slate-600 dark:text-slate-300'
 }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>جدول</span>
            </button>
          </div>
        </div>
      </div>

      {/* Metric Segmented Control (3 Primary Direct + More Metrics Menu) */}
      {viewMode === 'chart' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex-1 min-w-[220px] grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
            {PRIMARY_METRICS.map((m) => {
              const Icon = m.icon;
              const isSelected = activeMetric === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setActiveMetric(m.key);
                    setIsExtraOpen(false);
                  }}
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-xl text-[11px] font-extrabold transition-colors cursor-pointer min-h-[34px] whitespace-nowrap truncate ${
 isSelected
 ? 'mp-btn-primary text-white '
 : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
 }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                  <span className="truncate">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* More Metrics Dropdown */}
          <div className="relative" ref={extraRef}>
            <button
              type="button"
              onClick={() => setIsExtraOpen((v) => !v)}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-2xl border text-[11px] font-extrabold cursor-pointer min-h-[42px] transition-colors ${
 activeExtra
 ? 'mp-btn-primary text-white border-transparent'
 : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[var(--mp-brand-500)]'
 }`}
            >
              <span>{activeExtra ? activeExtra.label : 'شاخص‌های بیشتر'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${isExtraOpen ? 'rotate-180' : ''}`}
              />
            </button>

            {isExtraOpen && (
              <div className="absolute left-0 mt-1.5 z-30 w-48 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 space-y-0.5">
                {EXTRA_METRICS.map((m) => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => {
                      setActiveMetric(m.key);
                      setIsExtraOpen(false);
                    }}
                    className={`w-full text-right px-3 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
 activeMetric === m.key
 ? 'bg-[var(--mp-brand-500)]/12 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)]'
 : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
 }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {viewMode === 'chart' && highlight && (
        <div className="text-xs font-bold text-[var(--mp-ink-secondary)]">
          {activeMetric === 'learning_quality' ? 'بالاترین نمرهٔ خودت (حداقل ۲ روز ارزیابی)' :
            'بیشترین ' + metricLabel}
          {' · '}<strong className="text-[var(--mp-ink-primary)]">{highlight}</strong>
        </div>
      )}

      {/* Active Chart or Table View */}
      {viewMode === 'chart' ? (
        <ChapterAnalyticsChart
          chapters={sortedChapters}
          metric={activeMetric}
          onSelectChapter={onSelectChapter}
        />
      ) : (
        <ChapterAnalyticsTable
          chapters={sortedChapters}
          onSelectChapter={onSelectChapter}
        />
      )}
    </div>
  );
};
