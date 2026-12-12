import React from 'react';
import {
  Home,
  BarChart3,
  CalendarCheck2,
  BookOpen,
  Gamepad2,
} from 'lucide-react';
import type { ActiveMenu } from '../config/navigation.ts';
import { APP_VERSION } from '../version.ts';
import { toPersianDigits } from '../utils/jalali.ts';

interface MobileBottomNavProps {
  activeMenu: ActiveMenu;
  onSelectMenu: (menu: ActiveMenu) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = React.memo(({
  activeMenu,
  onSelectMenu,
}) => {
  const plannerElevated = activeMenu === 'planner' || activeMenu === 'home';

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none">
      {/* Opaque Bottom Dock Shell: preserves floating nav pill & bottom gap while
          100% blocking scrolled content from bleeding beneath the navigation bar */}
      <div className="mp-mobile-bottom-dock pointer-events-auto px-2.5 pt-2">
        {/* Direct 5-item Bottom Navigation Bar (RTL right-to-left):
            ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی | ۴. دروس | ۵. غیردرسی */}
        <nav
          aria-label="ناوبری پایین صفحه موبایل"
          className="mp-header-float relative mx-auto max-w-md rounded-[22px] grid grid-cols-5 items-center justify-items-center h-[56px] px-1 gap-0.5"
        >
          {/* ۱. خانه */}
          <button
            type="button"
            onClick={() => onSelectMenu('home')}
            aria-current={activeMenu === 'home' ? 'page' : undefined}
            className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
              activeMenu === 'home'
                ? 'mp-sidebar-active rounded-[16px] font-extrabold'
                : 'rounded-2xl text-[var(--mp-ink-primary)] hover:text-[var(--mp-accent-orange)] font-bold'
            }`}
          >
            <Home className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">
              خانه
            </span>
          </button>

          {/* ۲. عملکرد */}
          <button
            type="button"
            onClick={() => onSelectMenu('dashboard')}
            aria-current={activeMenu === 'dashboard' ? 'page' : undefined}
            aria-label="عملکرد"
            className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
              activeMenu === 'dashboard'
                ? 'mp-sidebar-active rounded-[16px] font-extrabold'
                : 'rounded-2xl text-[var(--mp-ink-primary)] hover:text-[var(--mp-accent-orange)] font-bold'
            }`}
          >
            <BarChart3 className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">
              عملکرد
            </span>
          </button>

          {/* ۳. برنامه‌ریزی (مرکز) */}
          <div className={`relative flex items-center justify-center ${plannerElevated ? '-mt-4' : ''}`}>
            <button
              type="button"
              onClick={() => onSelectMenu('planner')}
              aria-current={activeMenu === 'planner' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer ${
                plannerElevated
                  ? 'mp-sidebar-active w-[58px] h-[58px] rounded-full ring-4 ring-[var(--mp-bottom-dock-bg)] font-black'
                  : 'w-[56px] h-[46px] rounded-2xl text-[var(--mp-ink-primary)] hover:text-[var(--mp-accent-orange)] font-bold'
              }`}
            >
              <CalendarCheck2 className={plannerElevated ? 'w-[19px] h-[19px] shrink-0' : 'w-[17px] h-[17px] shrink-0'} />
              <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">
                برنامه‌ریزی
              </span>
            </button>
          </div>

          {/* ۴. دروس */}
          <button
            type="button"
            onClick={() => onSelectMenu('reports')}
            aria-current={activeMenu === 'reports' ? 'page' : undefined}
            aria-label="دروس"
            className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
              activeMenu === 'reports'
                ? 'mp-sidebar-active rounded-[16px] font-extrabold'
                : 'rounded-2xl text-[var(--mp-ink-primary)] hover:text-[var(--mp-accent-orange)] font-bold'
            }`}
          >
            <BookOpen className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">
              دروس
            </span>
          </button>

          {/* ۵. غیردرسی */}
          <button
            type="button"
            onClick={() => onSelectMenu('other-activities')}
            aria-current={activeMenu === 'other-activities' ? 'page' : undefined}
            aria-label="غیردرسی"
            className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
              activeMenu === 'other-activities'
                ? 'mp-sidebar-active rounded-[16px] font-extrabold'
                : 'rounded-2xl text-[var(--mp-ink-primary)] hover:text-[var(--mp-accent-orange)] font-bold'
            }`}
          >
            <Gamepad2 className="w-[17px] h-[17px] shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">
              غیردرسی
            </span>
          </button>
        </nav>

        {/* Subtle Dynamic Version Footer at bottom of Mobile UI */}
        <div className="text-center pt-1.5 pb-0.5 leading-none">
          <span className="text-[9.5px] font-bold text-[var(--mp-ink-muted)] tabular-nums select-none">
            مارتیا پلنر · نسخه {toPersianDigits(APP_VERSION)}
          </span>
        </div>
      </div>
    </div>
  );
});
