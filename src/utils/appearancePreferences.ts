import { safeGetItem, safeSetItem, safeRemoveItem } from './safeStorage.ts';

export const APPEARANCE_PREFS_STORAGE_KEY = 'martia_appearance_prefs_v1';
export const APPEARANCE_CHANGED_EVENT = 'martia:appearance-changed';

export type ThemePresetId =
  | 'default'
  | 'indigo-classic'
  | 'ocean-blue'
  | 'calm-mint'
  | 'midnight-navy';

export interface ThemePresetDefinition {
  id: ThemePresetId;
  name: string;
  modeLabel: string;
  isDarkPreset: boolean;
  /** Exact reference swatches (bg, soft, primary, accent, muted, ink) */
  colors: {
    bg: string;
    soft: string;
    primary: string;
    accent: string;
    muted: string;
    ink: string;
    card: string;
    headerPreview: string;
  };
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'default',
    name: 'پیش‌فرض',
    modeLabel: 'روشن',
    isDarkPreset: false,
    colors: {
      bg: '#ECE8FF',
      soft: '#F5F2FF',
      primary: '#7C3AED',
      accent: '#EA580C',
      muted: '#4E4677',
      ink: '#1E1846',
      card: '#FFFFFF',
      headerPreview: 'linear-gradient(118deg, #C2410C 0%, #EA580C 52%, #F97316 100%)',
    },
  },
  {
    id: 'indigo-classic',
    name: 'نیلی کلاسیک',
    modeLabel: 'روشن',
    isDarkPreset: false,
    colors: {
      bg: '#F6F7FF',
      soft: '#E4E6FF',
      primary: '#3730A3',
      accent: '#F59E0B',
      muted: '#5B5A7E',
      ink: '#1E1B4B',
      card: '#FFFFFF',
      headerPreview: 'linear-gradient(118deg, #312E81 0%, #3730A3 55%, #4F46E5 100%)',
    },
  },
  {
    id: 'ocean-blue',
    name: 'آبی اقیانوسی',
    modeLabel: 'روشن، هماهنگ با لوگو',
    isDarkPreset: false,
    colors: {
      bg: '#F1F7FF',
      soft: '#DBE9FF',
      primary: '#1D4ED8',
      accent: '#FBBF24',
      muted: '#475A7A',
      ink: '#0F1B3D',
      card: '#FFFFFF',
      headerPreview: 'linear-gradient(118deg, #1E40AF 0%, #1D4ED8 55%, #2563EB 100%)',
    },
  },
  {
    id: 'calm-mint',
    name: 'نعنایی آرام',
    modeLabel: 'روشن',
    isDarkPreset: false,
    colors: {
      bg: '#F1F9F7',
      soft: '#D6F1EC',
      primary: '#0F766E',
      accent: '#F97316',
      muted: '#4B6561',
      ink: '#10302D',
      card: '#FFFFFF',
      headerPreview: 'linear-gradient(118deg, #115E59 0%, #0F766E 55%, #0D9488 100%)',
    },
  },
  {
    id: 'midnight-navy',
    name: 'شب سرمه‌ای',
    modeLabel: 'تیره',
    isDarkPreset: true,
    colors: {
      bg: '#0B1230',
      soft: '#232F6B',
      primary: '#7C9CFF',
      accent: '#FBBF24',
      muted: '#A3ACD6',
      ink: '#EEF1FF',
      card: '#131C42',
      headerPreview: 'linear-gradient(118deg, #172356 0%, #232F6B 55%, #2F3F8C 100%)',
    },
  },
];

const VALID_THEME_PRESET_IDS = new Set<ThemePresetId>(THEME_PRESETS.map((t) => t.id));

export function isValidThemePresetId(val: unknown): val is ThemePresetId {
  return typeof val === 'string' && VALID_THEME_PRESET_IDS.has(val as ThemePresetId);
}

export function getThemePresetById(id: ThemePresetId): ThemePresetDefinition {
  return THEME_PRESETS.find((t) => t.id === id) || THEME_PRESETS[0];
}

export interface ColorGradientPreference {
  enabled: boolean;
  startHex: string;
  endHex: string;
  useGradient: boolean;
}

export interface AppearancePreferences {
  themePresetId: ThemePresetId;
  header: ColorGradientPreference;
  banner: ColorGradientPreference;
}

export const DEFAULT_HEADER_STYLE: ColorGradientPreference = {
  enabled: false,
  startHex: '#c2410c',
  endHex: '#f97316',
  useGradient: true,
};

export const DEFAULT_BANNER_STYLE: ColorGradientPreference = {
  enabled: false,
  startHex: '#4f25cc',
  endHex: '#7c52f5',
  useGradient: true,
};

export const DEFAULT_APPEARANCE_PREFERENCES: AppearancePreferences = {
  themePresetId: 'default',
  header: { ...DEFAULT_HEADER_STYLE },
  banner: { ...DEFAULT_BANNER_STYLE },
};

export interface AppearancePreset {
  id: string;
  label: string;
  startHex: string;
  endHex: string;
  useGradient: boolean;
}

export const HEADER_COLOR_PRESETS: AppearancePreset[] = [
  { id: 'default-orange', label: 'نارنجی گرم (پیش‌فرض)', startHex: '#c2410c', endHex: '#f97316', useGradient: true },
  { id: 'ocean-blue', label: 'آبی اقیانوسی', startHex: '#0369a1', endHex: '#0ea5e9', useGradient: true },
  { id: 'emerald-teal', label: 'سبز زمردی', startHex: '#047857', endHex: '#10b981', useGradient: true },
  { id: 'royal-violet', label: 'بنفش سلطنتی', startHex: '#5b21b6', endHex: '#8b5cf6', useGradient: true },
  { id: 'warm-coral', label: 'مرجانی روشن', startHex: '#be123c', endHex: '#fb7185', useGradient: true },
  { id: 'soft-cream', label: 'کرمی ملایم (روشن)', startHex: '#fef3c7', endHex: '#fde68a', useGradient: true },
];

export const BANNER_COLOR_PRESETS: AppearancePreset[] = [
  { id: 'default-violet', label: 'بنفش کلاسیک (پیش‌فرض)', startHex: '#4f25cc', endHex: '#7c52f5', useGradient: true },
  { id: 'indigo-sky', label: 'نیلی و آسمانی', startHex: '#3730a3', endHex: '#3b82f6', useGradient: true },
  { id: 'forest-mint', label: 'سبز جنگلی', startHex: '#065f46', endHex: '#14b8a6', useGradient: true },
  { id: 'sunset-amber', label: 'غروب گرم', startHex: '#c2410c', endHex: '#f59e0b', useGradient: true },
  { id: 'midnight-navy', label: 'سرمه‌ای شبانه', startHex: '#1e293b', endHex: '#475569', useGradient: true },
  { id: 'lavender-pastel', label: 'یاسی روشن', startHex: '#ede9fe', endHex: '#ddd6fe', useGradient: true },
];

function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#[0-9a-fA-F]{6}$/.test(val.trim());
}

function normalizeHex(val: unknown, fallback: string): string {
  if (isValidHexColor(val)) {
    return val.trim().toLowerCase();
  }
  return fallback;
}

function parseRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) || 0;
  const g = parseInt(clean.slice(2, 4), 16) || 0;
  const b = parseInt(clean.slice(4, 6), 16) || 0;
  return { r, g, b };
}

function toLinearChannel(c: number): number {
  const srgb = c / 255;
  return srgb <= 0.03928 ? srgb / 12.92 : Math.pow((srgb + 0.055) / 1.055, 2.4);
}

/**
 * Computes relative luminance (WCAG 2.1) from a 6-digit hex color.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = parseRgb(normalizeHex(hex, '#4f25cc'));
  return 0.2126 * toLinearChannel(r) + 0.7152 * toLinearChannel(g) + 0.0722 * toLinearChannel(b);
}

/**
 * Computes WCAG-safe foreground, muted foreground, border, and glass control tokens
 * for any single color or two-color gradient background.
 */
export function computeContrastPalette(pref: ColorGradientPreference): {
  isLightSurface: boolean;
  backgroundCss: string;
  fgHex: string;
  mutedFgHex: string;
  accentFgHex: string;
  borderRgba: string;
  ctrlBgRgba: string;
  ctrlBorderRgba: string;
  ctrlHoverBgRgba: string;
} {
  const start = normalizeHex(pref.startHex, '#4f25cc');
  const end = normalizeHex(pref.endHex, start);
  const avgLum = pref.useGradient
    ? (getRelativeLuminance(start) + getRelativeLuminance(end)) / 2
    : getRelativeLuminance(start);

  // Threshold ~0.34 guarantees >=4.5:1 WCAG AA contrast for dark ink on light colors
  // and crisp white ink on saturated/dark colors.
  const isLightSurface = avgLum > 0.34;
  const backgroundCss = pref.useGradient
    ? `linear-gradient(122deg, ${start} 0%, ${end} 100%)`
    : start;

  if (isLightSurface) {
    return {
      isLightSurface: true,
      backgroundCss,
      fgHex: '#1e1846',
      mutedFgHex: '#473e73',
      accentFgHex: '#b45309',
      borderRgba: 'rgba(30, 24, 70, 0.16)',
      ctrlBgRgba: 'rgba(30, 24, 70, 0.08)',
      ctrlBorderRgba: 'rgba(30, 24, 70, 0.16)',
      ctrlHoverBgRgba: 'rgba(30, 24, 70, 0.15)',
    };
  }

  return {
    isLightSurface: false,
    backgroundCss,
    fgHex: '#ffffff',
    mutedFgHex: 'rgba(255, 255, 255, 0.88)',
    accentFgHex: '#fde68a',
    borderRgba: 'rgba(255, 255, 255, 0.22)',
    ctrlBgRgba: 'rgba(255, 255, 255, 0.17)',
    ctrlBorderRgba: 'rgba(255, 255, 255, 0.26)',
    ctrlHoverBgRgba: 'rgba(255, 255, 255, 0.28)',
  };
}

export function normalizeAppearancePreferences(raw: unknown): AppearancePreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};
  const rawHeader = obj.header && typeof obj.header === 'object' ? obj.header : {};
  const rawBanner = obj.banner && typeof obj.banner === 'object' ? obj.banner : {};
  const themePresetId: ThemePresetId = isValidThemePresetId(obj.themePresetId)
    ? obj.themePresetId
    : 'default';

  return {
    themePresetId,
    header: {
      enabled: Boolean(rawHeader.enabled),
      startHex: normalizeHex(rawHeader.startHex, DEFAULT_HEADER_STYLE.startHex),
      endHex: normalizeHex(rawHeader.endHex, DEFAULT_HEADER_STYLE.endHex),
      useGradient: rawHeader.useGradient !== undefined ? Boolean(rawHeader.useGradient) : true,
    },
    banner: {
      enabled: Boolean(rawBanner.enabled),
      startHex: normalizeHex(rawBanner.startHex, DEFAULT_BANNER_STYLE.startHex),
      endHex: normalizeHex(rawBanner.endHex, DEFAULT_BANNER_STYLE.endHex),
      useGradient: rawBanner.useGradient !== undefined ? Boolean(rawBanner.useGradient) : true,
    },
  };
}

export function loadAppearancePreferences(): AppearancePreferences {
  try {
    const raw = safeGetItem(APPEARANCE_PREFS_STORAGE_KEY);
    if (!raw) return normalizeAppearancePreferences(null);
    return normalizeAppearancePreferences(JSON.parse(raw));
  } catch {
    return normalizeAppearancePreferences(null);
  }
}

export function applyAppearancePreferencesToDom(prefs: AppearancePreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  if (prefs.themePresetId && prefs.themePresetId !== 'default') {
    root.setAttribute('data-theme-preset', prefs.themePresetId);
  } else {
    root.removeAttribute('data-theme-preset');
  }

  if (prefs.header.enabled) {
    const tokens = computeContrastPalette(prefs.header);
    root.setAttribute('data-custom-header', 'true');
    root.style.setProperty('--mp-custom-header-bg', tokens.backgroundCss);
    root.style.setProperty('--mp-custom-header-border', tokens.borderRgba);
    root.style.setProperty('--mp-custom-header-fg', tokens.fgHex);
    root.style.setProperty('--mp-custom-header-muted', tokens.mutedFgHex);
    root.style.setProperty('--mp-custom-header-ctrl-bg', tokens.ctrlBgRgba);
    root.style.setProperty('--mp-custom-header-ctrl-border', tokens.ctrlBorderRgba);
    root.style.setProperty('--mp-custom-header-ctrl-hover', tokens.ctrlHoverBgRgba);
  } else {
    root.removeAttribute('data-custom-header');
    root.style.removeProperty('--mp-custom-header-bg');
    root.style.removeProperty('--mp-custom-header-border');
    root.style.removeProperty('--mp-custom-header-fg');
    root.style.removeProperty('--mp-custom-header-muted');
    root.style.removeProperty('--mp-custom-header-ctrl-bg');
    root.style.removeProperty('--mp-custom-header-ctrl-border');
    root.style.removeProperty('--mp-custom-header-ctrl-hover');
  }

  if (prefs.banner.enabled) {
    const tokens = computeContrastPalette(prefs.banner);
    root.setAttribute('data-custom-banner', 'true');
    root.style.setProperty('--mp-custom-banner-bg', tokens.backgroundCss);
    root.style.setProperty('--mp-custom-banner-border', tokens.borderRgba);
    root.style.setProperty('--mp-custom-banner-fg', tokens.fgHex);
    root.style.setProperty('--mp-custom-banner-muted', tokens.mutedFgHex);
    root.style.setProperty('--mp-custom-banner-accent', tokens.accentFgHex);
    root.style.setProperty('--mp-custom-banner-chip-bg', tokens.ctrlBgRgba);
    root.style.setProperty('--mp-custom-banner-chip-border', tokens.ctrlBorderRgba);
  } else {
    root.removeAttribute('data-custom-banner');
    root.style.removeProperty('--mp-custom-banner-bg');
    root.style.removeProperty('--mp-custom-banner-border');
    root.style.removeProperty('--mp-custom-banner-fg');
    root.style.removeProperty('--mp-custom-banner-muted');
    root.style.removeProperty('--mp-custom-banner-accent');
    root.style.removeProperty('--mp-custom-banner-chip-bg');
    root.style.removeProperty('--mp-custom-banner-chip-border');
  }
}

export function saveAppearancePreferences(next: AppearancePreferences): AppearancePreferences {
  const normalized = normalizeAppearancePreferences(next);
  if (
    normalized.themePresetId === 'default' &&
    !normalized.header.enabled &&
    !normalized.banner.enabled
  ) {
    safeRemoveItem(APPEARANCE_PREFS_STORAGE_KEY);
  } else {
    safeSetItem(APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(normalized));
  }
  applyAppearancePreferencesToDom(normalized);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(APPEARANCE_CHANGED_EVENT, { detail: normalized }));
  }
  return normalized;
}

/**
 * Updates only the global Theme Preset without touching the user's independent
 * custom Header or Page Banner color overrides.
 */
export function selectThemePreset(themePresetId: ThemePresetId): AppearancePreferences {
  const current = loadAppearancePreferences();
  return saveAppearancePreferences({
    ...current,
    themePresetId,
  });
}
