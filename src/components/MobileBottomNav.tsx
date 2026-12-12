import React, { useEffect, useRef } from 'react';
import {
  Home,
  BarChart3,
  CalendarCheck2,
  BookOpen,
  MoreHorizontal,
} from 'lucide-react';
import {
  MOBILE_MORE_ITEMS,
  isMobileMoreSection,
  type ActiveMenu,
  type CoreSectionMenu,
} from '../config/navigation.ts';
import { APP_VERSION } from '../version.ts';
import { toPersianDigits } from '../utils/jalali.ts';

interface MobileBottomNavProps {
  activeMenu: ActiveMenu;
  isMorePopoverOpen: boolean;
  onToggleMorePopover: () => void;
  onCloseMorePopover: () => void;
  onSelectMenu: (menu: ActiveMenu) => void;
  onSelectMoreItem: (menu: CoreSectionMenu) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = React.memo(({
  activeMenu,
  isMorePopoverOpen,
  onToggleMorePopover,
  onCloseMorePopover,
  onSelectMenu,
  onSelectMoreItem,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const moreActive = isMobileMoreSection(activeMenu);

  useEffect(() => {
    if (!isMorePopoverOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onCloseMorePopover();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMorePopover();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMorePopoverOpen, onCloseMorePopover]);

  const plannerElevated = activeMenu === 'planner' || activeMenu === 'home';

  return (
    <div
      ref={containerRef}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none"
    >
      {/* Floating Sub-menu Popover above "سایر" (گزارش سایر فعالیت‌ها | تنظیمات | ایجاد درس | پروفایل کاربری | راهنما) */}
      {isMorePopoverOpen && (
        <div className="pointer-events-auto mx-auto max-w-md mb-2 px-3 flex justify-end">
          <div
            role="menu"
            aria-label="منوی سایر"
            className="mp-card w-60 rounded-[22px] p-1.5 space-y-1 shadow-xl"
          >
            {MOBILE_MORE_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  onClick={() => onSelectMoreItem(item.id)}
                  className={`group w-full flex items-center gap-2.5 px-3 py-2 rounded-2xl text-xs font-extrabold transition-colors duration-150 cursor-pointer min-h-[40px] ${
                    isActive
                      ? 'mp-sidebar-active text-white'
                      : 'text-[#241E52] dark:text-slate-200 hover:bg-[#F5F2FF] dark:hover:bg-white/5'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-xl inline-flex items-center justify-center shrink-0 transition-colors duration-150 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'mp-icon-tile text-[#6D28D9] dark:text-violet-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                  </span>
                  <span className="whitespace-nowrap truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Opaque Bottom Dock Shell: preserves floating nav pill & bottom gap while
          100% blocking scrolled content from bleeding beneath the navigation bar */}
      <div className="mp-mobile-bottom-dock pointer-events-auto px-2.5 pt-2">
        {/* Compact 5-item Bottom Navigation Bar (RTL right-to-left):
            ۱. خانه | ۲. عملکرد دانش‌آموز | ۳. برنامه‌ریزی | ۴. کارنامه دروس | ۵. سایر */}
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
              : 'rounded-2xl text-[#2A245C] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 font-bold'
          }`}
        >
          <Home className="w-[17px] h-[17px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">خانه</span>
        </button>

        {/* ۲. عملکرد دانش‌آموز */}
        <button
          type="button"
          onClick={() => onSelectMenu('dashboard')}
          aria-current={activeMenu === 'dashboard' ? 'page' : undefined}
          aria-label="عملکرد دانش‌آموز"
          className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
            activeMenu === 'dashboard'
              ? 'mp-sidebar-active rounded-[16px] font-extrabold'
              : 'rounded-2xl text-[#2A245C] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 font-bold'
          }`}
        >
          <BarChart3 className="w-[17px] h-[17px] shrink-0" />
          <span className="text-[8.5px] min-[390px]:text-[9px] mt-0.5 whitespace-nowrap leading-tight tracking-tight truncate max-w-full">
            عملکرد دانش‌آموز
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
                ? 'mp-sidebar-active w-[58px] h-[58px] rounded-full ring-4 ring-[#ECE8FF] dark:ring-[#0D0A1F] font-black'
                : 'w-[56px] h-[46px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 font-bold'
            }`}
          >
            <CalendarCheck2 className={plannerElevated ? 'w-[19px] h-[19px] shrink-0' : 'w-[17px] h-[17px] shrink-0'} />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">برنامه‌ریزی</span>
          </button>
        </div>

        {/* ۴. کارنامه دروس */}
        <button
          type="button"
          onClick={() => onSelectMenu('reports')}
          aria-current={activeMenu === 'reports' ? 'page' : undefined}
          aria-label="کارنامه دروس"
          className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
            activeMenu === 'reports'
              ? 'mp-sidebar-active rounded-[16px] font-extrabold'
              : 'rounded-2xl text-[#2A245C] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 font-bold'
          }`}
        >
          <BookOpen className="w-[17px] h-[17px] shrink-0" />
          <span className="text-[8.5px] min-[390px]:text-[9px] mt-0.5 whitespace-nowrap leading-tight tracking-tight truncate max-w-full">
            کارنامه دروس
          </span>
        </button>

        {/* ۵. سایر */}
        <button
          type="button"
          onClick={onToggleMorePopover}
          aria-expanded={isMorePopoverOpen}
          aria-haspopup="menu"
          className={`w-full flex flex-col items-center justify-center transition-colors duration-150 cursor-pointer h-[46px] px-0.5 ${
            moreActive || isMorePopoverOpen
              ? 'mp-sidebar-active rounded-[16px] font-extrabold'
              : 'rounded-2xl text-[#2A245C] dark:text-slate-300 hover:text-[#EA580C] dark:hover:text-orange-400 font-bold'
          }`}
        >
          <MoreHorizontal className="w-[17px] h-[17px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight truncate max-w-full">سایر</span>
        </button>
      </nav>

        {/* Subtle Dynamic Version Footer at bottom of Mobile UI */}
        <div className="text-center pt-1.5 pb-0.5 leading-none">
          <span className="text-[9.5px] font-bold text-[#746C9B]/85 dark:text-slate-400/80 tabular-nums select-none">
            مارتیا پلنر · نسخه {toPersianDigits(APP_VERSION)}
          </span>
        </div>
      </div>
    </div>
  );
});
