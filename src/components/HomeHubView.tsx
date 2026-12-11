import React, { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';
import {
  HOME_HUB_ITEMS,
  type CoreSectionMenu,
} from '../config/navigation.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from '../utils/studentProfile.ts';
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

  // Exact unified 7-item order:
  // 1. عملکرد | 2. دروس | 3. برنامه‌ریزی | 4. تنظیمات | 5. ایجاد درس | 6. پروفایل کاربری | 7. راهنما
  const mobileTopSixItems = HOME_HUB_ITEMS.slice(0, 6);
  const mobileSeventhItem = HOME_HUB_ITEMS[6]; // راهنما
  const SeventhIcon = mobileSeventhItem.icon;

  return (
    <section aria-label="صفحه خانه و دسترسی سریع" className="w-full select-none overflow-x-hidden">
      {/* =====================================================================
          DESKTOP HOME VIEW (md+)
          - Compact unified blue-indigo welcome banner matching mobile identity
          - Single 4-column grid: Row 1 = 4 cards, Row 2 = 3 cards of IDENTICAL width
          - Zero heavy shadows, zero hover scale; subtle warm-orange icon hover
      ===================================================================== */}
      <div className="hidden md:block space-y-4">
        {/* Compact Unified Welcome Hero Banner */}
        <div className="mp-hero-home-unified relative overflow-hidden rounded-[24px] px-6 lg:px-8 py-3.5 lg:py-4 flex items-center justify-between gap-5 text-white">
          {/* Text Block (Right in RTL) */}
          <div className="relative z-10 space-y-1.5 min-w-0 max-w-xl">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-200 bg-white/14 border border-white/20 rounded-full px-3.5 py-1">
              <span>سلام، {profile.fullName}</span>
            </div>

            <h1 className="text-xl lg:text-[26px] font-black tracking-tight text-white flex items-center gap-2 leading-snug whitespace-nowrap">
              <span>به مارتیا پلنر خوش آمدید</span>
              <Sparkles className="w-5 h-5 text-amber-300 shrink-0" />
            </h1>

            <p className="text-xs lg:text-[14px] font-bold text-indigo-100/95 leading-relaxed">
              همراه هوشمند شما در مدیریت یادگیری و پیشرفت تحصیلی
            </p>
          </div>

          {/* Compact Illustration (Left in RTL) */}
          <div className="relative z-10 shrink-0">
            <HomeStudyIllustration variant="desktop" />
          </div>
        </div>

        {/* Unified 4-Column Grid for ALL 7 Cards (Row 1 = 4, Row 2 = 3 with IDENTICAL width) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 lg:gap-4">
          {HOME_HUB_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className="mp-card-interactive group rounded-[22px] px-3.5 py-3.5 flex flex-col items-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-violet-600 min-w-0"
              >
                <span className="mp-icon-tile w-11 h-11 rounded-[14px] text-[#5B21B6] dark:text-violet-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 group-hover:bg-orange-50 dark:group-hover:bg-orange-950/30 flex items-center justify-center">
                  <Icon className="w-[22px] h-[22px] stroke-[2.1]" />
                </span>
                <span className="mt-2.5 text-[15px] font-black text-[#1E1846] dark:text-white tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
                <span className="mt-1 text-[11.5px] font-semibold text-[#6E6796] dark:text-slate-400 leading-snug line-clamp-2 max-w-[200px]">
                  {item.description}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          MOBILE HOME VIEW (<md) — Single-Viewport Zero-Scroll Fit
          - Compact unified blue-indigo welcome banner with centered 1-line subtitle
          - 2×3 compact grid (items 1..6) + compact 7th item (راهنما) on last row
      ===================================================================== */}
      <div className="md:hidden w-full max-w-md mx-auto space-y-2 overflow-x-hidden">
        {/* Compact Mobile Welcome Hero Banner */}
        <div className="mp-hero-home-unified relative overflow-hidden rounded-[20px] px-3.5 py-2.5 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1 min-w-0 space-y-1 text-right">
              <div className="text-[11px] font-extrabold text-amber-200 truncate">
                سلام، {profile.fullName}
              </div>
              <h1 className="text-[15px] font-black leading-snug tracking-tight flex items-center gap-1.5">
                <span className="whitespace-nowrap">به مارتیا پلنر خوش آمدید</span>
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </h1>
            </div>

            <div className="shrink-0">
              <HomeStudyIllustration variant="mobile" />
            </div>
          </div>

          <p className="mt-1.5 pt-1.5 border-t border-white/15 text-[11px] font-bold text-indigo-100 leading-snug text-center">
            همراه هوشمند شما در مدیریت یادگیری و پیشرفت تحصیلی
          </p>
        </div>

        {/* Mobile 2×3 Grid Cards (۱. عملکرد، ۲. دروس، ۳. برنامه‌ریزی، ۴. تنظیمات، ۵. ایجاد درس، ۶. پروفایل کاربری) */}
        <div className="grid grid-cols-2 gap-2">
          {mobileTopSixItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className="mp-card-interactive group rounded-[18px] py-2 px-2.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer min-h-[66px]"
              >
                <span className="mp-icon-tile w-9 h-9 rounded-[12px] text-[#5B21B6] dark:text-violet-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 flex items-center justify-center">
                  <Icon className="w-[18px] h-[18px] stroke-[2.1]" />
                </span>
                <span className="text-[13px] font-black text-[#1E1846] dark:text-white tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* 7th Quick Access Card on Last Row: راهنما */}
        <button
          type="button"
          onClick={() => onSelectMenu(mobileSeventhItem.id)}
          className="mp-card-interactive group w-full rounded-[18px] py-2 px-4 flex items-center justify-center gap-2.5 cursor-pointer min-h-[48px]"
        >
          <span className="mp-icon-tile w-9 h-9 rounded-[12px] text-[#5B21B6] dark:text-violet-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400 flex items-center justify-center shrink-0">
            <SeventhIcon className="w-[18px] h-[18px] stroke-[2.1]" />
          </span>
          <span className="text-[13.5px] font-black text-[#1E1846] dark:text-white whitespace-nowrap">
            {mobileSeventhItem.label}
          </span>
        </button>
      </div>
    </section>
  );
};
