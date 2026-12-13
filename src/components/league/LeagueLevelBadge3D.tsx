import React, { useId } from 'react';
import { toPersianDigits } from '../../utils/jalali.ts';

export interface LeagueMaterialVisual {
  shieldLight: string;
  shieldMid: string;
  shieldDark: string;
  rimLight: string;
  rimDark: string;
  wreathColor: string;
  cardBgLight: string;
  cardBgDark: string;
  cardBorderLight: string;
  cardBorderDark: string;
  dividerLight: string;
  dividerDark: string;
  labelTextClass: string;
  isDarkSurface?: boolean;
}

/**
 * Distinct 13-Level Material Identity Table (Stone -> Black Diamond)
 * Preserves recognizable metal/gemstone identity across ALL 5 app theme presets & Dark Mode.
 */
const LEVEL_MATERIAL_MAP: Record<number, LeagueMaterialVisual> = {
  // 1. Stone — خاکستری سنگی
  1: {
    shieldLight: '#d6d3d1',
    shieldMid: '#8b8682',
    shieldDark: '#44403c',
    rimLight: '#f5f5f4',
    rimDark: '#57534e',
    wreathColor: '#78716c',
    cardBgLight: 'linear-gradient(135deg, #f3f2f1 0%, #eae8e6 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(41,37,36,0.92) 0%, rgba(28,25,23,0.94) 100%)',
    cardBorderLight: 'rgba(168, 162, 158, 0.45)',
    cardBorderDark: 'rgba(120, 113, 108, 0.45)',
    dividerLight: 'rgba(120, 113, 108, 0.22)',
    dividerDark: 'rgba(168, 162, 158, 0.18)',
    labelTextClass: 'text-stone-800 dark:text-stone-200',
  },
  // 2. Copper — مسی گرم
  2: {
    shieldLight: '#fdba74',
    shieldMid: '#cf6f3c',
    shieldDark: '#8c3b19',
    rimLight: '#ffedd5',
    rimDark: '#9a3412',
    wreathColor: '#c26d3a',
    cardBgLight: 'linear-gradient(135deg, #fdf0e8 0%, #f9dfd1 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(67,29,15,0.72) 0%, rgba(42,19,12,0.88) 100%)',
    cardBorderLight: 'rgba(217, 119, 87, 0.42)',
    cardBorderDark: 'rgba(194, 109, 58, 0.45)',
    dividerLight: 'rgba(180, 83, 45, 0.18)',
    dividerDark: 'rgba(251, 146, 60, 0.2)',
    labelTextClass: 'text-orange-950 dark:text-orange-200',
  },
  // 3. Iron — خاکستری فلزی مایل به آبی
  3: {
    shieldLight: '#e2e8f0',
    shieldMid: '#7c90a8',
    shieldDark: '#3b4d63',
    rimLight: '#f8fafc',
    rimDark: '#475569',
    wreathColor: '#64748b',
    cardBgLight: 'linear-gradient(135deg, #edf2f9 0%, #dde6f3 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(30,41,59,0.88) 0%, rgba(21,31,48,0.92) 100%)',
    cardBorderLight: 'rgba(100, 116, 139, 0.38)',
    cardBorderDark: 'rgba(100, 116, 139, 0.48)',
    dividerLight: 'rgba(71, 85, 105, 0.18)',
    dividerDark: 'rgba(148, 163, 184, 0.2)',
    labelTextClass: 'text-slate-800 dark:text-slate-200',
  },
  // 4. Bronze — برنزی و کهربایی
  4: {
    shieldLight: '#fde68a',
    shieldMid: '#d97706',
    shieldDark: '#7c2d12',
    rimLight: '#fef3c7',
    rimDark: '#92400e',
    wreathColor: '#b45309',
    cardBgLight: 'linear-gradient(135deg, #fef6e4 0%, #fce8c5 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(69,36,10,0.75) 0%, rgba(45,23,8,0.9) 100%)',
    cardBorderLight: 'rgba(217, 119, 6, 0.38)',
    cardBorderDark: 'rgba(217, 119, 6, 0.45)',
    dividerLight: 'rgba(180, 83, 9, 0.18)',
    dividerDark: 'rgba(245, 158, 11, 0.2)',
    labelTextClass: 'text-amber-950 dark:text-amber-200',
  },
  // 5. Nickel — نقره‌ای با ته‌رنگ سبز ملایم (مطابق مرجع بصری)
  5: {
    shieldLight: '#a7f3d0',
    shieldMid: '#22c55e',
    shieldDark: '#15803d',
    rimLight: '#ecfdf5',
    rimDark: '#166534',
    wreathColor: '#16a34a',
    cardBgLight: 'linear-gradient(135deg, #e7f9f1 0%, #d4f3e5 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(16,52,38,0.82) 0%, rgba(11,36,28,0.92) 100%)',
    cardBorderLight: 'rgba(34, 197, 94, 0.35)',
    cardBorderDark: 'rgba(52, 211, 153, 0.4)',
    dividerLight: 'rgba(21, 128, 61, 0.18)',
    dividerDark: 'rgba(74, 222, 128, 0.18)',
    labelTextClass: 'text-emerald-950 dark:text-emerald-200',
  },
  // 6. Silver — نقره‌ای روشن
  6: {
    shieldLight: '#f8fafc',
    shieldMid: '#94a3b8',
    shieldDark: '#475569',
    rimLight: '#ffffff',
    rimDark: '#64748b',
    wreathColor: '#94a3b8',
    cardBgLight: 'linear-gradient(135deg, #f3f6fa 0%, #e4eaf2 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(44,54,70,0.85) 0%, rgba(28,36,49,0.92) 100%)',
    cardBorderLight: 'rgba(148, 163, 184, 0.5)',
    cardBorderDark: 'rgba(148, 163, 184, 0.45)',
    dividerLight: 'rgba(100, 116, 139, 0.2)',
    dividerDark: 'rgba(203, 213, 225, 0.2)',
    labelTextClass: 'text-slate-800 dark:text-slate-100',
  },
  // 7. Titanium — تیتانیوم آبی-فولادی
  7: {
    shieldLight: '#bae6fd',
    shieldMid: '#3b82f6',
    shieldDark: '#1e3a8a',
    rimLight: '#e0f2fe',
    rimDark: '#1d4ed8',
    wreathColor: '#2563eb',
    cardBgLight: 'linear-gradient(135deg, #e8f2ff 0%, #d8e8ff 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(23,43,78,0.85) 0%, rgba(15,28,54,0.92) 100%)',
    cardBorderLight: 'rgba(59, 130, 246, 0.35)',
    cardBorderDark: 'rgba(96, 165, 250, 0.42)',
    dividerLight: 'rgba(37, 99, 235, 0.16)',
    dividerDark: 'rgba(96, 165, 250, 0.2)',
    labelTextClass: 'text-blue-950 dark:text-sky-200',
  },
  // 8. Gold — طلایی درخشان
  8: {
    shieldLight: '#fef08a',
    shieldMid: '#eab308',
    shieldDark: '#a16207',
    rimLight: '#fef9c3',
    rimDark: '#854d0e',
    wreathColor: '#ca8a04',
    cardBgLight: 'linear-gradient(135deg, #fefce4 0%, #fdf2b8 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(66,50,10,0.82) 0%, rgba(44,33,7,0.92) 100%)',
    cardBorderLight: 'rgba(234, 179, 8, 0.45)',
    cardBorderDark: 'rgba(234, 179, 8, 0.48)',
    dividerLight: 'rgba(161, 98, 7, 0.18)',
    dividerDark: 'rgba(250, 204, 21, 0.2)',
    labelTextClass: 'text-yellow-950 dark:text-yellow-200',
  },
  // 9. Emerald — زمردی
  9: {
    shieldLight: '#6ee7b7',
    shieldMid: '#059669',
    shieldDark: '#064e3b',
    rimLight: '#d1fae5',
    rimDark: '#047857',
    wreathColor: '#059669',
    cardBgLight: 'linear-gradient(135deg, #e2fbf2 0%, #c8f5e6 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(6,60,46,0.86) 0%, rgba(4,40,32,0.94) 100%)',
    cardBorderLight: 'rgba(16, 185, 129, 0.4)',
    cardBorderDark: 'rgba(16, 185, 129, 0.45)',
    dividerLight: 'rgba(5, 150, 105, 0.2)',
    dividerDark: 'rgba(52, 211, 153, 0.2)',
    labelTextClass: 'text-emerald-950 dark:text-emerald-200',
  },
  // 10. Platinum — پلاتینیوم فیروزه‌ای
  10: {
    shieldLight: '#a5f3fc',
    shieldMid: '#06b6d4',
    shieldDark: '#155e75',
    rimLight: '#ecfeff',
    rimDark: '#0e7490',
    wreathColor: '#0891b2',
    cardBgLight: 'linear-gradient(135deg, #e5fafe 0%, #cff4fb 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(14,57,72,0.86) 0%, rgba(10,38,52,0.94) 100%)',
    cardBorderLight: 'rgba(6, 182, 212, 0.38)',
    cardBorderDark: 'rgba(34, 211, 238, 0.42)',
    dividerLight: 'rgba(8, 145, 178, 0.18)',
    dividerDark: 'rgba(34, 211, 238, 0.2)',
    labelTextClass: 'text-cyan-950 dark:text-cyan-200',
  },
  // 11. Ruby — یاقوت سرخ
  11: {
    shieldLight: '#fda4af',
    shieldMid: '#e11d48',
    shieldDark: '#881337',
    rimLight: '#ffe4e6',
    rimDark: '#9f1239',
    wreathColor: '#e11d48',
    cardBgLight: 'linear-gradient(135deg, #fff0f2 0%, #ffdde3 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(76,13,34,0.84) 0%, rgba(50,9,24,0.94) 100%)',
    cardBorderLight: 'rgba(225, 29, 72, 0.35)',
    cardBorderDark: 'rgba(251, 113, 133, 0.42)',
    dividerLight: 'rgba(190, 18, 60, 0.18)',
    dividerDark: 'rgba(251, 113, 133, 0.2)',
    labelTextClass: 'text-rose-950 dark:text-rose-200',
  },
  // 12. Diamond — الماس آسمانی
  12: {
    shieldLight: '#e0f2fe',
    shieldMid: '#38bdf8',
    shieldDark: '#0369a1',
    rimLight: '#f0f9ff',
    rimDark: '#0284c7',
    wreathColor: '#0284c7',
    cardBgLight: 'linear-gradient(135deg, #eaf6ff 0%, #d5ecff 100%)',
    cardBgDark: 'linear-gradient(135deg, rgba(12,56,92,0.88) 0%, rgba(10,36,66,0.95) 100%)',
    cardBorderLight: 'rgba(14, 165, 233, 0.42)',
    cardBorderDark: 'rgba(56, 189, 248, 0.48)',
    dividerLight: 'rgba(2, 132, 199, 0.2)',
    dividerDark: 'rgba(56, 189, 248, 0.22)',
    labelTextClass: 'text-sky-950 dark:text-sky-100',
  },
  // 13. Black Diamond — الماس سیاه / کربونادو (اسطوره‌ای)
  13: {
    shieldLight: '#c4b5fd',
    shieldMid: '#312e81',
    shieldDark: '#09090b',
    rimLight: '#e9d5ff',
    rimDark: '#7c3aed',
    wreathColor: '#a855f7',
    cardBgLight: 'linear-gradient(135deg, #18181b 0%, #27272a 52%, #1e1b4b 100%)',
    cardBgDark: 'linear-gradient(135deg, #09090b 0%, #18181b 55%, #1e1b4b 100%)',
    cardBorderLight: 'rgba(168, 85, 247, 0.65)',
    cardBorderDark: 'rgba(168, 85, 247, 0.65)',
    dividerLight: 'rgba(196, 181, 253, 0.22)',
    dividerDark: 'rgba(196, 181, 253, 0.22)',
    labelTextClass: 'text-violet-100',
    isDarkSurface: true,
  },
};

export function getLeagueMaterialVisual(levelNumber: number): LeagueMaterialVisual {
  return LEVEL_MATERIAL_MAP[levelNumber] || LEVEL_MATERIAL_MAP[1];
}

export interface LeagueLevelBadge3DProps {
  levelNumber: number;
  size?: 'sm' | 'md' | 'lg';
  stepNumber?: 1 | 2 | 3;
  showStepRoman?: boolean;
}

const STEP_ROMAN: Record<1 | 2 | 3, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
};

/**
 * Unified 3D-style faceted Shield Crest SVG with material gradient, bevel highlight & laurel wreath.
 * Lightweight inline SVG (zero network/asset dependencies, crisp at any DPR, theme-safe).
 */
export const LeagueLevelBadge3D: React.FC<LeagueLevelBadge3DProps> = ({
  levelNumber,
  size = 'md',
  stepNumber,
  showStepRoman = false,
}) => {
  const reactId = useId().replace(/:/g, '');
  const mat = getLeagueMaterialVisual(levelNumber);
  const uid = `mp-shield-${levelNumber}-${reactId}`;
  const dim = size === 'sm' ? 42 : size === 'lg' ? 66 : 54;
  const hasLaurel = levelNumber >= 2;
  const hasCrownGem = levelNumber >= 8;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: dim, height: dim }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 80 80"
        width={dim}
        height={dim}
        className="drop-shadow-[0_4px_7px_rgba(15,23,42,0.18)]"
      >
        <defs>
          <linearGradient id={`${uid}-face`} x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor={mat.shieldLight} />
            <stop offset="48%" stopColor={mat.shieldMid} />
            <stop offset="100%" stopColor={mat.shieldDark} />
          </linearGradient>
          <linearGradient id={`${uid}-rim`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={mat.rimLight} />
            <stop offset="100%" stopColor={mat.rimDark} />
          </linearGradient>
          <linearGradient id={`${uid}-shine`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.62" />
            <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle Laurel Wreath framing (Levels 2..13) */}
        {hasLaurel && (
          <g fill="none" stroke={mat.wreathColor} strokeWidth="2.4" strokeLinecap="round" opacity="0.88">
            <path d="M16 56 C10 47, 10 34, 15 24" />
            <path d="M64 56 C70 47, 70 34, 65 24" />
            <path d="M12 45 L18 42 M11 36 L17 34 M14 27 L19 28" />
            <path d="M68 45 L62 42 M69 36 L63 34 M66 27 L61 28" />
            <path d="M22 65 C18 61, 16 58, 16 56" />
            <path d="M58 65 C62 61, 64 58, 64 56" />
          </g>
        )}

        {/* Outer Beveled Shield Rim */}
        <path
          d="M40 8 L63 17 V39 C63 54 53 65 40 72 C27 65 17 54 17 39 V17 Z"
          fill={`url(#${uid}-rim)`}
        />

        {/* Inner 3D Faceted Shield Core */}
        <path
          d="M40 12.5 L59 20 V38.5 C59 51 50.5 60.5 40 66.8 C29.5 60.5 21 51 21 38.5 V20 Z"
          fill={`url(#${uid}-face)`}
        />

        {/* Left/Right Facet Split for 3D Depth */}
        <path
          d="M40 12.5 L59 20 V38.5 C59 51 50.5 60.5 40 66.8 Z"
          fill="#000000"
          opacity="0.14"
        />

        {/* Top Specular Gloss Highlight */}
        <path
          d="M40 13.5 L57 20.5 V34 C49 38 31 38 23 34 V20.5 Z"
          fill={`url(#${uid}-shine)`}
        />

        {/* Crown Gem Accent on High Levels (Gold .. Black Diamond) */}
        {hasCrownGem && (
          <polygon
            points="40,4 45,10 40,14 35,10"
            fill={mat.rimLight}
            stroke={mat.shieldDark}
            strokeWidth="1"
          />
        )}

        {/* Center Emblem: Step Roman Numeral (for Progress Card) or Level Number / Facet Diamond */}
        {showStepRoman && stepNumber ? (
          <text
            x="40"
            y="46"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="20"
            fontWeight="900"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
            style={{ textShadow: '0 1px 2px rgba(0,0,0,0.45)' }}
          >
            {STEP_ROMAN[stepNumber]}
          </text>
        ) : (
          <>
            <polygon
              points="40,26 50,39 40,52 30,39"
              fill="#ffffff"
              opacity="0.22"
            />
            <text
              x="40"
              y="44"
              textAnchor="middle"
              fill="#ffffff"
              fontSize="16"
              fontWeight="900"
              fontFamily="Vazirmatn, system-ui, sans-serif"
            >
              {toPersianDigits(levelNumber)}
            </text>
          </>
        )}
      </svg>
    </div>
  );
};
