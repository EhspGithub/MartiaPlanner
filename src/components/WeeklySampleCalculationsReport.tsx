import { getAnalyticsCoefficients, ANALYTICS_COEFFICIENTS_CHANGED_EVENT } from '../utils/analyticsCoefficients';
const EMPTY: never[] = [];
function subscribeCoefficients(refresh: () => void) {
  window.addEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh);
  return () => window.removeEventListener(ANALYTICS_COEFFICIENTS_CHANGED_EVENT, refresh);
}
import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Calculator,
  BookOpen,
  Award,
  TrendingUp,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Clock,
  Target,
  Activity,
  ShieldAlert,
} from 'lucide-react';
import {
  generateOneWeekSampleData,
  SAMPLE_WEEK_PREFIX,
  WEEKLY_SAMPLE_START_ISO,
  WEEKLY_SAMPLE_END_ISO,
} from '../utils/sampleDataGenerator.ts';
import {
  evaluateDayPerformance,
  evaluatePeriodPerformance,
  calculateXpFromPlans,
  evaluateGlobalXpLedger,
  calculateUserLevelProgress,
  calculateAllSubjectsProgressions,
  analyzeXpVelocityAndProgress,
  calculateActualToPredictedRatioPct,
} from '../utils/analyticsEngine.ts';
import type {
  DailyPlanItem,
  DailyTimeBudgetConfig,
  DailyStudyGoalConfig,
  ActivityCategory,
} from '../types.ts';
import { api } from '../services/api.ts';
import {
  toPersianDigits,
  formatDurationPrimePersian,
  formatJalaliCompact,
  formatJalaliFull,
  getPersianWeekdayName,
  getDateRangeISOList,
} from '../utils/jalali.ts';

interface WeeklySampleCalculationsReportProps {
  allTimePlans?: DailyPlanItem[];
  subjects?: Array<{ id: string; name: string; units?: any[] }>;
  categories?: ActivityCategory[];
  studyTypes?: Array<{ id: string; title: string }>;
}

interface MetricBreakdownBlockProps {
  badgeNumber: string;
  title: string;
  symbol?: string;
  concept: string;
  formulaCode: string;
  inputsText: string;
  steps: string[];
  finalResult: string;
  interpretation: string;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'purple' | 'cyan';
}

const TONE_STYLES: Record<
  NonNullable<MetricBreakdownBlockProps['tone']>,
  {
    border: string;
    headerBg: string;
    badge: string;
    resultBox: string;
  }
> = {
  indigo: {
    border: 'border-indigo-200/80 dark:border-indigo-800/50',
    headerBg: 'bg-indigo-50/70 dark:bg-indigo-950/30',
    badge: 'bg-indigo-600 text-white',
    resultBox:
      'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800 text-indigo-800 dark:text-indigo-200',
  },
  emerald: {
    border: 'border-emerald-200/80 dark:border-emerald-800/50',
    headerBg: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    badge: 'bg-emerald-600 text-white',
    resultBox:
      'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200',
  },
  amber: {
    border: 'border-amber-200/80 dark:border-amber-800/50',
    headerBg: 'bg-amber-50/70 dark:bg-amber-950/30',
    badge: 'bg-amber-600 text-white',
    resultBox:
      'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200',
  },
  rose: {
    border: 'border-rose-200/80 dark:border-rose-800/50',
    headerBg: 'bg-rose-50/70 dark:bg-rose-950/30',
    badge: 'bg-rose-600 text-white',
    resultBox:
      'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200',
  },
  purple: {
    border: 'border-purple-200/80 dark:border-purple-800/50',
    headerBg: 'bg-purple-50/70 dark:bg-purple-950/30',
    badge: 'bg-purple-600 text-white',
    resultBox:
      'bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800 text-purple-800 dark:text-purple-200',
  },
  cyan: {
    border: 'border-cyan-200/80 dark:border-cyan-800/50',
    headerBg: 'bg-cyan-50/70 dark:bg-cyan-950/30',
    badge: 'bg-cyan-600 text-white',
    resultBox:
      'bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200 dark:border-cyan-800 text-cyan-800 dark:text-cyan-200',
  },
};

const MetricBreakdownBlock: React.FC<MetricBreakdownBlockProps> = ({
  badgeNumber,
  title,
  symbol,
  concept,
  formulaCode,
  inputsText,
  steps,
  finalResult,
  interpretation,
  tone = 'indigo',
}) => {
  const style = TONE_STYLES[tone];
  return (
    <div
      className={`rounded-2xl border ${style.border} bg-white dark:bg-slate-900 overflow-hidden`}
    >
      {/* 1. Title */}
      <div
        className={`px-4 py-3 ${style.headerBg} border-b ${style.border} flex flex-wrap items-center justify-between gap-2`}
      >
        <div className="flex items-center gap-2.5">
          <span
            className={`w-7 h-7 rounded-lg ${style.badge} text-xs font-black flex items-center justify-center shrink-0`}
          >
            {toPersianDigits(badgeNumber)}
          </span>
          <h5 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
            ۱. عنوان شاخص: {title}
          </h5>
        </div>
        {symbol && (
          <span
            dir="ltr"
            className="px-2.5 py-0.5 rounded-md bg-slate-900/90 dark:bg-slate-800 text-white font-mono text-xs font-bold"
          >
            {symbol}
          </span>
        )}
      </div>

      <div className="p-4 space-y-3.5 text-xs sm:text-sm leading-7">
        {/* 2. Concept */}
        <div className="bg-slate-50/80 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700/60">
          <span className="font-black text-slate-800 dark:text-slate-200 block mb-1">
            ۲. تعریف و مفهوم شاخص:
          </span>
          <p className="text-slate-600 dark:text-slate-300">{concept}</p>
        </div>

        {/* 3. Exact Formula */}
        <div className="bg-slate-900 text-slate-100 rounded-xl p-3.5 border border-slate-800">
          <span className="text-[11px] font-bold text-indigo-300 block mb-1.5">
            ۳. فرمول دقیق مورد استفاده در کد برنامه (analyticsEngine.ts):
          </span>
          <pre
            dir="ltr"
            className="font-mono text-xs sm:text-[13px] text-emerald-300 whitespace-pre-wrap break-words leading-6 overflow-x-auto"
          >
            {formulaCode}
          </pre>
        </div>

        {/* 4. Input Data */}
        <div className="bg-slate-50/80 dark:bg-slate-800/40 rounded-xl p-3 border border-slate-200/70 dark:border-slate-700/60">
          <span className="font-black text-slate-800 dark:text-slate-200 block mb-1">
            ۴. داده‌های ورودی استفاده‌شده از هفته نمونه (۱۶ تا ۲۲ آبان ۱۴۰۵):
          </span>
          <p className="text-slate-700 dark:text-slate-300 font-medium">{inputsText}</p>
        </div>

        {/* 5. Step-by-Step Calculation */}
        <div className="bg-indigo-50/30 dark:bg-indigo-950/15 rounded-xl p-3.5 border border-indigo-100 dark:border-indigo-900/40">
          <span className="font-black text-indigo-950 dark:text-indigo-200 block mb-2">
            ۵. جایگذاری اعداد و مراحل محاسبه گام‌به‌گام:
          </span>
          <ol className="space-y-1.5 list-decimal list-inside text-slate-700 dark:text-slate-300">
            {steps.map((st, i) => (
              <li key={i} className="leading-7">
                <span className="font-medium">{st}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* 6. Final Result & 7. Short Interpretation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
          <div className={`rounded-xl p-3 border ${style.resultBox}`}>
            <span className="text-[11px] font-bold opacity-80 block mb-0.5">
              ۶. نتیجه نهایی محاسبه (خروجی موتور تحلیل):
            </span>
            <div className="text-sm sm:text-base font-black">{finalResult}</div>
          </div>
          <div className="rounded-xl p-3 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block mb-0.5">
              ۷. تفسیر کوتاه نتیجه:
            </span>
            <p className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
              {interpretation}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export const WeeklySampleCalculationsReport: React.FC<
  WeeklySampleCalculationsReportProps
> = ({ allTimePlans = EMPTY, subjects = EMPTY, categories = EMPTY, studyTypes = EMPTY }) => {
  const c = React.useSyncExternalStore(subscribeCoefficients, getAnalyticsCoefficients);
  const [selectedDayIso, setSelectedDayIso] = useState<string>('2026-11-07');
  const [activeSectionTab, setActiveSectionTab] = useState<
    'all' | 'sec1' | 'sec2' | 'sec3' | 'sec4' | 'sec5'
  >('all');
  const [fetchedRangePlans, setFetchedRangePlans] = useState<DailyPlanItem[]>([]);

  useEffect(() => {
    let mounted = true;
    api
      .getPlansByRange(WEEKLY_SAMPLE_START_ISO, WEEKLY_SAMPLE_END_ISO)
      .then((rows) => {
        if (mounted && Array.isArray(rows)) {
          setFetchedRangePlans(rows);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  // Build or extract the exact 1-week sample dataset (1405/08/16 to 1405/08/22)
  const weeklyComputation = useMemo(() => {
    const generated = generateOneWeekSampleData({
      subjects:
        subjects.length > 0
          ? subjects
          : [
              { id: 'subj-math', name: 'ریاضی' },
              { id: 'subj-sci', name: 'علوم تجربی' },
              { id: 'subj-farsi', name: 'فارسی' },
              { id: 'subj-arabic', name: 'عربی' },
              { id: 'subj-eng', name: 'زبان انگلیسی' },
              { id: 'subj-soc', name: 'مطالعات اجتماعی' },
            ],
      categories:
        categories.length > 0
          ? categories
          : [
              { id: 'cat-study-1', title: 'مطالعه و تکالیف درسی', is_study: 1, activity_group: 'educational' },
              { id: 'cat-rec-game', title: 'بازی و سرگرمی دیجیتال', is_study: 0, activity_group: 'restricted' },
              { id: 'cat-rec-social', title: 'وب‌گردی و فضای مجازی', is_study: 0, activity_group: 'restricted' },
              { id: 'cat-ess-sport', title: 'ورزش و تحرک روزانه', is_study: 0, activity_group: 'essential' },
              { id: 'cat-ess-rest', title: 'استراحت، تغذیه و امور شخصی', is_study: 0, activity_group: 'essential' },
            ],
      studyTypes:
        studyTypes.length > 0
          ? studyTypes
          : [
              { id: 'st-read', title: 'مطالعه درسنامه' },
              { id: 'st-test', title: 'حل تمرین و تست' },
              { id: 'st-rev', title: 'مرور و جمع‌بندی' },
            ],
    });

    // Check if the user has seeded the 1-week sample data in the database; if so, use those live records
    const candidatePlans = allTimePlans.length > 0 ? allTimePlans : fetchedRangePlans;
    const seededPlansInDb = candidatePlans.filter(
      (p) =>
        String(p.id).startsWith(SAMPLE_WEEK_PREFIX) &&
        p.plan_date >= WEEKLY_SAMPLE_START_ISO &&
        p.plan_date <= WEEKLY_SAMPLE_END_ISO
    );

    const isSeededInDb = seededPlansInDb.length > 0;

    // Map generated plans + performances into DailyPlanItem[] format
    const perfByPlanId = new Map<string, (typeof generated.performances)[number]>();
    for (const pf of generated.performances) {
      perfByPlanId.set(pf.plan_id, pf);
    }

    const fallbackPlans: DailyPlanItem[] = generated.plans.map((p) => {
      const pf = perfByPlanId.get(p.id);
      return {
        ...p,
        performance: pf
          ? {
              id: pf.id,
              plan_id: pf.plan_id,
              actual_minutes: pf.actual_minutes,
              exercises_count: pf.exercises_count,
              learning_quality: pf.learning_quality,
              completion_status: pf.completion_status,
              notes: pf.notes,
              logged_at: pf.logged_at,
              updated_at: pf.updated_at,
            }
          : null,
      };
    });

    const activeWeekPlans: DailyPlanItem[] = isSeededInDb ? seededPlansInDb : fallbackPlans;

    const budgetsMap = new Map<string, DailyTimeBudgetConfig>();
    for (const tb of generated.timeBudgets) {
      budgetsMap.set(tb.plan_date, {
        plan_date: tb.plan_date,
        budget_minutes: tb.budget_minutes,
        input_unit: tb.input_unit,
        updated_at: tb.updated_at,
      });
    }

    const goalsMap = new Map<string, DailyStudyGoalConfig>();
    for (const sg of generated.studyGoals) {
      goalsMap.set(sg.goal_date, {
        goal_date: sg.goal_date,
        target_study_minutes: sg.target_study_minutes,
        target_exercises_count: sg.target_exercises_count,
        target_completed_tasks: sg.target_completed_tasks,
        custom_goals: sg.custom_goals,
        updated_at: sg.updated_at,
      });
    }

    const categoriesMap = new Map<string, ActivityCategory>();
    for (const c of categories) {
      categoriesMap.set(c.id, c);
    }

    const dateIsoList = getDateRangeISOList(WEEKLY_SAMPLE_START_ISO, WEEKLY_SAMPLE_END_ISO);

    const periodSummary = evaluatePeriodPerformance({
      dateIsoList,
      plans: activeWeekPlans,
      budgetsMap,
      goalsMap,
      categoriesMap,
    });

    const dailyEvalsMap = new Map<string, ReturnType<typeof evaluateDayPerformance>>();
    for (const de of periodSummary.dailyEvaluations) {
      dailyEvalsMap.set(de.dateIso, de);
    }

    // Evaluate XP & Level strictly on the 1-week sample dataset (using WEEKLY_SAMPLE_END_ISO = 2026-11-13)
    const xpLedger = evaluateGlobalXpLedger(activeWeekPlans, WEEKLY_SAMPLE_END_ISO);
    const overallXpBreakdown = calculateXpFromPlans(activeWeekPlans);
    const levelProgress = calculateUserLevelProgress(
      xpLedger.netTotalXp,
      activeWeekPlans,
      WEEKLY_SAMPLE_END_ISO
    );

    // Extract unique subjects present in the week plans
    const weekSubjectsMap = new Map<string, { id: string; name: string }>();
    for (const p of activeWeekPlans) {
      if (Number(p.is_study) === 1 && p.subject_id && p.subject_name_snapshot) {
        weekSubjectsMap.set(p.subject_id, {
          id: p.subject_id,
          name: p.subject_name_snapshot,
        });
      }
    }

    const subjectProgressions = calculateAllSubjectsProgressions({
      subjects: Array.from(weekSubjectsMap.values()),
      allTimePlans: activeWeekPlans,
      todayIso: WEEKLY_SAMPLE_END_ISO,
    });

    const velocityAnalysis = analyzeXpVelocityAndProgress({
      allTimePlans: activeWeekPlans,
      todayIso: WEEKLY_SAMPLE_END_ISO,
      levelProgress,
    });

    return {
      isSeededInDb,
      activeWeekPlans,
      dateIsoList,
      budgetsMap,
      goalsMap,
      periodSummary,
      dailyEvalsMap,
      xpLedger,
      overallXpBreakdown,
      levelProgress,
      subjectProgressions,
      velocityAnalysis,
    };
  }, [allTimePlans, fetchedRangePlans, subjects, categories, studyTypes, c]);

  const selectedDayEval =
    weeklyComputation.dailyEvalsMap.get(selectedDayIso) ||
    weeklyComputation.periodSummary.dailyEvaluations[0];

  const selectedDayPlans = useMemo(
    () =>
      weeklyComputation.activeWeekPlans.filter((p) => p.plan_date === selectedDayIso),
    [weeklyComputation.activeWeekPlans, selectedDayIso]
  );

  const selectedDayStudyPlans = useMemo(
    () => selectedDayPlans.filter((p) => Number(p.is_study) === 1),
    [selectedDayPlans]
  );

  const selectedDayXp = useMemo(
    () => calculateXpFromPlans(selectedDayPlans),
    [selectedDayPlans]
  );

  const {
    periodSummary,
    xpLedger,
    overallXpBreakdown,
    levelProgress,
    subjectProgressions,
    velocityAnalysis,
  } = weeklyComputation;

  // Compute period average Educational Score E across valid days
  const validEDays = periodSummary.dailyEvaluations.filter(
    (d) => d.educationalCompositeE !== null
  );
  const periodAverageE =
    validEDays.length > 0
      ? Math.round(
          validEDays.reduce((sum, d) => sum + (d.educationalCompositeE || 0), 0) /
            validEDays.length
        )
      : '—';

  const d = selectedDayEval;
  const days = periodSummary.dailyEvaluations;
  const validScores = days.flatMap(day => day.finalDailyScoreS === null ? [] : [day.finalDailyScoreS]);
  const qualityTime = days.reduce((sum, day) => sum + day.learningQualityEvaluatedMinutes, 0);
  const numerator = days.reduce((sum, day) => sum + day.learningQualityWeightedNumerator, 0);
  const xp = overallXpBreakdown;
  const v = velocityAnalysis;
  const fa = (value: number | null) => value == null ? '—' : toPersianDigits(Math.round(value * 1000) / 1000);
  function weighted(parts: [string, number | null, number][]) {
    const active = parts.filter(([, value, w]) => value !== null && w > 0);
    const total = active.reduce((sum, row) => sum + row[2], 0);
    return total ? ['(' + active.map(([label, value, w]) => label + ' ' + fa(value) + ' × ' + fa(w)).join(' + ') + ') ÷ ' + fa(total),
      'نتیجه به نزدیک‌ترین عدد صحیح گرد می‌شود.'] : ['برای این ترکیب داده‌ای با وزن مثبت نداریم.'];
  }

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Top Banner: Overview of the 1-Week Sample Dataset */}
      <div className="rounded-2xl bg-gradient-to-l from-indigo-950 via-indigo-900 to-slate-900 text-white p-5 sm:p-6 border border-indigo-800/60">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-black">
              مرجع راستی‌آزمایی زنده محاسبات (Live Calculation Audit)
            </span>
            <span className="px-3 py-1 rounded-lg bg-white/10 text-indigo-200 text-xs font-bold">
              بازه ثابت: شنبه ۱۶ آبان ۱۴۰۵ تا جمعه ۲۲ آبان ۱۴۰۵
            </span>
          </div>
          <span
            className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
 weeklyComputation.isSeededInDb
 ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
 : 'bg-amber-500/25 text-amber-200 border border-amber-400/30'
 }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {weeklyComputation.isSeededInDb
              ? 'متصل به داده‌های نمونه یک‌هفته‌ای ثبت‌شده در پایگاه داده شما'
              : 'محاسبه‌شده با موتور اصلی برنامه روی داده‌های استاندارد ۱۶ تا ۲۲ آبان ۱۴۰۵'}
          </span>
        </div>

        <h3 className="text-lg sm:text-xl font-black mb-2">
          یک هفته مطالعه، قدم به قدم
        </h3>
        <p className="text-xs sm:text-sm text-indigo-100/90 leading-7">
          روز را انتخاب کن تا محاسبه با ضرایب فعلی برنامه نمایش داده شود. خط تیره یعنی دادهٔ کافی نداریم.
        </p>

        {/* Quick Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 mt-4 pt-4 border-t border-white/10">
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">تعداد کل فعالیت‌های هفته</div>
            <div className="text-base font-black mt-0.5">
              {toPersianDigits(weeklyComputation.activeWeekPlans.length)} فعالیت (
              {toPersianDigits(
                weeklyComputation.activeWeekPlans.filter((p) => Number(p.is_study) === 1).length
              )}{' '}
              درسی)
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">زمان مطالعه واقعی / پیش‌بینی</div>
            <div className="text-base font-black mt-0.5">
              {formatDurationPrimePersian(periodSummary.totalStudyMinutes)} از{' '}
              {formatDurationPrimePersian(periodSummary.totalPredictedStudyMinutes)}
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">تست واقعی / تست هدف</div>
            <div className="text-base font-black mt-0.5">
              {toPersianDigits(periodSummary.totalExercisesCount)} از{' '}
              {toPersianDigits(periodSummary.totalTargetExercisesCount)} تست
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">میانگین وزنی کیفیت هفته</div>
            <div className="text-base font-black mt-0.5 text-emerald-300">
              {toPersianDigits(periodSummary.weightedLearningQuality0To10 ?? '—')} از ۱۰
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">میانگین امتیاز نهایی روزانه (DS)</div>
            <div className="text-base font-black mt-0.5 text-amber-300">
              {toPersianDigits(periodSummary.averageFinalScoreS ?? '—')}٪
            </div>
          </div>
          <div className="bg-white/10 rounded-xl p-2.5">
            <div className="text-[11px] text-indigo-200">XP خالص هفته و سطح کل</div>
            <div className="text-base font-black mt-0.5 text-cyan-300">
              {toPersianDigits(xpLedger.netTotalXp)} XP ({levelProgress.stageNameEn})
            </div>
          </div>
        </div>
      </div>

      {/* Section Filter Navigation */}
      <div className="flex flex-wrap items-center gap-2 bg-slate-100 dark:bg-slate-800/70 p-2 rounded-2xl border border-slate-200/80 dark:border-slate-700/60">
        {[
          { id: 'all', label: 'نمایش کامل هر ۵ بخش', icon: Layers },
          { id: 'sec1', label: 'بخش اول: شاخص‌های روزانه', icon: Calendar },
          { id: 'sec2', label: 'بخش دوم: محاسبات مربوط به دروس', icon: BookOpen },
          { id: 'sec3', label: 'بخش سوم: امتیاز عملکرد کلی', icon: Activity },
          { id: 'sec4', label: 'بخش چهارم: محاسبات XP و Level', icon: Award },
          { id: 'sec5', label: 'بخش پنجم: سایر شاخص‌ها و محاسبات', icon: TrendingUp },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSectionTab(tab.id as any)}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-colors duration-150 cursor-pointer ${
 active
 ? 'bg-indigo-600 text-white '
 : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800'
 }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* =====================================================================
          SECTION 1: DAILY METRICS (بخش اول: شاخص‌های روزانه)
         ===================================================================== */}
      {(activeSectionTab === 'all' || activeSectionTab === 'sec1') && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-indigo-500/30 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  بخش اول: شاخص‌های روزانه (۱۶ تا ۲۲ آبان ۱۴۰۵)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  جدول خلاصه هر ۷ روز هفته نمونه + کالبدشکافی گام‌به‌گام فرمول‌های روزانه برای هر روز انتخابی
                </p>
              </div>
            </div>
          </div>

          {/* 7-Day Master Overview Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
              <span className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-200">
                جدول مقایسه شاخص‌های روزانه در ۷ روز هفته نمونه (برای مشاهده مراحل جایگذاری هر روز، روی سطر آن کلیک کنید)
              </span>
              <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                روز انتخاب‌شده: {selectedDayEval.weekdayName}{' '}
                {toPersianDigits(selectedDayEval.jalaliCompact)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 font-black">روز و تاریخ</th>
                    <th className="py-2.5 px-2.5 font-black">وضعیت فعالیت‌ها (کامل/ناقص/مانده)</th>
                    <th className="py-2.5 px-2.5 font-black">زمان مطالعه (واقعی / هدف)</th>
                    <th className="py-2.5 px-2 font-black">شاخص T</th>
                    <th className="py-2.5 px-2.5 font-black">تست (واقعی / هدف)</th>
                    <th className="py-2.5 px-2 font-black">شاخص Q</th>
                    <th className="py-2.5 px-2.5 font-black">کیفیت وزنی (L)</th>
                    <th className="py-2.5 px-2 font-black">امتیاز E</th>
                    <th className="py-2.5 px-2.5 font-black">سرگرمی (واقعی/مجاز) و C</th>
                    <th className="py-2.5 px-2.5 font-black">امتیاز نهایی روز (DS)</th>
                    <th className="py-2.5 px-2.5 font-black">سهم مطالعه از ظرف روز</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {periodSummary.dailyEvaluations.map((d) => {
                    const isSelected = d.dateIso === selectedDayEval.dateIso;
                    return (
                      <tr
                        key={d.dateIso}
                        onClick={() => setSelectedDayIso(d.dateIso)}
                        className={`cursor-pointer transition-colors ${
 isSelected
 ? 'bg-indigo-50/90 dark:bg-indigo-950/40 font-bold'
 : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
 }`}
                      >
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className="font-black text-slate-900 dark:text-white">
                            {d.weekdayName}
                          </span>{' '}
                          <span className="text-slate-500 dark:text-slate-400">
                            ({toPersianDigits(d.jalaliCompact)})
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <span className="text-emerald-600 dark:text-emerald-400">
                            {toPersianDigits(d.completedCount)} کامل
                          </span>{' '}
                          / <span className="text-amber-600">{toPersianDigits(d.partialCount)} ناقص</span> /{' '}
                          <span className="text-rose-600">{toPersianDigits(d.pendingCount)} مانده</span>
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {formatDurationPrimePersian(d.actualStudyMinutes)} از{' '}
                          {formatDurationPrimePersian(d.targetStudyMinutes)}
                        </td>
                        <td className="py-2.5 px-2 font-black text-indigo-600 dark:text-indigo-400">
                          {fa(d.studyTimeIndexT)}٪
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {d.targetExercisesCount !== null && d.targetExercisesCount > 0
                            ? `${toPersianDigits(d.actualExercisesCount)} از ${toPersianDigits(
                                d.targetExercisesCount
                              )}`
                            : 'بدون هدف تست'}
                        </td>
                        <td className="py-2.5 px-2 font-black text-purple-600 dark:text-purple-400">
                          {d.exercisesIndexQ !== null
                            ? `${toPersianDigits(d.exercisesIndexQ)}٪`
                            : 'حذف از وزن'}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {fa(d.learningQuality0To10)} از ۱۰ (
                          {fa(d.learningQualityIndexL)}٪)
                        </td>
                        <td className="py-2.5 px-2 font-black text-emerald-600 dark:text-emerald-400">
                          {fa(d.educationalCompositeE)}٪
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {formatDurationPrimePersian(d.restrictedActualMinutes)} از{' '}
                          {formatDurationPrimePersian(d.restrictedAllowedLoggedMinutes)} (C=
                          {fa(d.restrictedControlIndexC)}٪)
                        </td>
                        <td className="py-2.5 px-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-md font-black ${
 d.finalDailyScoreS === null ? 'text-slate-500' : d.finalDailyScoreS >= 85
 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
 : (d.finalDailyScoreS ?? 0) >= 60
 ? 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
 : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
 }`}
                          >
                            {toPersianDigits(d.finalDailyScoreS ?? '—')}٪
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {fa(d.studyShareOfBudgetPct)}٪ (از{' '}
                          {formatDurationPrimePersian(d.budgetMinutes ?? 0)})
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Day Selector Buttons for Detailed Step-by-Step Inspection */}
          <div className="flex flex-wrap items-center gap-2 bg-indigo-50/70 dark:bg-indigo-950/25 p-3 rounded-2xl border border-indigo-200/70 dark:border-indigo-800/50">
            <span className="text-xs font-black text-indigo-900 dark:text-indigo-200 ml-2">
              انتخاب روز جهت مشاهده جایگذاری عددی گام‌به‌گام:
            </span>
            {periodSummary.dailyEvaluations.map((d) => (
              <button
                key={d.dateIso}
                type="button"
                onClick={() => setSelectedDayIso(d.dateIso)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-colors duration-150 cursor-pointer ${
 d.dateIso === selectedDayEval.dateIso
 ? 'bg-indigo-600 text-white '
 : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-100'
 }`}
              >
                {d.weekdayName} {toPersianDigits(d.jalaliCompact.slice(5))} (DS:{' '}
                {toPersianDigits(d.finalDailyScoreS ?? '—')}٪)
              </button>
            ))}
          </div>

          {/* Raw Input Activities of the Selected Day */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-800/30 p-4">
            <h5 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-200 mb-2.5">
              ریز فعالیت‌های ورودی روز انتخاب‌شده: {selectedDayEval.jalaliFull} (ظرف زمانی روز:{' '}
              {formatDurationPrimePersian(selectedDayEval.budgetMinutes ?? 0)})
            </h5>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {selectedDayPlans.map((p, idx) => {
                const ratio = calculateActualToPredictedRatioPct(
                  p.performance?.actual_minutes ?? null,
                  p.initial_predicted_minutes ?? p.predicted_minutes
                );
                return (
                  <div
                    key={p.id}
                    className="rounded-xl bg-white dark:bg-slate-900 p-3 border border-slate-200/80 dark:border-slate-700/70 text-xs flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-black text-slate-900 dark:text-white">
                        {toPersianDigits(idx + 1)}.{' '}
                        {Number(p.is_study) === 1
                          ? `درس ${p.subject_name_snapshot} (${p.unit_title_snapshot || ''})`
                          : `${p.category_title_snapshot} (${
                              p.activity_group_snapshot === 'restricted' ? 'محدودشونده' : 'ضروری'
                            })`}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold ${
 p.status === 'completed'
 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
 : p.status === 'partial'
 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
 : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
 }`}
                      >
                        {p.status === 'completed'
                          ? 'تکمیل‌شده'
                          : p.status === 'partial'
                          ? 'ناقص'
                          : 'انجام‌نشده'}
                      </span>
                    </div>
                    <div className="text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
                      <span>اولویت: {p.priority_code}</span>
                      <span>
                        زمان پیش‌بینی اولیه: {formatDurationPrimePersian(p.initial_predicted_minutes ?? p.predicted_minutes)}
                      </span>
                      {p.predicted_minutes !== p.initial_predicted_minutes && (
                        <span className="text-amber-600 font-bold">
                          (ویرایش‌شده به: {formatDurationPrimePersian(p.predicted_minutes)})
                        </span>
                      )}
                      <span>
                        زمان واقعی:{' '}
                        {p.performance
                          ? `${formatDurationPrimePersian(p.performance.actual_minutes)} (${toPersianDigits(
                              ratio ?? 0
                            )}٪ پیش‌بینی)`
                          : 'ثبت‌نشده (۰)'}
                      </span>
                      {Number(p.is_study) === 1 && (
                        <>
                          <span>
                            تست:{' '}
                            {p.performance
                              ? toPersianDigits(p.performance.exercises_count ?? 0)
                              : '۰'}{' '}
                            از {p.target_exercises ? toPersianDigits(p.target_exercises) : '۰'}
                          </span>
                          <span>
                            کیفیت:{' '}
                            {p.performance?.learning_quality
                              ? `${toPersianDigits(p.performance.learning_quality)} از ۱۰`
                              : '—'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 8 Detailed Metric Cards for the Selected Day */}
          <div className="grid grid-cols-1 gap-4">
            {/* 1.1 Study Time Fulfillment T */}
            <MetricBreakdownBlock
              badgeNumber="۱-۱" title="تحقق زمان" concept="زمان را با هدف اولیه مقایسه کن."
              formulaCode="T = min(100, round(actual / target × 100))" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={['دقیقهٔ مطالعه ' + fa(d.actualStudyMinutes) + ' از ' + fa(d.targetStudyMinutes)]}
              finalResult={'تحقق زمان · ' + fa(d.studyTimeIndexT)} interpretation="زمان بیشتر از هدف در این شاخص بالاتر از صد نمی‌رود."
            />

            {/* 1.2 Card-Level Actual to Predicted Time Ratio */}
            <MetricBreakdownBlock
              badgeNumber="۱-۲"
              title={`درصد زمان واقعی نسبت به پیش‌بینی در سطح هر کارت (${selectedDayEval.weekdayName})`}
              symbol="RatioPct = round((actualMinutes / predictedMinutes) * 100)"
              concept="در سطح هر کارت فعالیت، نسبت زمان واقعی به زمان پیش‌بینی بدون سقف ۱۰۰٪ محاسبه می‌شود تا اگر دانش‌آموز بیشتر از پیش‌بینی مطالعه کرد (مثلاً ۱۱۷٪)، دقیقاً روی کارت نمایش داده شود."
              formulaCode={`// analyticsEngine.ts -> calculateActualToPredictedRatioPct
export function calculateActualToPredictedRatioPct(actualMinutes, predictedMinutes) {
  if (actualMinutes === null || predictedMinutes <= 0) return null;
  return Math.round((actualMinutes / predictedMinutes) * 100);
}`}
              inputsText={selectedDayStudyPlans
                .map(
                  (p) =>
                    `${p.subject_name_snapshot}: پیش‌بینی ${formatDurationPrimePersian(
                      p.initial_predicted_minutes ?? p.predicted_minutes
                    )}، واقعی ${
                      p.performance ? toPersianDigits(p.performance.actual_minutes) : 'ثبت‌نشده'
                    } دقیقه`
                )
                .join(' | ')}
              steps={selectedDayStudyPlans.map((p) => {
                const act = p.performance?.actual_minutes ?? null;
                const pred = p.initial_predicted_minutes ?? p.predicted_minutes;
                const pct = calculateActualToPredictedRatioPct(act, pred);
                return `کارت «${p.subject_name_snapshot}»: ${
                  pct !== null
                    ? `(${toPersianDigits(act)} ÷ ${toPersianDigits(pred)}) × ۱۰۰ = ${toPersianDigits(
                        pct ?? 0
                      )}٪`
                    : 'زمان واقعی یا پیش‌بینی معتبر نداریم'
                }`;
              })}
              finalResult={selectedDayStudyPlans
                .map((p) => {
                  const pct = calculateActualToPredictedRatioPct(
                    p.performance?.actual_minutes ?? null,
                    p.initial_predicted_minutes ?? p.predicted_minutes
                  );
                  return `${p.subject_name_snapshot}: ${
                    pct !== null ? `${toPersianDigits(pct)}٪` : '—'
                  }`;
                })
                .join(' ، ')}
              interpretation="این شاخص می‌تواند از ۱۰۰٪ عبور کند و هرگز با درصد تکمیل فعالیت‌ها ادغام نمی‌شود."
              tone="cyan"
            />

            {/* 1.3 Exercises / Tests Fulfillment Index Q */}
            <MetricBreakdownBlock
              badgeNumber="۱-۳" title="تحقق تمرین" concept="هدف از جمع هدف‌های تمرین کارت‌های درسی می‌آید."
              formulaCode="Q = min(100, round(done / target × 100))" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={['تعداد تمرین ' + fa(d.actualExercisesCount) + ' از ' + fa(d.targetExercisesCount)]}
              finalResult={'تحقق تمرین · ' + fa(d.exercisesIndexQ)} interpretation="بدون هدف، سهم Q از میانگین حذف می‌شود."
            />

            {/* 1.4 Weighted Learning Quality L */}
            <MetricBreakdownBlock
              badgeNumber="۱-۴" title="کیفیت یادگیری" concept="فقط زمان جلسه‌های دارای نمره را جمع می‌کنیم."
              formulaCode="L = round(10 × Σ(q × t) / Σt)" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={['جمع وزنی ' + fa(d.learningQualityWeightedNumerator) + ' · زمان ' + fa(d.learningQualityEvaluatedMinutes), 'کیفیت از ده ' + fa(d.learningQuality0To10)]}
              finalResult={'کیفیت یادگیری · ' + fa(d.learningQualityIndexL)} interpretation="نمرهٔ صدتایی از میانگین قبل از گرد کردن محاسبه می‌شود."
            />

            {/* 1.5 Direct Educational Score E */}
            <MetricBreakdownBlock
              badgeNumber="۱-۵" title="امتیاز آموزشی" concept="فقط شاخص‌های دارای داده را وارد میانگین می‌کنیم."
              formulaCode="E = round(Σ(score × weight) / Σweight)" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={weighted([['T',d.studyTimeIndexT,c.studyTimeWeightPct],['Q',d.exercisesIndexQ,c.exercisesWeightPct],['L',d.learningQualityIndexL,c.learningQualityWeightPct]])}
              finalResult={'امتیاز آموزشی · ' + fa(d.educationalCompositeE)} interpretation="ضعیف‌ترین مؤلفه را برای برنامهٔ فردا بررسی کن."
            />

            {/* 1.6 Restricted Activities Control Index C */}
            <MetricBreakdownBlock
              badgeNumber="۱-۶" title="کنترل سرگرمی" concept="وزن هر فعالیت از زمان مجاز یا در نبود آن از مصرف واقعی و ضریب اثر به دست می‌آید."
              formulaCode="C = round(Σ(Ci × wi) / Σwi)" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={d.restrictedItems.map(r => r.title + ' · مجاز ' + fa(r.allowedMinutes) + ' · مصرف ' + fa(r.actualMinutes) + ' · نمره ' + fa(r.adherenceScoreCi) + ' · وزن ' + fa(Math.max(1,r.allowedMinutes || r.actualMinutes) * r.impactWeight))}
              finalResult={'کنترل سرگرمی · ' + fa(d.restrictedControlIndexC)} interpretation="مصرف کمتر از سقف امتیاز کامل دارد. بدون داده، C کنار می‌رود."
            />

            {/* 1.7 Final Daily Score DS / S */}
            <MetricBreakdownBlock
              badgeNumber="۱-۷" title="امتیاز نهایی روز" concept="نمرهٔ آموزشی شرط محاسبه است."
              formulaCode="DS = round(Σ(score × weight) / Σweight)" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={d.educationalCompositeE === null ? ['نمرهٔ آموزشی نداریم.'] : weighted([['E',d.educationalCompositeE,c.educationalCompositeWeightPct],['C',d.restrictedControlIndexC,c.restrictedControlWeightPct]])}
              finalResult={'امتیاز نهایی روز · ' + fa(d.finalDailyScoreS)} interpretation="در نبود کنترل سرگرمی، نتیجه همان E است."
            />

            {/* 1.8 Daily Time Budget Shares & Task Status Counts */}
            <MetricBreakdownBlock
              badgeNumber="۱-۸" title="سهم مطالعه از زمان روز" concept="ظرفیت روز را مبنا می‌گیریم."
              formulaCode="share = round(1000 × study / budget) / 10" inputsText={d.weekdayName + ' · ' + d.jalaliCompact}
              steps={['دقیقهٔ مطالعه ' + fa(d.actualStudyMinutes) + ' از ' + fa(d.budgetMinutes)]}
              finalResult={'سهم مطالعه از زمان روز · ' + fa(d.studyShareOfBudgetPct)} interpretation="بدون ظرفیت روز، سهم محاسبه نمی‌شود."
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 2: SUBJECT-LEVEL CALCULATIONS (بخش دوم: محاسبات مربوط به دروس)
         ===================================================================== */}
      {(activeSectionTab === 'all' || activeSectionTab === 'sec2') && (
        <section className="space-y-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-emerald-500/30 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  بخش دوم: محاسبات مربوط به دروس (جدول مقایسه‌ای ۶ درس + تشریح گام‌به‌گام)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  در جدول زیر هر سطر به یک درس اختصاص دارد و هر ستون یکی از شاخص‌های تحلیلی آن درس را در هفته نمونه نشان می‌دهد
                </p>
              </div>
            </div>
          </div>

          {/* Comparative Subject Table (Rows = Subjects, Columns = Metrics) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 bg-emerald-50/70 dark:bg-emerald-950/30 border-b border-emerald-200/70 dark:border-emerald-800/50">
              <span className="text-xs sm:text-sm font-black text-emerald-950 dark:text-emerald-200">
                جدول مقایسه‌ای شاخص‌های دروس در هفته نمونه (۱۶ تا ۲۲ آبان ۱۴۰۵)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 font-black">نام درس</th>
                    <th className="py-2.5 px-2 font-black">کامل از کل · درصد با سهم ناقص × {fa(c.partialTaskCreditFactor)}</th>
                    <th className="py-2.5 px-2.5 font-black">زمان واقعی / پیش‌بینی</th>
                    <th className="py-2.5 px-2 font-black">پایبندی زمانی</th>
                    <th className="py-2.5 px-2 font-black">سهم از کل مطالعه هفته</th>
                    <th className="py-2.5 px-2.5 font-black">تست واقعی</th>
                    <th className="py-2.5 px-2 font-black">کیفیت وزنی</th>
                    <th className="py-2.5 px-2 font-black">امتیاز آموزشی درس (E_s)</th>
                    <th className="py-2.5 px-2 font-black">تلاش خام / ضریب عمق</th>
                    <th className="py-2.5 px-2.5 font-black">XP ناخالص / جریمه / خالص</th>
                    <th className="py-2.5 px-2.5 font-black">سطح و پله مستقل درس</th>
                    <th className="py-2.5 px-2.5 font-black">وضعیت استمرار درس</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {subjectProgressions.map((sp) => {
                    const subjPlans = weeklyComputation.activeWeekPlans.filter(
                      (p) => Number(p.is_study) === 1 && p.subject_id === sp.subjectId
                    );
                    const predMins = subjPlans.reduce(
                      (s, p) => s + Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0),
                      0
                    );
                    const sharePct =
                      periodSummary.totalStudyMinutes > 0
                        ? Math.round((sp.totalStudyMinutes / periodSummary.totalStudyMinutes) * 1000) /
                          10
                        : 0;

                    return (
                      <tr
                        key={sp.subjectId}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-3 font-black text-slate-900 dark:text-white whitespace-nowrap">
                          {sp.subjectName}
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap">
                          {toPersianDigits(sp.completedCount)} از {toPersianDigits(sp.plansCount)} (
                          {toPersianDigits(sp.taskCompletionPct)}٪)
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          {formatDurationPrimePersian(sp.totalStudyMinutes)} از {formatDurationPrimePersian(predMins)}
                        </td>
                        <td className="py-2.5 px-2 font-black text-indigo-600 dark:text-indigo-400">
                          {toPersianDigits(sp.timeAdherencePct)}٪
                        </td>
                        <td className="py-2.5 px-2 font-bold">
                          {toPersianDigits(sharePct)}٪
                        </td>
                        <td className="py-2.5 px-2.5 font-bold">
                          {toPersianDigits(sp.totalExercises)} تست
                        </td>
                        <td className="py-2.5 px-2 font-bold text-emerald-600 dark:text-emerald-400">
                          {toPersianDigits(sp.weightedQuality0To10 ?? '—')} از ۱۰
                        </td>
                        <td className="py-2.5 px-2 font-black">
                          {toPersianDigits(sp.educationalScoreE ?? '—')}٪
                        </td>
                        <td className="py-2.5 px-2 whitespace-nowrap font-mono text-[11px]" dir="ltr">
                          {sp.rawEffortXp} / {sp.effectivenessMultiplier}
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <span className="text-emerald-600 font-bold">
                            +{toPersianDigits(sp.grossSubjectXp)}
                          </span>{' '}
                          /{' '}
                          <span className="text-rose-600 font-bold">
                            -{toPersianDigits(sp.subjectPenaltyXp)}
                          </span>{' '}
                          ={' '}
                          <span className="font-black text-indigo-700 dark:text-indigo-300">
                            {toPersianDigits(sp.subjectXp)} XP
                          </span>
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap font-bold">
                          {sp.stageProgress.stageNameEn} (پله{' '}
                          {toPersianDigits(sp.stageProgress.stageNumber)} از ۳۹)
                        </td>
                        <td className="py-2.5 px-2.5 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
 sp.continuityStatus === 'normal'
 ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
 : sp.continuityStatus === 'attention'
 ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
 : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
 }`}
                          >
                            {sp.continuityStatusLabelFa}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Step-by-Step Subject Calculations */}
          <div className="grid grid-cols-1 gap-4">
            <MetricBreakdownBlock
              badgeNumber="۲-۱"
              title="محاسبه سهم زمانی هر درس از کل مطالعه هفته و پایبندی زمانی درس"
              symbol="SubjectSharePct = (SubjectActualMinutes / TotalWeekStudyMinutes) * 100"
              concept={`سهم هر درس از ${fa(periodSummary.totalStudyMinutes)} دقیقه مطالعهٔ هفته و اختلاف با زمان پیش‌بینی اولیه را مقایسه کن.`}
              formulaCode={`// Subject Share & Adherence
const timeAdherencePct = Math.round((totalStudyMinutes / predictedMinutes) * 100);
const subjectSharePct = Math.round((totalStudyMinutes / periodSummary.totalStudyMinutes) * 1000) / 10;`}
              inputsText={`مجموع کل مطالعه واقعی هفته: ${formatDurationPrimePersian(
                periodSummary.totalStudyMinutes
              )} | مجموع پیش‌بینی اولیه هفته: ${formatDurationPrimePersian(
                periodSummary.totalPredictedStudyMinutes
              )}`}
              steps={subjectProgressions.map((sp) => {
                const subjPlans = weeklyComputation.activeWeekPlans.filter(
                  (p) => Number(p.is_study) === 1 && p.subject_id === sp.subjectId
                );
                const predMins = subjPlans.reduce(
                  (s, p) => s + Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0),
                  0
                );
                const diff = sp.totalStudyMinutes - predMins;
                const sharePct =
                    periodSummary.totalStudyMinutes ? Math.round((sp.totalStudyMinutes / periodSummary.totalStudyMinutes) * 1000) / 10 : 0;
                return `درس «${sp.subjectName}»: زمان واقعی ${formatDurationPrimePersian(
                  sp.totalStudyMinutes
                )} از ${formatDurationPrimePersian(predMins)} پیش‌بینی -> پایبندی: (${toPersianDigits(
                  sp.totalStudyMinutes
                )} ÷ ${toPersianDigits(predMins)}) × ۱۰۰ = ${toPersianDigits(
                  sp.timeAdherencePct
                )}٪ | اختلاف: ${diff >= 0 ? '+' : '−'}${formatDurationPrimePersian(
                  Math.abs(diff)
                )} | سهم از کل هفته: (${toPersianDigits(
                  sp.totalStudyMinutes
                )} ÷ ${toPersianDigits(periodSummary.totalStudyMinutes)}) × ۱۰۰ = ${toPersianDigits(
                  sharePct
                )}٪`;
              })}
              finalResult={subjectProgressions
                .map(
                  (sp) =>
                    `${sp.subjectName}: ${formatDurationPrimePersian(sp.totalStudyMinutes)} (${toPersianDigits(
                      periodSummary.totalStudyMinutes ? Math.round((sp.totalStudyMinutes / periodSummary.totalStudyMinutes) * 1000) / 10 : '—'
                    )}٪ کل هفته)`
                )
                .join(' | ')}
              interpretation="سهم زمان هر درس را کنار کیفیت همان درس بررسی کن."
              tone="emerald"
            />

            <MetricBreakdownBlock
              badgeNumber="۲-۲"
              title="فرمول XP اختصاصی هر درس (Subject XP)، ضریب اثربخشی و سطح ۳۹ پله‌ای درس"
              symbol="XP_day = round2(raw_day × depth × qualityFactor)"
              concept="ضریب عمق برای درس محاسبه می‌شود و ضریب کیفیت روی هر روز جدا اعمال می‌شود."
              formulaCode={`raw_day = complete × ${c.xpCompletedActivity} + partial × ${c.xpPartialActivity} + minutes / ${c.xpStudyMinutesDivisor} + exercises × ${c.xpExerciseUnit} + sumQuality × ${c.xpQualityPointMultiplier} + active × ${c.xpSubjectActiveDayBonus}
depth = round2(${c.subjectDepthBaseIntercept} + ${c.subjectDepthSlope} × mastery)
mastery = weightedMean((Q_w ?? 5.5) / 10, (E_s ?? 50) / 100, completion, min(1, days / ${c.subjectConsistencyMaxDaysCap}))
weights = [${c.subjectMasteryQualityWeightPct}, ${c.subjectMasteryEduWeightPct}, ${c.subjectMasteryTaskWeightPct}, ${c.subjectMasteryConsistencyWeightPct}]
qualityFactor = q < ${c.effectiveDayMinQualityScore} (when rated) ? ${c.subjectShallowQualityPenaltyFactor} : 1`}
              inputsText={subjectProgressions
                .map(
                  (sp) =>
                    `${sp.subjectName}: تلاش خام=${toPersianDigits(
                      sp.rawEffortXp
                    )}، ضریب=${toPersianDigits(sp.effectivenessMultiplier)}، جریمه=${toPersianDigits(
                      sp.subjectPenaltyXp
                    )}`
                )
                .join(' | ')}
              steps={subjectProgressions.map(sp => sp.subjectName + ' · عمق ' + fa(sp.effectivenessMultiplier) + ' · مجموع پاداش روزها ' + fa(sp.grossSubjectXp) + ' منهای جریمه ' + fa(sp.subjectPenaltyXp) + ' برابر ' + fa(sp.subjectXp))}
              finalResult={subjectProgressions
                .map(
                  (sp) =>
                    `${sp.subjectName}: ${toPersianDigits(sp.subjectXp)} XP (${
                      sp.stageProgress.stageNameEn
                    })`
                )
                .join(' | ')}
              interpretation="با تغییر کیفیت یا تعداد روزهای فعال، سکهٔ دو درس هم‌زمان ممکن است متفاوت باشد."
              tone="indigo"
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 3: OVERALL PERFORMANCE SCORE (بخش سوم: امتیاز عملکرد کلی)
         ===================================================================== */}
      {(activeSectionTab === 'all' || activeSectionTab === 'sec3') && (
        <section className="space-y-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-purple-500/30 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-purple-600 text-white flex items-center justify-center">
                <Activity className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  بخش سوم: امتیاز عملکرد کلی دوره هفتگی (۱۶ تا ۲۲ آبان ۱۴۰۵)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  نحوه تجمیع شاخص‌های ۷ روز هفته برای محاسبه امتیاز نهایی دوره، کیفیت وزنی کل هفته و سهم از کل ظرف زمانی هفته
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {/* 3.1 Period Average Final Score DS */}
            <MetricBreakdownBlock
              badgeNumber="۳-۱"
              title="میانگین امتیاز نهایی عملکرد دوره یک‌هفته‌ای (Average Final Score DS)"
              symbol="PeriodDS = round(10 × Σ(DS_day) / validScoreDaysCount) / 10"
              concept="امتیاز نهایی عملکرد در یک بازه زمانی (هفتگی یا ماهانه) برابر است با میانگین حسابی امتیاز نهایی روزانه (DS) در تمام روزهای دارای داده معتبر آن دوره."
              formulaCode={`// analyticsEngine.ts -> evaluatePeriodPerformance
for (const d of dailyEvaluations) {
  if (d.finalDailyScoreS !== null) {
    scoreSSum += d.finalDailyScoreS;
    validScoreDaysCount += 1;
  }
}
const averageFinalScoreS = validScoreDaysCount ? Math.round((scoreSSum / validScoreDaysCount) * 10) / 10 : null;`}
              inputsText={`امتیاز نهایی ۷ روز هفته نمونه: ${periodSummary.dailyEvaluations
                .map(
                  (d) =>
                    `${d.weekdayName} (${toPersianDigits(d.jalaliCompact.slice(5))}): ${toPersianDigits(
                      d.finalDailyScoreS ?? '—'
                    )}٪`
                )
                .join(' ، ')}`}
              steps={validScores.length ? [validScores.map(fa).join(' + ') + ' = ' + fa(validScores.reduce((a,b) => a+b,0)), 'تقسیم بر تعداد روزهای دارای نمره · ' + fa(validScores.length)] : ['هنوز نمره‌ای ثبت نشده است.']}
              finalResult={`امتیاز عملکرد کلی هفته = ${toPersianDigits(
                periodSummary.averageFinalScoreS ?? '—'
              )}٪ (میانگین E هفته = ${toPersianDigits(
                periodAverageE
              )}٪ | میانگین C هفته = ${toPersianDigits(
                periodSummary.averageRestrictedControlIndexC ?? '—'
              )}٪)`}
              interpretation="هر روز دارای نمره یک سهم برابر دارد."
              tone="purple"
            />

            {/* 3.2 Period True Weighted Learning Quality */}
            <MetricBreakdownBlock
              badgeNumber="۳-۲"
              title="میانگین وزنی واقعی کیفیت یادگیری در کل دوره یک‌هفته‌ای"
              symbol="PeriodQ_w = round((Σ(dayWeightedNumerator) / Σ(dayEvaluatedMinutes)) * 10) / 10"
              concept="کیفیت یادگیری کل هفته میانگین ساده ۷ روز نیست؛ بلکه مجموع کل حاصل‌ضرب‌های (کیفیت × زمان واقعی) تمام جلسات مطالعه هفته تقسیم بر کل زمان مطالعه ارزیابی‌شده هفته است."
              formulaCode={`// analyticsEngine.ts -> evaluatePeriodPerformance
qualityWeightedNum += d.learningQualityWeightedNumerator;
qualityEvalMins += d.learningQualityEvaluatedMinutes;
const weightedLearningQuality0To10 = Math.round((qualityWeightedNum / qualityEvalMins) * 10) / 10;`}
              inputsText={`مجموع صورت وزنی هفته Σ(q×t): ${periodSummary.dailyEvaluations
                .map((d) => toPersianDigits(d.learningQualityWeightedNumerator))
                .join(' + ')} = ${toPersianDigits(
                periodSummary.dailyEvaluations.reduce(
                  (s, d) => s + d.learningQualityWeightedNumerator,
                  0
                )
              )} | مجموع دقایق مطالعه ارزیابی‌شده هفته: ${toPersianDigits(
                periodSummary.dailyEvaluations.reduce(
                  (s, d) => s + d.learningQualityEvaluatedMinutes,
                  0
                )
              )} دقیقه`}
              steps={qualityTime ? [fa(numerator) + ' ÷ ' + fa(qualityTime)] : ['هنوز زمان دارای نمره نداریم.']}
              finalResult={`میانگین وزنی کیفیت هفته = ${toPersianDigits(
                periodSummary.weightedLearningQuality0To10 ?? '—'
              )} از ۱۰`}
              interpretation="جلسه‌های طولانی‌تر سهم بیشتری در میانگین دارند."
              tone="emerald"
            />

            {/* 3.3 Period Time Budget Share */}
            <MetricBreakdownBlock
              badgeNumber="۳-۳"
              title="سهم واقعی مطالعه از کل ظرف زمانی هفته (Period Budget Allocation)"
              symbol="PeriodStudySharePct = round((totalStudyMinutesOnBudgetedDays / totalBudgetMinutesOnValidDays) * 1000) / 10"
              concept="نسبت کل زمان مطالعه واقعی در طول هفته به مجموع ظرف‌های زمانی تعریف‌شده در تمام روزهای هفته."
              formulaCode={`// analyticsEngine.ts -> evaluatePeriodPerformance (Section 10.8)
const studyShareOfBudgetPct = Math.round((totalStudyMinutesOnBudgetedDays / totalBudgetMinutesOnValidDays) * 1000) / 10;`}
              inputsText={`مجموع ظرف زمانی ۷ روز هفته: ${periodSummary.dailyEvaluations
                .map((d) => toPersianDigits(d.budgetMinutes ?? 0))
                .join(' + ')} = ${formatDurationPrimePersian(
                periodSummary.totalBudgetMinutesOnValidDays
              )} | مطالعه کل: ${formatDurationPrimePersian(
                periodSummary.totalStudyMinutesOnBudgetedDays
              )} | سرگرمی کل: ${formatDurationPrimePersian(
                periodSummary.totalRestrictedMinutesOnBudgetedDays
              )} | ضروری کل: ${formatDurationPrimePersian(
                periodSummary.totalEssentialMinutesOnBudgetedDays
              )}`}
              steps={periodSummary.totalBudgetMinutesOnValidDays ? [fa(periodSummary.totalStudyMinutesOnBudgetedDays) + ' ÷ ' + fa(periodSummary.totalBudgetMinutesOnValidDays) + ' × ۱۰۰'] : ['ظرف زمانی ثبت نشده است.']}
              finalResult={`سهم مطالعه از ظرف کل هفته = ${toPersianDigits(
                periodSummary.studyShareOfBudgetPct ?? '—'
              )}٪ (${formatDurationPrimePersian(
                periodSummary.totalStudyMinutesOnBudgetedDays
              )} از ${formatDurationPrimePersian(periodSummary.totalBudgetMinutesOnValidDays)})`}
              interpretation="فقط روزهایی را حساب می‌کنیم که ظرفیت مشخص دارند."
              tone="cyan"
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 4: XP & LEVEL CALCULATIONS (بخش چهارم: محاسبات XP و Level)
         ===================================================================== */}
      {(activeSectionTab === 'all' || activeSectionTab === 'sec4') && (
        <section className="space-y-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-amber-500/30 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-600 text-white flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  بخش چهارم: محاسبات XP روزانه، جریمه عدم فعالیت (-XP) و سیستم سطح‌بندی ۳۹ پله‌ای
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  جدول ریز منابع ۵گانه کسب XP و جریمه در هر روز هفته + مراحل دقیق تعیین سطح کل (Global Level)
                </p>
              </div>
            </div>
          </div>

          {/* 7-Day XP Ledger Breakdown Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 bg-amber-50/70 dark:bg-amber-950/30 border-b border-amber-200/70 dark:border-amber-800/50">
              <span className="text-xs sm:text-sm font-black text-amber-950 dark:text-amber-200">
                جدول ترازنامه روزبه‌روز XP در هفته نمونه (۱۶ تا ۲۲ آبان ۱۴۰۵)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                    <th className="py-2.5 px-3 font-black">روز و تاریخ</th>
                    <th className="py-2.5 px-2 font-black">XP تکمیل (×{fa(c.xpCompletedActivity)})</th>
                    <th className="py-2.5 px-2 font-black">XP ناقص (×{fa(c.xpPartialActivity)})</th>
                    <th className="py-2.5 px-2 font-black">XP زمان مطالعه (÷{fa(c.xpStudyMinutesDivisor)})</th>
                    <th className="py-2.5 px-2 font-black">XP تست (×{fa(c.xpExerciseUnit)})</th>
                    <th className="py-2.5 px-2 font-black">XP کیفیت (×{fa(c.xpQualityPointMultiplier)})</th>
                    <th className="py-2.5 px-2.5 font-black text-emerald-700 dark:text-emerald-400">
                      پاداش روز (+XP)
                    </th>
                    <th className="py-2.5 px-2.5 font-black text-rose-700 dark:text-rose-400">
                      جریمه وقفه (-XP)
                    </th>
                    <th className="py-2.5 px-2.5 font-black">خالص روز</th>
                    <th className="py-2.5 px-2.5 font-black">XP تجمعی خالص</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {(() => {
                    let runningNet = 0;
                    return weeklyComputation.dateIsoList.map((dateIso) => {
                      const dPlans = weeklyComputation.activeWeekPlans.filter(
                        (p) => p.plan_date === dateIso
                      );
                      const xp = xpLedger.dailyRewards.get(dateIso) ?? calculateXpFromPlans(dPlans);
                      const pen = xpLedger.dailyPenalties.find((p) => p.dateIso === dateIso);
                      const penVal = pen ? pen.deductedXp : 0;
                      const netDay = Math.round((xp.totalXp - penVal) * 100) / 100;
                      runningNet = Math.round((runningNet + netDay) * 100) / 100;

                      return (
                        <tr
                          key={dateIso}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        >
                          <td className="py-2.5 px-3 font-black whitespace-nowrap">
                            {getPersianWeekdayName(dateIso)} ({toPersianDigits(formatJalaliCompact(dateIso))})
                          </td>
                          <td className="py-2.5 px-2">
                            {toPersianDigits(xp.completedActivitiesXp)} ({toPersianDigits(xp.completedCount)}×{fa(c.xpCompletedActivity)})
                          </td>
                          <td className="py-2.5 px-2">
                            {toPersianDigits(xp.partialActivitiesXp)} ({toPersianDigits(xp.partialCount)}×{fa(c.xpPartialActivity)})
                          </td>
                          <td className="py-2.5 px-2">
                            {toPersianDigits(xp.studyMinutesXp)} ({toPersianDigits(xp.actualStudyMinutes)}÷{fa(c.xpStudyMinutesDivisor)})
                          </td>
                          <td className="py-2.5 px-2">
                            {toPersianDigits(xp.exercisesXp)} ({toPersianDigits(xp.exercisesCount)}×{fa(c.xpExerciseUnit)})
                          </td>
                          <td className="py-2.5 px-2">{toPersianDigits(xp.qualityBonusXp)}</td>
                          <td className="py-2.5 px-2.5 font-black text-emerald-600 dark:text-emerald-400">
                            +{toPersianDigits(xp.totalXp)}
                          </td>
                          <td className="py-2.5 px-2.5 font-black text-rose-600 dark:text-rose-400">
                            {penVal > 0 ? `-${toPersianDigits(penVal)}` : '۰'}
                          </td>
                          <td className="py-2.5 px-2.5 font-black">
                            {netDay >= 0 ? `+${toPersianDigits(netDay)}` : toPersianDigits(netDay)}
                          </td>
                          <td className="py-2.5 px-2.5 font-black text-indigo-700 dark:text-indigo-300">
                            {toPersianDigits(runningNet)} XP
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {/* 4.1 Positive XP Formula Breakdown */}
            <MetricBreakdownBlock
              badgeNumber="۴-۱"
              title="فرمول ۵ منبع کسب XP مثبت (Gross XP) در کل هفته نمونه"
              symbol="TotalPositiveXP = CompletedXP + PartialXP + StudyTimeXP + ExercisesXP + QualityBonusXP"
              concept="پاداش‌ها هر روز جداگانه به دو رقم اعشار گرد و سپس جمع می‌شوند."
              formulaCode="Gross = Σ dailyRewards"
              inputsText={`در کل ۷ روز هفته نمونه: ${toPersianDigits(
                overallXpBreakdown.completedCount
              )} فعالیت تکمیل‌شده | ${toPersianDigits(
                overallXpBreakdown.partialCount
              )} فعالیت ناقص | ${formatDurationPrimePersian(
                overallXpBreakdown.actualStudyMinutes
              )} مطالعه واقعی | ${toPersianDigits(
                overallXpBreakdown.exercisesCount
              )} تست حل‌شده | ${toPersianDigits(
                overallXpBreakdown.qualityEvaluatedCount
              )} جلسه مطالعه دارای نمره کیفیت`}
              steps={['هر کار کامل × ' + fa(c.xpCompletedActivity) + ' و هر کار ناقص × ' + fa(c.xpPartialActivity),
                'دقیقهٔ مطالعه ÷ ' + fa(c.xpStudyMinutesDivisor) + ' و تعداد تمرین × ' + fa(c.xpExerciseUnit),
                'مجموع کیفیت جلسه‌های دارای زمان ' + fa(xp.qualityPointSum) + ' × ' + fa(c.xpQualityPointMultiplier),
                Array.from(xpLedger.dailyRewards.values(), reward => fa(reward.totalXp)).join(' + ')]}
              finalResult={'پاداش هفته · ' + fa(xpLedger.grossTotalXp)}
              interpretation="این مقدار پیش از کسر جریمه‌هاست." tone="emerald"
            />
            <MetricBreakdownBlock
              badgeNumber="۴-۲"
              title="کسر سکهٔ روزهای گذشته"
              concept="پایه به سابقه بستگی دارد. تکرار وقفه آن را افزایش می‌دهد و انجام بخشی از برنامه آن را کم می‌کند."
              symbol="Penalty = min(balance, round2(B × r × (1 − F)))"
              formulaCode={`tasks = (completed + partial × ${c.partialTaskCreditFactor}) / planned
F = round2(weightedMean(time, tasks; ${c.dailyFulfillmentTimeWeightPct}, ${c.dailyFulfillmentTaskWeightPct}))
r = round2(min(${c.globalStreakEscalationCap}, 1 + ${c.globalStreakEscalationStep} × (k − 1)))
avg = mean(previousPositiveActiveRewards) ?? ${c.globalFallbackAvgDailyXp}
B = round2(clamp(avg × ${c.globalBasePenaltyRatePct} / 100, ${c.globalBasePenaltyMinXp}, ${c.globalBasePenaltyMaxXp}))`}
              inputsText={'حد تحقق ' + fa(c.effectiveDayFulfillmentThresholdPct) + '٪ یا دست‌کم ' + fa(c.effectiveDayMinStudyMinutes) + ' دقیقه با کار انجام‌شده و کیفیت ثبت‌نشده یا حداقل ' + fa(c.effectiveDayMinQualityScore)}
              steps={xpLedger.dailyPenalties.length ? xpLedger.dailyPenalties.map(p => p.jalaliDate + ' · ' + [p.basePenaltyB,p.multiplierR,p.unfulfilledRatioM].map(fa).join(' × ') + ' · کسر تا سقف موجودی ' + fa(p.deductedXp)) : ['در این هفته جریمه‌ای ثبت نشده است.']}
              finalResult={'خالص هفته · ' + fa(xpLedger.grossTotalXp) + ' − ' + fa(xpLedger.totalPenaltyXp) + ' = ' + fa(xpLedger.netTotalXp)}
              interpretation="روز بدون برنامهٔ درسی جریمه ندارد."
              tone="rose"
            />

            {/* 4.3 39-Stage Global Level Resolution */}
            <MetricBreakdownBlock
              badgeNumber="۴-۳"
              title="تعیین سطح کل (Global Level) و درصد پیشرفت در جدول ۳۹ پله‌ای"
              symbol="ProgressPct = round(((allTimeXp - currentStageMinXp) / (nextStageMinXp - currentStageMinXp)) * 100)"
              concept="موجودی خالص، پله را تعیین می‌کند."
              formulaCode="progress = round(100 × (balance − start) / width)"
              inputsText={'موجودی ' + fa(xpLedger.netTotalXp) + ' · شروع پله ' + fa(levelProgress.currentLevelStartXp)}
              steps={['سکهٔ مانده تا پلهٔ بعد · ' + fa(levelProgress.xpRemainingToNextLevel)]}
              finalResult={`سطح فعلی: ${levelProgress.stageNameEn} — پله ${toPersianDigits(levelProgress.stageNumber)} از ۳۹ (${toPersianDigits(
                levelProgress.progressPercentage
              )}٪ تکمیل پله)`}
              interpretation="در آخرین پله، پیشرفت کامل است."
              tone="indigo"
            />
          </div>
        </section>
      )}

      {/* =====================================================================
          SECTION 5: OTHER METRICS & CALCULATIONS (بخش پنجم: سایر شاخص‌ها و محاسبات)
         ===================================================================== */}
      {(activeSectionTab === 'all' || activeSectionTab === 'sec5') && (
        <section className="space-y-5 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-cyan-500/30 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-600 text-white flex items-center justify-center">
                <TrendingUp className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  بخش پنجم: سایر شاخص‌ها و محاسبات مکمل (شتاب XP، هم‌راستایی و حفاظت از پیش‌بینی اولیه)
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  کالبدشکافی نرخ کسب XP هفتگی، تخمین زمان صعود به پله بعد، هم‌راستایی XP با رشد آموزشی و منطق حفاظت از زمان پیش‌بینی اولیه
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {/* 5.1 7-Day XP Velocity & Estimated Days to Next Stage */}
            <MetricBreakdownBlock
              badgeNumber="۵-۱"
              title="نرخ روزانه کسب XP (XP Velocity) و تخمین روزهای باقی‌مانده تا پله بعدی"
              symbol="pace ≥ 1.5 → days = ceil(remaining / pace)"
              concept="برای تخمین، سریع‌ترین آهنگ بین سرعت مؤثر هفته، میانگین دو هفته و سه‌چهارم سکهٔ امروز در نظر گرفته می‌شود."
              formulaCode={`weekly = net > 0 ? max(0.1, round1(weightedMean(calendar, accountable, trimmed; ${c.velocityCalendarWeightPct}, ${c.velocityAccountableWeightPct}, ${c.velocityTrimmedWeightPct}))) : 0
pace = max(weekly, calendar14, round1(today × 0.75))`}
              inputsText={'خالص هفته ' + fa(v.net7dTotal) + ' · مانده ' + fa(levelProgress.xpRemainingToNextLevel)}
              steps={['تقویمی ' + fa(v.dailyRate7dCalendar) + ' · مؤثر ' + fa(v.dailyRate7dEffective), 'میانگین ۱۴ روز ' + fa(v.dailyRate14dCalendar)]}
              finalResult={'روزهای تخمینی · ' + fa(v.estimatedDaysToNextLevel)}
              interpretation={velocityAnalysis.estimatedNextLevelTextPersian}
              tone="cyan"
            />

            {/* 5.2 Educational Alignment & Initial Predicted Time Protection */}
            <MetricBreakdownBlock
              badgeNumber="۵-۲"
              title="رشد سکه کنار یادگیری"
              concept="برای تفسیر سرعت، نمرهٔ آموزشی و کیفیت را کنار سکه ببین."
              formulaCode="net = rewards − penalties"
              inputsText={'خالص هفت روز ' + fa(v.net7dTotal)}
              steps={['میانگین آموزش ' + fa(v.avgEducationalScore7d), 'میانگین کیفیت ' + fa(v.avgLearningQuality7d)]}
              finalResult={`وضعیت هم‌راستایی: ${velocityAnalysis.alignmentTitlePersian} | روند کلی هفته: ${velocityAnalysis.trendLabelPersian}`}
              interpretation={velocityAnalysis.alignmentDescriptionPersian}
              tone="emerald"
            />
          </div>
        </section>
      )}
    </div>
  );
};
