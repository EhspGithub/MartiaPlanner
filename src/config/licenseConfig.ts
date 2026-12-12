/**
 * MartiaPlanner — Offline Device-Bound Licensing Configuration
 *
 * IMPORTANT SECURITY NOTE:
 * - Only the Ed25519 PUBLIC KEY lives here. NEVER place the Private Key in this repo!
 * - Replace `DEFAULT_MARTIA_LICENSE_PUBLIC_KEY_B64` (or set `VITE_LICENSE_PUBLIC_KEY` at build time)
 *   with the 32-byte Base64 raw Ed25519 Public Key exported from Martia License Manager.
 */

export const LICENSE_PRODUCT_ID = 'martia-planner' as const;
export const LICENSE_SIGNING_DOMAIN = 'Martia-v1.' as const;
export const LICENSE_DEVICE_ID_PREFIX = 'MP1-' as const;
export const LICENSE_DEVICE_ID_REGEX = /^MP1-[A-Za-z0-9_-]{43}$/;

export type AppEdition = 'full' | 'demo';

/**
 * Build-time Edition Detection:
 * - Default (`full`): Local development & main MartiaPlanner repository (no Demo lock for owner/developer).
 * - Commercial (`demo`): Set `VITE_APP_EDITION=demo` when building for `MartiaPlanner-demo` / customer distribution.
 */
export function getBuildAppEdition(): AppEdition {
  try {
    const viteEdition = (import.meta as any)?.env?.VITE_APP_EDITION;
    if (typeof viteEdition === 'string' && viteEdition.trim().toLowerCase() === 'demo') {
      return 'demo';
    }
  } catch {
    // Ignore outside Vite runtime
  }
  try {
    const nodeEdition = typeof process !== 'undefined' ? process.env?.VITE_APP_EDITION : undefined;
    if (typeof nodeEdition === 'string' && nodeEdition.trim().toLowerCase() === 'demo') {
      return 'demo';
    }
  } catch {
    // Ignore in browser
  }
  return 'full';
}

/**
 * Production 32-byte raw Ed25519 Public Key (Base64URL without padding, 43 chars)
 * exported directly from Martia License Manager.
 * Can optionally be overridden at build time via `VITE_LICENSE_PUBLIC_KEY`.
 */
const DEFAULT_MARTIA_LICENSE_PUBLIC_KEY_B64 = '0JIRnDNeJ5r6tkMt4G4GQo5L31PAiN7ocla3EbruVvY';

export function getActiveLicensePublicKeyB64(): string {
  try {
    const fromEnv = (import.meta as any)?.env?.VITE_LICENSE_PUBLIC_KEY;
    if (typeof fromEnv === 'string' && fromEnv.trim().length >= 40) {
      return fromEnv.trim();
    }
  } catch {
    // Ignore outside Vite runtime
  }
  return DEFAULT_MARTIA_LICENSE_PUBLIC_KEY_B64;
}

export type LicenseTierId = 'demo' | 'student' | 'family' | 'family_plus' | 'professional';
export type LicensedDeviceRole = 'student' | 'parent' | 'advisor' | 'user';

export interface LicenseTierMeta {
  id: LicenseTierId;
  name: string;
  badge: string;
  maxDevices: number | null; // null = unlimited (demo)
  accessSummary: string;
  highlights: string[];
  recommended?: boolean;
}

export const LICENSE_TIERS: LicenseTierMeta[] = [
  {
    id: 'student',
    name: 'بسته دانش‌آموز (Student)',
    badge: '۱ دستگاه',
    maxDevices: 1,
    accessSummary: 'دسترسی کامل و نامحدود برای دستگاه دانش‌آموز',
    highlights: [
      'ثبت نامحدود دروس، برنامه‌ریزی و عملکرد روزانه',
      'پشتیبان‌گیری کامل و خروجی اطلاعات',
      'ارسال پیامک گزارش روزانه و شخصی‌سازی کامل تم‌ها',
    ],
  },
  {
    id: 'family',
    name: 'بسته خانوادگی (Family)',
    badge: '۲ دستگاه',
    maxDevices: 2,
    accessSummary: 'دانش‌آموز + یکی از والدین با همگام‌سازی زنده ابری',
    highlights: [
      '۲ لایسنس اختصاصی مجزا (گوشی دانش‌آموز + گوشی والدین)',
      'باز شدن کامل فضای ابری و مشاهده لحظه‌ای عملکرد فرزند',
      'تمامی امکانات دانش‌آموز + ارسال پیامک روزانه',
    ],
    recommended: true,
  },
  {
    id: 'family_plus',
    name: 'بسته خانواده پلاس (Family Plus)',
    badge: '۳ دستگاه',
    maxDevices: 3,
    accessSummary: 'دانش‌آموز، والدین و مشاور تحصیلی',
    highlights: [
      '۳ لایسنس مجزا زیرمجموعه یک خرید واحد',
      'فضای کاری مشترک با نقش‌های تفکیک‌شده (دانش‌آموز/والد/مشاور)',
      'پشتیبانی کامل از تمام گزارش‌های تحلیلی و پیامکی',
    ],
  },
  {
    id: 'professional',
    name: 'بسته حرفه‌ای (Professional)',
    badge: '۴ دستگاه',
    maxDevices: 4,
    accessSummary: 'موبایل و کامپیوتر با دسترسی‌های تعریف‌شده',
    highlights: [
      '۴ لایسنس مجزا برای نصب هم‌زمان روی گوشی و لپ‌تاپ/ویندوز',
      'همگام‌سازی آنلاین و آفلاین بین تمام دستگاه‌ها',
      'مناسب استفاده ترکیبی خانواده، مشاور و دسکتاپ',
    ],
  },
];

export const LICENSE_TIER_LABELS: Record<LicenseTierId, string> = {
  demo: 'نسخه دمو (آزمایشی)',
  student: 'بسته دانش‌آموز (۱ دستگاه)',
  family: 'بسته خانوادگی (۲ دستگاه)',
  family_plus: 'بسته خانواده پلاس (۳ دستگاه)',
  professional: 'بسته حرفه‌ای (۴ دستگاه)',
};

export const LICENSE_ROLE_LABELS: Record<LicensedDeviceRole, string> = {
  student: 'دانش‌آموز',
  parent: 'والدین',
  advisor: 'مشاور',
  user: 'کاربر',
};

/**
 * Demo Mode Feature Limits (transparent, non-destructive — never deletes user data)
 */
export const DEMO_LIMITS = {
  maxActiveSubjects: 3,
  allowCloudSync: false,
  allowSmsReports: false,
  allowBackupExport: false,
} as const;

/**
 * Editable Sales & Support Contact Details displayed in the "خرید لایسنس" panel.
 * Update these values with your real bank card / messaging handle before commercial release.
 */
export interface LicensePurchaseInfo {
  supportTitle: string;
  contactChannels: Array<{
    label: string;
    value: string;
    hint: string;
  }>;
  paymentNote: string;
  deliveryEta: string;
}

export const LICENSE_PURCHASE_INFO: LicensePurchaseInfo = {
  supportTitle: 'پشتیبانی و صدور لایسنس رسمی مارتیا پلنر',
  contactChannels: [
    {
      label: 'آیدی تلگرام پشتیبانی',
      value: 'https://t.me/dr_ehassanpour',
      hint: 'ارسال شناسه دستگاه، هماهنگی شماره کارت و ارسال رسید واریز',
    },
    {
      label: 'شماره تماس / پیامک پشتیبانی',
      value: '09149786202',
      hint: 'شماره کارت: به آیدی تلگرام یا این شماره پیام بدهید تا ارسال شود',
    },
  ],
  paymentNote:
    'برای دریافت شماره کارت، به آیدی تلگرام (dr_ehassanpour) یا شماره 09149786202 پیام بدهید. پس از واریز وجه، «شناسه اختصاصی دستگاه» و تصویر رسید پرداخت را ارسال کنید تا فایل لایسنس (.lic) اختصاصی همین دستگاه برایتان صادر شود.',
  deliveryEta: 'فایل لایسنس (.lic) به‌صورت اختصاصی برای همین دستگاه صادر و ارسال می‌شود و پس از فعال‌سازی کاملاً آفلاین کار می‌کند.',
};
