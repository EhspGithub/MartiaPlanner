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
