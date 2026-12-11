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

/**
 * Custom 3D-inspired educational illustration (stacked books, graduation cap,
 * checklist clipboard, pencil cup & soft leaves) matching the Home reference banners.
 */
const StudyHeroIllustration: React.FC<{ variant: 'desktop' | 'mobile' }> = ({ variant }) => {
  if (variant === 'mobile') {
    return (
      <svg
        viewBox="0 0 180 140"
        className="w-[132px] h-[104px] shrink-0 drop-shadow-[0_10px_18px_rgba(24,10,72,0.34)]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="mb-book1" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
          <linearGradient id="mb-book2" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
          <linearGradient id="mb-book3" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#818CF8" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
          <linearGradient id="mb-cap" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#4338CA" />
            <stop offset="100%" stopColor="#1E1B4B" />
          </linearGradient>
          <linearGradient id="mb-leaf" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>

        {/* Botanical Leaves */}
        <path
          d="M38 106 C20 92, 18 70, 32 58 C44 68, 48 88, 38 106 Z"
          fill="url(#mb-leaf)"
          opacity="0.88"
        />
        <path
          d="M46 112 C24 106, 16 90, 22 76 C36 82, 46 96, 46 112 Z"
          fill="#818CF8"
          opacity="0.78"
        />

        {/* Bottom Book (Indigo) */}
        <path d="M40 104 L106 126 L154 108 L88 86 Z" fill="url(#mb-book3)" />
        <path d="M40 104 L106 126 L106 135 L40 113 Z" fill="#E0E7FF" />
        <path d="M106 126 L154 108 L154 117 L106 135 Z" fill="#4338CA" />

        {/* Middle Book (Amber/Orange) */}
        <path d="M44 85 L108 106 L152 89 L88 68 Z" fill="url(#mb-book2)" />
        <path d="M44 85 L108 106 L108 115 L44 94 Z" fill="#FEF3C7" />
        <path d="M108 106 L152 89 L152 98 L108 115 Z" fill="#C2410C" />

        {/* Top Book (Blue) */}
        <path d="M48 66 L110 86 L152 70 L90 50 Z" fill="url(#mb-book1)" />
        <path d="M48 66 L110 86 L110 95 L48 75 Z" fill="#EFF6FF" />
        <path d="M110 86 L152 70 L152 79 L110 95 Z" fill="#1D4ED8" />

        {/* Graduation Cap */}
        <path d="M74 44 L74 59 C74 66, 122 66, 122 59 L122 44 Z" fill="#312E81" />
        <polygon points="98,20 144,37 98,54 52,37" fill="url(#mb-cap)" />
        <circle cx="98" cy="37" r="3" fill="#FDE047" />
        <path
          d="M98 37 L134 45 L134 69"
          fill="none"
          stroke="#FACC15"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="134" cy="72" r="4" fill="#F59E0B" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 320 180"
      className="w-[240px] lg:w-[290px] h-[140px] lg:h-[164px] shrink-0 drop-shadow-[0_14px_24px_rgba(76,29,149,0.18)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="dk-clip" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#EDE9FE" />
        </linearGradient>
        <linearGradient id="dk-book-top" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="100%" stopColor="#5B21B6" />
        </linearGradient>
        <linearGradient id="dk-book-bot" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
        <linearGradient id="dk-cap" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#3B0764" />
        </linearGradient>
        <linearGradient id="dk-cup" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>

      {/* Soft Leaf Sprigs (Left) */}
      <path d="M46 132 C22 114, 24 84, 42 70 C58 84, 60 112, 46 132 Z" fill="#A78BFA" opacity="0.65" />
      <path d="M56 142 C28 134, 18 112, 26 96 C44 102, 58 122, 56 142 Z" fill="#818CF8" opacity="0.55" />

      {/* Floating Checklist Clipboard (Back Right) */}
      <g transform="rotate(8 232 76)">
        <rect
          x="186"
          y="24"
          width="88"
          height="112"
          rx="16"
          fill="url(#dk-clip)"
          stroke="#DDD6FE"
          strokeWidth="2"
        />
        <rect x="212" y="16" width="36" height="14" rx="7" fill="#A78BFA" />
        {/* Checkmark 1 */}
        <path
          d="M202 58 L208 64 L220 51"
          fill="none"
          stroke="#6D28D9"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="228" y="55" width="32" height="5" rx="2.5" fill="#C4B5FD" />
        {/* Checkmark 2 */}
        <path
          d="M202 82 L208 88 L220 75"
          fill="none"
          stroke="#6D28D9"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="228" y="79" width="26" height="5" rx="2.5" fill="#C4B5FD" />
        {/* Checkmark 3 */}
        <path
          d="M202 106 L208 112 L220 99"
          fill="none"
          stroke="#7C3AED"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="228" y="103" width="30" height="5" rx="2.5" fill="#DDD6FE" />
      </g>

      {/* Bottom Book (Golden Amber) */}
      <path d="M58 134 L142 158 L216 140 L132 116 Z" fill="url(#dk-book-bot)" />
      <path d="M58 134 L142 158 L142 170 L58 146 Z" fill="#FEF3C7" />
      <path d="M142 158 L216 140 L216 152 L142 170 Z" fill="#D97706" />

      {/* Top Book (Violet) */}
      <path d="M64 106 L146 130 L218 112 L136 88 Z" fill="url(#dk-book-top)" />
      <path d="M64 106 L146 130 L146 142 L64 118 Z" fill="#F5F3FF" />
      <path d="M146 130 L218 112 L218 124 L146 142 Z" fill="#4C1D95" />

      {/* Graduation Cap Sitting on Books */}
      <path d="M104 68 L104 92 C104 102, 174 102, 174 92 L174 68 Z" fill="#4C1D95" />
      <polygon points="139,34 202,58 139,82 76,58" fill="url(#dk-cap)" />
      <circle cx="139" cy="58" r="4" fill="#FDE047" />
      <path
        d="M139 58 L186 70 L186 105"
        fill="none"
        stroke="#FACC15"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="186" cy="109" r="5" fill="#F59E0B" />

      {/* Pencil Cup (Bottom Right) */}
      <rect x="234" y="92" width="8" height="36" rx="3" fill="#F59E0B" transform="rotate(-10 238 110)" />
      <polygon points="234,92 242,92 238,82" fill="#FDE68A" transform="rotate(-10 238 110)" />
      <rect x="252" y="94" width="8" height="34" rx="3" fill="#6366F1" transform="rotate(12 256 110)" />
      <polygon points="252,94 260,94 256,84" fill="#E0E7FF" transform="rotate(12 256 110)" />
      <path d="M224 118 L272 118 L266 164 C265 168, 231 168, 230 164 Z" fill="url(#dk-cup)" />
      <ellipse cx="248" cy="118" rx="24" ry="5" fill="#C4B5FD" />
    </svg>
  );
};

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
