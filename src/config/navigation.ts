import type { LucideIcon } from 'lucide-react';
import {
  Home,
  LayoutDashboard,
  BarChart3,
  CalendarCheck2,
  HelpCircle,
  BookPlus,
  Settings,
  UserCircle2,
} from 'lucide-react';

export type ActiveMenu =
  | 'home'
  | 'dashboard'
  | 'reports'
  | 'planner'
  | 'guide'
  | 'subjects'
  | 'settings'
  | 'profile';

export type CoreSectionMenu = Exclude<ActiveMenu, 'home'>;

export interface NavItemConfig {
  id: CoreSectionMenu;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** Soft distinct palette tokens for circular icons on Home Hub & subtle accents */
  circleBgClass: string;
  iconColorClass: string;
  ringClass: string;
}

export const NAV_ITEMS_BY_ID: Record<CoreSectionMenu, NavItemConfig> = {
  dashboard: {
    id: 'dashboard',
    label: 'عملکرد',
    shortLabel: 'عملکرد',
    description: 'نمای کلی پیشرفت و آمار مطالعه',
    icon: LayoutDashboard,
    circleBgClass: 'bg-emerald-100/90 dark:bg-emerald-950/75',
    iconColorClass: 'text-emerald-700 dark:text-emerald-300',
    ringClass: 'ring-emerald-200/80 dark:ring-emerald-800/70',
  },
  reports: {
    id: 'reports',
    label: 'دروس',
    shortLabel: 'دروس',
    description: 'تحلیل و گزارش عملکرد هر درس',
    icon: BarChart3,
    circleBgClass: 'bg-sky-100/90 dark:bg-sky-950/75',
    iconColorClass: 'text-sky-700 dark:text-sky-300',
    ringClass: 'ring-sky-200/80 dark:ring-sky-800/70',
  },
  planner: {
    id: 'planner',
    label: 'برنامه‌ریزی',
    shortLabel: 'برنامه‌ریزی',
    description: 'ثبت و مدیریت برنامه مطالعاتی روزانه',
    icon: CalendarCheck2,
    circleBgClass: 'bg-indigo-100/95 dark:bg-indigo-950/80',
    iconColorClass: 'text-indigo-700 dark:text-indigo-300',
    ringClass: 'ring-indigo-200/90 dark:ring-indigo-800/80',
  },
  guide: {
    id: 'guide',
    label: 'راهنما',
    shortLabel: 'راهنما',
    description: 'تعاریف شاخص‌ها و راهنمای استفاده',
    icon: HelpCircle,
    circleBgClass: 'bg-amber-100/90 dark:bg-amber-950/75',
    iconColorClass: 'text-amber-700 dark:text-amber-300',
    ringClass: 'ring-amber-200/80 dark:ring-amber-800/70',
  },
  subjects: {
    id: 'subjects',
    label: 'ایجاد درس',
    shortLabel: 'ایجاد درس',
    description: 'افزودن و مدیریت لیست درس‌ها',
    icon: BookPlus,
    circleBgClass: 'bg-rose-100/90 dark:bg-rose-950/75',
    iconColorClass: 'text-rose-700 dark:text-rose-300',
    ringClass: 'ring-rose-200/80 dark:ring-rose-800/70',
  },
  settings: {
    id: 'settings',
    label: 'تنظیمات',
    shortLabel: 'تنظیمات',
    description: 'همگام‌سازی ابری، پشتیبان‌گیری و ضرایب',
    icon: Settings,
    circleBgClass: 'bg-cyan-100/90 dark:bg-cyan-950/75',
    iconColorClass: 'text-cyan-700 dark:text-cyan-300',
    ringClass: 'ring-cyan-200/80 dark:ring-cyan-800/70',
  },
  profile: {
    id: 'profile',
    label: 'پروفایل کاربری',
    shortLabel: 'پروفایل کاربری',
    description: 'اطلاعات دانش‌آموز، پایه تحصیلی و آواتار',
    icon: UserCircle2,
    circleBgClass: 'bg-violet-100/90 dark:bg-violet-950/75',
    iconColorClass: 'text-violet-700 dark:text-violet-300',
    ringClass: 'ring-violet-200/80 dark:ring-violet-800/70',
  },
};

/**
 * Exact Desktop & Laptop Right Sidebar Order:
 * ۱. عملکرد | ۲. دروس | ۳. برنامه‌ریزی | ۴. راهنما | ۵. ایجاد درس | ۶. تنظیمات | ۷. پروفایل کاربری
 */
export const DESKTOP_SIDEBAR_ITEMS: NavItemConfig[] = [
  NAV_ITEMS_BY_ID.dashboard,
  NAV_ITEMS_BY_ID.reports,
  NAV_ITEMS_BY_ID.planner,
  NAV_ITEMS_BY_ID.guide,
  NAV_ITEMS_BY_ID.subjects,
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.profile,
];

/**
 * Exact Mobile "سایر" Submenu Order (4 items):
 * ۱. راهنما | ۲. پروفایل کاربری | ۳. تنظیمات | ۴. ایجاد درس
 */
export const MOBILE_MORE_ITEMS: NavItemConfig[] = [
  NAV_ITEMS_BY_ID.guide,
  NAV_ITEMS_BY_ID.profile,
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.subjects,
];

/**
 * Exact Mobile Home Hub Grid Order (7 items in 3-column grid):
 * ۱. عملکرد | ۲. دروس | ۳. برنامه‌ریزی | ۴. راهنما | ۵. پروفایل کاربری | ۶. تنظیمات | ۷. ایجاد درس
 */
export const HOME_HUB_ITEMS: NavItemConfig[] = [
  NAV_ITEMS_BY_ID.dashboard,
  NAV_ITEMS_BY_ID.reports,
  NAV_ITEMS_BY_ID.planner,
  NAV_ITEMS_BY_ID.guide,
  NAV_ITEMS_BY_ID.profile,
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.subjects,
];

export const HOME_NAV_META = {
  id: 'home' as const,
  label: 'خانه',
  icon: Home,
};

export function getActiveMenuTitle(activeMenu: ActiveMenu): string {
  if (activeMenu === 'home') return HOME_NAV_META.label;
  return NAV_ITEMS_BY_ID[activeMenu].label;
}

export function isMobileMoreSection(activeMenu: ActiveMenu): boolean {
  return (
    activeMenu === 'guide' ||
    activeMenu === 'profile' ||
    activeMenu === 'settings' ||
    activeMenu === 'subjects'
  );
}
