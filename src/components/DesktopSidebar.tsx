import React from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import {
  DESKTOP_SIDEBAR_ITEMS,
  type ActiveMenu,
  type CoreSectionMenu,
} from '../config/navigation.ts';

interface DesktopSidebarProps {
  activeMenu: ActiveMenu;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectMenu: (menu: CoreSectionMenu) => void;
}

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeMenu,
  collapsed,
  onToggleCollapse,
  onSelectMenu,
}) => {
  return (
    <aside
      aria-label="منوی اصلی دسکتاپ"
      className={`hidden md:flex flex-col shrink-0 sticky top-14 h-[calc(100vh-3.5rem)] bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border-l border-slate-200/90 dark:border-slate-800/90 transition-[width] duration-200 ease-out z-20 ${
        collapsed ? 'w-[68px]' : 'w-[224px] lg:w-[232px]'
      }`}
    >
      {/* Top Collapse Toggle Row */}
      <div
        className={`flex items-center px-3 pt-3 pb-2 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <span className="text-[11px] font-bold text-slate-400 dark:text-slate-500 px-1.5 whitespace-nowrap">
            منوی بخش‌ها
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          title={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-500 dark:text-slate-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-600"
        >
          {collapsed ? (
            <PanelRightOpen className="w-[18px] h-[18px]" />
          ) : (
            <PanelRightClose className="w-[18px] h-[18px]" />
          )}
        </button>
      </div>

      {/* Main Navigation List (Exact 7 items in requested order) */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1">
        {DESKTOP_SIDEBAR_ITEMS.map((item, index) => {
          const Icon = item.icon;
          const isActive = activeMenu === item.id;
          // Subtle visual separator between core study tools (items 1-4) and management/account (items 5-7)
          const showDividerAbove = index === 4;

          return (
            <React.Fragment key={item.id}>
              {showDividerAbove && (
                <div
                  className="my-2.5 mx-1.5 border-t border-slate-200/80 dark:border-slate-800"
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                onClick={() => onSelectMenu(item.id)}
                aria-current={isActive ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`group w-full flex items-center rounded-xl transition-all duration-150 cursor-pointer min-h-[42px] focus-visible:outline-2 focus-visible:outline-indigo-600 ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3 py-2.5 text-right'
                } ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 font-extrabold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 hover:text-slate-950 dark:hover:text-white font-semibold'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-lg transition-colors ${
                    isActive
                      ? 'bg-white/18 text-white'
                      : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 group-hover:bg-white dark:group-hover:bg-slate-700/80 group-hover:text-indigo-600 dark:group-hover:text-indigo-300'
                  }`}
                >
                  <Icon className="w-[18px] h-[18px] shrink-0" />
                </span>

                {!collapsed && (
                  <span className="text-[13.5px] leading-snug whitespace-nowrap truncate">
                    {item.label}
                  </span>
                )}
              </button>
            </React.Fragment>
          );
        })}
      </nav>
    </aside>
  );
};
