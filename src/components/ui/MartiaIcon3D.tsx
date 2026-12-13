import React from 'react';
import {
  MARTIA_ICONS_3D_REGISTRY,
  type MartiaIcon3DId,
} from '../../config/icons3d.ts';

export interface MartiaIcon3DProps {
  name: MartiaIcon3DId;
  /** Square pixel dimension (aspect ratio 1:1 preserved strictly) */
  size?: number;
  /** Keep empty string for decorative icons placed next to text labels */
  alt?: string;
  className?: string;
  priority?: boolean;
}

/**
 * Shared 3D Clay Illustration Icon Component
 * - Uses local pre-rendered transparent WebP assets (zero live 3D GPU cost)
 * - No CSS filters, shadows, glows, or continuous animations
 * - Strict 1:1 square aspect ratio and clean object-contain framing
 */
export const MartiaIcon3D: React.FC<MartiaIcon3DProps> = React.memo(({
  name,
  size = 48,
  alt = '',
  className = '',
  priority = false,
}) => {
  const entry = MARTIA_ICONS_3D_REGISTRY[name];
  const isDecorative = alt === '';

  return (
    <img
      src={entry.src}
      alt={alt}
      width={size}
      height={size}
      aria-hidden={isDecorative ? true : undefined}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={{ width: `var(--illustration-size, ${size}px)`, height: `var(--illustration-size, ${size}px)` }}
      className={`inline-block shrink-0 object-contain select-none pointer-events-none ${className}`}
    />
  );
});

MartiaIcon3D.displayName = 'MartiaIcon3D';
