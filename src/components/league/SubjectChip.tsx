import React from 'react';
import { TrendingDown, Sparkles } from 'lucide-react';
import type { SubjectLevelProgress } from '../../utils/analyticsEngine.ts';
import { toPersianDigits } from '../../utils/jalali.ts';

export interface SubjectChipProps {
  progression: SubjectLevelProgress;
  subjectColorHex: string;
  isSelected: boolean;
  isJustPromoted?: boolean;
  isOnDarkLevelCard?: boolean;
  onSelect: (subjectId: string) => void;
}

/**
 * Clickable Subject Pill inside a League Step Row.
 * - Full readable subject name (never truncated aggressively or overlapping)
 * - Distinct active highlight matching app theme tokens
 * - Subtle promotion/demotion status indicator when valid data exists
 */
export const SubjectChip: React.FC<SubjectChipProps> = ({
  progression,
  subjectColorHex,
  isSelected,
  isJustPromoted = false,
  isOnDarkLevelCard = false,
  onSelect,
}) => {
  const stepLabel = progression.stageProgress.stageNameFa;
  const tooltip = `${progression.subjectName} — ${stepLabel} (${progression.stageProgress.stageNameEn}) • ${toPersianDigits(
    progression.subjectXp
  )} XP`;

  return (
    <button
      type="button"
      onClick={() => onSelect(progression.subjectId)}
      title={tooltip}
      aria-pressed={isSelected}
      className={`group inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[32px] rounded-full text-xs font-extrabold transition-all duration-150 cursor-pointer max-w-full ${
        isSelected
          ? 'mp-btn-primary text-white shadow-sm ring-2 ring-white/80 dark:ring-slate-900/80 scale-[1.02]'
          : isOnDarkLevelCard
          ? 'bg-white/14 hover:bg-white/24 text-white border border-white/25 backdrop-blur-xs'
          : 'bg-white/95 dark:bg-slate-900/90 hover:bg-white dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200/90 dark:border-slate-700/80 shadow-[0_1px_3px_rgba(15,23,42,0.06)] hover:-translate-y-[1px]'
      } ${isJustPromoted ? 'ring-2 ring-amber-400 animate-pulse' : ''}`}
    >
      <span
        className="w-2 h-2 rounded-full shrink-0"
        style={{
          backgroundColor: isSelected ? '#fde047' : subjectColorHex,
        }}
      />
      <span className="leading-snug break-words text-right">{progression.subjectName}</span>

      {isJustPromoted && (
        <Sparkles className="w-3 h-3 text-amber-300 shrink-0" aria-label="ارتقای سطح" />
      )}

      {!isJustPromoted && progression.hasSubjectDemotion && (
        <TrendingDown
          className={`w-3 h-3 shrink-0 ${
            isSelected ? 'text-rose-200' : 'text-rose-500 dark:text-rose-400'
          }`}
          aria-label="دارای تنزل سطح"
        />
      )}
    </button>
  );
};
