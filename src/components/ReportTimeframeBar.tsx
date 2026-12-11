import React from 'react';
import { ShamsiDateField, type AnalyticsFilterMode } from './ShamsiDateField.tsx';

export interface ReportTimeframeBarProps {
  filterMode: AnalyticsFilterMode;
  onChangeFilterMode: (mode: AnalyticsFilterMode) => void;
  singleDate: string;
  onChangeSingleDate: (iso: string) => void;
  weekOffset: number;
  onChangeWeekOffset: (nextOffset: number) => void;
  monthOffset: number;
  onChangeMonthOffset: (nextOffset: number) => void;
  customStart: string;
  customEnd: string;
  onChangeCustomStart: (iso: string) => void;
  onChangeCustomEnd: (iso: string) => void;
  /** Optional concise active period hint shown as tooltip on weekly/monthly active buttons */
  activeRangeHint?: string;
}

const MODE_OPTIONS: ReadonlyArray<{ id: AnalyticsFilterMode; label: string }> = [
  { id: 'daily', label: 'روزانه' },
  { id: 'weekly', label: 'هفتگی' },
  { id: 'monthly', label: 'ماهانه' },
  { id: 'custom', label: 'بازه دلخواه' },
];

/**
 * Compact, single-row Desktop / 2-row Mobile Timeframe Selector Bar (Phase 2 UX):
 * - Zero nested inner cards, zero repeated filter titles, zero shadows
 * - Desktop: Title + 4 timeframe modes + contextual filter inline in ONE single row
 * - Mobile (360px+): Row 1 = 4 modes, Row 2 = contextual filter (side-by-side From/To for custom)
 */
export const ReportTimeframeBar: React.FC<ReportTimeframeBarProps> = ({
  filterMode,
  onChangeFilterMode,
  singleDate,
  onChangeSingleDate,
  weekOffset,
  onChangeWeekOffset,
  monthOffset,
  onChangeMonthOffset,
  customStart,
  customEnd,
  onChangeCustomStart,
  onChangeCustomEnd,
  activeRangeHint,
}) => {
  return (
    <div className="mp-card rounded-[20px] px-3 py-2.5 sm:px-3.5 sm:py-2.5 min-w-0">
      <div className="flex flex-col lg:flex-row lg:flex-nowrap lg:items-center lg:justify-between gap-2 min-w-0">
        {/* Right/Top Cluster: Title (Desktop) + 4 Mode Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0 shrink-0">
          <span className="hidden lg:inline-block xl:hidden text-[11px] font-extrabold text-[#1E1846] dark:text-slate-100 whitespace-nowrap shrink-0">
            بازه زمانی:
          </span>
          <span className="hidden xl:inline-block text-xs font-extrabold text-[#1E1846] dark:text-slate-100 whitespace-nowrap shrink-0">
            انتخاب بازه زمانی گزارش:
          </span>

          {/* 4 Timeframe Mode Buttons — Always 1 Single Row on Mobile & Desktop */}
          <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-0.5 bg-[#F2EEFF] dark:bg-[#1E1A36] rounded-full border border-[#DDD4FF] dark:border-[#342C5C] w-full sm:w-auto min-w-0 shrink-0">
            {MODE_OPTIONS.map((tab) => {
              const isSelected = filterMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeFilterMode(tab.id)}
                  className={`px-1.5 sm:px-2.5 xl:px-3 py-1.5 text-[10.5px] sm:text-[11px] xl:text-xs font-extrabold rounded-full transition-colors duration-150 cursor-pointer whitespace-nowrap truncate text-center min-h-[34px] ${
                    isSelected
                      ? 'mp-btn-primary text-white'
                      : 'text-[#5A537A] dark:text-[#B8B1DC] hover:text-[#EA580C] dark:hover:text-orange-400'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Left/Bottom Cluster: Contextual Active Filter (Same Row on Desktop, Row 2 on Mobile) */}
        <div className="w-full lg:w-auto min-w-0 flex items-center lg:justify-end">
          {filterMode === 'daily' && (
            <div className="w-full lg:w-auto lg:max-w-[240px]">
              <ShamsiDateField
                selectedIso={singleDate}
                onSelectIso={onChangeSingleDate}
                compact
                shortFormat
                hideTodaySuffix
                fullWidth
                align="left"
              />
            </div>
          )}

          {filterMode === 'weekly' && (
            <div
              className="grid grid-cols-3 lg:inline-flex items-center gap-1 xl:gap-1.5 w-full lg:w-auto"
              title={activeRangeHint}
            >
              <button
                type="button"
                onClick={() => onChangeWeekOffset(weekOffset - 1)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  weekOffset < 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                هفته قبل
              </button>
              <button
                type="button"
                onClick={() => onChangeWeekOffset(0)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  weekOffset === 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                هفته جاری
              </button>
              <button
                type="button"
                onClick={() => onChangeWeekOffset(weekOffset + 1)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  weekOffset > 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                هفته بعد
              </button>
            </div>
          )}

          {filterMode === 'monthly' && (
            <div
              className="grid grid-cols-3 lg:inline-flex items-center gap-1 xl:gap-1.5 w-full lg:w-auto"
              title={activeRangeHint}
            >
              <button
                type="button"
                onClick={() => onChangeMonthOffset(monthOffset - 1)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  monthOffset < 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                ماه قبل
              </button>
              <button
                type="button"
                onClick={() => onChangeMonthOffset(0)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  monthOffset === 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                ماه جاری
              </button>
              <button
                type="button"
                onClick={() => onChangeMonthOffset(monthOffset + 1)}
                className={`px-2 sm:px-3 py-1.5 rounded-full text-[11px] xl:text-xs font-extrabold transition-colors duration-150 cursor-pointer whitespace-nowrap text-center min-h-[34px] ${
                  monthOffset > 0
                    ? 'mp-btn-primary text-white'
                    : 'mp-btn-surface text-[#241E52] dark:text-slate-200 hover:text-[#EA580C] dark:hover:text-orange-400'
                }`}
              >
                ماه بعد
              </button>
            </div>
          )}

          {filterMode === 'custom' && (
            <div className="grid grid-cols-2 lg:inline-flex items-center gap-1.5 w-full lg:w-auto min-w-0">
              <ShamsiDateField
                inlinePrefix="از"
                selectedIso={customStart}
                onSelectIso={onChangeCustomStart}
                compact
                shortFormat
                hideTodaySuffix
                fullWidth
                align="right"
              />
              <ShamsiDateField
                inlinePrefix="تا"
                selectedIso={customEnd}
                onSelectIso={onChangeCustomEnd}
                compact
                shortFormat
                hideTodaySuffix
                fullWidth
                align="left"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
