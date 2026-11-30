import React from 'react';
import type { ActiveMenu } from '../config/navigation.ts';

/**
 * Theme-harmonized Skeleton Loaders for perceived speed and zero-jank tab/data transitions.
 * Matches exact card dimensions and border radii of Planner, Dashboard, Reports, and other sections.
 */
export const PlannerCardsSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs flex flex-col justify-between"
        >
          {/* Header Skeleton */}
          <div>
            <div className="px-3.5 py-2.5 bg-slate-200/75 dark:bg-slate-800/80 space-y-2 martia-skeleton-shimmer">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-xl bg-slate-300/80 dark:bg-slate-700/80 shrink-0" />
                <div className="h-4 w-44 rounded-lg bg-slate-300/80 dark:bg-slate-700/80" />
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-300/40 dark:border-slate-700/40">
                <div className="h-3 w-20 rounded-md bg-slate-300/70 dark:bg-slate-700/70" />
                <div className="h-5 w-24 rounded-lg bg-slate-300/70 dark:bg-slate-700/70" />
              </div>
            </div>

            {/* Body Skeleton */}
            <div className="px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="h-3.5 w-28 rounded-md bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
                <div className="h-3.5 w-20 rounded-md bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              </div>
              <div className="h-6 w-full rounded-xl bg-slate-100 dark:bg-slate-800/60 martia-skeleton-shimmer" />
            </div>
          </div>

          {/* Footer Progress Bar Skeleton */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2 bg-slate-50/40 dark:bg-slate-900/50">
            <div className="flex items-center gap-2">
              <div className="h-3 w-32 rounded bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              <div className="flex-1 h-2 rounded-full bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              <div className="h-3 w-8 rounded bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
            </div>
            <div className="flex items-center justify-between pt-0.5">
              <div className="h-5 w-20 rounded-lg bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              <div className="h-5 w-24 rounded-lg bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};

export const WeeklyPlannerSkeleton: React.FC = () => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4" aria-busy="true">
      {Array.from({ length: 7 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1.5">
              <div className="h-4 w-20 rounded-md bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              <div className="h-3 w-16 rounded-md bg-slate-100 dark:bg-slate-800/70 martia-skeleton-shimmer" />
            </div>
            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 martia-skeleton-shimmer" />
          </div>
          <div className="space-y-2">
            <div className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/70 martia-skeleton-shimmer" />
            <div className="h-14 rounded-2xl bg-slate-100 dark:bg-slate-800/70 martia-skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
};

export const SectionPageSkeleton: React.FC<{ menu?: ActiveMenu }> = ({ menu = 'planner' }) => {
  return (
    <div className="space-y-5 py-1" aria-busy="true">
      {/* Hero Banner Skeleton matching theme */}
      <div className="rounded-3xl bg-gradient-to-l from-indigo-900/85 via-indigo-800/85 to-violet-900/85 p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="h-6 w-56 mx-auto rounded-xl bg-white/15 martia-skeleton-shimmer" />
        <div className="h-9 max-w-xl mx-auto rounded-2xl bg-white/10 martia-skeleton-shimmer" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-10 rounded-xl bg-white/10 martia-skeleton-shimmer" />
          ))}
        </div>
      </div>

      {menu === 'planner' ? (
        <PlannerCardsSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="h-4 w-32 rounded-lg bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
                <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 martia-skeleton-shimmer" />
              </div>
              <div className="h-7 w-24 rounded-lg bg-slate-200 dark:bg-slate-800 martia-skeleton-shimmer" />
              <div className="h-3 w-full rounded-full bg-slate-100 dark:bg-slate-800 martia-skeleton-shimmer" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
