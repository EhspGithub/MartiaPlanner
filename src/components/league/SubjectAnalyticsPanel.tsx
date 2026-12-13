import React, { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import type { SubjectLevelProgress } from '../../utils/analyticsEngine.ts';
import {
  generateSmartLearningInsights,
  type ChapterAnalyticsItem,
  type SubjectChapterAnalyticsResult,
} from '../../utils/chapterAnalytics.ts';
import { SubjectProgressCard } from './SubjectProgressCard.tsx';
import { ChapterComparison } from './ChapterComparison.tsx';
import { SmartLearningInsights } from './SmartLearningInsights.tsx';
import { ChapterDetailsPanel } from './ChapterDetailsPanel.tsx';

export interface SubjectAnalyticsPanelProps {
  progression: SubjectLevelProgress;
  chapterAnalytics: SubjectChapterAnalyticsResult;
  subjectColorHex: string;
  showFullDetailsButton?: boolean;
  isFullDetailsOpen?: boolean;
  onToggleFullDetails?: () => void;
}

/**
 * Dynamic Subject Analytics Panel (Desktop Left Column / Mobile Full View):
 * - Updates seamlessly on subject click with zero page reload
 * - Combines SubjectProgressCard + ChapterComparison + SmartLearningInsights + ChapterDetailsPanel
 */
export const SubjectAnalyticsPanel: React.FC<SubjectAnalyticsPanelProps> = ({
  progression,
  chapterAnalytics,
  subjectColorHex,
  showFullDetailsButton = true,
  isFullDetailsOpen = false,
  onToggleFullDetails,
}) => {
  const [selectedChapter, setSelectedChapter] = useState<ChapterAnalyticsItem | null>(null);

  const insightsResult = useMemo(
    () => generateSmartLearningInsights(chapterAnalytics),
    [chapterAnalytics]
  );

  const handleSelectChapterById = (chapterId: string) => {
    const found = chapterAnalytics.chapters.find((c) => c.id === chapterId);
    if (found) setSelectedChapter(found);
  };

  return (
    <section
      aria-label={`تحلیل درس ${progression.subjectName}`}
      className="mp-card rounded-[24px] p-4 sm:p-5 space-y-5 min-w-0 transition-opacity duration-200"
    >
      <SubjectProgressCard
        progression={progression}
        periodSummary={chapterAnalytics.summary}
        subjectColorHex={subjectColorHex}
      />

      <div className="border-t border-slate-200/70 dark:border-slate-800 pt-4">
        <ChapterComparison
          analytics={chapterAnalytics}
          onSelectChapter={setSelectedChapter}
        />
      </div>

      <SmartLearningInsights
        result={insightsResult}
        onSelectChapterById={handleSelectChapterById}
      />

      {showFullDetailsButton && onToggleFullDetails && (
        <button
          type="button"
          onClick={onToggleFullDetails}
          className="w-full py-2.5 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80 hover:bg-slate-200/70 dark:hover:bg-slate-700/80 text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <span>
            {isFullDetailsOpen
              ? 'بستن نمودارها و گزارش‌های تکمیلی'
              : 'مشاهده جزئیات و نمودارهای تکمیلی'}
          </span>
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}

      <ChapterDetailsPanel
        chapter={selectedChapter}
        subjectName={progression.subjectName}
        onClose={() => setSelectedChapter(null)}
      />
    </section>
  );
};
