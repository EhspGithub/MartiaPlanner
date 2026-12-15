import { gatewayAccepted, SMS_UNCONFIRMED } from '../utils/smsResponse.ts';
/**
 * MartiaPlanner — Daily SMS Performance Report Service & Scheduler
 *
 * Supports major Iranian SMS gateways (FarazSMS / IPPanel, Kavenegar, MeliPayamak,
 * SMS.ir, and Custom Webhook/REST API), customizable Persian daily report templates,
 * daily or weekday scheduling, and anti-duplicate daily dispatch tracking.
 */
import { safeGetItem, safeSetItem } from '../utils/safeStorage.ts';
import {
  getTodayISO,
  formatJalaliWeekdaySlash,
  toPersianDigits,
  formatHoursAndMinutesPersian,
} from '../utils/jalali.ts';
import {
  evaluateDayPerformance,
  calculateXpFromPlans,
} from '../utils/analyticsEngine.ts';
import { loadStudentProfile } from '../utils/studentProfile.ts';
import { api } from './api.ts';
import type { ActivityCategory } from '../types.ts';

export type SmsProviderId =
  | 'farazsms'
  | 'kavenegar'
  | 'melipayamak'
  | 'smsir'
  | 'custom';

export type SmsScheduleMode = 'daily' | 'custom_days';

export interface SmsReportMetricsSelection {
  includeStudentAndDate: boolean;
  includeDailyScoreDS: boolean;
  includeEducationalScoreE: boolean;
  includeStudyMinutes: boolean;
  includeExercisesCount: boolean;
  includeCompletedTasks: boolean;
  includeLearningQualityL: boolean;
  includeRestrictedControlC: boolean;
  includeDailyXp: boolean;
  includeSubjectsList: boolean;
}

export interface SmsReportSettings {
  enabled: boolean;
  provider: SmsProviderId;
  senderNumber: string;
  username: string;
  password: string;
  apiKey: string;
  patternCode: string;
  customEndpointUrl: string;
  recipientPhone: string;
  secondaryPhone: string;
  scheduleMode: SmsScheduleMode;
  /** Persian weekday indices: 0=شنبه, 1=یکشنبه, 2=دوشنبه, 3=سه‌شنبه, 4=چهارشنبه, 5=پنجشنبه, 6=جمعه */
  scheduleDays: number[];
  /** 24-hour HH:mm string, e.g. '21:30' */
  sendTime: string;
  skipIfNoPlansToday: boolean;
  metrics: SmsReportMetricsSelection;
  customFooter: string;
}

export interface SmsDispatchLogEntry {
  id: string;
  sentAtIso: string;
  dateIso: string;
  provider: SmsProviderId;
  recipients: string[];
  kind: 'scheduled' | 'manual' | 'test';
  success: boolean;
  messagePreview: string;
  detail: string;
}

export interface SmsProviderDefinition {
  id: SmsProviderId;
  name: string;
  shortDesc: string;
  needsApiKey: boolean;
  needsUsernamePassword: boolean;
  needsSenderNumber: boolean;
  supportsPatternCode: boolean;
  needsCustomEndpoint: boolean;
  apiKeyLabel: string;
  senderPlaceholder: string;
  patternHint: string;
  docsHint: string;
}

export const SMS_PROVIDERS: SmsProviderDefinition[] = [
  {
    id: 'farazsms',
    name: 'فراز اس‌ام‌اس (IPPanel)',
    shortDesc: 'ارسال با کلید API یا پترن خدماتی IPPanel / فراز اس‌ام‌اس',
    needsApiKey: true,
    needsUsernamePassword: false,
    needsSenderNumber: true,
    supportsPatternCode: true,
    needsCustomEndpoint: false,
    apiKeyLabel: 'کلید دسترسی (API Key / Token)',
    senderPlaceholder: 'مثلاً +983000505 یا 3000505',
    patternHint: 'اختیاری — برای عبور از بلک‌لیست مخابراتی با متغیر message',
    docsHint: 'کلید API را از پنل فراز اس‌ام‌اس ← توسعه‌دهندگان ← کلیدهای دسترسی دریافت کنید.',
  },
  {
    id: 'kavenegar',
    name: 'کاوه‌نگار (Kavenegar)',
    shortDesc: 'سرویس وب‌سرویس پیامکی کاوه‌نگار',
    needsApiKey: true,
    needsUsernamePassword: false,
    needsSenderNumber: true,
    supportsPatternCode: true,
    needsCustomEndpoint: false,
    apiKeyLabel: 'کلید API کاوه‌نگار',
    senderPlaceholder: 'مثلاً 10008663 یا 2000500666',
    patternHint: 'اختیاری — نام الگوی Lookup در کاوه‌نگار',
    docsHint: 'کلید API را از داشبورد کاوه‌نگار ← حساب کاربری کپی کنید.',
  },
  {
    id: 'melipayamak',
    name: 'ملی‌پیامک (MeliPayamak)',
    shortDesc: 'ارسال از طریق نام کاربری/رمز یا کلید API ملی‌پیامک',
    needsApiKey: true,
    needsUsernamePassword: true,
    needsSenderNumber: true,
    supportsPatternCode: true,
    needsCustomEndpoint: false,
    apiKeyLabel: 'کلید API (اختیاری در صورت ورود رمز عبور)',
    senderPlaceholder: 'مثلاً 50004001...',
    patternHint: 'اختیاری — کد متن خدماتی (BodyId)',
    docsHint: 'نام کاربری و رمز وب‌سرویس (یا کلید API) را از پنل ملی‌پیامک وارد کنید.',
  },
  {
    id: 'smsir',
    name: 'اس‌ام‌اس.آی‌آر (SMS.ir)',
    shortDesc: 'سرویس REST جدید SMS.ir نسخه ۱',
    needsApiKey: true,
    needsUsernamePassword: false,
    needsSenderNumber: true,
    supportsPatternCode: true,
    needsCustomEndpoint: false,
    apiKeyLabel: 'کلید X-API-KEY',
    senderPlaceholder: 'مثلاً 30007732...',
    patternHint: 'اختیاری — شناسه قالب Verify (TemplateId)',
    docsHint: 'کلید X-API-KEY را از پنل SMS.ir ← توسعه‌دهندگان ← کلیدهای API دریافت کنید.',
  },
  {
    id: 'custom',
    name: 'سرویس سفارشی (Webhook / REST)',
    shortDesc: 'اتصال به هر سرویس پیامکی یا وب‌هوک دلخواه با درخواست POST JSON',
    needsApiKey: true,
    needsUsernamePassword: true,
    needsSenderNumber: true,
    supportsPatternCode: false,
    needsCustomEndpoint: true,
    apiKeyLabel: 'توکن احراز هویت (Bearer / API Key — اختیاری)',
    senderPlaceholder: 'شماره خط فرستنده',
    patternHint: '',
    docsHint: 'درخواست POST با بدنه JSON شامل { sender, recipients, message, date } ارسال می‌شود.',
  },
];

export const PERSIAN_WEEKDAYS_SCHEDULE: Array<{ idx: number; label: string; short: string }> = [
  { idx: 0, label: 'شنبه', short: 'ش' },
  { idx: 1, label: 'یکشنبه', short: '۱ش' },
  { idx: 2, label: 'دوشنبه', short: '۲ش' },
  { idx: 3, label: 'سه‌شنبه', short: '۳ش' },
  { idx: 4, label: 'چهارشنبه', short: '۴ش' },
  { idx: 5, label: 'پنجشنبه', short: '۵ش' },
  { idx: 6, label: 'جمعه', short: 'ج' },
];

export const SMS_SETTINGS_STORAGE_KEY = 'martia_sms_report_settings_v1';
export const SMS_HISTORY_STORAGE_KEY = 'martia_sms_dispatch_history_v1';
export const SMS_LAST_SCHEDULED_DATE_KEY = 'martia_sms_last_scheduled_date_v1';
export const SMS_SETTINGS_CHANGED_EVENT = 'martia:sms-settings-changed';

export const DEFAULT_SMS_METRICS: SmsReportMetricsSelection = {
  includeStudentAndDate: true,
  includeDailyScoreDS: true,
  includeEducationalScoreE: true,
  includeStudyMinutes: true,
  includeExercisesCount: true,
  includeCompletedTasks: true,
  includeLearningQualityL: true,
  includeRestrictedControlC: false,
  includeDailyXp: true,
  includeSubjectsList: false,
};

export const DEFAULT_SMS_SETTINGS: SmsReportSettings = {
  enabled: false,
  provider: 'farazsms',
  senderNumber: '',
  username: '',
  password: '',
  apiKey: '',
  patternCode: '',
  customEndpointUrl: '',
  recipientPhone: '',
  secondaryPhone: '',
  scheduleMode: 'daily',
  scheduleDays: [0, 1, 2, 3, 4, 5, 6],
  sendTime: '21:30',
  skipIfNoPlansToday: true,
  metrics: { ...DEFAULT_SMS_METRICS },
  customFooter: 'مارتیا پلنر',
};

const VALID_PROVIDERS = new Set<SmsProviderId>([
  'farazsms',
  'kavenegar',
  'melipayamak',
  'smsir',
  'custom',
]);

export function toEnglishDigits(raw: string): string {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
}

/**
 * Normalizes Iranian mobile phone numbers into standard `09XXXXXXXXX` format.
 */
export function normalizeIranMobile(raw: string): string {
  const digits = toEnglishDigits(raw).replace(/[^\d+]/g, '');
  if (!digits) return '';
  if (digits.startsWith('+98') && digits.length === 13) {
    return '0' + digits.slice(3);
  }
  if (digits.startsWith('0098') && digits.length === 14) {
    return '0' + digits.slice(4);
  }
  if (digits.startsWith('98') && digits.length === 12) {
    return '0' + digits.slice(2);
  }
  if (digits.startsWith('9') && digits.length === 10) {
    return '0' + digits;
  }
  return digits.replace(/^\+/, '');
}

export function isValidIranMobile(raw: string): boolean {
  const normalized = normalizeIranMobile(raw);
  return /^09\d{9}$/.test(normalized);
}

export function normalizeSmsSettings(raw: unknown): SmsReportSettings {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, any>) : {};
  const provider: SmsProviderId = VALID_PROVIDERS.has(obj.provider)
    ? obj.provider
    : 'farazsms';
  const scheduleMode: SmsScheduleMode =
    obj.scheduleMode === 'custom_days' ? 'custom_days' : 'daily';

  const rawDays = Array.isArray(obj.scheduleDays)
    ? obj.scheduleDays
        .map((d: any) => Number(d))
        .filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
    : DEFAULT_SMS_SETTINGS.scheduleDays;
  const uniqueDays = Array.from(new Set(rawDays)).sort((a, b) => a - b);

  const rawTime = typeof obj.sendTime === 'string' ? toEnglishDigits(obj.sendTime).trim() : '';
  const sendTime = /^\d{2}:\d{2}$/.test(rawTime) ? rawTime : DEFAULT_SMS_SETTINGS.sendTime;

  const rawMetrics = obj.metrics && typeof obj.metrics === 'object' ? obj.metrics : {};

  return {
    enabled: Boolean(obj.enabled),
    provider,
    senderNumber: toEnglishDigits(String(obj.senderNumber || '')).trim(),
    username: String(obj.username || '').trim(),
    password: String(obj.password || ''),
    apiKey: String(obj.apiKey || '').trim(),
    patternCode: String(obj.patternCode || '').trim(),
    customEndpointUrl: String(obj.customEndpointUrl || '').trim(),
    recipientPhone: normalizeIranMobile(String(obj.recipientPhone || '')),
    secondaryPhone: normalizeIranMobile(String(obj.secondaryPhone || '')),
    scheduleMode,
    scheduleDays: uniqueDays.length > 0 ? uniqueDays : [0, 1, 2, 3, 4, 5, 6],
    sendTime,
    skipIfNoPlansToday:
      obj.skipIfNoPlansToday !== undefined ? Boolean(obj.skipIfNoPlansToday) : true,
    metrics: {
      includeStudentAndDate:
        rawMetrics.includeStudentAndDate !== undefined
          ? Boolean(rawMetrics.includeStudentAndDate)
          : DEFAULT_SMS_METRICS.includeStudentAndDate,
      includeDailyScoreDS:
        rawMetrics.includeDailyScoreDS !== undefined
          ? Boolean(rawMetrics.includeDailyScoreDS)
          : DEFAULT_SMS_METRICS.includeDailyScoreDS,
      includeEducationalScoreE:
        rawMetrics.includeEducationalScoreE !== undefined
          ? Boolean(rawMetrics.includeEducationalScoreE)
          : DEFAULT_SMS_METRICS.includeEducationalScoreE,
      includeStudyMinutes:
        rawMetrics.includeStudyMinutes !== undefined
          ? Boolean(rawMetrics.includeStudyMinutes)
          : DEFAULT_SMS_METRICS.includeStudyMinutes,
      includeExercisesCount:
        rawMetrics.includeExercisesCount !== undefined
          ? Boolean(rawMetrics.includeExercisesCount)
          : DEFAULT_SMS_METRICS.includeExercisesCount,
      includeCompletedTasks:
        rawMetrics.includeCompletedTasks !== undefined
          ? Boolean(rawMetrics.includeCompletedTasks)
          : DEFAULT_SMS_METRICS.includeCompletedTasks,
      includeLearningQualityL:
        rawMetrics.includeLearningQualityL !== undefined
          ? Boolean(rawMetrics.includeLearningQualityL)
          : DEFAULT_SMS_METRICS.includeLearningQualityL,
      includeRestrictedControlC:
        rawMetrics.includeRestrictedControlC !== undefined
          ? Boolean(rawMetrics.includeRestrictedControlC)
          : DEFAULT_SMS_METRICS.includeRestrictedControlC,
      includeDailyXp:
        rawMetrics.includeDailyXp !== undefined
          ? Boolean(rawMetrics.includeDailyXp)
          : DEFAULT_SMS_METRICS.includeDailyXp,
      includeSubjectsList:
        rawMetrics.includeSubjectsList !== undefined
          ? Boolean(rawMetrics.includeSubjectsList)
          : DEFAULT_SMS_METRICS.includeSubjectsList,
    },
    customFooter:
      typeof obj.customFooter === 'string'
        ? obj.customFooter.trim().slice(0, 60)
        : DEFAULT_SMS_SETTINGS.customFooter,
  };
}

export function loadSmsSettings(): SmsReportSettings {
  try {
    const raw = safeGetItem(SMS_SETTINGS_STORAGE_KEY);
    if (!raw) return normalizeSmsSettings(null);
    return normalizeSmsSettings(JSON.parse(raw));
  } catch {
    return normalizeSmsSettings(null);
  }
}

export function saveSmsSettings(next: SmsReportSettings): SmsReportSettings {
  const normalized = normalizeSmsSettings(next);
  safeSetItem(SMS_SETTINGS_STORAGE_KEY, JSON.stringify(normalized));
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SMS_SETTINGS_CHANGED_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function loadSmsHistory(): SmsDispatchLogEntry[] {
  try {
    const raw = safeGetItem(SMS_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

function appendSmsHistory(entry: SmsDispatchLogEntry): void {
  const prev = loadSmsHistory();
  const next = [entry, ...prev].slice(0, 30);
  safeSetItem(SMS_HISTORY_STORAGE_KEY, JSON.stringify(next));
}

export function clearSmsHistory(): void {
  safeSetItem(SMS_HISTORY_STORAGE_KEY, '[]');
}

export function getProviderDefinition(id: SmsProviderId): SmsProviderDefinition {
  return SMS_PROVIDERS.find((p) => p.id === id) || SMS_PROVIDERS[0];
}

/**
 * Calculates Persian/Unicode SMS length and segment count (70 chars single, 67 chars multi-part).
 */
export function calculatePersianSmsSegments(text: string): {
  chars: number;
  segments: number;
  isUnicode: boolean;
} {
  const chars = text.length;
  const isUnicode = /[^\x00-\x7F]/.test(text);
  if (chars === 0) return { chars: 0, segments: 0, isUnicode };
  if (isUnicode) {
    const segments = chars <= 70 ? 1 : Math.ceil(chars / 67);
    return { chars, segments, isUnicode: true };
  }
  const segments = chars <= 160 ? 1 : Math.ceil(chars / 153);
  return { chars, segments, isUnicode: false };
}

export interface DailySmsReportSnapshot {
  studentName: string;
  dateLabel: string;
  dailyScoreDS: number;
  educationalScoreE: number;
  actualStudyMinutes: number;
  predictedStudyMinutes: number;
  exercisesCount: number;
  completedTasks: number;
  totalTasks: number;
  learningQualityL: number | null;
  restrictedControlC: number | null;
  dailyXp: number;
  studiedSubjects: string[];
}

export function composeDailySmsReportText(
  snapshot: DailySmsReportSnapshot,
  metrics: SmsReportMetricsSelection,
  customFooter: string
): string {
  const lines: string[] = [];

  if (metrics.includeStudentAndDate) {
    lines.push(`گزارش ${snapshot.studentName} (${snapshot.dateLabel})`);
  }

  const scoreParts: string[] = [];
  if (metrics.includeDailyScoreDS) {
    scoreParts.push(`امتیاز روز: ${toPersianDigits(Math.round(snapshot.dailyScoreDS))}٪`);
  }
  if (metrics.includeEducationalScoreE) {
    scoreParts.push(`آموزشی: ${toPersianDigits(Math.round(snapshot.educationalScoreE))}٪`);
  }
  if (scoreParts.length > 0) {
    lines.push(scoreParts.join(' | '));
  }

  if (metrics.includeStudyMinutes) {
    const actualStr = formatHoursAndMinutesPersian(snapshot.actualStudyMinutes);
    const predStr =
      snapshot.predictedStudyMinutes > 0
        ? ` از ${formatHoursAndMinutesPersian(snapshot.predictedStudyMinutes)}`
        : '';
    lines.push(`مطالعه: ${actualStr}${predStr}`);
  }

  const activityParts: string[] = [];
  if (metrics.includeExercisesCount) {
    activityParts.push(`تست/تمرین: ${toPersianDigits(snapshot.exercisesCount)}`);
  }
  if (metrics.includeCompletedTasks) {
    activityParts.push(
      `تکمیل: ${toPersianDigits(snapshot.completedTasks)}/${toPersianDigits(snapshot.totalTasks)}`
    );
  }
  if (activityParts.length > 0) {
    lines.push(activityParts.join(' | '));
  }

  const qualityParts: string[] = [];
  if (metrics.includeLearningQualityL && snapshot.learningQualityL !== null) {
    qualityParts.push(`کیفیت: ${toPersianDigits(snapshot.learningQualityL.toFixed(1))}/۱۰`);
  }
  if (metrics.includeRestrictedControlC && snapshot.restrictedControlC !== null) {
    qualityParts.push(`کنترل غیردرسی: ${toPersianDigits(Math.round(snapshot.restrictedControlC))}٪`);
  }
  if (metrics.includeDailyXp) {
    qualityParts.push(`XP: ${toPersianDigits(Math.round(snapshot.dailyXp))}`);
  }
  if (qualityParts.length > 0) {
    lines.push(qualityParts.join(' | '));
  }

  if (metrics.includeSubjectsList && snapshot.studiedSubjects.length > 0) {
    const uniqueSubjs = snapshot.studiedSubjects.slice(0, 6).join('، ');
    lines.push(`دروس: ${uniqueSubjs}`);
  }

  if (lines.length === 0) {
    lines.push(`گزارش روزانه ${snapshot.studentName} (${snapshot.dateLabel})`);
  }

  const footer = customFooter.trim();
  if (footer) {
    lines.push(footer);
  }

  return lines.join('\n');
}

export async function buildLiveTodaySmsSnapshot(): Promise<{
  snapshot: DailySmsReportSnapshot;
  plansCount: number;
  dateIso: string;
}> {
  const todayIso = getTodayISO();
  const profile = loadStudentProfile();
  const [bootstrap, plans, budget, goal] = await Promise.all([
    api.getBootstrap(),
    api.getPlansByDate(todayIso),
    api.getTimeBudget(todayIso),
    api.getDailyGoal(todayIso),
  ]);

  const categoriesMap = new Map<string, ActivityCategory>();
  for (const c of bootstrap.categories) {
    categoriesMap.set(c.id, c);
  }

  const dayEval = evaluateDayPerformance({
    dateIso: todayIso,
    plans,
    budgetConfig: budget,
    goalConfig: goal,
    categoriesMap,
  });
  const xpBreakdown = calculateXpFromPlans(plans);
  const completedTasks = plans.filter((p) => p.status === 'completed').length;
  const studiedSubjects = Array.from(
    new Set(
      plans
        .filter((p) => Number(p.is_study) === 1 && p.subject_name_snapshot)
        .map((p) => String(p.subject_name_snapshot).trim())
        .filter(Boolean)
    )
  );

  return {
    dateIso: todayIso,
    plansCount: plans.length,
    snapshot: {
      studentName: profile.fullName || 'دانش‌آموز مارتیا',
      dateLabel: formatJalaliWeekdaySlash(todayIso),
      dailyScoreDS: dayEval.finalDailyScoreS ?? 0,
      educationalScoreE: dayEval.educationalCompositeE ?? 0,
      actualStudyMinutes: dayEval.actualStudyMinutes,
      predictedStudyMinutes: dayEval.predictedStudyMinutes,
      exercisesCount: dayEval.actualExercisesCount,
      completedTasks,
      totalTasks: plans.length,
      learningQualityL: dayEval.learningQuality0To10,
      restrictedControlC: dayEval.restrictedControlIndexC,
      dailyXp: xpBreakdown.totalXp,
      studiedSubjects,
    },
  };
}

export function validateSmsSettingsBeforeSend(settings: SmsReportSettings): string | null {
  const def = getProviderDefinition(settings.provider);
  const recipients = getActiveRecipients(settings);
  if (recipients.length === 0) {
    return 'شماره موبایل گیرنده معتبر (۱۱ رقمی با شروع 09) وارد نشده است.';
  }
  if (def.needsCustomEndpoint && !/^https?:\/\/.+/i.test(settings.customEndpointUrl)) {
    return 'آدرس وب‌سرویس (Endpoint URL) معتبر با شروع https:// وارد نشده است.';
  }
  if (settings.provider === 'melipayamak') {
    if (!settings.apiKey && (!settings.username || !settings.password)) {
      return 'برای ملی‌پیامک، وارد کردن نام کاربری و رمز عبور یا کلید API الزامی است.';
    }
  } else if (def.needsApiKey && !settings.apiKey && settings.provider !== 'custom') {
    return `وارد کردن «${def.apiKeyLabel}» برای ${def.name} الزامی است.`;
  }
  if (def.needsSenderNumber && !settings.senderNumber && settings.provider !== 'custom') {
    return 'شماره خط فرستنده پیامک وارد نشده است.';
  }
  return null;
}

export function getActiveRecipients(settings: SmsReportSettings): string[] {
  const out: string[] = [];
  if (isValidIranMobile(settings.recipientPhone)) {
    out.push(normalizeIranMobile(settings.recipientPhone));
  }
  if (isValidIranMobile(settings.secondaryPhone)) {
    const sec = normalizeIranMobile(settings.secondaryPhone);
    if (!out.includes(sec)) out.push(sec);
  }
  return out;
}

async function dispatchDirectFromClient(
  settings: SmsReportSettings,
  recipients: string[],
  message: string
): Promise<{ success: boolean; detail: string }> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 15_000);
  try {
    let url = '';
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    let body: any = null;

    if (settings.provider === 'farazsms') {
      if (settings.patternCode) {
        url = 'https://api2.ippanel.com/api/v1/sms/pattern/normal/send';
        headers['apikey'] = settings.apiKey;
        body = {
          code: settings.patternCode,
          sender: settings.senderNumber,
          recipient: recipients[0],
          variable: { message },
        };
      } else {
        url = 'https://api2.ippanel.com/api/v1/sms/send/webservice/single';
        headers['apikey'] = settings.apiKey;
        body = {
          sender: settings.senderNumber,
          recipient: recipients,
          message,
        };
      }
    } else if (settings.provider === 'kavenegar') {
      url = `https://api.kavenegar.com/v1/${encodeURIComponent(settings.apiKey)}/sms/send.json`;
      const params = new URLSearchParams({
        receptor: recipients.join(','),
        sender: settings.senderNumber,
        message,
      });
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
        signal: controller.signal,
      });
      const text = await res.text();
      if (!res.ok) return { success: false, detail: `خطای کاوه‌نگار (${res.status}): ${text.slice(0, 160)}` };
      if (!gatewayAccepted(settings.provider, text)) return {success: false, detail: SMS_UNCONFIRMED};
      return { success: true, detail: 'درخواست ارسال در کاوه‌نگار پذیرفته شد.' };
    } else if (settings.provider === 'melipayamak') {
      url = 'https://rest.payamak-panel.com/api/SendSMS/SendSMS';
      body = {
        username: settings.username,
        password: settings.password || settings.apiKey,
        to: recipients.join(','),
        from: settings.senderNumber,
        text: message,
        isFlash: false,
      };
    } else if (settings.provider === 'smsir') {
      url = 'https://api.sms.ir/v1/send/bulk';
      headers['X-API-KEY'] = settings.apiKey;
      body = {
        lineNumber: Number(settings.senderNumber) || settings.senderNumber,
        messageText: message,
        mobiles: recipients,
      };
    } else {
      url = settings.customEndpointUrl;
      if (settings.apiKey) {
        headers['Authorization'] = settings.apiKey.startsWith('Bearer ')
          ? settings.apiKey
          : `Bearer ${settings.apiKey}`;
      }
      body = {
        sender: settings.senderNumber,
        recipients,
        message,
        date: getTodayISO(),
      };
    }

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const text = await res.text();
    if (!res.ok) {
      return {
        success: false,
        detail: `خطای سرویس‌دهنده (${res.status}): ${text.slice(0, 180)}`,
      };
    }
    if (!gatewayAccepted(settings.provider, text)) return {success: false, detail: SMS_UNCONFIRMED};
    return { success: true, detail: 'درخواست ارسال در سرویس پیامک پذیرفته شد.' };
  } catch (err: any) {
    const raw = String(err?.message || err || '');
    if (err?.name === 'AbortError') {
      return { success: false, detail: 'پاسخ سرویس‌دهنده پیامک بیش از حد طول کشید (Timeout).' };
    }
    if (raw.includes('Failed to fetch') || raw.includes('NetworkError')) {
      return {
        success: false,
        detail:
          'ارتباط مستقیم از مرورگر مسدود شد (محدودیت CORS سرویس‌دهنده یا قطعی اینترنت). در نسخه سرور لوکال یا از طریق Webhook اختصاصی ارسال انجام می‌شود.',
      };
    }
    return { success: false, detail: raw || 'خطا در ارسال پیامک' };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function sendSmsMessage(
  settings: SmsReportSettings,
  message: string,
  kind: 'scheduled' | 'manual' | 'test'
): Promise<{ success: boolean; detail: string }> {
  const validationErr = validateSmsSettingsBeforeSend(settings);
  if (validationErr) {
    return { success: false, detail: validationErr };
  }

  const recipients = getActiveRecipients(settings);
  const dateIso = getTodayISO();
  let result: { success: boolean; detail: string } | null = null;

  // 1. Prefer backend Express proxy (/api/sms/send) when available to avoid browser CORS restrictions
  const canTryLocalServer =
    typeof window !== 'undefined' &&
    window.location.protocol !== 'file:' &&
    window.location.protocol !== 'content:' &&
    !window.location.hostname.endsWith('.github.io') &&
    !('__TAURI_INTERNALS__' in window) &&
    !(window as any).__MARTIA_SINGLEFILE_MODE__;

  if (canTryLocalServer) {
    try {
      const res = await fetch('/api/sms/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: settings.provider,
          senderNumber: settings.senderNumber,
          username: settings.username,
          password: settings.password,
          apiKey: settings.apiKey,
          patternCode: settings.patternCode,
          customEndpointUrl: settings.customEndpointUrl,
          recipients,
          message,
        }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        result = {
          success: Boolean(res.ok && data.success),
          detail: String(data.message || data.error || (res.ok ? 'پیامک با موفقیت ارسال شد.' : 'خطا در ارسال پیامک')),
        };
      } else if (res.status !== 404 && res.status !== 405) {
        result = {success: false, detail: SMS_UNCONFIRMED};
      }
    } catch {
      result = {success: false, detail: SMS_UNCONFIRMED};
    }
  }

  if (!result) {
    result = await dispatchDirectFromClient(settings, recipients, message);
  }

  appendSmsHistory({
    id: `sms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sentAtIso: new Date().toISOString(),
    dateIso,
    provider: settings.provider,
    recipients,
    kind,
    success: result.success,
    messagePreview: message.slice(0, 140),
    detail: result.detail,
  });

  return result;
}

/**
 * Converts JS Date.getDay() (0=Sun..6=Sat) to Persian weekday index (0=شنبه..6=جمعه).
 */
export function getPersianWeekdayIndex(date: Date = new Date()): number {
  return (date.getDay() + 1) % 7;
}

export function isScheduleDueNow(
  settings: SmsReportSettings,
  now: Date = new Date(),
  lastSentDateIso?: string | null
): boolean {
  if (!settings.enabled) return false;
  const todayIso = getTodayISO();
  if (lastSentDateIso === todayIso) return false;

  if (settings.scheduleMode === 'custom_days') {
    const todayPersianDay = getPersianWeekdayIndex(now);
    if (!settings.scheduleDays.includes(todayPersianDay)) return false;
  }

  const [targetH, targetM] = settings.sendTime.split(':').map(Number);
  if (!Number.isFinite(targetH) || !Number.isFinite(targetM)) return false;

  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetH * 60 + targetM;
  return nowMinutes >= targetMinutes;
}

let scheduledDispatchInFlight = false;

/**
 * Called periodically by App.tsx (every 60s & on tab focus).
 * Dispatches at most ONE automatic daily report SMS per scheduled day.
 */
export async function checkAndRunScheduledDailySms(): Promise<boolean> {
  if (scheduledDispatchInFlight) return false;
  const settings = loadSmsSettings();
  if (!settings.enabled) return false;

  const lastSentDateIso = safeGetItem(SMS_LAST_SCHEDULED_DATE_KEY);
  if (!isScheduleDueNow(settings, new Date(), lastSentDateIso)) {
    return false;
  }

  if (validateSmsSettingsBeforeSend(settings)) {
    return false;
  }

  scheduledDispatchInFlight = true;
  try {
    const { snapshot, plansCount, dateIso } = await buildLiveTodaySmsSnapshot();
    if (settings.skipIfNoPlansToday && plansCount === 0) {
      return false;
    }
    const text = composeDailySmsReportText(snapshot, settings.metrics, settings.customFooter);
    const res = await sendSmsMessage(settings, text, 'scheduled');
    if (res.success) {
      safeSetItem(SMS_LAST_SCHEDULED_DATE_KEY, dateIso);
      return true;
    }
    return false;
  } catch {
    return false;
  } finally {
    scheduledDispatchInFlight = false;
  }
}
