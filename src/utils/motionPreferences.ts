import { safeGetItem, safeSetItem } from './safeStorage.ts';

export const MICRO_CELEBRATION_STORAGE_KEY = 'martia_micro_celebrations_enabled_v1';
export const MICRO_CELEBRATION_EVENT_NAME = 'martia:micro-celebrations-changed';
export const DAILY_GOAL_CELEBRATED_PREFIX = 'martia_daily_goal_celebrated_';

/**
 * Returns whether micro-celebration animations (card confetti & spring daily goal gift)
 * are enabled. Defaults to true unless the user explicitly enabled Minimal/Reduced Motion mode
 * in Settings or the OS reports prefers-reduced-motion without an explicit user override.
 */
export function getMicroCelebrationsEnabled(): boolean {
  const stored = safeGetItem(MICRO_CELEBRATION_STORAGE_KEY);
  if (stored === '0' || stored === 'false') return false;
  if (stored === '1' || stored === 'true') return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return false;
    }
  }
  return true;
}

export function setMicroCelebrationsEnabled(enabled: boolean): void {
  safeSetItem(MICRO_CELEBRATION_STORAGE_KEY, enabled ? '1' : '0');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(MICRO_CELEBRATION_EVENT_NAME, { detail: { enabled } })
    );
  }
}

export function hasCelebratedDailyGoalForDate(dateIso: string): boolean {
  return safeGetItem(`${DAILY_GOAL_CELEBRATED_PREFIX}${dateIso}`) === '1';
}

export function markDailyGoalCelebratedForDate(dateIso: string): void {
  safeSetItem(`${DAILY_GOAL_CELEBRATED_PREFIX}${dateIso}`, '1');
}
