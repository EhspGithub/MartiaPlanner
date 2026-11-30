import React, { useEffect, useRef } from 'react';
import {
  Home,
  LayoutDashboard,
  CalendarCheck2,
  BarChart3,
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
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 pointer-events-none mobile-bottom-nav-shell bg-gradient-to-t from-slate-950/12 via-slate-950/4 to-transparent dark:from-black/60 dark:via-black/25 px-2.5 pt-2"
    >
      {/* Floating Sub-menu Popover above "سایر" (Exact 4 items: ۱. راهنما | ۲. پروفایل کاربری | ۳. تنظیمات | ۴. ایجاد درس) */}
      {isMorePopoverOpen && (
        <div className="pointer-events-auto mx-auto max-w-md mb-2.5 flex justify-end px-1">
          <div
            role="menu"
            aria-label="منوی سایر"
            className="w-56 rounded-2xl border border-slate-200/90 dark:border-slate-700/90 bg-white/98 dark:bg-slate-900/98 backdrop-blur-xl p-1.5 shadow-xl shadow-slate-950/15 space-y-1"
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
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-extrabold transition-colors cursor-pointer min-h-[44px] ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : `${item.circleBgClass} ${item.iconColorClass}`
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

      {/* Exact 5-item Bottom Navigation Bar (RTL right-to-left):
          ۱. خانه | ۲. عملکرد | ۳. برنامه‌ریزی (مرکز - برجسته) | ۴. دروس | ۵. سایر */}
      <nav
        aria-label="ناوبری پایین صفحه موبایل"
        className="pointer-events-auto relative mx-auto max-w-md rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200/90 dark:border-slate-800 shadow-lg shadow-slate-950/12 grid grid-cols-5 items-center justify-items-center h-16 px-1.5 py-1"
      >
        {/* ۱. خانه (اولین گزینه از سمت راست) */}
        <button
          type="button"
          onClick={() => onSelectMenu('home')}
          aria-current={activeMenu === 'home' ? 'page' : undefined}
          className={`w-12 h-12 rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'home'
              ? 'bg-indigo-600 text-white font-extrabold shadow-md shadow-indigo-600/25'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold'
          }`}
        >
          <Home className="w-[18px] h-[18px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">خانه</span>
        </button>

        {/* ۲. عملکرد */}
        <button
          type="button"
          onClick={() => onSelectMenu('dashboard')}
          aria-current={activeMenu === 'dashboard' ? 'page' : undefined}
          className={`w-12 h-12 rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'dashboard'
              ? 'bg-indigo-600 text-white font-extrabold shadow-md shadow-indigo-600/25'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold'
          }`}
        >
          <LayoutDashboard className="w-[18px] h-[18px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">عملکرد</span>
        </button>

        {/* ۳. برنامه‌ریزی (دکمه مرکزی دایره‌ای برجسته و کمی بالاتر از نوار پایین) */}
        <div className="relative flex items-center justify-center -mt-6">
          <button
            type="button"
            onClick={() => onSelectMenu('planner')}
            aria-current={activeMenu === 'planner' ? 'page' : undefined}
            className={`w-[60px] h-[60px] rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer ring-4 ring-slate-50 dark:ring-slate-950 shadow-lg active:scale-95 ${
              activeMenu === 'planner'
                ? 'bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 text-white font-black shadow-indigo-600/35 scale-[1.03]'
                : 'bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-extrabold border border-indigo-200 dark:border-indigo-700/80 shadow-slate-900/10 hover:scale-[1.03]'
            }`}
          >
            <CalendarCheck2 className="w-5 h-5 shrink-0" />
            <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">برنامه‌ریزی</span>
          </button>
        </div>

        {/* ۴. دروس */}
        <button
          type="button"
          onClick={() => onSelectMenu('reports')}
          aria-current={activeMenu === 'reports' ? 'page' : undefined}
          className={`w-12 h-12 rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            activeMenu === 'reports'
              ? 'bg-indigo-600 text-white font-extrabold shadow-md shadow-indigo-600/25'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold'
          }`}
        >
          <BarChart3 className="w-[18px] h-[18px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">دروس</span>
        </button>

        {/* ۵. سایر (چپ‌ترین گزینه نوار پایین) */}
        <button
          type="button"
          onClick={onToggleMorePopover}
          aria-expanded={isMorePopoverOpen}
          aria-haspopup="menu"
          className={`w-12 h-12 rounded-full flex flex-col items-center justify-center transition-all duration-150 cursor-pointer active:scale-95 ${
            moreActive || isMorePopoverOpen
              ? 'bg-indigo-600 text-white font-extrabold shadow-md shadow-indigo-600/25'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-bold'
          }`}
        >
          <MoreHorizontal className="w-[18px] h-[18px] shrink-0" />
          <span className="text-[9.5px] mt-0.5 whitespace-nowrap leading-tight">سایر</span>
        </button>
      </nav>
    </div>
  );
};
