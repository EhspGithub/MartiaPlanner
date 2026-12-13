import React from 'react';
import { BannerIllustration3D } from './ui/DesignPrimitives.tsx';

/**
 * MartiaPlanner — Official 3D Clay Banner Illustrations
 * Powered by the local transparent WebP 40-icon pack (zero live SVG/GPU cost,
 * zero shadows, 100% offline-ready including Single-File HTML builds).
 */

export const HomeStudyIllustration: React.FC<{ variant: 'desktop' | 'mobile' }> = ({
  variant,
}) => (
  <BannerIllustration3D
    primary="goal"
    secondary="books"
    size={variant === 'desktop' ? 'lg' : 'sm'}
  />
);

export const PlannerStudyIllustration: React.FC = () => (
  <BannerIllustration3D primary="calendar" secondary="clock" size="sm" />
);

export const PerformanceChartIllustration: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => (
  <BannerIllustration3D
    primary="goal"
    secondary="books"
    size={compact ? 'sm' : 'md'}
  />
);
