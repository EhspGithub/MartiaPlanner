import React, { useState, useEffect } from 'react';
import {
  Palette,
  RotateCcw,
  Check,
  Sparkles,
  Sun,
  Bell,
  CalendarDays,
  Layers,
  SwatchBook,
} from 'lucide-react';
import {
  APPEARANCE_CHANGED_EVENT,
  BANNER_COLOR_PRESETS,
  DEFAULT_BANNER_STYLE,
  DEFAULT_HEADER_STYLE,
  HEADER_COLOR_PRESETS,
  THEME_PRESETS,
  computeContrastPalette,
  loadAppearancePreferences,
  saveAppearancePreferences,
  selectThemePreset,
  type AppearancePreferences,
  type ColorGradientPreference,
  type ThemePresetId,
} from '../utils/appearancePreferences.ts';
import martiaIconUrl from '../assets/martia-icon.png?inline';

function isStyleEqual(a: ColorGradientPreference, b: ColorGradientPreference): boolean {
  return (
    Boolean(a.enabled) === Boolean(b.enabled) &&
    a.startHex.toLowerCase() === b.startHex.toLowerCase() &&
    a.endHex.toLowerCase() === b.endHex.toLowerCase() &&
    Boolean(a.useGradient) === Boolean(b.useGradient)
  );
}

interface ColorSectionCardProps {
  sectionTitle: string;
  sectionSubtitle: string;
  previewType: 'header' | 'banner';
  savedStyle: ColorGradientPreference;
  draftStyle: ColorGradientPreference;
  defaultStyle: ColorGradientPreference;
  presets: typeof HEADER_COLOR_PRESETS;
  onChangeDraft: (next: ColorGradientPreference) => void;
  onApply: () => void;
  onReset: () => void;
}

const AppearanceSectionCard: React.FC<ColorSectionCardProps> = ({
  sectionTitle,
  sectionSubtitle,
  previewType,
  savedStyle,
  draftStyle,
  defaultStyle,
  presets,
  onChangeDraft,
  onApply,
  onReset,
}) => {
  const effectivePreviewStyle: ColorGradientPreference = draftStyle.enabled
    ? draftStyle
    : { ...defaultStyle, enabled: true };

  const contrast = computeContrastPalette(effectivePreviewStyle);
  const hasPendingChange = !isStyleEqual(savedStyle, draftStyle);
  const isDefaultActive = !savedStyle.enabled && !draftStyle.enabled;

  return (
    <div className="mp-card rounded-[22px] p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
      <div className="space-y-4">
        {/* Card Heading */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
              {previewType === 'header' ? (
                <Palette className="w-5 h-5" />
              ) : (
                <Layers className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-black text-[var(--mp-ink-primary)] leading-snug">
                {sectionTitle}
              </h3>
              <p className="text-xs text-[var(--mp-ink-secondary)] mt-0.5 leading-snug">
                {sectionSubtitle}
              </p>
            </div>
          </div>

          <span
            className={`text-[10.5px] font-extrabold px-2.5 py-1 rounded-lg shrink-0 whitespace-nowrap ${
              hasPendingChange
                ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-300/70 dark:border-amber-700/70'
                : savedStyle.enabled
                ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {hasPendingChange
              ? 'اعمال‌نشده'
              : savedStyle.enabled
              ? 'سفارشی'
              : 'پیش‌فرض'}
          </span>
        </div>

        {/* Clean Live Preview (Header / Banner) */}
        <div>
          {previewType === 'header' ? (
            <div
              className="rounded-2xl px-3.5 h-[48px] flex items-center justify-between gap-2 transition-colors"
              style={{
                background: contrast.backgroundCss,
                border: `1px solid ${contrast.borderRgba}`,
                color: contrast.fgHex,
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={martiaIconUrl}
                  alt="لوگوی مارتیا پلنر"
                  className="w-6 h-6 rounded-lg shrink-0 object-contain"
                />
                <span className="text-xs font-black truncate" style={{ color: contrast.fgHex }}>
                  مارتیا پلنر
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                  style={{
                    backgroundColor: contrast.ctrlBgRgba,
                    border: `1px solid ${contrast.ctrlBorderRgba}`,
                    color: contrast.fgHex,
                  }}
                >
                  <CalendarDays className="w-3 h-3" />
                  <span>امروز</span>
                </span>
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: contrast.ctrlBgRgba,
                    border: `1px solid ${contrast.ctrlBorderRgba}`,
                    color: contrast.fgHex,
                  }}
                >
                  <Bell className="w-3.5 h-3.5" />
                </span>
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                  style={{
                    backgroundColor: contrast.ctrlBgRgba,
                    border: `1px solid ${contrast.ctrlBorderRgba}`,
                    color: contrast.fgHex,
                  }}
                >
                  <Sun className="w-3.5 h-3.5" />
                </span>
              </div>
            </div>
          ) : (
            <div
              className="rounded-2xl px-4 py-3 flex items-center justify-between gap-3 transition-colors"
              style={{
                background: contrast.backgroundCss,
                border: `1px solid ${contrast.borderRgba}`,
                color: contrast.fgHex,
              }}
            >
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-black truncate" style={{ color: contrast.fgHex }}>
                  عنوان صفحه
                </div>
                <div className="text-[10.5px] mt-0.5 truncate" style={{ color: contrast.mutedFgHex }}>
                  نمونه زیرعنوان بخش
                </div>
              </div>
              <span
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0"
                style={{
                  backgroundColor: contrast.ctrlBgRgba,
                  border: `1px solid ${contrast.ctrlBorderRgba}`,
                  color: contrast.fgHex,
                }}
              >
                <Sparkles className="w-3 h-3" style={{ color: contrast.accentFgHex }} />
                <span>برچسب</span>
              </span>
            </div>
          )}
        </div>

        {/* Mode Selector: Solid vs 2-Color Gradient */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-xs font-extrabold text-[var(--mp-ink-primary)]">
            نوع رنگ‌بندی:
          </span>
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 gap-1">
            <button
              type="button"
              onClick={() =>
                onChangeDraft({
                  ...draftStyle,
                  enabled: true,
                  useGradient: false,
                })
              }
              className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                !draftStyle.useGradient
                  ? 'bg-white dark:bg-slate-900 text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              تک‌رنگ
            </button>
            <button
              type="button"
              onClick={() =>
                onChangeDraft({
                  ...draftStyle,
                  enabled: true,
                  useGradient: true,
                })
              }
              className={`px-3 py-1 rounded-lg text-[11px] font-extrabold transition-colors cursor-pointer ${
                draftStyle.useGradient
                  ? 'bg-white dark:bg-slate-900 text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              گرادیان دو رنگ
            </button>
          </div>
        </div>

        {/* Simple Color Pickers */}
        <div
          className={`grid gap-3 ${
            draftStyle.useGradient ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2 cursor-pointer">
            <div className="min-w-0">
              <div className="text-[11px] font-extrabold text-[var(--mp-ink-primary)]">
                {draftStyle.useGradient ? 'رنگ اول' : 'رنگ اصلی'}
              </div>
              <div dir="ltr" className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                {draftStyle.startHex.toUpperCase()}
              </div>
            </div>
            <input
              type="color"
              value={draftStyle.startHex}
              onChange={(e) =>
                onChangeDraft({
                  ...draftStyle,
                  enabled: true,
                  startHex: e.target.value,
                })
              }
              aria-label={`${sectionTitle} — رنگ اول`}
              className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer shrink-0"
            />
          </label>

          {draftStyle.useGradient && (
            <label className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/50 px-3 py-2 cursor-pointer">
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[var(--mp-ink-primary)]">
                  رنگ دوم
                </div>
                <div dir="ltr" className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400">
                  {draftStyle.endHex.toUpperCase()}
                </div>
              </div>
              <input
                type="color"
                value={draftStyle.endHex}
                onChange={(e) =>
                  onChangeDraft({
                    ...draftStyle,
                    enabled: true,
                    endHex: e.target.value,
                  })
                }
                aria-label={`${sectionTitle} — رنگ دوم`}
                className="w-9 h-9 rounded-lg border border-slate-300 dark:border-slate-600 bg-transparent cursor-pointer shrink-0"
              />
            </label>
          )}
        </div>

        {/* Curated Quick Swatches */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold text-[var(--mp-ink-secondary)]">
            پالت‌های آماده:
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {presets.map((preset) => {
              const isDefaultPreset = preset.id.startsWith('default-');
              const isSelected = isDefaultPreset
                ? !draftStyle.enabled
                : draftStyle.enabled &&
                  draftStyle.startHex.toLowerCase() === preset.startHex.toLowerCase() &&
                  draftStyle.endHex.toLowerCase() === preset.endHex.toLowerCase();

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() =>
                    onChangeDraft(
                      isDefaultPreset
                        ? { ...defaultStyle, enabled: false }
                        : {
                            enabled: true,
                            startHex: preset.startHex,
                            endHex: preset.endHex,
                            useGradient: preset.useGradient,
                          }
                    )
                  }
                  className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-right text-[11px] font-bold transition-colors cursor-pointer min-w-0 ${
                    isSelected
                      ? 'border-[var(--mp-brand-500)] bg-[var(--mp-surface-soft)] text-[var(--mp-ink-primary)]'
                      : 'border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:border-[var(--mp-border-strong)]'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-md border border-black/10 dark:border-white/20 shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${preset.startHex}, ${preset.endHex})`,
                    }}
                  />
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-200/70 dark:border-slate-800">
        <button
          type="button"
          onClick={onReset}
          disabled={isDefaultActive}
          className="mp-btn-surface inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold disabled:opacity-45 cursor-pointer min-h-[38px]"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
          <span>بازگشت به پیش‌فرض</span>
        </button>

        <button
          type="button"
          onClick={onApply}
          disabled={!hasPendingChange}
          className="mp-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold disabled:opacity-45 cursor-pointer min-h-[38px]"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>اعمال رنگ انتخابی</span>
        </button>
      </div>
    </div>
  );
};

export const AppearanceSettingsPanel: React.FC = () => {
  const [savedPrefs, setSavedPrefs] = useState<AppearancePreferences>(() =>
    loadAppearancePreferences()
  );
  const [draftPrefs, setDraftPrefs] = useState<AppearancePreferences>(() =>
    loadAppearancePreferences()
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    const onAppearanceEvent = (e: Event) => {
      const detail = (e as CustomEvent<AppearancePreferences>).detail;
      const latest = detail || loadAppearancePreferences();
      setSavedPrefs(latest);
      setDraftPrefs(latest);
    };
    window.addEventListener(APPEARANCE_CHANGED_EVENT, onAppearanceEvent);
    return () => window.removeEventListener(APPEARANCE_CHANGED_EVENT, onAppearanceEvent);
  }, []);

  const showTempMessage = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  };

  const handleSelectThemePreset = (presetId: ThemePresetId) => {
    if (savedPrefs.themePresetId === presetId) return;
    const nextSaved = selectThemePreset(presetId);
    setSavedPrefs(nextSaved);
    setDraftPrefs((prev) => ({ ...prev, themePresetId: nextSaved.themePresetId }));
    const chosen = THEME_PRESETS.find((t) => t.id === presetId);
    showTempMessage(`تم «${chosen?.name || presetId}» فعال و ذخیره شد.`);
  };

  const handleApplyHeader = () => {
    const nextSaved = saveAppearancePreferences({
      ...savedPrefs,
      header: draftPrefs.header,
    });
    setSavedPrefs(nextSaved);
    setDraftPrefs(nextSaved);
    showTempMessage(
      nextSaved.header.enabled
        ? 'رنگ هدر اصلی اعمال و ذخیره شد.'
        : 'رنگ هدر اصلی به حالت پیش‌فرض بازگشت.'
    );
  };

  const handleResetHeader = () => {
    const nextSaved = saveAppearancePreferences({
      ...savedPrefs,
      header: { ...DEFAULT_HEADER_STYLE, enabled: false },
    });
    setSavedPrefs(nextSaved);
    setDraftPrefs(nextSaved);
    showTempMessage('رنگ هدر اصلی به حالت پیش‌فرض بازگشت.');
  };

  const handleApplyBanner = () => {
    const nextSaved = saveAppearancePreferences({
      ...savedPrefs,
      banner: draftPrefs.banner,
    });
    setSavedPrefs(nextSaved);
    setDraftPrefs(nextSaved);
    showTempMessage(
      nextSaved.banner.enabled
        ? 'رنگ کادر عنوان صفحات اعمال و ذخیره شد.'
        : 'رنگ کادر عنوان صفحات به حالت پیش‌فرض بازگشت.'
    );
  };

  const handleResetBanner = () => {
    const nextSaved = saveAppearancePreferences({
      ...savedPrefs,
      banner: { ...DEFAULT_BANNER_STYLE, enabled: false },
    });
    setSavedPrefs(nextSaved);
    setDraftPrefs(nextSaved);
    showTempMessage('رنگ کادر عنوان صفحات به حالت پیش‌فرض بازگشت.');
  };

  const hasCustomHeaderOrBanner = savedPrefs.header.enabled || savedPrefs.banner.enabled;

  return (
    <div className="space-y-5">
      {statusMessage && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/45 border border-emerald-200 dark:border-emerald-800 px-4 py-3 text-xs font-extrabold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* =====================================================================
          SECTION 1: 5-PALETTE THEME PRESETS (1-Click Instant Theme Switching)
      ===================================================================== */}
      <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
              <SwatchBook className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[var(--mp-ink-primary)] leading-snug">
                تم رنگی برنامه
              </h2>
              <p className="text-xs text-[var(--mp-ink-secondary)] mt-0.5">
                با یک کلیک، پالت دلخواه خود را برای کل فضای برنامه انتخاب کنید.
              </p>
            </div>
          </div>

          {hasCustomHeaderOrBanner && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-[var(--mp-ink-secondary)] bg-[var(--mp-surface-soft)] px-3 py-1 rounded-full">
                رنگ سفارشی هدر/کادر عنوان فعال است
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextSaved = saveAppearancePreferences({
                    ...savedPrefs,
                    header: { ...DEFAULT_HEADER_STYLE, enabled: false },
                    banner: { ...DEFAULT_BANNER_STYLE, enabled: false },
                  });
                  setSavedPrefs(nextSaved);
                  setDraftPrefs(nextSaved);
                  showTempMessage('هدر و کادر عنوان با تم انتخاب‌شده هماهنگ شدند.');
                }}
                className="text-[11px] font-extrabold text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] hover:underline cursor-pointer"
              >
                هماهنگ‌سازی هدر و بنر با این تم
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {THEME_PRESETS.map((preset) => {
            const isActive = savedPrefs.themePresetId === preset.id;
            const c = preset.colors;

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectThemePreset(preset.id)}
                aria-pressed={isActive}
                className={`group relative text-right rounded-[20px] p-3 border transition-all duration-150 cursor-pointer flex flex-col justify-between gap-3 min-w-0 ${
                  isActive
                    ? 'border-[var(--mp-brand-500)] ring-2 ring-[var(--mp-brand-500)]/25 bg-[var(--mp-surface-soft)]/55'
                    : 'border-[var(--mp-border)] bg-[var(--mp-surface)] hover:border-[var(--mp-border-strong)]'
                }`}
              >
                {/* Mini Live UI Window Preview */}
                <div
                  className="w-full rounded-2xl p-2 space-y-2 border"
                  style={{
                    backgroundColor: c.bg,
                    borderColor: preset.isDarkPreset
                      ? 'rgba(124, 156, 255, 0.28)'
                      : 'rgba(15, 23, 42, 0.08)',
                  }}
                >
                  {/* Mini Header Strip */}
                  <div
                    className="h-3.5 rounded-lg flex items-center justify-between px-1.5"
                    style={{ background: c.headerPreview }}
                  >
                    <span className="w-7 h-1.5 rounded-full bg-white/85" />
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: c.accent }}
                    />
                  </div>

                  {/* Mini Content Cards */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div
                      className="col-span-2 rounded-xl p-1.5 space-y-1 border"
                      style={{
                        backgroundColor: c.card,
                        borderColor: preset.isDarkPreset
                          ? 'rgba(124, 156, 255, 0.18)'
                          : 'rgba(15, 23, 42, 0.06)',
                      }}
                    >
                      <span
                        className="block h-1.5 w-3/4 rounded-full"
                        style={{ backgroundColor: c.ink, opacity: 0.82 }}
                      />
                      <span
                        className="block h-1.5 w-1/2 rounded-full"
                        style={{ backgroundColor: c.muted, opacity: 0.65 }}
                      />
                    </div>
                    <div
                      className="rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: c.soft }}
                    >
                      <span
                        className="w-4 h-4 rounded-md"
                        style={{ backgroundColor: c.primary }}
                      />
                    </div>
                  </div>
                </div>

                {/* Palette Swatches + Name + Active Check */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-[var(--mp-ink-primary)] truncate">
                        {preset.name}
                      </div>
                      <div className="text-[10px] font-bold text-[var(--mp-ink-muted)] truncate mt-0.5">
                        {preset.modeLabel}
                      </div>
                    </div>

                    {isActive && (
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 text-white"
                        style={{ backgroundColor: c.primary }}
                        aria-label="تم فعال"
                      >
                        <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                      </span>
                    )}
                  </div>

                  {/* 4 Key Color Dots */}
                  <div className="flex items-center gap-1.5 pt-0.5">
                    {[
                      { hex: c.bg, title: 'پس‌زمینه' },
                      { hex: c.soft, title: 'زمینه ملایم' },
                      { hex: c.primary, title: 'رنگ اصلی' },
                      { hex: c.accent, title: 'تأکیدی' },
                    ].map((sw) => (
                      <span
                        key={sw.title}
                        title={`${sw.title}: ${sw.hex}`}
                        className="w-5 h-5 rounded-lg border border-black/15 dark:border-white/20 shrink-0"
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          SECTION 2: INDEPENDENT HEADER & BANNER COLOR CUSTOMIZATION (Preserved)
      ===================================================================== */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        <AppearanceSectionCard
          sectionTitle="رنگ هدر اصلی برنامه"
          sectionSubtitle="شخصی‌سازی رنگ نوار بالای برنامه"
          previewType="header"
          savedStyle={savedPrefs.header}
          draftStyle={draftPrefs.header}
          defaultStyle={DEFAULT_HEADER_STYLE}
          presets={HEADER_COLOR_PRESETS}
          onChangeDraft={(nextHeader) =>
            setDraftPrefs((prev) => ({ ...prev, header: nextHeader }))
          }
          onApply={handleApplyHeader}
          onReset={handleResetHeader}
        />

        <AppearanceSectionCard
          sectionTitle="رنگ کادر عنوان صفحات"
          sectionSubtitle="شخصی‌سازی رنگ بنر عنوان صفحات"
          previewType="banner"
          savedStyle={savedPrefs.banner}
          draftStyle={draftPrefs.banner}
          defaultStyle={DEFAULT_BANNER_STYLE}
          presets={BANNER_COLOR_PRESETS}
          onChangeDraft={(nextBanner) =>
            setDraftPrefs((prev) => ({ ...prev, banner: nextBanner }))
          }
          onApply={handleApplyBanner}
          onReset={handleResetBanner}
        />
      </div>
    </div>
  );
};
