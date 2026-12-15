import { XpCoinBadge } from './XpCoinBadge';
import { MetricHelp } from './ui/MetricHelp';
import { earnedInRange } from '../utils/xpTrend';
import { getPersianWeekDays } from '../utils/jalali';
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
  const [coins, setCoins] = useState<{total:number; today:number; week:number} | null>(null);
  useEffect(() => {
    let current = true;
    const refresh = () => api.getPlansByRange('2020-01-01', '2099-12-31').then(plans => {
      if (!current) return;
      const ledger = evaluateGlobalXpLedger(plans, todayIso);
      setCoins({
        total: ledger.currentStageProgress.allTimeXp,
        today: ledger.dailyRewards.get(todayIso)?.totalXp ?? 0,
        week: earnedInRange(ledger.historyEvents, getPersianWeekDays(todayIso)[0].isoDate, todayIso)
      });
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
      <div className="mp-hero-home-unified grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1.5 md:gap-2 rounded-[20px] md:rounded-3xl text-white">
        <div className="min-w-0 flex flex-col items-start md:flex-row md:items-center justify-between gap-1 md:gap-2">
          <div className="min-w-0 w-full md:w-auto">
            <h1 className="flex items-center gap-1.5 text-[16px] md:text-2xl lg:text-[30px] font-black leading-tight md:leading-snug">
              <span className="truncate">سلام، {greetingName}</span>
              <Sparkles className="size-4 md:size-6 shrink-0 text-amber-300" />
            </h1>
            <p
              className="mt-0.5 text-[10.5px] sm:text-[11px] lg:text-[15px] font-semibold leading-snug lg:leading-relaxed text-white/95 whitespace-nowrap truncate lg:whitespace-normal lg:line-clamp-2 max-w-full lg:max-w-xl"
              title={bannerSubtitle}
            >
              {bannerSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectMenu('planner')}
            className="mt-0.5 md:mt-0 inline-flex shrink-0 items-center gap-1 rounded-full bg-white text-slate-900 hover:bg-white/90 px-2.5 md:px-5 min-h-[30px] md:min-h-9 text-[11px] md:text-sm font-black cursor-pointer"
          >
            برنامه امروز
            <ChevronLeft className="size-3.5 md:size-4" />
          </button>
        </div>
        <div className="col-span-2 lg:col-span-1 lg:col-start-1 lg:row-start-2 flex items-center justify-between gap-1.5 rounded-xl lg:rounded-2xl bg-black/20 border border-white/25 px-2 lg:px-4 py-1 lg:py-1.5 text-[10px] lg:text-sm font-bold min-w-0 overflow-hidden">
          <div className="flex items-center shrink-0">
            <XpCoinBadge size="sm" />
            <span className="mr-1 whitespace-nowrap">بانک سکه‌های XP</span>
            <MetricHelp topic="xp" label="XP چیست؟" />
          </div>
          <button
            type="button"
            aria-label="گزارش سکه‌ها"
            onClick={() => onSelectMenu('dashboard')}
            className="flex flex-1 justify-around items-center cursor-pointer min-w-0 overflow-hidden"
          >
            {([['total', 'موجودی'], ['today', 'امروز'], ['week', 'این هفته']] as const).map(([key, label]) => (
              <span
                key={key}
                className="border-r border-white/25 px-1 lg:px-3 flex flex-col lg:flex-row items-center lg:gap-1 leading-tight whitespace-nowrap min-w-0"
              >
                <span className="text-[9.5px] lg:text-sm text-white/90">{label}</span>
                <b className="text-amber-200 text-[11px] lg:text-lg tabular-nums">
                  {coins ? toPersianDigits(coins[key]) : '—'}
                </b>
              </span>
            ))}
          </button>
        </div>
        <BannerIllustration3D primary="goal" secondary="books" size="lg" className="mp-home-art col-start-2 row-start-1 lg:row-[1/3]" />
      </div>

      <h2 className="text-[13.5px] md:text-lg lg:text-xl font-black text-[var(--mp-ink-primary)]">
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
              className={`${PASTEL_TONE_CLASS[visual.pastel]} mp-pastel-interactive flex flex-col items-center justify-start md:justify-center min-w-0 text-center cursor-pointer`}
            >
              <MartiaIcon3D name={visual.icon3d} size={62} priority />
              <span className="font-normal md:font-black text-[var(--mp-ink-primary)] leading-tight truncate max-w-full">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
