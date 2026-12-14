import { api } from '../services/api.ts';
import { evaluateGlobalXpLedger, ANALYTICS_COEFFICIENTS_CHANGED_EVENT } from '../utils/analyticsEngine.ts';
import { toPersianDigits } from '../utils/jalali.ts';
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
  refreshTrigger: number;
  onSelectMenu: (menu: CoreSectionMenu) => void;
}

export const HomeHubView: React.FC<HomeHubViewProps> = ({ onSelectMenu, refreshTrigger }) => {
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
  const [coins, setCoins] = useState<{total:number; today:number} | null>(null);
  useEffect(() => {
    let current = true;
    const refresh = () => api.getPlansByRange('2020-01-01', todayIso).then(plans => {
      if (!current) return;
      const ledger = evaluateGlobalXpLedger(plans, todayIso);
      const today = ledger.historyEvents.find(e => e.dateIso === todayIso && e.xpDelta > 0);
      setCoins({total: ledger.currentStageProgress.allTimeXp, today: today?.xpDelta ?? 0});
    }).catch(() => { if (current) setCoins(null); });
    refresh();
    window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh);
    return () => { current = false; window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh); };
  }, [todayIso, refreshTrigger]);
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
    <section aria-label="صفحه خانه و دسترسی سریع" className="mp-home mx-auto max-w-md md:max-w-none">
      <div className="mp-hero-home-unified flex items-center justify-between gap-2 rounded-[22px] md:rounded-3xl text-white">
        <div className="min-w-0 space-y-1.5 md:space-y-3">
          <h1 className="flex items-center gap-1.5 text-lg md:text-2xl lg:text-[30px] font-black leading-snug">
            <span className="truncate">سلام، {greetingName}</span>
            <Sparkles className="size-4 md:size-6 shrink-0 text-amber-300" />
          </h1>
          <p className="text-xs md:text-[15px] font-semibold leading-relaxed text-white/95 line-clamp-2 max-w-xl" title={bannerSubtitle}>
            {bannerSubtitle}
          </p>
          <button type="button" onClick={() => onSelectMenu('dashboard')}
          className="flex w-fit items-center gap-2 md:gap-4 rounded-2xl bg-black/20 border border-white/25 px-2 md:px-4 py-1.5 text-[11px] md:text-sm font-bold hover:bg-black/30">
          <MartiaIcon3D name="coin" size={30} />
          <span>موجودی XP <b className="block md:inline text-amber-200 text-base md:text-xl">{coins ? toPersianDigits(coins.total) : '—'}</b></span>
          <span className="border-r border-white/30 pr-2 md:pr-4">امروز <b className="block md:inline text-amber-200 text-base md:text-xl">{coins ? toPersianDigits(coins.today) : '—'}</b></span>
        </button>
        <button
            type="button"
            onClick={() => onSelectMenu('planner')}
            className="inline-flex items-center gap-2 rounded-full bg-white text-slate-900 hover:bg-white/90 px-4 md:px-6 min-h-10 md:min-h-11 text-xs md:text-sm font-black cursor-pointer"
          >
            برنامه امروز
            <ChevronLeft className="size-4" />
          </button>
        </div>
        <BannerIllustration3D primary="goal" secondary="books" size="lg" className="mp-home-art" />
      </div>

      <h2 className="text-[14px] md:text-lg lg:text-xl font-black text-[var(--mp-ink-primary)]">
        دسترسی سریع
      </h2>
      <div className="mp-shortcuts grid grid-cols-2 md:grid-cols-4">
        {HOME_HUB_ITEMS.map((item) => {
          const visual = SECTION_VISUAL_MAP[item.id];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMenu(item.id)}
              className={`${PASTEL_TONE_CLASS[visual.pastel]} mp-pastel-interactive flex flex-col items-center justify-center min-w-0 text-center cursor-pointer`}
            >
              <MartiaIcon3D name={visual.icon3d} size={62} priority />
              <span className="font-black text-[var(--mp-ink-primary)]">{item.label}</span>
              <span className="hidden md:block text-xs lg:text-[13px] font-semibold leading-relaxed text-[var(--mp-ink-secondary)]">
                {visual.shortSubtitle}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
