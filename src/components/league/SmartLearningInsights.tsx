import React from 'react';
import { Info } from 'lucide-react';
import type {
  SmartLearningInsightsResult,
  SmartInsightTone,
} from '../../utils/chapterAnalytics.ts';
import { MartiaIcon3D } from '../ui/MartiaIcon3D.tsx';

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
    <div className="mp-pastel-mint rounded-[20px] p-3.5 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MartiaIcon3D name="insight" size={30} />
          <h4 className="text-xs sm:text-sm font-black text-[var(--mp-ink-primary)]">
            بینش هوشمند
          </h4>
        </div>
        <span className="text-[10px] font-bold text-[var(--mp-ink-muted)]">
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
