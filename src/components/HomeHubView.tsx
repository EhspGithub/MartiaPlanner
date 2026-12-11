import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles } from 'lucide-react';
import {
  HOME_HUB_ITEMS,
  NAV_ITEMS_BY_ID,
  type CoreSectionMenu,
} from '../config/navigation.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from '../utils/studentProfile.ts';
import { getTodayISO, formatJalaliFull } from '../utils/jalali.ts';
import { HomeStudyIllustration } from './HeroIllustrations.tsx';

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

  const topRowDesktopItems = HOME_HUB_ITEMS.slice(0, 4); // عملکرد، دروس، برنامه‌ریزی، راهنما
  const bottomRowDesktopItems = HOME_HUB_ITEMS.slice(4, 7); // پروفایل کاربری، تنظیمات، ایجاد درس
  const mobileGridItems = HOME_HUB_ITEMS.slice(0, 6); // 2×3 grid
  const createSubjectItem = NAV_ITEMS_BY_ID.subjects;
  const CreateSubjectIcon = createSubjectItem.icon;

  return (
    <section aria-label="صفحه خانه و دسترسی سریع" className="w-full select-none">
      {/* =====================================================================
          DESKTOP HOME VIEW (md+) — Faithful to Desktop Home Reference (Image 6)
          - Soft Lavender 3D Welcome Hero Banner with Pill Greeting Chip & 3D SVG
          - Row 1: 4 Compact Tactile Navigation Cards (عملکرد، دروس، برنامه‌ریزی، راهنما)
          - Row 2: 3 Compact Tactile Navigation Cards (پروفایل کاربری، تنظیمات، ایجاد درس)
      ===================================================================== */}
      <div className="hidden md:block space-y-5">
        {/* Welcome Hero Banner */}
        <div className="mp-hero-home-desktop relative overflow-hidden rounded-[28px] px-8 lg:px-10 py-5 lg:py-6 flex items-center justify-between gap-6">
          <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-white/45 dark:bg-violet-400/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-violet-400/20 dark:bg-indigo-400/15 blur-3xl" />

          {/* Text Block (Right in RTL) */}
          <div className="relative z-10 space-y-2.5 max-w-xl">
            <div className="mp-btn-surface inline-flex items-center gap-2 text-xs font-extrabold text-[#5B21B6] dark:text-violet-200 rounded-full px-4 py-1.5">
              <span>سلام، {profile.fullName}</span>
              <span aria-hidden="true" className="opacity-45">•</span>
              <span className="tabular-nums">{todayPersianLabel}</span>
            </div>

            <h1 className="text-2xl lg:text-[32px] font-black tracking-tight text-[#1E1846] dark:text-white flex items-center gap-2.5 leading-snug whitespace-nowrap">
              <span>به مارتیا پلنر خوش آمدید</span>
              <Sparkles className="w-6 h-6 text-amber-500 dark:text-amber-300 shrink-0" />
            </h1>

            <p className="text-sm lg:text-[15px] font-bold text-[#4E4677] dark:text-violet-100/90 leading-relaxed">
              دستیار هوشمند برنامه‌ریزی و پیشرفت تحصیلی شما
            </p>
          </div>

          {/* 3D-style Illustration (Left in RTL) */}
          <div className="relative z-10 shrink-0">
            <HomeStudyIllustration variant="desktop" />
          </div>
        </div>

        {/* Row 1: 4 Compact Navigation Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
          {topRowDesktopItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className="mp-card-interactive group rounded-[26px] px-4 py-5 flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-violet-600"
              >
                <span className="mp-icon-tile w-14 h-14 rounded-[18px] text-[#5B21B6] dark:text-violet-300 flex items-center justify-center transition-all duration-200 group-hover:scale-105 group-hover:text-[#6D28D9]">
                  <Icon className="w-6 h-6 stroke-[2.1]" />
                </span>
                <span className="mt-3 text-[17px] font-black text-[#1E1846] dark:text-white tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
                <span className="mt-1 text-xs font-semibold text-[#6E6796] dark:text-slate-400 leading-snug max-w-[210px]">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>

        {/* Row 2: 3 Compact Navigation Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
          {bottomRowDesktopItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className="mp-card-interactive group rounded-[26px] px-5 py-5 flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-violet-600"
              >
                <span className="mp-icon-tile w-14 h-14 rounded-[18px] text-[#5B21B6] dark:text-violet-300 flex items-center justify-center transition-all duration-200 group-hover:scale-105 group-hover:text-[#6D28D9]">
                  <Icon className="w-6 h-6 stroke-[2.1]" />
                </span>
                <span className="mt-3 text-[17px] font-black text-[#1E1846] dark:text-white tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
                <span className="mt-1 text-xs font-semibold text-[#6E6796] dark:text-slate-400 leading-snug max-w-[240px]">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          MOBILE HOME VIEW (<md) — Faithful to Mobile Home Reference (Image 2)
          - Vibrant Violet Welcome Banner with 3D Books & Cap + Amber Greeting Line
          - 2-Column × 3-Row Tactile White Cards with Glossy Icon Tiles
          - Full-Width Bottom Action Card (ایجاد درس)
      ===================================================================== */}
      <div className="md:hidden w-full max-w-md mx-auto space-y-3.5">
        {/* Mobile Welcome Hero Banner */}
        <div className="mp-hero-home-mobile relative overflow-hidden rounded-[26px] px-4 py-4 flex items-center justify-between gap-2 text-white">
          <div className="pointer-events-none absolute -top-12 -left-10 w-36 h-36 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-10 right-8 w-32 h-32 rounded-full bg-fuchsia-400/20 blur-2xl" />

          <div className="relative z-10 flex-1 min-w-0 space-y-1.5 text-right">
            <h1 className="text-[17px] font-black leading-snug tracking-tight flex items-center gap-1.5 flex-wrap">
              <span>به مارتیا پلنر خوش آمدید</span>
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            </h1>
            <p className="text-[11px] font-semibold text-violet-100/95 leading-relaxed">
              همراه هوشمند شما در مدیریت یادگیری و پیشرفت تحصیلی
            </p>
            <div className="pt-0.5 text-[11px] font-extrabold text-amber-300 tabular-nums truncate">
              {profile.fullName} • {todayPersianLabel}
            </div>
          </div>

          <div className="relative z-10 shrink-0">
            <HomeStudyIllustration variant="mobile" />
          </div>
        </div>

        {/* Mobile 2×3 Grid Cards */}
        <div className="grid grid-cols-2 gap-3.5">
          {mobileGridItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className="mp-card-interactive group rounded-[24px] py-4 px-3 flex flex-col items-center justify-center gap-2.5 text-center cursor-pointer active:scale-[0.97] min-h-[104px]"
              >
                <span className="mp-icon-tile w-12 h-12 rounded-[16px] text-[#5B21B6] dark:text-violet-300 flex items-center justify-center transition-transform group-hover:scale-105">
                  <Icon className="w-6 h-6 stroke-[2.1]" />
                </span>
                <span className="text-[14.5px] font-black text-[#1E1846] dark:text-white tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Full-Width Bottom Card: ایجاد درس */}
        <button
          type="button"
          onClick={() => onSelectMenu('subjects')}
          className="mp-card-interactive group w-full rounded-[24px] py-3.5 px-5 flex items-center justify-center gap-3 cursor-pointer active:scale-[0.98] min-h-[62px]"
        >
          <span className="mp-icon-tile w-11 h-11 rounded-[15px] text-[#5B21B6] dark:text-violet-300 flex items-center justify-center transition-transform group-hover:scale-105">
            <CreateSubjectIcon className="w-5 h-5 stroke-[2.2]" />
          </span>
          <span className="text-[15.5px] font-black text-[#1E1846] dark:text-violet-200 whitespace-nowrap">
            {createSubjectItem.label}
          </span>
        </button>
      </div>
    </section>
  );
};
