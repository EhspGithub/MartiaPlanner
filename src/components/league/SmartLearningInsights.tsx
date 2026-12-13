import React from 'react';
import { Lightbulb, Info } from 'lucide-react';
import type {
  SmartLearningInsightsResult,
  SmartInsightTone,
} from '../../utils/chapterAnalytics.ts';

export interface SmartLearningInsightsProps {
  result: SmartLearningInsightsResult;
  onSelectChapterById?: (chapterId: string) => void;
}

function getToneDot(tone: SmartInsightTone): string {
  switch (tone) {
    case 'positive':
      return 'bg-emerald-500';
    case 'warning':
      return 'bg-amber-500';
    case 'tip':
      return 'bg-indigo-500';
    default:
      return 'bg-sky-500';
  }
}

/**
 * Local-First Algorithmic Smart Learning Insights Card (Phase 6):
 * - Displays up to 3 data-driven insights strictly from real chapter analytics
 * - Never modifies XP, level, step, or penalties
 * - Shows explicit «داده کافی برای تحلیل وجود ندارد» when below data thresholds
 */
export const SmartLearningInsights: React.FC<SmartLearningInsightsProps> = ({
  result,
  onSelectChapterById,
}) => {
  return (
    <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            <Lightbulb className="w-4 h-4" />
          </div>
          <h4 className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-100">
            بینش هوشمند
          </h4>
        </div>
        <span className="text-[10px] font-bold text-emerald-700/80 dark:text-emerald-300/80">
          تحلیل خودکار داده‌های واقعی
        </span>
      </div>

      {!result.hasEnoughData || result.insights.length === 0 ? (
        <div className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 py-1">
          <Info className="w-4 h-4 text-slate-400 shrink-0" />
          <span>{result.emptyMessage || 'داده کافی برای تحلیل وجود ندارد'}</span>
        </div>
      ) : (
        <ul className="space-y-2">
          {result.insights.map((ins) => {
            const clickable = Boolean(ins.chapterId && onSelectChapterById);
            return (
              <li key={ins.id} className="flex items-start gap-2 text-xs leading-relaxed">
                <span
                  className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${getToneDot(ins.tone)}`}
                />
                {clickable ? (
                  <button
                    type="button"
                    onClick={() => ins.chapterId && onSelectChapterById?.(ins.chapterId)}
                    className="text-right font-bold text-emerald-950 dark:text-emerald-100 hover:underline cursor-pointer"
                  >
                    {ins.text}
                  </button>
                ) : (
                  <span className="font-bold text-emerald-950 dark:text-emerald-100">
                    {ins.text}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
