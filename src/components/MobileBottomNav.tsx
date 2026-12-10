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

  return (
    <div
      ref={containerRef}
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none mobile-bottom-nav-shell bg-gradient-to-t from-[#EDE9FE]/90 via-[#F4F3FF]/50 to-transparent dark:from-[#0D0B1F]/95 dark:via-[#0D0B1F]/55 px-3 pt-2"
    >
      {/* Floating Sub-menu Popover above "سایر" (Exact 4 items: ۱. راهنما | ۲. پروفایل کاربری | ۳. تنظیمات | ۴. ایجاد درس) */}
      {isMorePopoverOpen && (
        <div className="pointer-events-auto mx-auto max-w-md mb-3 flex justify-end px-1">
          <div
            role="menu"
            aria-label="منوی سایر"
            className="w-60 rounded-3xl border border-[#E5DFFE] dark:border-[#2E2859] bg-white/98 dark:bg-[#171430]/98 backdrop-blur-xl p-2 shadow-[0_18px_40px_-10px_rgba(76,29,149,0.28)] space-y-1"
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
                      : 'text-[#282454] dark:text-slate-200 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/60'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EDE9FE] dark:bg-violet-950/75 text-[#6D28D9] dark:text-violet-300'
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

      {/* Exact 5-item Floating Curved Bottom Navigation Bar (RTL right-to-left):
          ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی (مرکز - دایره‌ای بنفش برجسته) | ۴. دروس | ۵. سایر */}
      <nav
        aria-label="ناوبری پایین صفحه موبایل"
        className="pointer-events-auto relative mx-auto max-w-md rounded-[28px] bg-white/96 dark:bg-[#16132E]/96 backdrop-blur-xl border border-[#EAE6FE] dark:border-[#2B2554] shadow-[0_10px_32px_-6px_rgba(91,33,182,0.20)] grid grid-cols-5 items-center justify-items-center h-[68px] px-1.5"
      >
        {/* ۱. خانه (اولین گزینه از سمت راست) */}
        <button
          type="button"
          onClick={() => onSelectMenu('home')}
          aria-current={activeMenu === 'home' ? 'page' : undefined}
          className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'home'
              ? 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white font-extrabold shadow-[0_6px_16px_rgba(91,33,182,0.38)]'
              : 'text-[#312B64] dark:text-slate-300 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/50 font-bold'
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
          className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'dashboard'
              ? 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white font-extrabold shadow-[0_6px_16px_rgba(91,33,182,0.38)]'
              : 'text-[#312B64] dark:text-slate-300 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <BarChart3 className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">عملکرد</span>
        </button>

        {/* ۳. برنامه‌ریزی (دکمه مرکزی دایره‌ای بنفش برجسته مطابق تصاویر مرجع موبایل) */}
        <div className="relative flex items-center justify-center -mt-7">
          <button
            type="button"
            onClick={() => onSelectMenu('planner')}
            aria-current={activeMenu === 'planner' ? 'page' : undefined}
            className={`w-[64px] h-[64px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer ring-[5px] ring-[#F4F3FF] dark:ring-[#0D0B1F] active:scale-95 ${
              activeMenu === 'planner'
                ? 'bg-gradient-to-br from-[#8B5CF6] via-[#6D28D9] to-[#4F46E5] text-white font-black shadow-[0_10px_24px_rgba(109,40,217,0.48)] scale-[1.03]'
                : 'bg-gradient-to-br from-[#7C3AED] via-[#6338F6] to-[#4F46E5] text-white font-extrabold shadow-[0_8px_20px_rgba(109,40,217,0.36)] hover:scale-[1.04]'
            }`}
          >
            <CalendarCheck2 className="w-[21px] h-[21px] shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">برنامه‌ریزی</span>
          </button>
        </div>

        {/* ۴. دروس */}
        <button
          type="button"
          onClick={() => onSelectMenu('reports')}
          aria-current={activeMenu === 'reports' ? 'page' : undefined}
          className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'reports'
              ? 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white font-extrabold shadow-[0_6px_16px_rgba(91,33,182,0.38)]'
              : 'text-[#312B64] dark:text-slate-300 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <BookOpen className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">دروس</span>
        </button>

        {/* ۵. سایر (چپ‌ترین گزینه نوار پایین) */}
        <button
          type="button"
          onClick={onToggleMorePopover}
          aria-expanded={isMorePopoverOpen}
          aria-haspopup="menu"
          className={`w-[54px] h-[54px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            moreActive || isMorePopoverOpen
              ? 'bg-gradient-to-br from-[#5B21B6] to-[#7C3AED] text-white font-extrabold shadow-[0_6px_16px_rgba(91,33,182,0.38)]'
              : 'text-[#312B64] dark:text-slate-300 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/50 font-bold'
          }`}
        >
          <MoreHorizontal className="w-[19px] h-[19px] shrink-0" />
          <span className="text-[10px] mt-0.5 whitespace-nowrap leading-tight">سایر</span>
        </button>
      </nav>
    </div>
  );
};
