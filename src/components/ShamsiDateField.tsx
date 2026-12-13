import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar as CalendarIcon,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
} from 'lucide-react';
import {
  getTodayISO,
  formatJalaliFull,
  formatJalaliCompact,
  formatJalaliWeekdaySlash,
  isoToJalali,
  getJalaliMonthGrid,
  toPersianDigits,
} from '../utils/jalali.ts';
import { useBackHandler } from '../utils/backNavigationManager.ts';

export type AnalyticsFilterMode = 'daily' | 'weekly' | 'monthly' | 'custom';
export type ChartDisplayMode = 'aggregate' | 'daily';

const SHORT_WEEKDAYS = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];

export interface CompactJalaliCalendarProps {
  selectedIso: string;
  onSelectIso: (iso: string) => void;
}

export const CompactJalaliCalendar: React.FC<CompactJalaliCalendarProps> = ({
  selectedIso,
  onSelectIso,
}) => {
  const todayIso = getTodayISO();
  const initialJalali = useMemo(
    () => isoToJalali(selectedIso || todayIso),
    [selectedIso, todayIso]
  );
  const [viewJy, setViewJy] = useState<number>(initialJalali.jy);
  const [viewJm, setViewJm] = useState<number>(initialJalali.jm);

  useEffect(() => {
    const j = isoToJalali(selectedIso || todayIso);
    setViewJy(j.jy);
    setViewJm(j.jm);
  }, [selectedIso, todayIso]);

  const monthGrid = useMemo(() => getJalaliMonthGrid(viewJy, viewJm), [viewJy, viewJm]);

  const handlePrevMonth = () => {
    if (viewJm === 1) {
      setViewJy((y) => y - 1);
      setViewJm(12);
    } else {
      setViewJm((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewJm === 12) {
      setViewJy((y) => y + 1);
      setViewJm(1);
    } else {
      setViewJm((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const t = isoToJalali(todayIso);
    setViewJy(t.jy);
    setViewJm(t.jm);
    onSelectIso(todayIso);
  };

  return (
    <div className="w-72 rounded-3xl border border-[var(--mp-border-strong)] dark:border-[var(--mp-border)] bg-white dark:bg-[var(--mp-surface)] p-3.5 space-y-2.5">
      {/* Calendar Header: Month/Year & Navigation */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handlePrevMonth}
            title="ماه قبل"
            className="w-8 h-8 rounded-xl border border-[var(--mp-surface-tint)] dark:border-[var(--mp-border)] bg-[var(--mp-surface-soft)] dark:bg-[var(--mp-surface-soft)] flex items-center justify-center text-[var(--mp-ink-secondary)] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-black text-[var(--mp-ink-primary)] dark:text-white px-1.5 tabular-nums">
            {monthGrid.monthName} {toPersianDigits(monthGrid.jy)}
          </span>
          <button
            type="button"
            onClick={handleNextMonth}
            title="ماه بعد"
            className="w-8 h-8 rounded-xl border border-[var(--mp-surface-tint)] dark:border-[var(--mp-border)] bg-[var(--mp-surface-soft)] dark:bg-[var(--mp-surface-soft)] flex items-center justify-center text-[var(--mp-ink-secondary)] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          type="button"
          onClick={handleGoToday}
          className="px-3 py-1.5 rounded-xl bg-[var(--mp-surface-tint)] dark:bg-violet-950/70 text-[11px] font-extrabold text-[var(--mp-brand-700)] dark:text-violet-300 hover:bg-[var(--mp-card-hover-bg)] transition-colors cursor-pointer"
        >
          امروز
        </button>
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 text-center">
        {SHORT_WEEKDAYS.map((w) => (
          <div
            key={w}
            className="text-[10px] font-extrabold text-[var(--mp-ink-secondary)] dark:text-slate-500 py-0.5"
          >
            {w}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: monthGrid.firstDayWeekdayIndex }).map((_, emptyIdx) => (
          <div key={`empty-${emptyIdx}`} className="h-8" />
        ))}
        {monthGrid.days.map((d) => {
          const isSelected = d.isoDate === selectedIso;
          return (
            <button
              key={d.isoDate}
              type="button"
              onClick={() => onSelectIso(d.isoDate)}
              className={`h-8 rounded-xl text-[11px] font-extrabold tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
 isSelected
 ? 'mp-btn-primary text-white'
 : d.isToday
 ? 'border border-[#7C3AED] dark:border-violet-500 bg-[#F5F3FF] dark:bg-violet-950/60 text-[var(--mp-brand-700)] dark:text-violet-300'
 : 'bg-[var(--mp-surface-soft)] dark:bg-[var(--mp-surface-soft)] text-[#282454] dark:text-slate-200 hover:bg-[var(--mp-surface-tint)] dark:hover:bg-violet-950/60'
 }`}
            >
              {d.persianDay}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-[var(--mp-surface-tint)] dark:border-[var(--mp-border)] text-[11px] text-[var(--mp-ink-secondary)] dark:text-slate-300">
        <span className="flex items-center gap-1 font-bold">
          <CalendarIcon className="w-3.5 h-3.5 text-[var(--mp-brand-700)] dark:text-violet-400" />
          <span>روز انتخابی:</span>
        </span>
        <span className="font-extrabold text-[var(--mp-brand-700)] dark:text-violet-300 tabular-nums">
          {formatJalaliWeekdaySlash(selectedIso)}
        </span>
      </div>
    </div>
  );
};

export interface ShamsiDateFieldProps {
  label?: string;
  /** Inline compact prefix rendered inside the button before the date (e.g. "از" / "تا") */
  inlinePrefix?: string;
  selectedIso: string;
  onSelectIso: (iso: string) => void;
  align?: 'right' | 'left' | 'center';
  compact?: boolean;
  /** Uses numeric YYYY/MM/DD format without weekday name for tight inline / mobile 2-col slots */
  shortFormat?: boolean;
  /** Suppresses the "(امروز)" suffix for ultra-compact slots */
  hideTodaySuffix?: boolean;
  /** Hides the dropdown chevron arrow for minimalist centered date controls */
  hideChevron?: boolean;
  /** Centers icon and label horizontally inside the button */
  centerContent?: boolean;
  fullWidth?: boolean;
  buttonClassName?: string;
}

export const ShamsiDateField: React.FC<ShamsiDateFieldProps> = ({
  label,
  inlinePrefix,
  selectedIso,
  onSelectIso,
  align = 'right',
  compact = false,
  shortFormat = false,
  hideTodaySuffix = false,
  hideChevron = false,
  centerContent = false,
  fullWidth = false,
  buttonClassName,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const todayIso = getTodayISO();

  useBackHandler(isOpen, 320, () => setIsOpen(false), true);

  const updatePopoverPosition = useCallback(() => {
    if (!buttonRef.current) return;
    const rect = buttonRef.current.getBoundingClientRect();
    const measuredRect = popoverRef.current?.getBoundingClientRect();
    const calendarWidth = measuredRect?.width ? Math.min(measuredRect.width, window.innerWidth - 24) : 288;
    const calendarHeight = measuredRect?.height
      ? Math.min(measuredRect.height, window.innerHeight - 24)
      : Math.min(340, window.innerHeight - 24);
    const margin = 12;

    let left: number;
    if (align === 'center') {
      left = rect.left + rect.width / 2 - calendarWidth / 2;
    } else if (align === 'left') {
      left = rect.left;
    } else {
      left = rect.right - calendarWidth;
    }

    const maxLeft = Math.max(margin, window.innerWidth - calendarWidth - margin);
    left = Math.min(Math.max(margin, left), maxLeft);

    let top = rect.bottom + 8;
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    if (spaceBelow < calendarHeight + margin && spaceAbove > spaceBelow && spaceAbove >= calendarHeight) {
      top = Math.max(margin, rect.top - calendarHeight - 8);
    } else if (top + calendarHeight > window.innerHeight - margin) {
      top = Math.max(margin, window.innerHeight - calendarHeight - margin);
    }

    setPopoverCoords({ top, left });
  }, [align]);

  useEffect(() => {
    if (!isOpen) return;
    updatePopoverPosition();
    const rafId = window.requestAnimationFrame(updatePopoverPosition);

    const handlePointerDownOutside = (e: PointerEvent) => {
      const target = e.target as Node;
      const inContainer = containerRef.current?.contains(target);
      const inPopover = popoverRef.current?.contains(target);
      if (!inContainer && !inPopover) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handleViewportChange = () => {
      updatePopoverPosition();
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);
    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [isOpen, updatePopoverPosition]);

  const formattedDateText = shortFormat
    ? formatJalaliCompact(selectedIso)
    : `${formatJalaliFull(selectedIso)}${!hideTodaySuffix && selectedIso === todayIso ? ' (امروز)' : ''}`;

  const defaultButtonStyle = `mp-btn-surface rounded-full ${
    compact ? 'px-2.5 sm:px-3 py-1.5 min-h-[36px] text-[11px] sm:text-xs' : 'px-3.5 py-2 min-h-[38px] text-xs sm:text-[13px]'
  } text-[var(--mp-ink-primary)] dark:text-white`;

  return (
    <div
      className={`relative inline-block min-w-0 ${fullWidth ? 'w-full' : 'w-full sm:w-auto'}`}
      ref={containerRef}
    >
      <div className={`flex items-center gap-1.5 min-w-0 ${fullWidth ? 'w-full' : ''}`}>
        {label && (
          <span className="text-xs font-extrabold text-[var(--mp-ink-primary)] dark:text-slate-200 whitespace-nowrap shrink-0">
            {label}
          </span>
        )}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`group inline-flex items-center gap-1.5 min-w-0 font-extrabold cursor-pointer ${
 fullWidth ? 'w-full' : 'w-full sm:w-auto'
 } ${centerContent ? 'justify-center' : 'justify-between'} ${
 buttonClassName ? buttonClassName : defaultButtonStyle
 }`}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <CalendarIcon className="w-3.5 h-3.5 text-[var(--mp-brand-700)] dark:text-violet-400 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 transition-colors shrink-0" />
            {inlinePrefix && (
              <span className="text-[10.5px] sm:text-[11px] font-bold text-[var(--mp-ink-muted)] dark:text-slate-400 shrink-0">
                {inlinePrefix}:
              </span>
            )}
            <span className="tabular-nums truncate whitespace-nowrap">{formattedDateText}</span>
          </span>
          {!hideChevron && (
            <ChevronDown
              className={`w-3.5 h-3.5 text-[var(--mp-ink-secondary)] shrink-0 transition-transform duration-150 ${
 isOpen ? 'rotate-180 text-[var(--mp-brand-700)]' : ''
 }`}
            />
          )}
        </button>
      </div>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popoverRef}
            dir="rtl"
            style={{
              position: 'fixed',
              top: `${popoverCoords.top}px`,
              left: `${popoverCoords.left}px`,
              zIndex: 9999,
            }}
            className="max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-24px)] overflow-y-auto"
          >
            <CompactJalaliCalendar
              selectedIso={selectedIso}
              onSelectIso={(iso) => {
                onSelectIso(iso);
                setIsOpen(false);
              }}
            />
          </div>,
          document.body
        )}
    </div>
  );
};
