import React from 'react';
import type { StepTierNumber, SubjectLevelProgress } from '../../utils/analyticsEngine.ts';
import { toPersianDigits } from '../../utils/jalali.ts';
import { SubjectChip } from './SubjectChip.tsx';

export interface LeagueStepRowProps {
  stepNumber: StepTierNumber;
  occupants: SubjectLevelProgress[];
  selectedSubjectId: string;
  promotedSubjectIds: Set<string>;
  subjectColorMap: Map<string, string>;
  dividerColor: string;
  labelTextClass: string;
  isDarkSurface?: boolean;
  showBottomDivider: boolean;
  onSelectSubject: (subjectId: string) => void;
}

/**
 * Single Horizontal Step Row (پله ۳، پله ۲، یا پله ۱) stacked vertically inside a LeagueLevelCard.
 * - Uses flex-wrap and dynamic height so multiple subjects never overlap or clip.
 * - Keeps empty slots visually recognizable with a clean step numeral and subtle guide divider.
 */
export const LeagueStepRow: React.FC<LeagueStepRowProps> = ({
  stepNumber,
  occupants,
  selectedSubjectId,
  promotedSubjectIds,
  subjectColorMap,
  dividerColor,
  labelTextClass,
  isDarkSurface = false,
  showBottomDivider,
  onSelectSubject,
}) => {
  const stepTitle =
    stepNumber === 3
      ? 'پله ۳ (استار)'
      : stepNumber === 2
      ? 'پله ۲ (پلاس)'
      : 'پله ۱ (پایه)';

  return (
    <div
      className="flex items-center justify-between gap-2.5 py-2 min-h-[40px]"
      style={
        showBottomDivider
          ? { borderBottom: `1px solid ${dividerColor}` }
          : undefined
      }
      aria-label={stepTitle}
    >
      {/* Subjects Area (flex-wrap, dynamic height, zero overlap) */}
      <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5">
        {occupants.length > 0 ? (
          occupants.map((sp) => (
            <SubjectChip
              key={sp.subjectId}
              progression={sp}
              subjectColorHex={subjectColorMap.get(sp.subjectId) || '#0f766e'}
              isSelected={sp.subjectId === selectedSubjectId}
              isJustPromoted={promotedSubjectIds.has(sp.subjectId)}
              isOnDarkLevelCard={isDarkSurface}
              onSelect={onSelectSubject}
            />
          ))
        ) : (
          <div
            className="w-full h-[2px] rounded-full opacity-45"
            style={{ backgroundColor: dividerColor }}
          />
        )}
      </div>

      {/* Step Numeral on Left Edge (۳ / ۲ / ۱) matching the visual reference */}
      <span
        title={stepTitle}
        className={`w-6 text-center text-xs sm:text-[13px] font-black tabular-nums shrink-0 select-none ${labelTextClass} ${
          occupants.length === 0 ? 'opacity-55' : 'opacity-95'
        }`}
      >
        {toPersianDigits(stepNumber)}
      </span>
    </div>
  );
};
