import type { LucideIcon } from 'lucide-react';
import {
  Home,
  BarChart3,
  BookOpen,
  CalendarCheck2,
  HelpCircle,
  BookPlus,
  Settings,
  User,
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

export interface NavItemConfig<T extends ActiveMenu = CoreSectionMenu> {
  id: T;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
  /** Soft unified lavender palette tokens for Home Hub icon tiles & subtle accents */
  circleBgClass: string;
  iconColorClass: string;
  ringClass: string;
}

export const HOME_NAV_ITEM: NavItemConfig<'home'> = {
  id: 'home',
  label: 'خانه',
  shortLabel: 'خانه',
  description: 'صفحه اصلی و دسترسی سریع به تمام بخش‌ها',
  icon: Home,
  circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
  iconColorClass: 'text-[#6D28D9] dark:text-violet-300',
  ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
};

export const NAV_ITEMS_BY_ID: Record<CoreSectionMenu, NavItemConfig<CoreSectionMenu>> = {
  dashboard: {
    id: 'dashboard',
    label: 'عملکرد',
    shortLabel: 'عملکرد',
    description: 'مشاهده پیشرفت، تست‌ها و تحلیل عملکرد',
    icon: BarChart3,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  reports: {
    id: 'reports',
    label: 'دروس',
    shortLabel: 'دروس',
    description: 'مدیریت و مشاهده دروس',
    icon: BookOpen,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  planner: {
    id: 'planner',
    label: 'برنامه‌ریزی',
    shortLabel: 'برنامه‌ریزی',
    description: 'تعیین برنامه مطالعه و مدیریت زمان',
    icon: CalendarCheck2,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  guide: {
    id: 'guide',
    label: 'راهنما',
    shortLabel: 'راهنما',
    description: 'راهنمای استفاده و آموزش‌ها',
    icon: HelpCircle,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  profile: {
    id: 'profile',
    label: 'پروفایل کاربری',
    shortLabel: 'پروفایل کاربری',
    description: 'مشاهده و ویرایش اطلاعات کاربری',
    icon: User,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  settings: {
    id: 'settings',
    label: 'تنظیمات',
    shortLabel: 'تنظیمات',
    description: 'شخصی‌سازی برنامه و تنظیمات اپلیکیشن',
    icon: Settings,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
  subjects: {
    id: 'subjects',
    label: 'ایجاد درس',
    shortLabel: 'ایجاد درس',
    description: 'افزودن درس جدید به برنامه',
    icon: BookPlus,
    circleBgClass: 'bg-[#EDE9FE] dark:bg-violet-950/75',
    iconColorClass: 'text-[#5B21B6] dark:text-violet-300',
    ringClass: 'ring-violet-200/70 dark:ring-violet-800/60',
  },
};

/**
 * Exact Desktop & Laptop Right Sidebar Order (خانه + exact 7 primary options):
 * ۰. خانه | ۱. عملکرد | ۲. دروس | ۳. برنامه‌ریزی | ۴. تنظیمات | ۵. ایجاد درس | ۶. پروفایل کاربری | ۷. راهنما
 */
export const DESKTOP_SIDEBAR_ITEMS: NavItemConfig<ActiveMenu>[] = [
  HOME_NAV_ITEM,
  NAV_ITEMS_BY_ID.dashboard,
  NAV_ITEMS_BY_ID.reports,
  NAV_ITEMS_BY_ID.planner,
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.subjects,
  NAV_ITEMS_BY_ID.profile,
  NAV_ITEMS_BY_ID.guide,
];

/**
 * Exact Mobile "سایر" Submenu Order (4 secondary items matching 4..7):
 * ۱. تنظیمات | ۲. ایجاد درس | ۳. پروفایل کاربری | ۴. راهنما
 */
export const MOBILE_MORE_ITEMS: NavItemConfig<CoreSectionMenu>[] = [
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.subjects,
  NAV_ITEMS_BY_ID.profile,
  NAV_ITEMS_BY_ID.guide,
];

/**
 * Exact Home Hub Grid Order (7 cards matching Desktop Sidebar & Mobile Home):
 * Row 1 (Desktop 4 cols): ۱. عملکرد | ۲. دروس | ۳. برنامه‌ریزی | ۴. تنظیمات
 * Row 2 (Desktop 3 cols, same width): ۵. ایجاد درس | ۶. پروفایل کاربری | ۷. راهنما
 */
export const HOME_HUB_ITEMS: NavItemConfig<CoreSectionMenu>[] = [
  NAV_ITEMS_BY_ID.dashboard,
  NAV_ITEMS_BY_ID.reports,
  NAV_ITEMS_BY_ID.planner,
  NAV_ITEMS_BY_ID.settings,
  NAV_ITEMS_BY_ID.subjects,
  NAV_ITEMS_BY_ID.profile,
  NAV_ITEMS_BY_ID.guide,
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
