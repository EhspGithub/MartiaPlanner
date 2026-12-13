import React from 'react';
import { MartiaIcon3D } from './ui/MartiaIcon3D.tsx';

export interface XpCoinBadgeProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Unified 3D Coin-Shaped XP Visual Identity Badge
 * Uses the official local 3D WebP XP icon (zero , zero GPU overhead).
 */
export const XpCoinBadge: React.FC<XpCoinBadgeProps> = React.memo(({
  size = 'sm',
  className = '',
}) => {
  const px =
    size === 'xs'
      ? 18
      : size === 'sm'
      ? 22
      : size === 'md'
      ? 26
      : 32;

  return (
    <span
      dir="ltr"
      aria-label="XP"
      title="امتیاز تجربه (XP)"
      className={`inline-flex items-center justify-center shrink-0 select-none ${className}`}
    >
      <MartiaIcon3D name="xp" size={px} />
    </span>
  );
});

XpCoinBadge.displayName = 'XpCoinBadge';
