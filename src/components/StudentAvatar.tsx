import React, { useState, useEffect, useMemo } from 'react';
import {
  AVATAR_PRESET_OPTIONS,
  type StudentProfile,
  type AvatarPresetOption,
} from '../utils/studentProfile.ts';

export const PresetAvatarSvg: React.FC<{ preset: AvatarPresetOption; className?: string }> = ({
  preset,
  className = 'w-full h-full',
}) => {
  const gradId = `martia-av-${preset.id}`;

  if (preset.variant === 'scholar') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={preset.bgFrom} />
            <stop offset="100%" stopColor={preset.bgTo} />
          </linearGradient>
        </defs>
        <rect width="120" height="120" fill={`url(#${gradId})`} />
        <polygon points="60,28 100,48 60,68 20,48" fill={preset.accent} />
        <path
          d="M36 58v18c0 9 11 16 24 16s24-7 24-16V58l-24 12-24-12z"
          fill={preset.shirtColor}
          opacity="0.92"
        />
        <line
          x1="94"
          y1="51"
          x2="94"
          y2="79"
          stroke={preset.accent}
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="94" cy="82" r="4.5" fill="#d97706" />
      </svg>
    );
  }

  if (preset.variant === 'book') {
    return (
      <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={preset.bgFrom} />
            <stop offset="100%" stopColor={preset.bgTo} />
          </linearGradient>
        </defs>
        <rect width="120" height="120" fill={`url(#${gradId})`} />
        <path
          d="M24 38c0-4 3-7 7-7h22c4 0 7 3 7 7v50c-5-4-12-6-20-6H31c-4 0-7-3-7-7V38z"
          fill={preset.accent}
        />
        <path
          d="M96 38c0-4-3-7-7-7H67c-4 0-7 3-7 7v50c5-4 12-6 20-6h9c4 0 7-3 7-7V38z"
          fill={preset.shirtColor}
        />
        <line
          x1="34"
          y1="46"
          x2="50"
          y2="46"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.85"
        />
        <line
          x1="34"
          y1="56"
          x2="48"
          y2="56"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.65"
        />
        <line
          x1="70"
          y1="46"
          x2="86"
          y2="46"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.85"
        />
        <line
          x1="72"
          y1="56"
          x2="86"
          y2="56"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.65"
        />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={preset.bgFrom} />
          <stop offset="100%" stopColor={preset.bgTo} />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#${gradId})`} />

      <path d="M22 120c2-24 18-36 38-36s36 12 38 36H22z" fill={preset.shirtColor} />
      <path
        d="M48 84l12 12 12-12"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />

      <rect x="52" y="69" width="16" height="17" rx="7" fill={preset.skinColor} />

      {preset.variant === 'hijab' && (
        <path
          d="M32 52c0-18 12-30 28-30s28 12 28 30v28c0 9-8 14-28 14S32 89 32 80V52z"
          fill={preset.hairColor}
        />
      )}

      <circle cx="60" cy="52" r="22" fill={preset.skinColor} />

      {preset.variant === 'classic' && (
        <path
          d="M37 49c1-16 11-26 24-26 14 0 22 9 23 25-5-6-12-9-22-9-11 0-19 4-25 10z"
          fill={preset.hairColor}
        />
      )}

      {preset.variant === 'glasses' && (
        <>
          <path
            d="M37 48c1-15 11-25 23-25 13 0 22 9 23 25-6-5-13-8-23-8-10 0-17 3-23 8z"
            fill={preset.hairColor}
          />
          <rect
            x="43"
            y="47"
            width="14"
            height="10"
            rx="4"
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.5"
          />
          <rect
            x="63"
            y="47"
            width="14"
            height="10"
            rx="4"
            fill="none"
            stroke="#1e293b"
            strokeWidth="2.5"
          />
          <line x1="57" y1="52" x2="63" y2="52" stroke="#1e293b" strokeWidth="2.5" />
        </>
      )}

      {preset.variant === 'cap' && (
        <>
          <path d="M36 44c2-14 12-22 24-22s22 8 24 22H36z" fill={preset.accent} />
          <path d="M35 44h53c4 0 7 2 7 5H35v-5z" fill={preset.shirtColor} />
        </>
      )}

      {preset.variant === 'curly' && (
        <g fill={preset.hairColor}>
          <circle cx="43" cy="34" r="9" />
          <circle cx="54" cy="28" r="10" />
          <circle cx="67" cy="29" r="10" />
          <circle cx="77" cy="35" r="8.5" />
          <circle cx="38" cy="43" r="6.5" />
          <circle cx="82" cy="43" r="6.5" />
        </g>
      )}

      <circle cx="51" cy="52" r="2.5" fill="#1e293b" />
      <circle cx="69" cy="52" r="2.5" fill="#1e293b" />
      <path
        d="M52 62c2.5 3.2 5.2 4.5 8 4.5s5.5-1.3 8-4.5"
        fill="none"
        stroke="#7c2d12"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
};

export const StudentAvatar: React.FC<{
  profile: StudentProfile;
  sizeClass?: string;
  roundedClass?: string;
}> = ({ profile, sizeClass = 'w-24 h-24', roundedClass = 'rounded-2xl' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [profile.customAvatarDataUrl, profile.avatarType]);

  const activePreset = useMemo(
    () =>
      AVATAR_PRESET_OPTIONS.find((p) => p.id === profile.avatarPresetId) ||
      AVATAR_PRESET_OPTIONS[0],
    [profile.avatarPresetId]
  );

  const showCustom =
    profile.avatarType === 'custom' && Boolean(profile.customAvatarDataUrl) && !imgFailed;

  return (
    <div
      className={`${sizeClass} ${roundedClass} overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0 select-none`}
    >
      {showCustom ? (
        <img
          src={profile.customAvatarDataUrl!}
          alt={`آواتار ${profile.fullName}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <PresetAvatarSvg preset={activePreset} />
      )}
    </div>
  );
};
