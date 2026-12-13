import React from 'react';
import type {
  LevelCatalogEntry,
  StepTierNumber,
  SubjectLevelProgress,
} from '../../utils/analyticsEngine.ts';
import { toPersianDigits } from '../../utils/jalali.ts';
import { LeagueLevelBadge3D, getLeagueMaterialVisual } from './LeagueLevelBadge3D.tsx';
import { LeagueStepRow } from './LeagueStepRow.tsx';

export interface LeagueLevelCardProps {
  levelEntry: LevelCatalogEntry;
  minLevelXp: number;
  maxLevelXp: number | null;
  occupantsByStep: Record<StepTierNumber, SubjectLevelProgress[]>;
  selectedSubjectId: string;
  promotedSubjectIds: Set<string>;
  subjectColorMap: Map<string, string>;
  isDarkTheme: boolean;
  onSelectSubject: (subjectId: string) => void;
  cardRef?: (el: HTMLDivElement | null) => void;
}

const DESCENDING_STEPS: readonly StepTierNumber[] = [3, 2, 1];

/**
 * Uniform-width vertical Level Card with:
 * - Right side: 3D material shield + English/Persian level name + XP threshold hint
 * - Left side: 3 vertically stacked horizontal step rows (۳ top, ۲ middle, ۱ bottom)
 */
export const LeagueLevelCard: React.FC<LeagueLevelCardProps> = ({
  levelEntry,
  minLevelXp,
  maxLevelXp,
  occupantsByStep,
  selectedSubjectId,
  promotedSubjectIds,
  subjectColorMap,
  isDarkTheme,
  onSelectSubject,
  cardRef,
}) => {
  const mat = getLeagueMaterialVisual(levelEntry.levelNumber);
  const totalInLevel =
    occupantsByStep[1].length + occupantsByStep[2].length + occupantsByStep[3].length;
  const containsSelected = DESCENDING_STEPS.some((s) =>
    occupantsByStep[s].some((sp) => sp.subjectId === selectedSubjectId)
  );
  const isDarkSurface = Boolean(mat.isDarkSurface || isDarkTheme);

  return (
    <div
      ref={cardRef}
      data-league-level={levelEntry.levelNumber}
      style={{
        background: isDarkTheme ? mat.cardBgDark : mat.cardBgLight,
        borderColor: isDarkTheme ? mat.cardBorderDark : mat.cardBorderLight,
      }}
      className={`rounded-[20px] border px-3.5 py-2.5 sm:px-4 sm:py-3 transition-all duration-200 shadow-[0_4px_14px_rgba(15,23,42,0.05)] ${
        containsSelected
          ? 'ring-2 ring-[var(--mp-brand-500)] ring-offset-1 dark:ring-offset-slate-950'
          : ''
      }`}
    >
      <div className="flex items-stretch gap-3 sm:gap-4 min-w-0">
        {/* RIGHT ZONE (in RTL, first flex child sits on the right): 3D Crest + Level Name */}
        <div
          className="w-[86px] sm:w-[98px] shrink-0 flex flex-col items-center justify-center text-center pl-2.5 sm:pl-3"
          style={{
            borderLeft: `1px solid ${isDarkTheme ? mat.dividerDark : mat.dividerLight}`,
          }}
        >
          <LeagueLevelBadge3D levelNumber={levelEntry.levelNumber} size="md" />
          <div
            dir="ltr"
            className={`mt-1 text-xs sm:text-[13px] font-black leading-tight tracking-tight ${mat.labelTextClass}`}
          >
            {levelEntry.nameEn}
          </div>
          <div
            className={`text-[10px] font-bold leading-tight mt-0.5 ${
              mat.isDarkSurface ? 'text-violet-200/80' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {levelEntry.nameFa}
          </div>
          <div
            className={`text-[9.5px] font-bold tabular-nums mt-0.5 ${
              mat.isDarkSurface ? 'text-violet-300/75' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {maxLevelXp !== null
              ? `${toPersianDigits(minLevelXp)}–${toPersianDigits(maxLevelXp)} XP`
              : `${toPersianDigits(minLevelXp)}+ XP`}
          </div>
          {totalInLevel > 0 && (
            <span
              className={`mt-1 px-1.5 py-0.5 rounded-full text-[9px] font-black tabular-nums ${
                mat.isDarkSurface
                  ? 'bg-white/15 text-violet-100'
                  : 'bg-white/75 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200'
              }`}
            >
              {toPersianDigits(totalInLevel)} درس
            </span>
          )}
        </div>

        {/* LEFT ZONE: 3 Vertically Stacked Horizontal Step Rows (۳ Top -> ۲ Middle -> ۱ Bottom) */}
        <div className="flex-1 min-w-0 flex flex-col justify-center">
          {DESCENDING_STEPS.map((stepNum, idx) => (
            <LeagueStepRow
              key={stepNum}
              stepNumber={stepNum}
              occupants={occupantsByStep[stepNum]}
              selectedSubjectId={selectedSubjectId}
              promotedSubjectIds={promotedSubjectIds}
              subjectColorMap={subjectColorMap}
              dividerColor={isDarkTheme ? mat.dividerDark : mat.dividerLight}
              labelTextClass={mat.labelTextClass}
              isDarkSurface={isDarkSurface}
              showBottomDivider={idx < DESCENDING_STEPS.length - 1}
              onSelectSubject={onSelectSubject}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
