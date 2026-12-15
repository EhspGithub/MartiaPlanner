import { MetricHelp, type HelpKey } from './MetricHelp';
import React from 'react';
import type { MartiaIcon3DId, PastelCardTone } from '../../config/icons3d.ts';
import { MartiaIcon3D } from './MartiaIcon3D.tsx';

export const PASTEL_TONE_CLASS: Record<PastelCardTone, string> = {
  mint: 'mp-pastel-mint',
  cream: 'mp-pastel-cream',
  sky: 'mp-pastel-sky',
  lavender: 'mp-pastel-lavender',
  lilac: 'mp-pastel-lilac',
  rose: 'mp-pastel-rose',
  peach: 'mp-pastel-peach',
  aqua: 'mp-pastel-aqua',
  surface: 'mp-card',
};

export interface BannerIllustration3DProps {
  primary: MartiaIcon3DId;
  secondary?: MartiaIcon3DId;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Clean 3D Clay Banner Visual Composition (No shadows, no blur, no continuous motion)
 * Pairs a primary hero 3D icon with an optional tucked foreground companion icon
 * matching the approved Home (Target + Books) and Performance visual references.
 */
export const BannerIllustration3D: React.FC<BannerIllustration3DProps> = React.memo(({
  primary,
  secondary,
  size = 'md',
  className = '',
}) => {
  const dims =
    size === 'lg'
      ? { box: 'w-[120px] h-[100px] sm:w-[152px] sm:h-[120px]', main: 108, sub: 56 }
      : size === 'sm'
      ? { box: 'w-[76px] h-[64px] sm:w-[92px] sm:h-[76px]', main: 64, sub: 36 }
      : { box: 'w-[92px] h-[78px] sm:w-[116px] sm:h-[94px]', main: 82, sub: 44 };

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center select-none pointer-events-none ${dims.box} ${className}`}
      aria-hidden="true"
    >
      <MartiaIcon3D name={primary} size={dims.main} priority />
      {secondary && (
        <span className="absolute -bottom-1 right-0">
          <MartiaIcon3D name={secondary} size={dims.sub} priority />
        </span>
      )}
    </div>
  );
});

BannerIllustration3D.displayName = 'BannerIllustration3D';

export interface PageBannerProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  primaryIcon: MartiaIcon3DId;
  secondaryIcon?: MartiaIcon3DId;
  illustrationSize?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'home';
  className?: string;
  children?: React.ReactNode;
}

/**
 * Shared MartiaPlanner Page Hero Banner
 * - Harmonized with active Theme Preset AND custom user banner override (data-custom-banner='true')
 * - Zero box-, zero heavy blur, controlled compact height on mobile & desktop
 */
export const PageBanner: React.FC<PageBannerProps> = ({
  title,
  subtitle,
  badge,
  actions,
  primaryIcon,
  secondaryIcon,
  illustrationSize = 'md',
  variant = 'default',
  className = '',
  children,
}) => {
  const heroClass = variant === 'home' ? 'mp-hero-home-unified' : 'mp-hero-violet';

  return (
    <div
      className={`${heroClass} relative overflow-hidden rounded-[22px] sm:rounded-[24px] text-white px-4 py-3.5 sm:px-6 sm:py-5 ${className}`}
    >
      <div className="relative z-10 flex items-center justify-between gap-3 sm:gap-5">
        <div className="min-w-0 flex-1 space-y-1.5 text-right">
          {badge && <div>{badge}</div>}
          <h1 className="text-[17px] sm:text-xl lg:text-[24px] font-black tracking-tight text-white leading-snug">
            {title}
          </h1>
          {subtitle && (
            <p className="text-[11.5px] sm:text-[13px] font-semibold text-white/88 leading-relaxed max-w-2xl">
              {subtitle}
            </p>
          )}
          {actions && <div className="pt-1.5 flex flex-wrap items-center gap-2">{actions}</div>}
        </div>

        <BannerIllustration3D
          primary={primaryIcon}
          secondary={secondaryIcon}
          size={illustrationSize}
        />
      </div>
      {children}
    </div>
  );
};

export interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  icon3d?: MartiaIcon3DId;
  icon?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  icon3d,
  icon,
  actions,
  className = '',
}) => (
  <div className={`flex flex-wrap items-center justify-between gap-2.5 ${className}`}>
    <div className="flex items-center gap-2 min-w-0">
      {icon3d ? (
        <MartiaIcon3D name={icon3d} size={28} />
      ) : (
        icon && <span className="shrink-0 text-[var(--mp-brand-500)]">{icon}</span>
      )}
      <div className="min-w-0">
        <h2 className="text-[15px] sm:text-[17px] font-black text-[var(--mp-ink-primary)] tracking-tight leading-snug truncate">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[11.5px] font-semibold text-[var(--mp-ink-muted)] leading-snug">
            {subtitle}
          </p>
        )}
      </div>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </div>
);

export interface StatCardProps {
  label: string;
  help?: HelpKey;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  icon3d: MartiaIcon3DId;
  tone?: PastelCardTone;
  layout?: 'responsive-metric' | 'vertical' | 'horizontal';
  className?: string;
  valueClassName?: string;
  sublabelClassName?: string;
  alignTopDesktop?: boolean;
}

/**
 * Pastel 3D Metric StatCard
 * - 'responsive-metric': Mobile = compact horizontal (label+value right, 3D icon left),
 *   Desktop (lg+) = vertical centered (3D icon top, label, large bold value) matching the
 *   approved Performance Desktop & Mobile visual references!
 */
export const StatCard: React.FC<StatCardProps> = ({
  label,
  help,
  value,
  sublabel,
  icon3d,
  tone = 'mint',
  layout = 'responsive-metric',
  className = '',
  valueClassName,
  sublabelClassName,
  alignTopDesktop = false,
}) => {
  const toneClass = PASTEL_TONE_CLASS[tone];

  if (layout === 'responsive-metric') {
    return (
      <div
        className={`${toneClass} rounded-[20px] px-3 py-2.5 sm:px-3.5 sm:py-3.5 ${
          alignTopDesktop
            ? 'lg:justify-start lg:py-2 lg:px-2 xl:px-2.5'
            : 'lg:justify-center lg:py-2 lg:px-1.5 xl:px-3'
        } flex flex-row lg:flex-col items-center justify-between gap-2 lg:gap-0.5 text-right lg:text-center min-w-0 ${className}`}
      >
        {/* Desktop top icon */}
        <div className="hidden lg:flex items-center justify-center mb-0.5 shrink-0">
          <MartiaIcon3D name={icon3d} size={38} />
        </div>

        {/* Text block */}
        <div className="min-w-0 flex-1 lg:flex-none lg:w-full space-y-0.5">
          <div className="flex items-center lg:justify-center text-[11.5px] sm:text-[12px] font-bold text-[var(--mp-ink-secondary)] leading-tight whitespace-nowrap truncate">
            {label}{help && <MetricHelp topic={help} label={label} />}
          </div>
          <div
            className={
              valueClassName
                ? `tabular-nums leading-snug ${valueClassName}`
                : 'text-[16px] sm:text-[19px] lg:text-[17px] xl:text-[21px] font-black text-[var(--mp-ink-primary)] tabular-nums leading-tight break-words'
            }
          >
            {value}
          </div>
          {sublabel && (
            <div
              className={`text-[10.5px] font-semibold text-[var(--mp-ink-muted)] leading-snug ${
                sublabelClassName || ''
              }`}
            >
              {sublabel}
            </div>
          )}
        </div>

        {/* Mobile left icon */}
        <div className="lg:hidden shrink-0 flex items-center justify-center max-[400px]:[&>*]:!size-8">
          <MartiaIcon3D name={icon3d} size={42} />
        </div>
      </div>
    );
  }

  if (layout === 'horizontal') {
    return (
      <div
        className={`${toneClass} rounded-[18px] px-2.5 sm:px-3.5 py-3 flex items-center justify-between gap-1 sm:gap-2.5 text-right min-w-0 ${className}`}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-[11.5px] font-bold text-[var(--mp-ink-secondary)] flex items-center leading-snug">
            {label}{help && <MetricHelp label={label} topic={help} />}
          </div>
          <div className="text-[16px] sm:text-[19px] font-black text-[var(--mp-ink-primary)] tabular-nums leading-tight">
            {value}
          </div>
          {sublabel && (
            <div className="text-[10.5px] font-semibold text-[var(--mp-ink-muted)] leading-snug">
              {sublabel}
            </div>
          )}
        </div>
        <MartiaIcon3D name={icon3d} size={40} />
      </div>
    );
  }

  return (
    <div
      className={`${toneClass} rounded-[20px] px-3.5 py-3.5 flex flex-col items-center justify-center gap-1.5 text-center min-w-0 ${className}`}
    >
      <MartiaIcon3D name={icon3d} size={48} />
      <div className="text-[12px] font-bold text-[var(--mp-ink-secondary)] truncate max-w-full">
        {label}
      </div>
      <div className="text-[19px] font-black text-[var(--mp-ink-primary)] tabular-nums leading-tight truncate max-w-full">
        {value}
      </div>
      {sublabel && (
        <div className="text-[10.5px] font-semibold text-[var(--mp-ink-muted)] truncate max-w-full">
          {sublabel}
        </div>
      )}
    </div>
  );
};

export interface EmptyStateProps {
  icon3d: MartiaIcon3DId;
  title: string;
  description?: string;
  action?: React.ReactNode;
  tone?: PastelCardTone;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon3d,
  title,
  description,
  action,
  tone = 'surface',
  className = '',
}) => (
  <div
    className={`${PASTEL_TONE_CLASS[tone]} rounded-[22px] px-5 py-7 flex flex-col items-center justify-center text-center gap-2.5 ${className}`}
  >
    <MartiaIcon3D name={icon3d} size={64} />
    <h3 className="text-[14.5px] font-black text-[var(--mp-ink-primary)]">{title}</h3>
    {description && (
      <p className="text-xs font-semibold text-[var(--mp-ink-muted)] max-w-md leading-relaxed">
        {description}
      </p>
    )}
    {action && <div className="pt-1">{action}</div>}
  </div>
);

export interface InsightCalloutProps {
  icon3d?: MartiaIcon3DId;
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  tone?: PastelCardTone;
  className?: string;
}

export const InsightCallout: React.FC<InsightCalloutProps> = ({
  icon3d = 'insight',
  title,
  description,
  action,
  tone = 'mint',
  className = '',
}) => (
  <div
    className={`${PASTEL_TONE_CLASS[tone]} rounded-[20px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${className}`}
  >
    <div className="flex items-center gap-3 min-w-0 flex-1">
      <MartiaIcon3D name={icon3d} size={42} />
      <div className="min-w-0 space-y-0.5">
        <div className="text-[13.5px] sm:text-[14.5px] font-black text-[var(--mp-ink-primary)] leading-snug">
          {title}
        </div>
        {description && (
          <p className="text-[11.5px] sm:text-xs font-semibold text-[var(--mp-ink-secondary)] leading-relaxed">
            {description}
          </p>
        )}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
