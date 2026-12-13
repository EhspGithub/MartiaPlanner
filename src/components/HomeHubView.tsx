import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, Sparkles } from 'lucide-react';
import {
  HOME_HUB_ITEMS,
  type CoreSectionMenu,
} from '../config/navigation.ts';
import { SECTION_VISUAL_MAP } from '../config/icons3d.ts';
import {
  loadStudentProfile,
  STUDENT_PROFILE_EVENT_NAME,
  type StudentProfile,
} from '../utils/studentProfile.ts';
import {
  getTodayISO,
  getDailyMotivationalQuoteObject,
  QUOTES_UPDATED_EVENT,
} from '../utils/jalali.ts';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';
import { BannerIllustration3D, PASTEL_TONE_CLASS } from './ui/DesignPrimitives.tsx';

interface HomeHubViewProps {
  onSelectMenu: (menu: CoreSectionMenu) => void;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({ onSelectMenu }) => {
  const [profile, setProfile] = useState<StudentProfile>(() => loadStudentProfile());
  const [quoteRevision, setQuoteRevision] = useState<number>(0);

  useEffect(() => {
    const handleProfileUpdate = (e: Event) => {
      const detail = (e as CustomEvent<StudentProfile>).detail;
      setProfile(detail || loadStudentProfile());
    };
    const handleQuotesUpdate = () => setQuoteRevision((r) => r + 1);
    window.addEventListener(STUDENT_PROFILE_EVENT_NAME, handleProfileUpdate);
    window.addEventListener(QUOTES_UPDATED_EVENT, handleQuotesUpdate);
    return () => {
      window.removeEventListener(STUDENT_PROFILE_EVENT_NAME, handleProfileUpdate);
      window.removeEventListener(QUOTES_UPDATED_EVENT, handleQuotesUpdate);
    };
  }, []);

  const todayIso = getTodayISO();
  const dailyQuote = useMemo(() => {
    void quoteRevision;
    return getDailyMotivationalQuoteObject(todayIso);
  }, [todayIso, quoteRevision]);

  const greetingName = (profile.fullName || 'دانش‌آموز مارتیا').trim();
  const bannerSubtitle =
    (profile.studyGoalNote || '').trim() ||
    dailyQuote.text ||
    'همراه هوشمند شما در مدیریت یادگیری و پیشرفت تحصیلی';

  return (
    <section aria-label="صفحه خانه و دسترسی سریع" className="w-full select-none overflow-x-hidden">
      {/* =====================================================================
          DESKTOP & TABLET HOME VIEW (md+)
          - Faithfully aligned with approved Laptop.png visual reference
          - Rich theme-aware Hero Banner (Target + Books 3D on left, greeting + CTA on right)
          - Clean 4×2 Pastel 3D Grid for all 8 sections (zero box-shadows, crisp 1px borders)
      ===================================================================== */}
      <div className="hidden md:block space-y-5">
        {/* Hero Welcome Banner */}
        <div className="mp-hero-home-unified relative overflow-hidden rounded-[24px] px-7 lg:px-9 py-5 lg:py-6 flex items-center justify-between gap-6 text-white">
          {/* Right Text & Primary CTA */}
          <div className="relative z-10 min-w-0 max-w-xl space-y-2.5 text-right">
            <h1 className="text-2xl lg:text-[30px] font-black tracking-tight text-white flex items-center gap-2 leading-tight">
              <span className="truncate">سلام، {greetingName}</span>
              <Sparkles className="w-6 h-6 text-amber-300 shrink-0" />
            </h1>

            <p className="text-[13.5px] lg:text-[15px] font-semibold text-white/90 leading-relaxed line-clamp-2">
              {bannerSubtitle}
            </p>

            <div className="pt-1">
              <button
                type="button"
                onClick={() => onSelectMenu('planner')}
                className="inline-flex items-center gap-1.5 rounded-full bg-white text-slate-900 hover:bg-white/92 border border-white/80 px-5 py-2 text-[13.5px] font-black transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
              >
                <span>برنامه امروز</span>
                <ChevronLeft className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          {/* Left 3D Target + Stacked Books Visual */}
          <div className="relative z-10 shrink-0 pl-2">
            <BannerIllustration3D primary="goal" secondary="books" size="lg" />
          </div>
        </div>

        {/* Section Heading */}
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-[16px] lg:text-[18px] font-black text-[var(--mp-ink-primary)] tracking-tight">
            دسترسی سریع
          </h2>
        </div>

        {/* Balanced 4×2 Pastel 3D Grid (Exact 8 menus in preserved order) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 lg:gap-4">
          {HOME_HUB_ITEMS.map((item) => {
            const visual = SECTION_VISUAL_MAP[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className={`${PASTEL_TONE_CLASS[visual.pastel]} mp-pastel-interactive group rounded-[22px] px-4 py-5 lg:py-6 flex flex-col items-center justify-center text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--mp-brand-500)] min-w-0`}
              >
                <div className="mb-3 flex items-center justify-center">
                  <MartiaIcon3D name={visual.icon3d} size={62} priority />
                </div>
                <span className="text-[15px] lg:text-[16px] font-black text-[var(--mp-ink-primary)] tracking-tight whitespace-nowrap truncate max-w-full">
                  {item.label}
                </span>
                <span className="mt-1 text-[12px] font-semibold text-[var(--mp-ink-muted)] leading-snug line-clamp-1 max-w-[210px]">
                  {visual.shortSubtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =====================================================================
          MOBILE HOME VIEW (<md)
          - Faithfully aligned with approved Mobile.png visual reference
          - Compact Hero Banner with Target + Books 3D & «برنامه امروز» pill CTA
          - Compact 2×4 Pastel 3D Grid for all 8 unified menus (minimal/zero scroll)
      ===================================================================== */}
      <div className="md:hidden w-full max-w-md mx-auto space-y-3 overflow-x-hidden">
        {/* Compact Mobile Hero Banner */}
        <div className="mp-hero-home-unified relative overflow-hidden rounded-[22px] px-4 py-3.5 text-white">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex-1 min-w-0 space-y-1.5 text-right">
              <h1 className="text-[18px] font-black leading-snug tracking-tight flex items-center gap-1.5">
                <span className="truncate">سلام، {greetingName}</span>
                <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              </h1>

              <p className="text-[11.5px] font-semibold text-white/90 leading-snug line-clamp-1">
                {bannerSubtitle}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => onSelectMenu('planner')}
                  className="inline-flex items-center gap-1 rounded-full bg-white text-slate-900 hover:bg-white/92 border border-white/80 px-3.5 py-1.5 text-[12px] font-black transition-colors duration-150 cursor-pointer"
                >
                  <span>برنامه امروز</span>
                  <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                </button>
              </div>
            </div>

            <div className="shrink-0">
              <BannerIllustration3D primary="goal" secondary="books" size="sm" />
            </div>
          </div>
        </div>

        {/* Section Heading */}
        <div className="px-0.5">
          <h2 className="text-[14px] font-black text-[var(--mp-ink-primary)] tracking-tight">
            دسترسی سریع
          </h2>
        </div>

        {/* Mobile Balanced 2×4 Pastel 3D Grid (Exact 8 menus) */}
        <div className="grid grid-cols-2 gap-2.5">
          {HOME_HUB_ITEMS.map((item) => {
            const visual = SECTION_VISUAL_MAP[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectMenu(item.id)}
                className={`${PASTEL_TONE_CLASS[visual.pastel]} mp-pastel-interactive rounded-[18px] py-3 px-2.5 flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer min-h-[86px] min-w-0`}
              >
                <MartiaIcon3D name={visual.icon3d} size={44} priority />
                <span className="text-[12.5px] font-black text-[var(--mp-ink-primary)] tracking-tight whitespace-nowrap truncate max-w-full">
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
