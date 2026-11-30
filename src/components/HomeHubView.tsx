import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft } from 'lucide-react';
import {
  HOME_HUB_ITEMS,
  type CoreSectionMenu,
} from '../config/navigation.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from '../utils/studentProfile.ts';
import { getTodayISO, formatJalaliFull } from '../utils/jalali.ts';
import { StudentAvatar } from './StudentAvatar.tsx';

interface HomeHubViewProps {
  onSelectMenu: (menu: CoreSectionMenu) => void;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({ onSelectMenu }) => {
  const [profile, setProfile] = useState<StudentProfile>(() => loadStudentProfile());

  useEffect(() => {
    const handleProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudentProfile>).detail;
      setProfile(detail || loadStudentProfile());
    };
    window.addEventListener(STUDENT_PROFILE_EVENT_NAME, handleProfileUpdate);
    return () => window.removeEventListener(STUDENT_PROFILE_EVENT_NAME, handleProfileUpdate);
  }, []);

  const todayPersianLabel = useMemo(() => formatJalaliFull(getTodayISO()), []);

  return (
    <section
      aria-label="صفحه خانه و دسترسی سریع"
      className="mobile-home-viewport w-full max-w-md mx-auto flex flex-col justify-center overflow-hidden select-none"
    >
      {/* Compact Modern Banking-Style Student Greeting Header */}
      <button
        type="button"
        onClick={() => onSelectMenu('profile')}
        className="w-full mb-4 sm:mb-5 rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-white/92 dark:bg-slate-900/92 px-3.5 py-2.5 flex items-center justify-between gap-3 text-right transition-transform duration-150 active:scale-[0.99] hover:border-indigo-300 dark:hover:border-indigo-700/80 cursor-pointer shrink-0"
      >
        <div className="flex items-center gap-3 min-w-0">
          <StudentAvatar
            profile={profile}
            sizeClass="w-11 h-11"
            roundedClass="rounded-full"
          />
          <div className="min-w-0">
            <h1 className="text-sm font-black text-slate-900 dark:text-white truncate leading-snug">
              سلام، {profile.fullName}
            </h1>
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate mt-0.5">
              <span>پایه {profile.gradeLevel}</span>
              <span aria-hidden="true" className="mx-1.5 text-slate-300 dark:text-slate-600">
                ·
              </span>
              <span className="tabular-nums">{todayPersianLabel}</span>
            </p>
          </div>
        </div>
        <ChevronLeft className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
      </button>

      {/* Quick Access Hub Card — Compact 3-Column Circular Icon Grid (All 7 Items, Zero Scroll) */}
      <div className="rounded-3xl border border-slate-200/85 dark:border-slate-800 bg-white/92 dark:bg-slate-900/92 px-4 py-5 sm:px-5 sm:py-6 shrink-0">
        <div className="flex items-center justify-between mb-4 px-1">
          <h2 className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
            دسترسی سریع به بخش‌ها
          </h2>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
            ۷ بخش
          </span>
        </div>

        <div className="grid grid-cols-3 gap-x-3 gap-y-4 sm:gap-y-5 justify-items-center">
          {HOME_HUB_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            // Center the 7th item cleanly in column 2 of row 3 for balanced visual symmetry
            const gridPlacementClass = idx === 6 ? 'col-start-2' : '';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className={`${gridPlacementClass} group flex flex-col items-center justify-start w-full max-w-[96px] py-1 rounded-2xl transition-transform duration-150 active:scale-95 focus-visible:outline-2 focus-visible:outline-indigo-600 cursor-pointer`}
              >
                <span
                  className={`w-14 h-14 sm:w-[60px] sm:h-[60px] rounded-full flex items-center justify-center ring-1 shadow-2xs transition-transform duration-150 group-hover:scale-105 ${item.circleBgClass} ${item.iconColorClass} ${item.ringClass}`}
                >
                  <Icon className="w-6 h-6 sm:w-[26px] sm:h-[26px] shrink-0 stroke-[2.1]" />
                </span>
                <span className="mt-2 text-[11.5px] sm:text-xs font-extrabold text-slate-800 dark:text-slate-100 text-center leading-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
