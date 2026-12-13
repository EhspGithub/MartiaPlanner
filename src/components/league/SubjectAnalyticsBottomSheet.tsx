import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2, Minimize2, ChevronLeft } from 'lucide-react';
import type { SubjectLevelProgress } from '../../utils/analyticsEngine.ts';
import {
  generateSmartLearningInsights,
  type ChapterAnalyticsItem,
  type SubjectChapterAnalyticsResult,
} from '../../utils/chapterAnalytics.ts';
import { useBackHandler } from '../../utils/backNavigationManager.ts';
import { SubjectProgressCard } from './SubjectProgressCard.tsx';
import { ChapterComparison } from './ChapterComparison.tsx';
import { SmartLearningInsights } from './SmartLearningInsights.tsx';
import { ChapterDetailsPanel } from './ChapterDetailsPanel.tsx';

export interface SubjectAnalyticsBottomSheetProps {
  isOpen: boolean;
  progression: SubjectLevelProgress | null;
  chapterAnalytics: SubjectChapterAnalyticsResult | null;
  subjectColorHex: string;
  onClose: () => void;
  onOpenFullDetails?: () => void;
}

/**
 * Mobile Subject Analytics Bottom Sheet (Phase 2.2):
 * - Opens cleanly on subject tap without losing vertical League Map scroll position
 * - Supports expanding to fullscreen & collapsing back
 * - Integrates with Android Back Button (`useBackHandler`)
 * - Respects safe-area-inset-bottom and avoids Bottom Navigation overlap
 */
export const SubjectAnalyticsBottomSheet: React.FC<SubjectAnalyticsBottomSheetProps> = ({
  isOpen,
  progression,
  chapterAnalytics,
  subjectColorHex,
  onClose,
  onOpenFullDetails,
}) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedChapter, setSelectedChapter] = useState<ChapterAnalyticsItem | null>(null);

  useBackHandler(isOpen && !selectedChapter, 360, onClose, true);

  useEffect(() => {
    if (!isOpen) {
      setIsFullscreen(false);
      setSelectedChapter(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !selectedChapter) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, selectedChapter, onClose]);

  const insightsResult = useMemo(
    () =>
      chapterAnalytics
        ? generateSmartLearningInsights(chapterAnalytics)
        : { hasEnoughData: false, emptyMessage: 'داده کافی برای تحلیل وجود ندارد', insights: [] },
    [chapterAnalytics]
  );

  if (!isOpen || !progression || !chapterAnalytics) return null;

  const sheetContent = (
    <div
      className="lg:hidden fixed inset-0 z-[90] bg-slate-950/55 backdrop-blur-xs flex items-end justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        dir="rtl"
        className={`mp-card w-full flex flex-col border-t border-slate-200 dark:border-slate-700 shadow-2xl transition-all duration-200 ${
          isFullscreen
            ? 'h-[96dvh] rounded-t-2xl'
            : 'max-h-[82dvh] rounded-t-3xl'
        }`}
        style={{
          paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 12px)',
        }}
      >
        {/* Drag Handle + Sheet Controls */}
        <div className="px-4 pt-2.5 pb-2 border-b border-slate-200/80 dark:border-slate-800 shrink-0">
          <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mb-2" />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-slate-800 dark:text-slate-100 truncate">
              تحلیل اختصاصی {progression.subjectName}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsFullscreen((v) => !v)}
                aria-label={isFullscreen ? 'جمع کردن پنجره' : 'نمایش تمام‌صفحه'}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 cursor-pointer min-h-[34px]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>عادی</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>تمام‌صفحه</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="بستن پنل تحلیل"
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          <SubjectProgressCard
            progression={progression}
            periodSummary={chapterAnalytics.summary}
            subjectColorHex={subjectColorHex}
            compact
          />

          <div className="border-t border-slate-200/70 dark:border-slate-800 pt-3">
            <ChapterComparison
              analytics={chapterAnalytics}
              onSelectChapter={setSelectedChapter}
            />
          </div>

          <SmartLearningInsights
            result={insightsResult}
            onSelectChapterById={(id) => {
              const found = chapterAnalytics.chapters.find((c) => c.id === id);
              if (found) setSelectedChapter(found);
            }}
          />

          {onOpenFullDetails && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullDetails();
              }}
              className="w-full py-2.5 px-4 rounded-2xl mp-btn-primary text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>مشاهده تحلیل کامل و نمودارهای تکمیلی</span>
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <ChapterDetailsPanel
        chapter={selectedChapter}
        subjectName={progression.subjectName}
        onClose={() => setSelectedChapter(null)}
      />
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(sheetContent, document.body) : sheetContent;
};
