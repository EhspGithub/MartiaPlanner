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
      className={`mp-sidebar-float hidden md:flex flex-col shrink-0 sticky top-[82px] my-3.5 h-[calc(100vh-6rem)] rounded-[28px] transition-[width] duration-200 ease-out z-20 ${
        collapsed ? 'w-[74px]' : 'w-[216px] lg:w-[232px]'
      }`}
    >
      {/* Top Collapse Toggle Row */}
      <div
        className={`flex items-center px-3 pt-3.5 pb-1.5 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        {!collapsed && (
          <span className="text-[11px] font-extrabold text-[#7C74A4] dark:text-slate-400 px-2 whitespace-nowrap">
            منوی بخش‌ها
          </span>
        )}
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          title={collapsed ? 'باز کردن منوی کناری' : 'جمع کردن منوی کناری'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-[#6D6594] dark:text-slate-400 hover:text-[#6D28D9] dark:hover:text-violet-300 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/60 transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-violet-600"
        >
          {collapsed ? (
            <PanelRightOpen className="w-[17px] h-[17px]" />
          ) : (
            <PanelRightClose className="w-[17px] h-[17px]" />
          )}
        </button>
      </div>

      {/* Main Navigation List (Exact 8 items with pill-shaped glossy purple active state) */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-1.5 space-y-1">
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
              className={`group w-full flex items-center rounded-full transition-all duration-150 cursor-pointer min-h-[44px] focus-visible:outline-2 focus-visible:outline-violet-600 ${
                collapsed ? 'justify-center px-0' : 'gap-3 px-3.5 py-2 text-right'
              } ${
                isActive
                  ? 'mp-sidebar-active font-extrabold'
                  : 'text-[#241E52] dark:text-slate-200 hover:bg-[#F3EEFF] dark:hover:bg-violet-950/50 hover:text-[#5B21B6] dark:hover:text-white font-bold'
              }`}
            >
              <span
                className={`inline-flex items-center justify-center shrink-0 w-7 h-7 rounded-full transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white'
                    : 'text-[#312B64] dark:text-slate-300 group-hover:text-[#6D28D9] dark:group-hover:text-violet-300'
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
    </aside>
  );
};
