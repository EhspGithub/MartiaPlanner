import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Layers,
  Info,
  Search,
  Crosshair,
  X,
  Filter,
  Sparkles,
} from 'lucide-react';
import {
  PROGRESSION_LEVELS_13,
  SUBJECT_STAGE_THRESHOLDS,
  type StepTierNumber,
  type SubjectLevelProgress,
} from '../../utils/analyticsEngine.ts';
import { toPersianDigits } from '../../utils/jalali.ts';
import { LeagueLevelCard } from './LeagueLevelCard.tsx';
import { LeagueLevelBadge3D } from './LeagueLevelBadge3D.tsx';

const PROMOTION_SEEN_STORAGE_KEY = 'martia_league_seen_stages_v1';

export interface SubjectLeagueMapProps {
  subjectProgressions: SubjectLevelProgress[];
  subjectColorMap: Map<string, string>;
  selectedSubjectId: string;
  onSelectSubject: (subjectId: string) => void;
}

/**
 * Vertical 13-Level × 3-Step (39 Slots) Subject League Map:
 * - Level 13 (Black Diamond) at TOP -> Level 1 (Stone) at BOTTOM
 * - Default view shows ALL 13 levels; toggleable to "فقط سطوح دارای درس"
 * - Built-in subject search, jump-to-selected-subject smooth scroll, and 13-level Guide Modal
 * - Auto-centers once on initial mount to the active subject's level band so students see their subjects immediately
 * - Triggers subtle promotion highlight ONLY on real stage advancement (never repeats on page reopen)
 */
export const SubjectLeagueMap: React.FC<SubjectLeagueMapProps> = ({
  subjectProgressions,
  subjectColorMap,
  selectedSubjectId,
  onSelectSubject,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [onlyOccupiedLevels, setOnlyOccupiedLevels] = useState<boolean>(false);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : false
  );

  const mapScrollContainerRef = useRef<HTMLDivElement | null>(null);
  const levelCardRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const hasAutoScrolledRef = useRef<boolean>(false);

  // Sync dark-mode observer so custom level card material gradients stay harmonious across light/dark/all 5 themes
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const sync = () => setIsDarkTheme(document.documentElement.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme-preset'] });
    return () => observer.disconnect();
  }, []);

  // Detect real stage promotions without replaying on subsequent visits
  const [promotedSubjectIds, setPromotedSubjectIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (subjectProgressions.length === 0 || typeof sessionStorage === 'undefined') return;
    try {
      const prevRaw = sessionStorage.getItem(PROMOTION_SEEN_STORAGE_KEY);
      const prevMap: Record<string, number> = prevRaw ? JSON.parse(prevRaw) : {};
      const nextMap: Record<string, number> = {};
      const newlyPromoted = new Set<string>();

      for (const sp of subjectProgressions) {
        const curStage = sp.stageProgress.stageNumber;
        nextMap[sp.subjectId] = curStage;
        if (prevRaw && typeof prevMap[sp.subjectId] === 'number' && curStage > prevMap[sp.subjectId]) {
          newlyPromoted.add(sp.subjectId);
        }
      }
      sessionStorage.setItem(PROMOTION_SEEN_STORAGE_KEY, JSON.stringify(nextMap));
      if (newlyPromoted.size > 0) {
        setPromotedSubjectIds(newlyPromoted);
        const timer = window.setTimeout(() => setPromotedSubjectIds(new Set()), 4500);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Ignore storage failures in private modes
    }
  }, [subjectProgressions]);

  // Filter progressions by search query (preserving exact single placement per active subject)
  const filteredProgressions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return subjectProgressions;
    return subjectProgressions.filter((sp) => sp.subjectName.toLowerCase().includes(q));
  }, [subjectProgressions, searchQuery]);

  // Group subjects strictly by (levelNumber -> stepNumber -> subjects[])
  const occupantsByLevel = useMemo(() => {
    const map = new Map<number, Record<StepTierNumber, SubjectLevelProgress[]>>();
    for (const lvl of PROGRESSION_LEVELS_13) {
      map.set(lvl.levelNumber, { 1: [], 2: [], 3: [] });
    }
    const seenIds = new Set<string>();
    for (const sp of filteredProgressions) {
      if (seenIds.has(sp.subjectId)) continue;
      seenIds.add(sp.subjectId);
      const bucket = map.get(sp.stageProgress.level);
      if (bucket) {
        bucket[sp.stageProgress.stepNumber].push(sp);
      }
    }
    return map;
  }, [filteredProgressions]);

  // Order levels TOP (13: Black Diamond) -> BOTTOM (1: Stone)
  const orderedLevels = useMemo(() => {
    const descending = [...PROGRESSION_LEVELS_13].reverse();
    if (!onlyOccupiedLevels && !searchQuery.trim()) {
      return descending;
    }
    return descending.filter((lvl) => {
      const b = occupantsByLevel.get(lvl.levelNumber);
      if (!b) return false;
      return b[1].length + b[2].length + b[3].length > 0;
    });
  }, [onlyOccupiedLevels, searchQuery, occupantsByLevel]);

  const scrollToLevel = useCallback((levelNumber: number, smooth: boolean = true) => {
    const cardEl = levelCardRefs.current.get(levelNumber);
    if (!cardEl) return;
    const container = mapScrollContainerRef.current;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = smooth && !prefersReduced ? 'smooth' : 'auto';

    if (container && container.scrollHeight > container.clientHeight + 24) {
      const targetTop =
        cardEl.offsetTop - container.offsetTop - Math.max(24, (container.clientHeight - cardEl.clientHeight) / 2);
      container.scrollTo({ top: Math.max(0, targetTop), behavior });
    } else {
      cardEl.scrollIntoView({ behavior, block: 'center' });
    }
  }, []);

  const handleJumpToSelected = useCallback(() => {
    const target =
      subjectProgressions.find((sp) => sp.subjectId === selectedSubjectId) ||
      subjectProgressions[0];
    if (!target) return;
    setSearchQuery('');
    scrollToLevel(target.stageProgress.level, true);
  }, [subjectProgressions, selectedSubjectId, scrollToLevel]);

  // Initial auto-positioning: bring student's active subjects into immediate view without crossing empty upper tiers
  useEffect(() => {
    if (hasAutoScrolledRef.current || subjectProgressions.length === 0) return;
    const target =
      subjectProgressions.find((sp) => sp.subjectId === selectedSubjectId) ||
      [...subjectProgressions].sort((a, b) => b.stageProgress.stageNumber - a.stageProgress.stageNumber)[0];
    if (!target) return;
    hasAutoScrolledRef.current = true;
    const raf = window.requestAnimationFrame(() => {
      scrollToLevel(target.stageProgress.level, false);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [subjectProgressions, selectedSubjectId, scrollToLevel]);

  // When user picks a subject from external dropdown/search while search is typed, gently scroll map to it
  const prevSelectedRef = useRef<string>(selectedSubjectId);
  useEffect(() => {
    if (prevSelectedRef.current === selectedSubjectId) return;
    prevSelectedRef.current = selectedSubjectId;
    const target = subjectProgressions.find((sp) => sp.subjectId === selectedSubjectId);
    if (target) {
      const container = mapScrollContainerRef.current;
      if (container && container.scrollHeight > container.clientHeight + 24) {
        scrollToLevel(target.stageProgress.level, true);
      }
    }
  }, [selectedSubjectId, subjectProgressions, scrollToLevel]);

  return (
    <section
      aria-label="نقشه سطوح لیگ دروس"
      className="mp-card rounded-[24px] p-3.5 sm:p-4 space-y-3 min-w-0"
    >
      {/* Top Header: Title + Info Guide Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-[var(--mp-brand-500)]/12 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)] flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
              نقشه سطوح
            </h2>
            <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 truncate">
              ۱۳ سطح و ۳۹ پله (از Stone پایین تا Black Diamond بالا)
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowGuideModal(true)}
          title="راهنمای سیستم سطح‌بندی لیگ دروس"
          aria-label="راهنمای سیستم سطح‌بندی"
          className="w-8 h-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-[var(--mp-brand-600)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <Info className="w-4 h-4" />
        </button>
      </div>

      {/* Compact Controls: Search + Filter Mode + Jump to Selected */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی درس در نقشه..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-900/70 pr-8 pl-7 py-1.5 text-xs font-bold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--mp-brand-500)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleJumpToSelected}
            title="رفتن به جایگاه درس انتخاب‌شده"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-800/80 text-[11px] font-extrabold text-slate-700 dark:text-slate-200 hover:border-[var(--mp-brand-500)] cursor-pointer shrink-0 min-h-[34px]"
          >
            <Crosshair className="w-3.5 h-3.5 text-[var(--mp-brand-600)] dark:text-[var(--mp-brand-500)]" />
            <span className="hidden sm:inline">جایگاه درس</span>
          </button>
        </div>

        {/* Filter Segmented Toggle: All 13 Levels (default) vs Occupied Only */}
        <div className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
          <button
            type="button"
            onClick={() => setOnlyOccupiedLevels(false)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
              !onlyOccupiedLevels
                ? 'mp-btn-primary text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            نمایش تمام سطوح ({toPersianDigits(PROGRESSION_LEVELS_13.length)})
          </button>
          <button
            type="button"
            onClick={() => setOnlyOccupiedLevels(true)}
            className={`inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
              onlyOccupiedLevels
                ? 'mp-btn-primary text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Filter className="w-3 h-3" />
            <span>فقط سطوح دارای درس</span>
          </button>
        </div>
      </div>

      {/* Vertical Stack of 13 Level Cards (Top: Black Diamond -> Bottom: Stone) */}
      {subjectProgressions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
          هنوز درسی برای نمایش در نقشه لیگ تعریف نشده است.
        </div>
      ) : orderedLevels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center space-y-2">
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">
            هیچ درسی با عبارت «{searchQuery}» یافت نشد.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOnlyOccupiedLevels(false);
            }}
            className="text-xs font-extrabold text-[var(--mp-brand-600)] hover:underline cursor-pointer"
          >
            بازگشت به نمایش تمام سطوح
          </button>
        </div>
      ) : (
        <div
          ref={mapScrollContainerRef}
          className="space-y-2.5 lg:max-h-[calc(100vh-235px)] lg:overflow-y-auto lg:pl-1.5 scroll-smooth"
        >
          {orderedLevels.map((lvl) => {
            const baseIdx = (lvl.levelNumber - 1) * 3;
            const minXp = SUBJECT_STAGE_THRESHOLDS[baseIdx] ?? 0;
            const nextLvlStart =
              baseIdx + 3 < SUBJECT_STAGE_THRESHOLDS.length
                ? SUBJECT_STAGE_THRESHOLDS[baseIdx + 3] - 1
                : null;
            const occupants = occupantsByLevel.get(lvl.levelNumber) || { 1: [], 2: [], 3: [] };

            return (
              <LeagueLevelCard
                key={lvl.levelNumber}
                levelEntry={lvl}
                minLevelXp={minXp}
                maxLevelXp={nextLvlStart}
                occupantsByStep={occupants}
                selectedSubjectId={selectedSubjectId}
                promotedSubjectIds={promotedSubjectIds}
                subjectColorMap={subjectColorMap}
                isDarkTheme={isDarkTheme}
                onSelectSubject={onSelectSubject}
                cardRef={(el) => {
                  if (el) levelCardRefs.current.set(lvl.levelNumber, el);
                  else levelCardRefs.current.delete(lvl.levelNumber);
                }}
              />
            );
          })}
        </div>
      )}

      {/* 13-Level & 39-Step League Guide Modal (Portal above sticky header/nav) */}
      {showGuideModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[95] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowGuideModal(false);
            }}
          >
          <div className="mp-card w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[86dvh]">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500 shrink-0" />
                <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  راهنمای سیستم ۱۳ سطح و ۳۹ پله لیگ دروس
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="بستن راهنما"
                className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                هر درس به‌صورت مستقل از سایر دروس، بر اساس <strong>XP خالص اختصاصی</strong> (مجموع امتیاز مطالعه واقعی، کیفیت یادگیری، ضریب عمق <strong>M-Depth</strong> و کسر جریمه‌های احتمالی وقفه) از سطح ۱ (<strong>Stone</strong> در پایین نقشه) تا سطح ۱۳ (<strong>Black Diamond</strong> در قله) صعود می‌کند. هر سطح شامل ۳ پله داخلی است: پله ۱ (پایه)، پله ۲ (Plus) و پله ۳ (Star).
              </p>

              <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                {[...PROGRESSION_LEVELS_13].reverse().map((lvl) => {
                  const baseIdx = (lvl.levelNumber - 1) * 3;
                  const s1 = SUBJECT_STAGE_THRESHOLDS[baseIdx];
                  const s2 = SUBJECT_STAGE_THRESHOLDS[baseIdx + 1];
                  const s3 = SUBJECT_STAGE_THRESHOLDS[baseIdx + 2];
                  return (
                    <div
                      key={lvl.levelNumber}
                      className="flex items-center justify-between gap-3 px-3 py-2 bg-white/80 dark:bg-slate-900/60"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <LeagueLevelBadge3D levelNumber={lvl.levelNumber} size="sm" />
                        <div className="min-w-0">
                          <div className="font-black text-slate-900 dark:text-white">
                            سطح {toPersianDigits(lvl.levelNumber)}: {lvl.nameFa}{' '}
                            <span dir="ltr" className="text-slate-500 dark:text-slate-400 font-bold">
                              ({lvl.nameEn})
                            </span>
                          </div>
                          <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
                            عنوان افتخاری: {lvl.honoraryTitle}
                          </div>
                        </div>
                      </div>
                      <div className="text-[10.5px] font-extrabold text-slate-700 dark:text-slate-300 tabular-nums text-left shrink-0">
                        پله ۱: {toPersianDigits(s1)} • ۲: {toPersianDigits(s2)} • ۳: {toPersianDigits(s3)} XP
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
          document.body
        )}
    </section>
  );
};
