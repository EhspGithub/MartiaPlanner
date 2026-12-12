import React from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { DESKTOP_SIDEBAR_ITEMS, type ActiveMenu } from '../config/navigation.ts';
import { APP_VERSION } from '../version.ts';
import { toPersianDigits } from '../utils/jalali.ts';

interface DesktopSidebarProps {
  activeMenu: ActiveMenu;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectMenu: (menu: ActiveMenu) => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = React.memo(({
  activeMenu,
  collapsed,
  onToggleCollapse,
  onSelectMenu,
}) => {
  return (
    <aside
      aria-label="منوی اصلی دسکتاپ"
      className={`mp-sidebar-float hidden md:flex flex-col shrink-0 sticky top-[76px] my-3 h-[calc(100vh-5.5rem)] rounded-[24px] transition-[width] duration-150 ease-out z-20 ${
        collapsed ? 'w-[72px]' : 'w-[214px] lg:w-[228px]'
      }`}
    >
      {/* Top Collapse Toggle Row */}
      <div
        className={`flex items-center px-3 pt-3 pb-1.5 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <span className="text-[11px] font-extrabold text-[#746C9B] dark:text-slate-400 px-2 whitespace-nowrap">
            منوی بخش‌ها
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          title={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-[#6D6594] dark:text-slate-400 hover:text-[#EA580C] dark:hover:text-orange-400 hover:bg-[#F5F2FF] dark:hover:bg-white/5 transition-colors duration-150 cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-violet-600"
        >
          {collapsed ? (
            <PanelRightOpen className="w-[17px] h-[17px]" />
          ) : (
            <PanelRightClose className="w-[17px] h-[17px]" />
          )}
        </button>
      </div>

      {/* Main Navigation List (خانه + exact 7 primary options) */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-1 space-y-1">
        {DESKTOP_SIDEBAR_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeMenu === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectMenu(item.id)}
              aria-current={isActive ? 'page' : undefined}
              title={collapsed ? item.label : undefined}
              className={`group w-full flex items-center rounded-full transition-colors duration-150 cursor-pointer min-h-[42px] focus-visible:outline-2 focus-visible:outline-violet-600 ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3.5 py-2 text-right'
              } ${
                isActive
                  ? 'mp-sidebar-active font-extrabold'
                  : 'text-[#241E52] dark:text-slate-200 hover:bg-[#F5F2FF] dark:hover:bg-white/5 font-bold'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center shrink-0 w-7 h-7 rounded-full transition-colors duration-150 ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'text-[#4E4677] dark:text-slate-300 group-hover:text-[#EA580C] dark:group-hover:text-orange-400'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0 stroke-[2]" />
              </span>

              {!collapsed && (
                <span className="text-[13.5px] leading-snug whitespace-nowrap truncate">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Subtle Dynamic Version Footer (Moved out of Main Header) */}
      <div className="px-3 py-2.5 border-t border-[#ECE7FF] dark:border-white/10 text-center">
        <span
          className="text-[11px] font-bold text-[#746C9B] dark:text-slate-400 tabular-nums whitespace-nowrap select-none"
          title={`مارتیا پلنر — نسخه ${toPersianDigits(APP_VERSION)}`}
        >
          {collapsed
            ? `v${toPersianDigits(APP_VERSION)}`
            : `نسخه ${toPersianDigits(APP_VERSION)}`}
        </span>
      </div>
    </aside>
  );
});
