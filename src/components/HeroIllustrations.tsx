import React from 'react';

/**
 * Lightweight 3D-shaded inline SVG hero illustrations extracted directly from
 * the 6 MartiaPlanner reference designs (Home, Planning, and Performance).
 * Zero external image requests — crisp on retina screens & 100% offline-ready.
 */

export const HomeStudyIllustration: React.FC<{ variant: 'desktop' | 'mobile' }> = ({
  variant,
}) => {
  const isDesktop = variant === 'desktop';

  return (
    <svg
      viewBox={isDesktop ? '0 0 280 180' : '0 0 185 155'}
      className={
        isDesktop
          ? 'w-56 lg:w-64 h-auto shrink-0 select-none drop-shadow-[0_14px_24px_rgba(88,49,204,0.22)]'
          : 'w-32 sm:w-36 h-auto shrink-0 select-none drop-shadow-[0_12px_20px_rgba(38,16,105,0.34)]'
      }
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mp-hi-capTop" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={isDesktop ? '#9B75FF' : '#8B5CF6'} />
          <stop offset="100%" stopColor={isDesktop ? '#6338F6' : '#4C1D95'} />
        </linearGradient>
        <linearGradient id="mp-hi-capBase" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={isDesktop ? '#6D3DF8' : '#5B21B6'} />
          <stop offset="100%" stopColor={isDesktop ? '#4B21B8' : '#2E1065'} />
        </linearGradient>
        <linearGradient id="mp-hi-bookBlue" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#7094FF" />
          <stop offset="100%" stopColor="#4658E8" />
        </linearGradient>
        <linearGradient id="mp-hi-bookOrange" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="55%" stopColor="#FB923C" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
        <linearGradient id="mp-hi-leaf" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#DDD6FE" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id="mp-hi-cup" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#A78BFA" />
          <stop offset="100%" stopColor="#6D28D9" />
        </linearGradient>
      </defs>

      {/* Soft Ground Shadow */}
      <ellipse
        cx={isDesktop ? '132' : '95'}
        cy={isDesktop ? '160' : '142'}
        rx={isDesktop ? '106' : '68'}
        ry="12"
        fill={isDesktop ? '#6D28D9' : '#1E1055'}
        opacity={isDesktop ? '0.16' : '0.28'}
      />

      {/* Decorative Lilac Leaves (Left) */}
      <path
        d="M42 132 C18 118, 12 88, 30 68 C48 86, 52 112, 42 132 Z"
        fill="url(#mp-hi-leaf)"
        opacity="0.82"
      />
      <path
        d="M36 140 C12 136, 4 114, 14 96 C32 104, 42 122, 36 140 Z"
        fill="url(#mp-hi-leaf)"
        opacity="0.62"
      />

      {/* Desktop Checklist Clipboard Behind Books */}
      {isDesktop && (
        <g transform="translate(138, 14) rotate(8)">
          <rect
            x="0"
            y="8"
            width="78"
            height="104"
            rx="16"
            fill="#FFFFFF"
            fillOpacity="0.95"
            stroke="#DDD6FE"
            strokeWidth="2"
          />
          <rect x="24" y="0" width="30" height="14" rx="7" fill="#9368FF" />
          <path
            d="M15 38 L21 44 L32 32"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="40" y="36" width="26" height="5" rx="2.5" fill="#C4B5FD" />
          <path
            d="M15 62 L21 68 L32 56"
            fill="none"
            stroke="#7C3AED"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="40" y="60" width="24" height="5" rx="2.5" fill="#DDD6FE" />
          <path
            d="M15 86 L21 92 L32 80"
            fill="none"
            stroke="#8B5CF6"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <rect x="40" y="84" width="20" height="5" rx="2.5" fill="#DDD6FE" />
        </g>
      )}

      {/* Bottom Orange-Amber Book */}
      <g transform={isDesktop ? 'translate(38, 108)' : 'translate(26, 94)'}>
        <path
          d="M6 18 L112 2 C122 0, 128 6, 128 14 L128 30 C128 36, 122 40, 114 42 L10 56 C4 57, 0 52, 0 46 L0 26 C0 22, 2 19, 6 18 Z"
          fill="url(#mp-hi-bookOrange)"
        />
        <path d="M10 34 L116 18 L116 32 L10 48 Z" fill="#FFF7ED" opacity="0.94" />
        <path d="M10 40 L114 24" stroke="#FDBA74" strokeWidth="1.5" opacity="0.7" />
      </g>

      {/* Top Royal Blue Book */}
      <g transform={isDesktop ? 'translate(46, 78)' : 'translate(32, 64)'}>
        <path
          d="M6 16 L108 0 C118 -2, 124 4, 124 12 L124 28 C124 34, 118 38, 110 40 L10 54 C4 55, 0 50, 0 44 L0 24 C0 20, 2 17, 6 16 Z"
          fill="url(#mp-hi-bookBlue)"
        />
        <path d="M10 32 L112 16 L112 30 L10 46 Z" fill="#EFF6FF" opacity="0.94" />
        <path d="M10 38 L110 22" stroke="#93C5FD" strokeWidth="1.5" opacity="0.75" />
      </g>

      {/* 3D Graduation Cap */}
      <g transform={isDesktop ? 'translate(54, 24)' : 'translate(42, 16)'}>
        <path
          d="M22 36 L22 58 C22 65, 44 72, 62 72 C80 72, 98 65, 98 58 L98 36 Z"
          fill="url(#mp-hi-capBase)"
        />
        <polygon points="60,8 122,32 60,56 -2,32" fill="url(#mp-hi-capTop)" />
        <polygon points="60,12 114,32 60,52 6,32" fill="#FFFFFF" opacity="0.14" />
        <circle cx="60" cy="31" r="4.5" fill="#FBBF24" />
        <path
          d="M60 31 Q88 37 98 50 L98 66"
          fill="none"
          stroke="#FBBF24"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <rect x="93.5" y="64" width="9" height="12" rx="4.5" fill="#F59E0B" />
      </g>

      {/* Desktop Pencil Cup */}
      {isDesktop && (
        <g transform="translate(206, 94)">
          <rect
            x="10"
            y="0"
            width="8"
            height="34"
            rx="3.5"
            fill="#FBBF24"
            transform="rotate(-10 14 16)"
          />
          <rect
            x="24"
            y="2"
            width="8"
            height="32"
            rx="3.5"
            fill="#818CF8"
            transform="rotate(10 28 18)"
          />
          <path
            d="M4 22 L42 22 L38 58 C37 64, 32 66, 23 66 C14 66, 9 64, 8 58 Z"
            fill="url(#mp-hi-cup)"
          />
          <ellipse cx="23" cy="22" rx="19" ry="5" fill="#C4B5FD" />
        </g>
      )}
    </svg>
  );
};

export const PlannerStudyIllustration: React.FC = () => (
  <svg
    viewBox="0 0 215 155"
    className="w-40 lg:w-48 h-auto shrink-0 select-none drop-shadow-[0_14px_24px_rgba(32,12,96,0.34)]"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="mp-pl-board" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFFFFF" />
        <stop offset="100%" stopColor="#EDE9FE" />
      </linearGradient>
      <linearGradient id="mp-pl-bookBlue" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#818CF8" />
        <stop offset="100%" stopColor="#4F46E5" />
      </linearGradient>
      <linearGradient id="mp-pl-bookAmber" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F97316" />
      </linearGradient>
      <linearGradient id="mp-pl-cup" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#C4B5FD" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
    </defs>

    <ellipse cx="105" cy="142" rx="80" ry="10" fill="#1E1055" opacity="0.28" />

    {/* Leaves */}
    <path d="M40 124 C18 112, 12 86, 28 66 C44 82, 48 106, 40 124 Z" fill="#DDD6FE" opacity="0.55" />
    <path d="M32 132 C12 128, 6 110, 16 94 C30 102, 38 118, 32 132 Z" fill="#C4B5FD" opacity="0.45" />

    {/* Tilted Spiral Checklist Pad */}
    <g transform="translate(64, 10) rotate(9)">
      <rect x="0" y="10" width="84" height="96" rx="16" fill="url(#mp-pl-board)" />
      {/* Spiral Rings */}
      <rect x="16" y="3" width="8" height="14" rx="4" fill="#8B5CF6" />
      <rect x="38" y="3" width="8" height="14" rx="4" fill="#8B5CF6" />
      <rect x="60" y="3" width="8" height="14" rx="4" fill="#8B5CF6" />
      {/* Checkmarks */}
      <path d="M16 36 L22 42 L33 30" fill="none" stroke="#7C3AED" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="34" width="28" height="5" rx="2.5" fill="#C4B5FD" />
      <path d="M16 58 L22 64 L33 52" fill="none" stroke="#7C3AED" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="56" width="24" height="5" rx="2.5" fill="#DDD6FE" />
      <path d="M16 80 L22 86 L33 74" fill="none" stroke="#8B5CF6" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="78" width="20" height="5" rx="2.5" fill="#DDD6FE" />
    </g>

    {/* Stacked Books */}
    <g transform="translate(26, 94)">
      <path d="M6 14 L96 2 C104 1, 108 6, 108 12 L108 26 C108 32, 102 35, 94 37 L10 47 C4 48, 0 43, 0 38 L0 20 C0 16, 2 14, 6 14 Z" fill="url(#mp-pl-bookAmber)" />
      <path d="M10 28 L98 16 L98 27 L10 39 Z" fill="#FFF7ED" opacity="0.95" />
    </g>
    <g transform="translate(34, 72)">
      <path d="M6 12 L90 2 C98 1, 102 6, 102 12 L102 24 C102 29, 96 33, 88 34 L10 44 C4 45, 0 40, 0 35 L0 18 C0 15, 2 13, 6 12 Z" fill="url(#mp-pl-bookBlue)" />
      <path d="M10 25 L92 15 L92 25 L10 36 Z" fill="#EFF6FF" opacity="0.95" />
    </g>

    {/* Pencil Cup */}
    <g transform="translate(148, 82)">
      <rect x="8" y="0" width="7" height="30" rx="3" fill="#FBBF24" transform="rotate(-10 12 14)" />
      <rect x="20" y="2" width="7" height="28" rx="3" fill="#60A5FA" transform="rotate(10 24 14)" />
      <path d="M4 20 L38 20 L34 52 C33 57, 29 59, 21 59 C13 59, 9 57, 8 52 Z" fill="url(#mp-pl-cup)" />
      <ellipse cx="21" cy="20" rx="17" ry="4.5" fill="#DDD6FE" />
    </g>
  </svg>
);

export const PerformanceChartIllustration: React.FC<{ compact?: boolean }> = ({
  compact = false,
}) => (
  <svg
    viewBox="0 0 215 150"
    className={
      compact
        ? 'w-28 sm:w-32 h-auto shrink-0 select-none drop-shadow-[0_12px_20px_rgba(32,12,96,0.36)]'
        : 'w-40 lg:w-48 h-auto shrink-0 select-none drop-shadow-[0_14px_24px_rgba(32,12,96,0.34)]'
    }
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="mp-pf-bar1" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#93C5FD" />
        <stop offset="100%" stopColor="#4F46E5" />
      </linearGradient>
      <linearGradient id="mp-pf-bar2" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#C4B5FD" />
        <stop offset="100%" stopColor="#7C3AED" />
      </linearGradient>
      <linearGradient id="mp-pf-bar3" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="mp-pf-arrow" x1="0%" y1="100%" x2="100%" y2="0%">
        <stop offset="0%" stopColor="#FDE047" />
        <stop offset="100%" stopColor="#F97316" />
      </linearGradient>
    </defs>

    <ellipse cx="105" cy="136" rx="82" ry="11" fill="#1E1055" opacity="0.30" />

    {/* 3D Rising Bars */}
    <rect x="24" y="88" width="26" height="42" rx="9" fill="url(#mp-pf-bar1)" />
    <rect x="28" y="92" width="18" height="6" rx="3" fill="#FFFFFF" opacity="0.28" />

    <rect x="58" y="66" width="26" height="64" rx="9" fill="url(#mp-pf-bar2)" />
    <rect x="62" y="70" width="18" height="6" rx="3" fill="#FFFFFF" opacity="0.28" />

    <rect x="92" y="42" width="26" height="88" rx="9" fill="url(#mp-pf-bar3)" />
    <rect x="96" y="46" width="18" height="6" rx="3" fill="#FFFFFF" opacity="0.32" />

    {/* Glowing Upward Trend Curve */}
    <path
      d="M26 70 Q64 56 108 24"
      fill="none"
      stroke="url(#mp-pf-arrow)"
      strokeWidth="6"
      strokeLinecap="round"
    />
    <path
      d="M98 20 L114 20 L108 35"
      fill="none"
      stroke="#FDE047"
      strokeWidth="5.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    />

    {/* 3D Bullseye Target with Dart */}
    <g transform="translate(154, 92)">
      <circle cx="0" cy="0" r="36" fill="#C4B5FD" opacity="0.95" />
      <circle cx="0" cy="0" r="28" fill="#FFFFFF" />
      <circle cx="0" cy="0" r="19" fill="#8B5CF6" />
      <circle cx="0" cy="0" r="10" fill="#FFFFFF" />
      <circle cx="0" cy="0" r="5" fill="#F59E0B" />
      {/* Golden Arrow Hit */}
      <line x1="2" y1="-2" x2="30" y2="-28" stroke="#F59E0B" strokeWidth="4.5" strokeLinecap="round" />
      <polygon points="24,-34 36,-34 33,-22" fill="#FDE047" />
    </g>
  </svg>
);
