/**
 * MartiaPlanner — Centralized Type-Safe 3D Icon Registry (40 WebP Assets)
 * Static ES imports guarantee Vite offline bundling (PWA Workbox + Tauri + Android APK)
 * and automatic base64 data-URI inlining in Single-File HTML builds.
 */
import bookmarkIcon from '../assets/icons/3d/icons/bookmark.webp';
import booksIcon from '../assets/icons/3d/icons/books.webp';
import calendarIcon from '../assets/icons/3d/icons/calendar.webp';
import chestIcon from '../assets/icons/3d/icons/chest.webp';
import clockIcon from '../assets/icons/3d/icons/clock.webp';
import cloudSyncIcon from '../assets/icons/3d/icons/cloud-sync.webp';
import coinIcon from '../assets/icons/3d/icons/coin.webp';
import completedIcon from '../assets/icons/3d/icons/completed.webp';
import copperShieldIcon from '../assets/icons/3d/icons/copper-shield.webp';
import crownIcon from '../assets/icons/3d/icons/crown.webp';
import focusIcon from '../assets/icons/3d/icons/focus.webp';
import gamingIcon from '../assets/icons/3d/icons/gaming.webp';
import giftIcon from '../assets/icons/3d/icons/gift.webp';
import goalIcon from '../assets/icons/3d/icons/goal.webp';
import graduationIcon from '../assets/icons/3d/icons/graduation.webp';
import growthIcon from '../assets/icons/3d/icons/growth.webp';
import hourglassIcon from '../assets/icons/3d/icons/hourglass.webp';
import hydrationIcon from '../assets/icons/3d/icons/hydration.webp';
import insightIcon from '../assets/icons/3d/icons/insight.webp';
import learningIcon from '../assets/icons/3d/icons/learning.webp';
import medalIcon from '../assets/icons/3d/icons/medal.webp';
import musicIcon from '../assets/icons/3d/icons/music.webp';
import notesIcon from '../assets/icons/3d/icons/notes.webp';
import practiceIcon from '../assets/icons/3d/icons/practice.webp';
import priorityIcon from '../assets/icons/3d/icons/priority.webp';
import puzzleIcon from '../assets/icons/3d/icons/puzzle.webp';
import reminderIcon from '../assets/icons/3d/icons/reminder.webp';
import researchIcon from '../assets/icons/3d/icons/research.webp';
import reviewIcon from '../assets/icons/3d/icons/review.webp';
import scheduleIcon from '../assets/icons/3d/icons/schedule.webp';
import sleepIcon from '../assets/icons/3d/icons/sleep.webp';
import sportIcon from '../assets/icons/3d/icons/sport.webp';
import statsIcon from '../assets/icons/3d/icons/stats.webp';
import stopwatchIcon from '../assets/icons/3d/icons/stopwatch.webp';
import streakIcon from '../assets/icons/3d/icons/streak.webp';
import studyIcon from '../assets/icons/3d/icons/study.webp';
import timeShareIcon from '../assets/icons/3d/icons/time-share.webp';
import trophyIcon from '../assets/icons/3d/icons/trophy.webp';
import wingedShieldIcon from '../assets/icons/3d/icons/winged-shield.webp';
import xpIcon from '../assets/icons/3d/icons/xp.webp';
import type { CoreSectionMenu } from './navigation.ts';

export type MartiaIcon3DId =
  | 'study'
  | 'books'
  | 'learning'
  | 'practice'
  | 'notes'
  | 'review'
  | 'puzzle'
  | 'bookmark'
  | 'graduation'
  | 'research'
  | 'goal'
  | 'calendar'
  | 'stopwatch'
  | 'reminder'
  | 'clock'
  | 'hourglass'
  | 'schedule'
  | 'completed'
  | 'priority'
  | 'focus'
  | 'trophy'
  | 'xp'
  | 'coin'
  | 'copper-shield'
  | 'winged-shield'
  | 'medal'
  | 'chest'
  | 'streak'
  | 'crown'
  | 'gift'
  | 'time-share'
  | 'stats'
  | 'growth'
  | 'insight'
  | 'gaming'
  | 'music'
  | 'sleep'
  | 'hydration'
  | 'sport'
  | 'cloud-sync';

export interface MartiaIcon3DEntry {
  id: MartiaIcon3DId;
  fa: string;
  src: string;
}

export const MARTIA_ICONS_3D_REGISTRY: Record<MartiaIcon3DId, MartiaIcon3DEntry> = {
  study: { id: 'study', fa: 'مطالعه', src: studyIcon },
  books: { id: 'books', fa: 'دروس', src: booksIcon },
  learning: { id: 'learning', fa: 'کیفیت یادگیری', src: learningIcon },
  practice: { id: 'practice', fa: 'تمرین و تست', src: practiceIcon },
  notes: { id: 'notes', fa: 'یادداشت', src: notesIcon },
  review: { id: 'review', fa: 'مرور', src: reviewIcon },
  puzzle: { id: 'puzzle', fa: 'حل مسئله', src: puzzleIcon },
  bookmark: { id: 'bookmark', fa: 'نشانک', src: bookmarkIcon },
  graduation: { id: 'graduation', fa: 'موفقیت تحصیلی', src: graduationIcon },
  research: { id: 'research', fa: 'بررسی جزئیات', src: researchIcon },
  goal: { id: 'goal', fa: 'هدف', src: goalIcon },
  calendar: { id: 'calendar', fa: 'تقویم', src: calendarIcon },
  stopwatch: { id: 'stopwatch', fa: 'زمان‌سنج', src: stopwatchIcon },
  reminder: { id: 'reminder', fa: 'یادآور', src: reminderIcon },
  clock: { id: 'clock', fa: 'زمان', src: clockIcon },
  hourglass: { id: 'hourglass', fa: 'زمان باقی‌مانده', src: hourglassIcon },
  schedule: { id: 'schedule', fa: 'برنامه روزانه', src: scheduleIcon },
  completed: { id: 'completed', fa: 'تکمیل فعالیت', src: completedIcon },
  priority: { id: 'priority', fa: 'اولویت', src: priorityIcon },
  focus: { id: 'focus', fa: 'تمرکز', src: focusIcon },
  trophy: { id: 'trophy', fa: 'عملکرد', src: trophyIcon },
  xp: { id: 'xp', fa: 'امتیاز تجربه', src: xpIcon },
  coin: { id: 'coin', fa: 'سکه', src: coinIcon },
  'copper-shield': { id: 'copper-shield', fa: 'نشان مسی', src: copperShieldIcon },
  'winged-shield': { id: 'winged-shield', fa: 'نشان بالدار', src: wingedShieldIcon },
  medal: { id: 'medal', fa: 'مدال', src: medalIcon },
  chest: { id: 'chest', fa: 'صندوق پاداش', src: chestIcon },
  streak: { id: 'streak', fa: 'استمرار', src: streakIcon },
  crown: { id: 'crown', fa: 'صدرنشین', src: crownIcon },
  gift: { id: 'gift', fa: 'هدیه', src: giftIcon },
  'time-share': { id: 'time-share', fa: 'سهم مطالعه', src: timeShareIcon },
  stats: { id: 'stats', fa: 'آمار', src: statsIcon },
  growth: { id: 'growth', fa: 'پیشرفت', src: growthIcon },
  insight: { id: 'insight', fa: 'بینش هوشمند', src: insightIcon },
  gaming: { id: 'gaming', fa: 'بازی', src: gamingIcon },
  music: { id: 'music', fa: 'موسیقی', src: musicIcon },
  sleep: { id: 'sleep', fa: 'خواب', src: sleepIcon },
  hydration: { id: 'hydration', fa: 'نوشیدن آب', src: hydrationIcon },
  sport: { id: 'sport', fa: 'ورزش', src: sportIcon },
  'cloud-sync': { id: 'cloud-sync', fa: 'همگام‌سازی ابری', src: cloudSyncIcon },
};

export const MARTIA_ICON_3D_IDS = Object.keys(MARTIA_ICONS_3D_REGISTRY) as MartiaIcon3DId[];

export type PastelCardTone =
  | 'mint'
  | 'cream'
  | 'sky'
  | 'lavender'
  | 'lilac'
  | 'rose'
  | 'peach'
  | 'aqua'
  | 'surface';

export interface HomeSectionVisualSpec {
  icon3d: MartiaIcon3DId;
  pastel: PastelCardTone;
  shortSubtitle: string;
}

/**
 * Exact Home Hub & Global Menu Visual Mapping aligned with approved Laptop & Mobile references
 */
export const SECTION_VISUAL_MAP: Record<CoreSectionMenu, HomeSectionVisualSpec> = {
  smart: {icon3d:'stats',pastel:'sky',shortSubtitle:'گفت‌وگو دربارهٔ مطالعه'},
  dashboard: {
    icon3d: 'stats',
    pastel: 'mint',
    shortSubtitle: 'روند پیشرفت و امتیازها',
  },
  reports: {
    icon3d: 'trophy',
    pastel: 'cream',
    shortSubtitle: 'رتبه و سطح هر درس',
  },
  planner: {
    icon3d: 'calendar',
    pastel: 'sky',
    shortSubtitle: 'برنامه امروز و این هفته',
  },
  'other-activities': {
    icon3d: 'gaming',
    pastel: 'lavender',
    shortSubtitle: 'زمان بازی و استراحت',
  },
  settings: {
    icon3d: 'puzzle',
    pastel: 'lilac',
    shortSubtitle: 'ظاهر و تنظیمات برنامه',
  },
  subjects: {
    icon3d: 'notes',
    pastel: 'rose',
    shortSubtitle: 'افزودن کتاب و فصل‌ها',
  },
  profile: {
    icon3d: 'graduation',
    pastel: 'sky',
    shortSubtitle: 'مشخصات و هدف تحصیلی',
  },
  guide: {
    icon3d: 'insight',
    pastel: 'cream',
    shortSubtitle: 'راهنمای کار با مارتیا',
  },
};
