import React, { useState, useEffect, useMemo } from 'react';
import {
  MessageSquareText,
  Send,
  Check,
  AlertCircle,
  Clock,
  CalendarDays,
  Eye,
  EyeOff,
  Phone,
  Settings2,
  Sparkles,
  History,
  Trash2,
  CheckCircle2,
  XCircle,
  TestTube2,
} from 'lucide-react';
import {
  SMS_PROVIDERS,
  PERSIAN_WEEKDAYS_SCHEDULE,
  loadSmsSettings,
  saveSmsSettings,
  loadSmsHistory,
  clearSmsHistory,
  getProviderDefinition,
  normalizeIranMobile,
  isValidIranMobile,
  calculatePersianSmsSegments,
  composeDailySmsReportText,
  buildLiveTodaySmsSnapshot,
  sendSmsMessage,
  validateSmsSettingsBeforeSend,
  type SmsReportSettings,
  type SmsReportMetricsSelection,
  type SmsDispatchLogEntry,
  type DailySmsReportSnapshot,
} from '../services/smsReportService.ts';
import { toPersianDigits, formatJalaliWeekdaySlash, getTodayISO } from '../utils/jalali.ts';
import { loadStudentProfile } from '../utils/studentProfile.ts';

const METRIC_TOGGLES: Array<{
  key: keyof SmsReportMetricsSelection;
  label: string;
}> = [
  { key: 'includeStudentAndDate', label: 'نام دانش‌آموز و تاریخ روز' },
  { key: 'includeDailyScoreDS', label: 'امتیاز نهایی روز (DS)' },
  { key: 'includeEducationalScoreE', label: 'امتیاز مستقیم آموزشی (E)' },
  { key: 'includeStudyMinutes', label: 'مجموع زمان مطالعه (واقعی و پیش‌بینی)' },
  { key: 'includeExercisesCount', label: 'تعداد تست و تمرین حل‌شده' },
  { key: 'includeCompletedTasks', label: 'تعداد فعالیت‌های تکمیل‌شده' },
  { key: 'includeLearningQualityL', label: 'میانگین کیفیت یادگیری (L)' },
  { key: 'includeRestrictedControlC', label: 'کنترل فعالیت غیردرسی (C)' },
  { key: 'includeDailyXp', label: 'امتیاز XP کسب‌شده امروز' },
  { key: 'includeSubjectsList', label: 'فهرست دروس مطالعه‌شده امروز' },
];

export const SmsSettingsPanel: React.FC = () => {
  const [settings, setSettings] = useState<SmsReportSettings>(() => loadSmsSettings());
  const [history, setHistory] = useState<SmsDispatchLogEntry[]>(() => loadSmsHistory());
  const [showSecrets, setShowSecrets] = useState<boolean>(false);
  const [liveSnapshot, setLiveSnapshot] = useState<DailySmsReportSnapshot>(() => {
    const profile = loadStudentProfile();
    return {
      studentName: profile.fullName || 'دانش‌آموز مارتیا',
      dateLabel: formatJalaliWeekdaySlash(getTodayISO()),
      dailyScoreDS: 88,
      educationalScoreE: 90,
      actualStudyMinutes: 185,
      predictedStudyMinutes: 200,
      exercisesCount: 42,
      completedTasks: 3,
      totalTasks: 4,
      learningQualityL: 8.5,
      restrictedControlC: 85,
      dailyXp: 145,
      studiedSubjects: ['ریاضی', 'علوم تجربی', 'فارسی'],
    };
  });
  const [hasRealTodayPlans, setHasRealTodayPlans] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<'save' | 'test' | 'sendNow' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    buildLiveTodaySmsSnapshot()
      .then(({ snapshot, plansCount }) => {
        if (!active) return;
        if (plansCount > 0) {
          setLiveSnapshot(snapshot);
          setHasRealTodayPlans(true);
        } else {
          setLiveSnapshot((prev) => ({
            ...prev,
            studentName: snapshot.studentName,
            dateLabel: snapshot.dateLabel,
          }));
          setHasRealTodayPlans(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const providerDef = useMemo(
    () => getProviderDefinition(settings.provider),
    [settings.provider]
  );

  const previewText = useMemo(
    () => composeDailySmsReportText(liveSnapshot, settings.metrics, settings.customFooter),
    [liveSnapshot, settings.metrics, settings.customFooter]
  );

  const smsStats = useMemo(
    () => calculatePersianSmsSegments(previewText),
    [previewText]
  );

  const primaryPhoneValid =
    !settings.recipientPhone || isValidIranMobile(settings.recipientPhone);
  const secondaryPhoneValid =
    !settings.secondaryPhone || isValidIranMobile(settings.secondaryPhone);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  };

  const handleSave = () => {
    if (settings.recipientPhone && !isValidIranMobile(settings.recipientPhone)) {
      showFeedback('error', 'شماره گیرنده اصلی معتبر نیست (باید ۱۱ رقم و با 09 شروع شود).');
      return;
    }
    if (settings.secondaryPhone && !isValidIranMobile(settings.secondaryPhone)) {
      showFeedback('error', 'شماره گیرنده دوم معتبر نیست (باید ۱۱ رقم و با 09 شروع شود).');
      return;
    }
    setBusyAction('save');
    const saved = saveSmsSettings(settings);
    setSettings(saved);
    setBusyAction(null);
    showFeedback(
      'success',
      saved.enabled
        ? `تنظیمات پیامک ذخیره شد و ارسال خودکار ساعت ${toPersianDigits(saved.sendTime)} فعال است.`
        : 'تنظیمات پیامک ذخیره شد (ارسال خودکار فعلاً غیرفعال است).'
    );
  };

  const handleToggleDay = (dayIdx: number) => {
    setSettings((prev) => {
      const exists = prev.scheduleDays.includes(dayIdx);
      const nextDays = exists
        ? prev.scheduleDays.filter((d) => d !== dayIdx)
        : [...prev.scheduleDays, dayIdx].sort((a, b) => a - b);
      return {
        ...prev,
        scheduleDays: nextDays.length > 0 ? nextDays : [dayIdx],
      };
    });
  };

  const handleToggleMetric = (key: keyof SmsReportMetricsSelection) => {
    setSettings((prev) => ({
      ...prev,
      metrics: {
        ...prev.metrics,
        [key]: !prev.metrics[key],
      },
    }));
  };

  const handleSendTestSms = async () => {
    const saved = saveSmsSettings(settings);
    setSettings(saved);
    const err = validateSmsSettingsBeforeSend(saved);
    if (err) {
      showFeedback('error', err);
      return;
    }
    setBusyAction('test');
    setFeedback(null);
    try {
      const testText = `پیامک آزمایشی مارتیا پلنر\nاتصال به ${providerDef.name} با موفقیت برقرار است.\n${formatJalaliWeekdaySlash(getTodayISO())}`;
      const res = await sendSmsMessage(saved, testText, 'test');
      setHistory(loadSmsHistory());
      showFeedback(res.success ? 'success' : 'error', res.detail);
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendTodayNow = async () => {
    const saved = saveSmsSettings(settings);
    setSettings(saved);
    const err = validateSmsSettingsBeforeSend(saved);
    if (err) {
      showFeedback('error', err);
      return;
    }
    setBusyAction('sendNow');
    setFeedback(null);
    try {
      const { snapshot } = await buildLiveTodaySmsSnapshot();
      const text = composeDailySmsReportText(snapshot, saved.metrics, saved.customFooter);
      const res = await sendSmsMessage(saved, text, 'manual');
      setHistory(loadSmsHistory());
      showFeedback(res.success ? 'success' : 'error', res.detail);
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-extrabold flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/45 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/45 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          )}
          <span className="leading-relaxed">{feedback.text}</span>
        </div>
      )}

      {/* 1. Master Enable Toggle & Gateway Provider */}
      <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--mp-border)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="mp-icon-tile w-10 h-10 rounded-[13px] text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-[var(--mp-ink-primary)]">
                ارسال خودکار گزارش روزانه با پیامک
              </h2>
              <p className="text-xs text-[var(--mp-ink-secondary)] mt-0.5">
                ارسال خلاصه عملکرد تحصیلی دانش‌آموز در پایان روز به شماره والدین یا مشاور
              </p>
            </div>
          </div>

          <label
            className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-extrabold border transition-colors cursor-pointer select-none ${
              settings.enabled
                ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, enabled: e.target.checked }))
              }
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0"
            />
            <span>{settings.enabled ? 'ارسال خودکار فعال' : 'ارسال خودکار غیرفعال'}</span>
          </label>
        </div>

        {/* Provider Selector & Connection Fields */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
              سرویس ارائه‌دهنده پیامک
            </label>
            <select
              value={settings.provider}
              onChange={(e) =>
                setSettings((prev) => ({
                  ...prev,
                  provider: e.target.value as SmsReportSettings['provider'],
                }))
              }
              className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-bold"
            >
              {SMS_PROVIDERS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-[var(--mp-ink-muted)] mt-1.5 leading-relaxed">
              {providerDef.docsHint}
            </p>
          </div>

          <div>
            <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
              شماره خط فرستنده
            </label>
            <input
              type="text"
              dir="ltr"
              value={settings.senderNumber}
              onChange={(e) =>
                setSettings((prev) => ({ ...prev, senderNumber: e.target.value }))
              }
              placeholder={providerDef.senderPlaceholder}
              className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
            />
          </div>

          {providerDef.needsCustomEndpoint && (
            <div className="md:col-span-2">
              <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                آدرس وب‌سرویس ارسال (Endpoint URL)
              </label>
              <input
                type="url"
                dir="ltr"
                value={settings.customEndpointUrl}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, customEndpointUrl: e.target.value }))
                }
                placeholder="https://api.example.com/v1/sms/send"
                className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
              />
            </div>
          )}

          {providerDef.needsApiKey && (
            <div className={providerDef.needsUsernamePassword ? '' : 'md:col-span-2'}>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-extrabold text-[var(--mp-ink-primary)]">
                  {providerDef.apiKeyLabel}
                </label>
                <button
                  type="button"
                  onClick={() => setShowSecrets((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] cursor-pointer"
                >
                  {showSecrets ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showSecrets ? 'مخفی کردن' : 'نمایش'}</span>
                </button>
              </div>
              <input
                type={showSecrets ? 'text' : 'password'}
                dir="ltr"
                autoComplete="off"
                value={settings.apiKey}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, apiKey: e.target.value }))
                }
                placeholder="کلید API یا توکن پنل پیامک را وارد کنید..."
                className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
              />
            </div>
          )}

          {providerDef.needsUsernamePassword && (
            <>
              <div>
                <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                  نام کاربری پنل پیامک
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={settings.username}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, username: e.target.value }))
                  }
                  placeholder="Username"
                  className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                  رمز عبور پنل پیامک
                </label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="off"
                  value={settings.password}
                  onChange={(e) =>
                    setSettings((prev) => ({ ...prev, password: e.target.value }))
                  }
                  placeholder="Password"
                  className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
                />
              </div>
            </>
          )}

          {providerDef.supportsPatternCode && (
            <div className="md:col-span-2">
              <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                کد پترن / قالب خدماتی (اختیاری)
              </label>
              <input
                type="text"
                dir="ltr"
                value={settings.patternCode}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, patternCode: e.target.value }))
                }
                placeholder={providerDef.patternHint}
                className="mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono"
              />
            </div>
          )}
        </div>
      </section>

      {/* 2. Recipients & Schedule */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Recipients Card */}
        <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="mp-icon-tile w-9 h-9 rounded-xl text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
              <Phone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[var(--mp-ink-primary)]">
                شماره گیرندگان گزارش
              </h3>
              <p className="text-[11px] text-[var(--mp-ink-secondary)]">
                گزارش روزانه به این شماره‌ها ارسال می‌شود
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                شماره موبایل گیرنده اصلی (مثلاً والدین)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={settings.recipientPhone}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, recipientPhone: e.target.value }))
                }
                onBlur={() =>
                  setSettings((prev) => ({
                    ...prev,
                    recipientPhone: normalizeIranMobile(prev.recipientPhone),
                  }))
                }
                placeholder="09123456789"
                className={`mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono ${
                  !primaryPhoneValid ? 'border-rose-500!' : ''
                }`}
              />
              {!primaryPhoneValid && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">
                  شماره موبایل باید ۱۱ رقم و با 09 شروع شود.
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                شماره موبایل گیرنده دوم (اختیاری)
              </label>
              <input
                type="tel"
                dir="ltr"
                value={settings.secondaryPhone}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, secondaryPhone: e.target.value }))
                }
                onBlur={() =>
                  setSettings((prev) => ({
                    ...prev,
                    secondaryPhone: normalizeIranMobile(prev.secondaryPhone),
                  }))
                }
                placeholder="اختیاری — مثلاً شماره مشاور یا والد دوم"
                className={`mp-input w-full rounded-xl px-3.5 py-2.5 text-xs font-mono ${
                  !secondaryPhoneValid ? 'border-rose-500!' : ''
                }`}
              />
              {!secondaryPhoneValid && (
                <p className="text-[11px] font-bold text-rose-600 mt-1">
                  شماره موبایل دوم معتبر نیست.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Schedule Card */}
        <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="mp-icon-tile w-9 h-9 rounded-xl text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-[var(--mp-ink-primary)]">
                زمان‌بندی ارسال پیامک
              </h3>
              <p className="text-[11px] text-[var(--mp-ink-secondary)]">
                تعیین ساعت و روزهای مجاز ارسال خودکار
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {/* Frequency Mode */}
            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--mp-surface-soft)] border border-[var(--mp-border)] gap-1 w-full">
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({
                    ...prev,
                    scheduleMode: 'daily',
                    scheduleDays: [0, 1, 2, 3, 4, 5, 6],
                  }))
                }
                className={`flex-1 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  settings.scheduleMode === 'daily'
                    ? 'mp-btn-primary text-white'
                    : 'text-[var(--mp-ink-secondary)] hover:text-[var(--mp-ink-primary)]'
                }`}
              >
                هر روز
              </button>
              <button
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, scheduleMode: 'custom_days' }))
                }
                className={`flex-1 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
                  settings.scheduleMode === 'custom_days'
                    ? 'mp-btn-primary text-white'
                    : 'text-[var(--mp-ink-secondary)] hover:text-[var(--mp-ink-primary)]'
                }`}
              >
                روزهای انتخابی هفته
              </button>
            </div>

            {/* Weekday Picker */}
            {settings.scheduleMode === 'custom_days' && (
              <div className="grid grid-cols-7 gap-1">
                {PERSIAN_WEEKDAYS_SCHEDULE.map((day) => {
                  const selected = settings.scheduleDays.includes(day.idx);
                  return (
                    <button
                      key={day.idx}
                      type="button"
                      onClick={() => handleToggleDay(day.idx)}
                      title={day.label}
                      className={`py-2 rounded-xl text-[11px] font-extrabold border transition-colors cursor-pointer ${
                        selected
                          ? 'mp-btn-primary text-white border-transparent'
                          : 'border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-ink-secondary)] hover:bg-[var(--mp-surface-soft)]'
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Time Picker & Skip Empty Days */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-[var(--mp-ink-muted)] shrink-0" />
                <span className="text-xs font-extrabold text-[var(--mp-ink-primary)]">
                  ساعت ارسال:
                </span>
              </div>
              <input
                type="time"
                dir="ltr"
                value={settings.sendTime}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, sendTime: e.target.value || '21:30' }))
                }
                className="mp-input rounded-xl px-3 py-1.5 text-xs font-mono font-bold"
              />
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[var(--mp-ink-secondary)] cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={settings.skipIfNoPlansToday}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    skipIfNoPlansToday: e.target.checked,
                  }))
                }
                className="w-4 h-4 rounded accent-[var(--mp-brand-500)] cursor-pointer shrink-0"
              />
              <span>در روزهایی که هیچ فعالیتی ثبت نشده، پیامک خودکار ارسال نشود</span>
            </label>
          </div>
        </section>
      </div>

      {/* 3. Report Template Metric Picker + Live SMS Preview */}
      <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="mp-icon-tile w-9 h-9 rounded-xl text-[var(--mp-brand-500)] dark:text-[var(--mp-brand-400)] flex items-center justify-center shrink-0">
            <Settings2 className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-black text-[var(--mp-ink-primary)]">
              قالب گزارش و انتخاب شاخص‌های پیامک
            </h3>
            <p className="text-[11px] text-[var(--mp-ink-secondary)]">
              شاخص‌هایی را که می‌خواهید در پیامک روزانه ارسال شوند انتخاب کنید
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Checkboxes */}
          <div className="lg:col-span-7 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {METRIC_TOGGLES.map((item) => {
                const checked = settings.metrics[item.key];
                return (
                  <label
                    key={item.key}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer select-none ${
                      checked
                        ? 'border-[var(--mp-brand-500)] bg-[var(--mp-surface-soft)]/70 text-[var(--mp-ink-primary)]'
                        : 'border-[var(--mp-border)] bg-[var(--mp-surface)] text-[var(--mp-ink-secondary)]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleMetric(item.key)}
                      className="w-4 h-4 rounded accent-[var(--mp-brand-500)] cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">{item.label}</span>
                  </label>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[var(--mp-ink-primary)] mb-1.5">
                متن امضای کوتاه انتهای پیامک (اختیاری)
              </label>
              <input
                type="text"
                maxLength={60}
                value={settings.customFooter}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, customFooter: e.target.value }))
                }
                placeholder="مثلاً مارتیا پلنر"
                className="mp-input w-full rounded-xl px-3.5 py-2 text-xs font-bold"
              />
            </div>
          </div>

          {/* Live SMS Bubble Preview */}
          <div className="lg:col-span-5 rounded-2xl border border-[var(--mp-border)] bg-[var(--mp-surface-soft)]/60 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[var(--mp-ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[var(--mp-brand-500)]" />
                <span>
                  پیش‌نمایش پیامک ({hasRealTodayPlans ? 'داده امروز' : 'نمونه'})
                </span>
              </span>
              <span className="tabular-nums bg-[var(--mp-surface)] px-2.5 py-0.5 rounded-full border border-[var(--mp-border)]">
                {toPersianDigits(smsStats.chars)} کاراکتر · {toPersianDigits(smsStats.segments)} پیامک
              </span>
            </div>

            <div className="rounded-2xl rounded-tr-sm bg-[var(--mp-surface)] border border-[var(--mp-border)] p-3.5 text-xs font-bold text-[var(--mp-ink-primary)] whitespace-pre-line leading-relaxed shadow-xs">
              {previewText}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-[var(--mp-border)]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSendTestSms()}
              className="mp-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              <TestTube2 className="w-4 h-4 shrink-0" />
              <span>{busyAction === 'test' ? 'در حال ارسال تست...' : 'ارسال پیامک آزمایشی'}</span>
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleSendTodayNow()}
              className="mp-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4 shrink-0" />
              <span>{busyAction === 'sendNow' ? 'در حال ارسال گزارش...' : 'ارسال گزارش امروز هم‌اکنون'}</span>
            </button>
          </div>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleSave}
            className="mp-btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4 shrink-0" />
            <span>ذخیره تنظیمات پیامک</span>
          </button>
        </div>
      </section>

      {/* 4. Dispatch History */}
      {history.length > 0 && (
        <section className="mp-card rounded-[24px] p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-[var(--mp-ink-primary)]">
              <History className="w-4 h-4 text-[var(--mp-brand-500)]" />
              <span>تاریخچه آخرین ارسال‌های پیامک ({toPersianDigits(history.length)})</span>
            </div>
            <button
              type="button"
              onClick={() => {
                clearSmsHistory();
                setHistory([]);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>پاک‌سازی تاریخچه</span>
            </button>
          </div>

          <div className="divide-y divide-[var(--mp-border)]">
            {history.slice(0, 8).map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {entry.success ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                    )}
                    <span className="font-extrabold text-[var(--mp-ink-primary)]">
                      {entry.kind === 'test'
                        ? 'پیامک آزمایشی'
                        : entry.kind === 'scheduled'
                        ? 'ارسال خودکار روزانه'
                        : 'ارسال دستی گزارش'}
                    </span>
                    <span dir="ltr" className="text-[11px] font-mono text-[var(--mp-ink-muted)]">
                      {entry.recipients.join(', ')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--mp-ink-secondary)] line-clamp-1">
                    {entry.detail}
                  </p>
                </div>
                <span className="text-[10.5px] font-bold text-[var(--mp-ink-muted)] shrink-0 tabular-nums">
                  {formatJalaliWeekdaySlash(entry.dateIso)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
