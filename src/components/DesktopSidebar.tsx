import React from 'react';
import { PanelRightClose, PanelRightOpen } from 'lucide-react';
import { DESKTOP_SIDEBAR_ITEMS, type ActiveMenu } from '../config/navigation.ts';

interface DesktopSidebarProps {
  activeMenu: ActiveMenu;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSelectMenu: (menu: ActiveMenu) => void;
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
      className={`hidden md:flex flex-col shrink-0 sticky top-16 h-[calc(100vh-4rem)] bg-white/94 dark:bg-[#131029]/96 backdrop-blur-xl border-l border-[#EAE6FE] dark:border-[#26214A] shadow-[-8px_0_30px_-14px_rgba(91,33,182,0.08)] transition-[width] duration-200 ease-out z-20 ${
        collapsed ? 'w-[76px]' : 'w-[236px] lg:w-[248px]'
      }`}
    >
      {/* Top Collapse Toggle Row */}
      <div
        className={`flex items-center px-3.5 pt-4 pb-2 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <span className="text-[11px] font-extrabold text-[#7C779E] dark:text-slate-400 px-1.5 whitespace-nowrap">
            منوی بخش‌ها
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          title={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-[#6D6892] dark:text-slate-400 hover:text-[#6D28D9] dark:hover:text-violet-300 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/60 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-violet-600"
        >
          {collapsed ? (
            <PanelRightOpen className="w-[18px] h-[18px]" />
          ) : (
            <PanelRightClose className="w-[18px] h-[18px]" />
          )}
        </button>
      </div>

      {/* Main Navigation List (Exact 8 items matching reference images) */}
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1.5">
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
              className={`group w-full flex items-center rounded-2xl transition-all duration-150 cursor-pointer min-h-[46px] focus-visible:outline-2 focus-visible:outline-violet-600 ${
                collapsed ? 'justify-center px-0' : 'gap-3.5 px-3.5 py-2.5 text-right'
              } ${
                isActive
                  ? 'mp-sidebar-active font-extrabold'
                  : 'text-[#282454] dark:text-slate-200 hover:bg-[#F3F0FF] dark:hover:bg-violet-950/50 hover:text-[#5B21B6] dark:hover:text-white font-bold'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center shrink-0 w-8 h-8 rounded-xl transition-colors ${
                  isActive
                    ? 'bg-white/18 text-white'
                    : 'text-[#312B64] dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-violet-300'
                }`}
              >
                <Icon className="w-[19px] h-[19px] shrink-0 stroke-[2]" />
              </span>

              {!collapsed && (
                <span className="text-[14px] leading-snug whitespace-nowrap truncate">
                  {item.label}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </aside>
  );
};
