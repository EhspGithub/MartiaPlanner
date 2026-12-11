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

interface MobileBottomNavProps {
  activeMenu: ActiveMenu;
  isMorePopoverOpen: boolean;
  onToggleMorePopover: () => void;
  onCloseMorePopover: () => void;
  onSelectMenu: (menu: ActiveMenu) => void;
  onSelectMoreItem: (menu: CoreSectionMenu) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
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

  // Center CTA is elevated when Planner or Home is active; when another main tab
  // (like عملکرد) is active, that tab gets the prominent glossy purple badge matching Image 4!
  const plannerElevated = activeMenu === 'planner' || activeMenu === 'home';

  return (
    <div
      ref={containerRef}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none mobile-bottom-nav-shell bg-gradient-to-t from-[#E8E2FF]/95 via-[#EFEBFF]/55 to-transparent dark:from-[#0D0A1F]/95 dark:via-[#0D0A1F]/55 px-3 pt-2"
    >
      {/* Floating Sub-menu Popover above "سایر" (Exact 4 items: ۱. راهنما | ۲. پروفایل کاربری | ۳. تنظیمات | ۴. ایجاد درس) */}
      {isMorePopoverOpen && (
        <div className="pointer-events-auto mx-auto max-w-md mb-3 flex justify-end px-1">
          <div
            role="menu"
            aria-label="منوی سایر"
            className="mp-card w-60 rounded-[26px] p-2 space-y-1 backdrop-blur-xl"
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
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-2xl text-xs font-extrabold transition-all cursor-pointer min-h-[44px] ${
                    isActive
                      ? 'mp-sidebar-active text-white'
                      : 'text-[#241E52] dark:text-slate-200 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/60'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'mp-icon-tile text-[#6D28D9] dark:text-violet-300'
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

      {/* Exact 5-item Floating Tactile Bottom Navigation Bar (RTL right-to-left):
          ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی | ۴. دروس | ۵. سایر */}
      <nav
        aria-label="ناوبری پایین صفحه موبایل"
        className="mp-header-float pointer-events-auto relative mx-auto max-w-md rounded-[28px] grid grid-cols-5 items-center justify-items-center h-[66px] px-1.5"
      >
        {/* ۱. خانه */}
        <button
          type="button"
          onClick={() => onSelectMenu('home')}
          aria-current={activeMenu === 'home' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'home'
              ? 'mp-sidebar-active w-[60px] h-[52px] rounded-[20px] font-extrabold'
              : 'w-[54px] h-[52px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <Home className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">خانه</span>
        </button>

        {/* ۲. عملکرد */}
        <button
          type="button"
          onClick={() => onSelectMenu('dashboard')}
          aria-current={activeMenu === 'dashboard' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'dashboard'
              ? 'mp-sidebar-active w-[60px] h-[60px] -mt-3 rounded-full ring-4 ring-[#EFEBFF] dark:ring-[#0D0A1F] font-extrabold'
              : 'w-[54px] h-[52px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <BarChart3 className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">عملکرد</span>
        </button>

        {/* ۳. برنامه‌ریزی (مرکز — دکمه برجسته بنفش در خانه و برنامه‌ریزی) */}
        <div className={`relative flex items-center justify-center ${plannerElevated ? '-mt-6' : ''}`}>
          <button
            type="button"
            onClick={() => onSelectMenu('planner')}
            aria-current={activeMenu === 'planner' ? 'page' : undefined}
            className={`flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
              plannerElevated
                ? 'mp-sidebar-active w-[62px] h-[62px] rounded-full ring-[5px] ring-[#EFEBFF] dark:ring-[#0D0A1F] font-black'
                : 'w-[56px] h-[52px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 font-bold'
            }`}
          >
            <CalendarCheck2 className={plannerElevated ? 'w-[21px] h-[21px] shrink-0' : 'w-[19px] h-[19px] shrink-0'} />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">برنامه‌ریزی</span>
          </button>
        </div>

        {/* ۴. دروس */}
        <button
          type="button"
          onClick={() => onSelectMenu('reports')}
          aria-current={activeMenu === 'reports' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'reports'
              ? 'mp-sidebar-active w-[60px] h-[60px] -mt-3 rounded-full ring-4 ring-[#EFEBFF] dark:ring-[#0D0A1F] font-extrabold'
              : 'w-[54px] h-[52px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <BookOpen className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">دروس</span>
        </button>

        {/* ۵. سایر */}
        <button
          type="button"
          onClick={onToggleMorePopover}
          aria-expanded={isMorePopoverOpen}
          aria-haspopup="menu"
          className={`flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            moreActive || isMorePopoverOpen
              ? 'mp-sidebar-active w-[60px] h-[52px] rounded-[20px] font-extrabold'
              : 'w-[54px] h-[52px] rounded-2xl text-[#2A245C] dark:text-slate-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <MoreHorizontal className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">سایر</span>
        </button>
      </nav>
    </div>
  );
};
