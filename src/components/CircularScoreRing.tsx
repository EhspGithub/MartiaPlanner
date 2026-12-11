import React, { useId } from 'react';
import { toPersianDigits } from '../utils/jalali.ts';

interface CircularScoreRingProps {
  /** Score percentage in 0..100 or null when pending */
  score: number | null;
  /** Short badge code shown underneath percentage inside ring, e.g. "(DS)" or "(E)" */
  codeLabel: string;
  /** Amber/gold gradient for DS, Cyan/sky gradient for E */
  tone: 'amber' | 'cyan';
  /** Ring outer diameter in px */
  size?: number;
  /** Stroke thickness in px */
  strokeWidth?: number;
}

export const CircularScoreRing: React.FC<CircularScoreRingProps> = ({
  score,
  codeLabel,
  tone,
  size = 112,
  strokeWidth = 9,
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `mp-ring-${tone}-${uid}`;

  const clamped = score !== null ? Math.max(0, Math.min(100, Math.round(score))) : 0;
  const center = size / 2;
  const radius = center - strokeWidth / 2 - 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    score === null ? circumference : circumference * (1 - clamped / 100);

  const isAmber = tone === 'amber';

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0 select-none"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <defs>
          {isAmber ? (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="52%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#F97316" />
            </linearGradient>
          ) : (
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22D3EE" />
              <stop offset="52%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#3B82F6" />
            </linearGradient>
          )}
        </defs>

        {/* Track */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="rgba(18, 10, 56, 0.24)"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth={strokeWidth}
        />

        {/* Progress Arc */}
        {score !== null && (
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
        )}
      </svg>

      {/* Center Label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-tight px-1.5">
        <span
          className={`${
            size <= 76
              ? 'text-[14.5px]'
              : size <= 90
              ? 'text-[17px]'
              : 'text-[20px] sm:text-[22px]'
          } font-black text-white tabular-nums tracking-tight`}
        >
          {score !== null ? `${toPersianDigits(clamped)}٪` : '—'}
        </span>
        <span
          className={`${
            size <= 76
              ? 'text-[9.5px]'
              : size <= 90
              ? 'text-[10px] mt-0.5'
              : 'text-[11px] sm:text-xs mt-0.5'
          } font-extrabold tracking-wide ${
            isAmber ? 'text-amber-300' : 'text-cyan-200'
          }`}
        >
          {codeLabel}
        </span>
      </div>
    </div>
  );
};
