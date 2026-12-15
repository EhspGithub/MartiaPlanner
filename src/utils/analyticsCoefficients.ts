/**
 * MartiaPlanner — Centralized Configurable Analytics Coefficients & Thresholds Engine
 *
 * Centralizes all 41 numeric weights, multipliers, and thresholds used across:
 * 1) Daily Educational & Final Score (E, DS, Task Fulfillment)
 * 2) Positive XP Engine (Completed, Partial, Study Minutes Divisor, Exercise Unit, Quality Bonus, Active Subject Day Bonus)
 * 3) Global Fulfillment (F_d), Effective Day Thresholds & Global Inactivity Penalty Ledger (B, r_d)
 * 4) Subject-Specific Progression, Mastery Index, Learning Depth Multiplier (M_depth) & Subject Penalty (B_s, r_s)
 * 5) 7-Day XP Velocity Weights & Subject Continuity Status Thresholds
 */

export const ANALYTICS_COEFFICIENTS_STORAGE_KEY = 'martia_analytics_coefficients_v1';
export const ANALYTICS_COEFFICIENTS_CHANGED_EVENT = 'martia:analytics-coefficients-changed';

export type CoefficientGroupId =
  | 'daily_scores'
  | 'positive_xp'
  | 'global_fulfillment_penalty'
  | 'subject_progression'
  | 'velocity_continuity';

export interface AnalyticsCoefficientsConfig {
  // Group 1: Daily Educational & Final Composite Scores (6 items)
  studyTimeWeightPct: number; // default 40 (%)
  exercisesWeightPct: number; // default 30 (%)
  learningQualityWeightPct: number; // default 30 (%)
  educationalCompositeWeightPct: number; // default 80 (%)
  restrictedControlWeightPct: number; // default 20 (%)
  partialTaskCreditFactor: number; // default 0.50 (0..1)

  // Group 2: Positive XP Engine (6 items)
  xpCompletedActivity: number; // default 5.0 XP
  xpPartialActivity: number; // default 2.5 XP
  xpStudyMinutesDivisor: number; // default 50 (minutes per 1 XP)
  xpExerciseUnit: number; // default 0.20 XP per test
  xpQualityPointMultiplier: number; // default 0.20 XP per quality point (0..10)
  xpSubjectActiveDayBonus: number; // default 1.0 XP per active study day of a subject

  // Group 3: Global Fulfillment (F_d), Effective Day & Global Penalty (11 items)
  dailyFulfillmentTimeWeightPct: number; // default 60 (%)
  dailyFulfillmentTaskWeightPct: number; // default 40 (%)
  effectiveDayFulfillmentThresholdPct: number; // default 50 (%)
  effectiveDayMinStudyMinutes: number; // default 30 (minutes)
  effectiveDayMinQualityScore: number; // default 4.0 (out of 10)
  globalBasePenaltyRatePct: number; // default 10 (%)
  globalBasePenaltyMinXp: number; // default 1.0 XP
  globalBasePenaltyMaxXp: number; // default 10.0 XP
  globalFallbackAvgDailyXp: number; // default 12.0 XP
  globalStreakEscalationStep: number; // default 0.50
  globalStreakEscalationCap: number; // default 4.0
  restrictedOveruseGraceMinutes: number; // default 15 (minutes grace before coin deduction)
  restrictedOverusePenaltyPer30Min: number; // default 1.0 (XP coins per 30 min excess; 0 disables)
  restrictedOveruseDailyPenaltyCap: number; // default 5.0 (max daily XP deduction for entertainment overuse)

  // Group 4: Subject Progression, M_depth & Subject Penalty (13 items)
  subjectMasteryQualityWeightPct: number; // default 45 (%)
  subjectMasteryEduWeightPct: number; // default 35 (%)
  subjectMasteryTaskWeightPct: number; // default 10 (%)
  subjectMasteryConsistencyWeightPct: number; // default 10 (%)
  subjectConsistencyMaxDaysCap: number; // default 25 (days)
  subjectDepthBaseIntercept: number; // default 0.28
  subjectDepthSlope: number; // default 0.97
  subjectShallowQualityPenaltyFactor: number; // default 0.65
  subjectEffectiveMinStudyMinutes: number; // default 25 (minutes)
  subjectBasePenaltyRatePct: number; // default 12 (%)
  subjectBasePenaltyMinXp: number; // default 0.60 XP
  subjectBasePenaltyMaxXp: number; // default 4.50 XP
  subjectStreakEscalationStep: number; // default 0.35
  subjectStreakEscalationCap: number; // default 2.50

  // Group 5: 7-Day XP Velocity & Subject Continuity Thresholds (5 items)
  velocityCalendarWeightPct: number; // default 45 (%)
  velocityAccountableWeightPct: number; // default 35 (%)
  velocityTrimmedWeightPct: number; // default 20 (%)
  subjectAttentionDaysThreshold: number; // default 6 (days)
  subjectCriticalDaysThreshold: number; // default 12 (days)
}

export const DEFAULT_ANALYTICS_COEFFICIENTS: AnalyticsCoefficientsConfig = {
  // Group 1
  studyTimeWeightPct: 40,
  exercisesWeightPct: 30,
  learningQualityWeightPct: 30,
  educationalCompositeWeightPct: 80,
  restrictedControlWeightPct: 20,
  partialTaskCreditFactor: 0.5,

  // Group 2
  xpCompletedActivity: 5.0,
  xpPartialActivity: 2.5,
  xpStudyMinutesDivisor: 50,
  xpExerciseUnit: 0.2,
  xpQualityPointMultiplier: 0.2,
  xpSubjectActiveDayBonus: 1.0,

  // Group 3
  dailyFulfillmentTimeWeightPct: 60,
  dailyFulfillmentTaskWeightPct: 40,
  effectiveDayFulfillmentThresholdPct: 50,
  effectiveDayMinStudyMinutes: 30,
  effectiveDayMinQualityScore: 4.0,
  globalBasePenaltyRatePct: 10,
  globalBasePenaltyMinXp: 1.0,
  globalBasePenaltyMaxXp: 10.0,
  globalFallbackAvgDailyXp: 12.0,
  globalStreakEscalationStep: 0.5,
  globalStreakEscalationCap: 4.0,
  restrictedOveruseGraceMinutes: 15,
  restrictedOverusePenaltyPer30Min: 1.0,
  restrictedOveruseDailyPenaltyCap: 5.0,

  // Group 4
  subjectMasteryQualityWeightPct: 45,
  subjectMasteryEduWeightPct: 35,
  subjectMasteryTaskWeightPct: 10,
  subjectMasteryConsistencyWeightPct: 10,
  subjectConsistencyMaxDaysCap: 25,
  subjectDepthBaseIntercept: 0.28,
  subjectDepthSlope: 0.97,
  subjectShallowQualityPenaltyFactor: 0.65,
  subjectEffectiveMinStudyMinutes: 25,
  subjectBasePenaltyRatePct: 12,
  subjectBasePenaltyMinXp: 0.6,
  subjectBasePenaltyMaxXp: 4.5,
  subjectStreakEscalationStep: 0.35,
  subjectStreakEscalationCap: 2.5,

  // Group 5
  velocityCalendarWeightPct: 45,
  velocityAccountableWeightPct: 35,
  velocityTrimmedWeightPct: 20,
  subjectAttentionDaysThreshold: 6,
  subjectCriticalDaysThreshold: 12,
};

export interface CoefficientGroupMeta {
  id: CoefficientGroupId;
  titleFa: string;
  subtitleFa: string;
}

export const COEFFICIENT_GROUPS_META: CoefficientGroupMeta[] = [
  {
    id: 'daily_scores',
    titleFa: '۱. ضرایب امتیاز مستقیم آموزشی (E) و امتیاز نهایی روز (DS)',
    subtitleFa:
      'وزن‌های ترکیبی زمان مطالعه (T)، تمرین و تست (Q)، کیفیت یادگیری (L)، کنترل سرگرمی (C) و سهم فعالیت ناقص',
  },
  {
    id: 'positive_xp',
    titleFa: '۲. ضرایب کسب سکه‌های پاداش XP (Positive XP)',
    subtitleFa:
      'پاداش فعالیت کامل و ناقص، مقسوم‌علیه دقایق مطالعه، ضریب هر تست، پاداش نمره کیفیت و پاداش روز فعال درس',
  },
  {
    id: 'global_fulfillment_penalty',
    titleFa: '۳. ضرایب تحقق برنامه روزانه (F_d)، روز مؤثر و جریمه‌های کل (وقفه و تخطی سرگرمی)',
    subtitleFa:
      'سهم زمان و تکمیل فعالیت در F_d، شروط روز فعال درسی، نرخ و سقف/کف جریمه وقفه (B, r_d) و جریمه ملایم و سقف‌دار اضافه‌روی در سرگرمی',
  },
  {
    id: 'subject_progression',
    titleFa: '۴. ضرایب پیشرفت اختصاصی هر درس، عمق یادگیری (M_depth) و جریمه درس',
    subtitleFa:
      'وزن‌های شاخص تسلط درس (Mastery)، پایه و شیب M_depth، ضریب جریمه کیفیت سطحی و پارامترهای جریمه نوبت ازدست‌رفته درس',
  },
  {
    id: 'velocity_continuity',
    titleFa: '۵. ضرایب سرعت کسب XP هفتگی و آستانه‌های وضعیت پیوستگی دروس',
    subtitleFa:
      'وزن‌های سه‌گانه نرخ مؤثر ۷ روزه (تقویمی، روزهای تعهددار، میانگین پیراسته) و مرزهای زمانی هشدار پیوستگی درس',
  },
];

export interface RelatedDefinitionLink {
  id: string;
  labelFa: string;
  codeBadge: string;
}

export interface CoefficientMetadataItem {
  key: keyof AnalyticsCoefficientsConfig;
  groupId: CoefficientGroupId;
  titleFa: string;
  symbol: string;
  descriptionFa: string;
  unitLabelFa: string;
  defaultValue: number;
  min: number;
  max: number;
  step: number;
  usedInFormulas: string[];
  relatedMetrics: string[];
  relatedDefinitionIds: RelatedDefinitionLink[];
  rationaleFa: string;
  impactExplanationFa: string;
}

export const COEFFICIENT_METADATA_CATALOG: CoefficientMetadataItem[] = [
  // =========================================================================
  // GROUP 1: Daily Educational & Final Composite Scores
  // =========================================================================
  {
    key: 'studyTimeWeightPct',
    groupId: 'daily_scores',
    titleFa: 'وزن شاخص تحقق زمان مطالعه در امتیاز آموزشی',
    symbol: 'w_T',
    descriptionFa: 'سهم تحقق زمان در E روز و E درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 40,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'E = (w_T×T + w_Q×Q + w_L×L) ÷ (w_T + w_Q + w_L)',
      'E_s = (w_T×T_s + w_Q×Q_s + w_L×L_s) ÷ Σw',
    ],
    relatedMetrics: [
      'امتیاز مستقیم آموزشی روز (E)',
      'امتیاز آموزشی اختصاصی درس (E_s)',
      'امتیاز نهایی روز (DS)',
      'ضریب عمق یادگیری درس (M_depth)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-4-educational-score-e', labelFa: '۴. امتیاز مستقیم آموزشی (E)', codeBadge: 'E' },
      { id: 'metric-1-study-time-t', labelFa: '۱. شاخص تحقق زمان مطالعه (T)', codeBadge: 'T' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP و امتیاز آموزشی درس (E_s)', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۴۰ به پیگیری زمان کمی بیشتر از هر یک از دو مؤلفهٔ دیگر بها می‌دهد.',
    impactExplanationFa: 'وزن بیشتر، نمره را به درصد تحقق زمان نزدیک می‌کند. وزن کمتر اثر تمرین و کیفیت را بیشتر می‌کند.',
  },
  {
    key: 'exercisesWeightPct',
    groupId: 'daily_scores',
    titleFa: 'وزن شاخص تحقق تمرین و تست در امتیاز آموزشی',
    symbol: 'w_Q',
    descriptionFa: 'سهم رسیدن به هدف تمرین در امتیاز آموزشی روز و درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 30,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'E = (w_T×T + w_Q×Q + w_L×L) ÷ (w_T + w_Q + w_L)',
      'E_s = (w_T×T_s + w_Q×Q_s + w_L×L_s) ÷ Σw',
    ],
    relatedMetrics: [
      'امتیاز مستقیم آموزشی روز (E)',
      'امتیاز آموزشی اختصاصی درس (E_s)',
      'امتیاز نهایی روز (DS)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-4-educational-score-e', labelFa: '۴. امتیاز مستقیم آموزشی (E)', codeBadge: 'E' },
      { id: 'metric-2-exercises-q', labelFa: '۲. شاخص تحقق تست و تمرین (Q)', codeBadge: 'Q' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP و امتیاز آموزشی درس (E_s)', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۳۰ تمرین را هم‌وزن کیفیت می‌کند.',
    impactExplanationFa: 'با افزایش وزن، کمبود تمرین افت بیشتری ایجاد می‌کند. کاهش آن اثر فاصله با هدف را کمتر می‌کند. بدون هدف، این وزن کنار می‌رود.',
  },
  {
    key: 'learningQualityWeightPct',
    groupId: 'daily_scores',
    titleFa: 'وزن شاخص کیفیت یادگیری وزنی در امتیاز آموزشی',
    symbol: 'w_L',
    descriptionFa: 'سهم کیفیت ثبت‌شده در امتیاز آموزشی روز و درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 30,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'E = (w_T×T + w_Q×Q + w_L×L) ÷ (w_T + w_Q + w_L)',
      'E_s = (w_T×T_s + w_Q×Q_s + w_L×L_s) ÷ Σw',
    ],
    relatedMetrics: [
      'شاخص کیفیت یادگیری وزنی (L)',
      'امتیاز مستقیم آموزشی روز (E)',
      'امتیاز نهایی روز (DS)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-4-educational-score-e', labelFa: '۴. امتیاز مستقیم آموزشی (E)', codeBadge: 'E' },
      { id: 'metric-3-learning-quality-l', labelFa: '۳. شاخص کیفیت یادگیری وزنی (L و Q_w)', codeBadge: 'L / Q_w' },
    ],
    rationaleFa: '۳۰ برای کیفیت و ۳۰ برای تمرین، بین این دو تعادل می‌گذارد.',
    impactExplanationFa: 'وزن بالاتر نمره را به کیفیت نزدیک می‌کند. با کاهش آن، زمان و تمرین تعیین‌کننده‌تر می‌شوند.',
  },
  {
    key: 'educationalCompositeWeightPct',
    groupId: 'daily_scores',
    titleFa: 'وزن امتیاز مستقیم آموزشی در امتیاز نهایی روز',
    symbol: 'w_E',
    descriptionFa: 'سهم امتیاز آموزشی E در نمرهٔ روز DS.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 80,
    min: 10,
    max: 100,
    step: 5,
    usedInFormulas: ['DS = round((w_E × E + w_C × C) ÷ (w_E + w_C))'],
    relatedMetrics: [
      'امتیاز نهایی روز (DS / S)',
      'میانگین امتیاز نهایی بازه (S_period)',
      'هم‌سنجی رشد XP و پیشرفت تحصیلی',
    ],
    relatedDefinitionIds: [
      { id: 'metric-6-final-daily-score-ds', labelFa: '۶. امتیاز نهایی روز (DS)', codeBadge: 'DS' },
      { id: 'metric-4-educational-score-e', labelFa: '۴. امتیاز مستقیم آموزشی (E)', codeBadge: 'E' },
    ],
    rationaleFa: '۸۰ از ۱۰۰ برای حفظ نقش اصلی مطالعه است.',
    impactExplanationFa: 'با افزایش وزن، DS به E نزدیک‌تر می‌شود. کاهش آن کنترل سرگرمی را پررنگ‌تر می‌کند.',
  },
  {
    key: 'restrictedControlWeightPct',
    groupId: 'daily_scores',
    titleFa: 'وزن شاخص کنترل فعالیت‌های محدودشونده در امتیاز نهایی روز',
    symbol: 'w_C',
    descriptionFa: 'سهم رعایت سقف سرگرمی در DS، وقتی C قابل محاسبه است.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 20,
    min: 0,
    max: 90,
    step: 5,
    usedInFormulas: ['DS = round((w_E × E + w_C × C) ÷ (w_E + w_C))'],
    relatedMetrics: [
      'شاخص کنترل فعالیت‌های محدودشونده (C)',
      'امتیاز نهایی روز (DS / S)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-6-final-daily-score-ds', labelFa: '۶. امتیاز نهایی روز (DS)', codeBadge: 'DS' },
      { id: 'metric-5-restricted-control-c', labelFa: '۵. شاخص کنترل فعالیت‌های محدودشونده (C)', codeBadge: 'C' },
    ],
    rationaleFa: '۲۰ از ۱۰۰ اثر عادت‌های روزانه را محدود نگه می‌دارد.',
    impactExplanationFa: 'افزایش وزن، DS را به C نزدیک می‌کند. در صفر یا نبود C، همان E می‌ماند.',
  },
  {
    key: 'partialTaskCreditFactor',
    groupId: 'daily_scores',
    titleFa: 'ضریب اعتبار فعالیت ناقص در نرخ تکمیل فعالیت‌ها',
    symbol: 'k_partial',
    descriptionFa: 'سهم کار نیمه‌تمام در نسبت تکمیل روز و درس.',
    unitLabelFa: 'ضریب (۰ تا ۱)',
    defaultValue: 0.5,
    min: 0,
    max: 1,
    step: 0.05,
    usedInFormulas: [
      'TaskRatio = (N_completed + k_partial × N_partial) ÷ N_planned',
      'F_d = round2((w_F,time × TimeRatio + w_F,task × TaskRatio) ÷ (w_F,time + w_F,task))',
    ],
    relatedMetrics: [
      'نسبت تحقق برنامه درسی روز (F_d)',
      'نرخ تکمیل جلسات درس (TaskRatio_s)',
      'نسبت تحقق نوبت مطالعه درس (F_{s,d})',
    ],
    relatedDefinitionIds: [
      { id: 'metric-8-plan-adherence-variance', labelFa: '۸. شاخص انطباق برنامه‌ریزی و انحراف زمانی', codeBadge: 'Adherence' },
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. نسبت تحقق برنامه روزانه (F_d) و کسر امتیاز', codeBadge: '-XP / Penalty' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP و نرخ تکمیل جلسات درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۰٫۵ یعنی دو کار نیمه‌تمام معادل یک کار کامل است.',
    impactExplanationFa: 'مقدار بالاتر رسیدن به حد فعالیت مؤثر را آسان‌تر می‌کند. مقدار کمتر کار کامل را مهم‌تر می‌کند. پاداش XP جداست.',
  },

  // =========================================================================
  // GROUP 2: Positive XP Engine
  // =========================================================================
  {
    key: 'xpCompletedActivity',
    groupId: 'positive_xp',
    titleFa: 'امتیاز پایه هر فعالیت تکمیل‌شده',
    symbol: 'XP_comp',
    descriptionFa: 'سکهٔ هر فعالیت کامل واجد شرایط، بدون سرگرمی محدود.',
    unitLabelFa: 'واحد XP',
    defaultValue: 5.0,
    min: 0.5,
    max: 25.0,
    step: 0.5,
    usedInFormulas: [
      'XP_completed = N_completed × XP_comp',
      'XP_raw,s = N_comp,s × XP_comp + ...',
    ],
    relatedMetrics: [
      'امتیاز تجربه روزانه (XP_day)',
      'تلاش خام درس (XP_raw,s)',
      'سطح کل (Global Level) و سطح دروس',
    ],
    relatedDefinitionIds: [
      { id: 'metric-11-positive-xp-formula', labelFa: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)', codeBadge: '+XP' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. تلاش خام درس (XP_raw,s) و سطح دروس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'پاداش پایان کار کمک می‌کند کارهای باز را ببندی. در درس، تنها با ثبت دقیقه یا تمرین مثبت پرداخت می‌شود. فعالیت محدود پاداش ندارد.',
    impactExplanationFa: 'افزایش یا کاهش، سکهٔ هر کار کامل و سرعت عبور از سطح را به همان سمت تغییر می‌دهد.',
  },
  {
    key: 'xpPartialActivity',
    groupId: 'positive_xp',
    titleFa: 'امتیاز پایه هر فعالیت ناقص',
    symbol: 'XP_part',
    descriptionFa: 'سکهٔ هر کار نیمه‌تمام واجد شرایط.',
    unitLabelFa: 'واحد XP',
    defaultValue: 2.5,
    min: 0,
    max: 15.0,
    step: 0.25,
    usedInFormulas: [
      'XP_partial = N_partial × XP_part',
      'XP_raw,s = ... + N_part,s × XP_part + ...',
    ],
    relatedMetrics: [
      'امتیاز تجربه روزانه (XP_day)',
      'تلاش خام درس (XP_raw,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-11-positive-xp-formula', labelFa: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)', codeBadge: '+XP' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. تلاش خام درس (XP_raw,s) و سطح دروس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'برای دیده شدن پیشرفت جزئی، کار ناقص هم سهم دارد. این مقدار تعداد سکه است و از سهم کار ناقص در محاسبهٔ تحقق برنامه (CR) جداست.',
    impactExplanationFa: 'افزایش، فاصله با کار کامل را کم می‌کند. کاهش، تمام کردن کار را ارزشمندتر می‌کند.',
  },
  {
    key: 'xpStudyMinutesDivisor',
    groupId: 'positive_xp',
    titleFa: 'مقسوم‌علیه دقایق مطالعه واقعی برای ۱ واحد XP',
    symbol: 'D_min',
    descriptionFa: 'دقیقهٔ مطالعه برای یک سکهٔ خام. زمان‌های کوتاه هم سهم دارند.',
    unitLabelFa: 'دقیقه به ازای ۱ XP',
    defaultValue: 50,
    min: 10,
    max: 180,
    step: 5,
    usedInFormulas: [
      'XP_time = round2(M_actual,study ÷ D_min)',
      'XP_raw,s = ... + (M_actual,s ÷ D_min) + ...',
    ],
    relatedMetrics: [
      'XP زمان مطالعه (studyMinutesXp)',
      'امتیاز تجربه روزانه (XP_day)',
      'تلاش خام درس (XP_raw,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-11-positive-xp-formula', labelFa: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)', codeBadge: '+XP' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. تلاش خام درس (XP_raw,s) و سطح دروس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'به ازای این تعداد دقیقه یک سکه می‌گیری. بخش کسری هم حساب می‌شود تا جلسه‌های کوتاه سهم داشته باشند.',
    impactExplanationFa: 'مقسوم‌علیه بزرگ‌تر سکهٔ کمتری می‌دهد. با نصف شدن آن، پاداش زمانی دو برابر می‌شود.',
  },
  {
    key: 'xpExerciseUnit',
    groupId: 'positive_xp',
    titleFa: 'ضریب XP به ازای هر تمرین یا تست حل‌شده',
    symbol: 'XP_ex',
    descriptionFa: 'پاداش هر تمرین یا تست ثبت‌شده.',
    unitLabelFa: 'XP به ازای هر تست',
    defaultValue: 0.2,
    min: 0,
    max: 2.0,
    step: 0.05,
    usedInFormulas: [
      'XP_exercises = round2(Q_actual × XP_ex)',
      'XP_raw,s = ... + (Q_actual,s × XP_ex) + ...',
    ],
    relatedMetrics: [
      'XP تمرین و تست (exercisesXp)',
      'امتیاز تجربه روزانه (XP_day)',
      'تلاش خام درس (XP_raw,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-11-positive-xp-formula', labelFa: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)', codeBadge: '+XP' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. تلاش خام درس (XP_raw,s) و سطح دروس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'برای تشویق تمرین فعال، هر تمرین ثبت‌شده به این اندازه سکه دارد. کاهش ضریب، سهم تعداد را در برابر زمان و کیفیت کم می‌کند.',
    impactExplanationFa: 'افزایش، تعداد تمرین را پررنگ‌تر می‌کند. صفر پاداش تعداد را حذف می‌کند. درستی پاسخ جداگانه سنجیده نمی‌شود.',
  },
  {
    key: 'xpQualityPointMultiplier',
    groupId: 'positive_xp',
    titleFa: 'ضریب پاداش XP به ازای هر نمره کیفیت یادگیری (۰ تا ۱۰)',
    symbol: 'XP_qual',
    descriptionFa: 'سکه به ازای هر نمرهٔ کیفیت در جلسهٔ دارای زمان مطالعه.',
    unitLabelFa: 'XP به ازای هر نمره کیفیت',
    defaultValue: 0.2,
    min: 0,
    max: 1.5,
    step: 0.05,
    usedInFormulas: [
      'XP_quality = round2(Σ (q_i × XP_qual))',
      'حداکثر پاداش هر جلسه در نمره ۱۰ برابر 10 × XP_qual',
    ],
    relatedMetrics: [
      'پاداش کیفیت یادگیری (qualityBonusXp)',
      'امتیاز تجربه روزانه (XP_day)',
      'تلاش خام درس (XP_raw,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-11-positive-xp-formula', labelFa: '۱۱. سکه‌های پاداش XP (پایه و عملکرد)', codeBadge: '+XP' },
      { id: 'metric-3-learning-quality-l', labelFa: '۳. شاخص کیفیت یادگیری وزنی (L و Q_w)', codeBadge: 'L / Q_w' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. تلاش خام درس (XP_raw,s) و سطح دروس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'این ضریب در مجموع نمرات کیفیت جلسه‌های دارای زمان ضرب می‌شود تا توجه به یادگیری هم پاداش بگیرد. برخلاف کیفیت وزنی (Q_w)، طول جلسه وزن نمره نیست.',
    impactExplanationFa: 'افزایش یا کاهش مستقیماً پاداش کیفیت جلسه را تغییر می‌دهد. تعداد جلسه‌ها هم مؤثر است.',
  },
  {
    key: 'xpSubjectActiveDayBonus',
    groupId: 'positive_xp',
    titleFa: 'پاداش XP به ازای هر روز فعال مطالعه در فرمول تک‌درس',
    symbol: 'XP_day,s',
    descriptionFa: 'سکهٔ اضافه برای هر روز فعال یک درس، فقط در لیگ.',
    unitLabelFa: 'XP به ازای هر روز فعال',
    defaultValue: 1.0,
    min: 0,
    max: 5.0,
    step: 0.25,
    usedInFormulas: ['XP_raw,s = ... + (D_active,s × XP_day,s)'],
    relatedMetrics: [
      'تلاش خام درس (XP_raw,s)',
      'XP ناخالص درس (XP_gross,s)',
      'XP خالص و سطح اختصاصی درس',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار درس', codeBadge: 'XP_subj,net' },
    ],
    rationaleFa: 'برای تشویق مرور در چند روز، هر درس با زمان یا تمرین مثبت روزی یک بار این پاداش را پیش از اعمال عمق می‌گیرد. در حساب کل سکه‌ای اضافه نمی‌شود.',
    impactExplanationFa: 'افزایش، مطالعه در روزهای جدا را بیشتر تشویق می‌کند. کاهش، تفاوت با یک روز فشرده را کم می‌کند.',
  },

  // =========================================================================
  // GROUP 3: Global Fulfillment (F_d), Effective Day & Global Penalty
  // =========================================================================
  {
    key: 'dailyFulfillmentTimeWeightPct',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'سهم تحقق زمان مطالعه در نسبت تحقق برنامه روزانه (F_d)',
    symbol: 'w_F,time',
    descriptionFa: 'سهم زمان در تحقق برنامهٔ روز و نوبت درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 60,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'F_d = round2((w_F,time × TimeFulfillment + w_F,task × TaskFulfillment) ÷ (w_F,time + w_F,task))',
    ],
    relatedMetrics: [
      'نسبت تحقق برنامه درسی روز (F_d)',
      'نسبت عدم تحقق برنامه (M_d = 1 - F_d)',
      'جریمه روزانه سطح کل (P_d)',
      'نسبت تحقق نوبت درس (F_{s,d})',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم کسر امتیاز و کادر اختصاصی شاخص F_d', codeBadge: '-XP / Penalty' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۶۰ برای زمان، اثر تقسیم یک کار به کارهای کوچک را محدود می‌کند.',
    impactExplanationFa: 'وزن بیشتر یعنی تحقق برنامه به نسبت زمان نزدیک‌تر می‌شود. وزن کمتر یعنی تعداد کارها مهم‌تر است.',
  },
  {
    key: 'dailyFulfillmentTaskWeightPct',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'سهم تکمیل کارت‌های فعالیت در نسبت تحقق برنامه روزانه (F_d)',
    symbol: 'w_F,task',
    descriptionFa: 'سهم تکمیل کارها در تحقق برنامهٔ روز و درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 40,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'F_d = round2((w_F,time × TimeFulfillment + w_F,task × TaskFulfillment) ÷ (w_F,time + w_F,task))',
    ],
    relatedMetrics: [
      'نسبت تحقق برنامه درسی روز (F_d)',
      'نسبت عدم تحقق برنامه (M_d = 1 - F_d)',
      'جریمه روزانه سطح کل (P_d)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم کسر امتیاز و کادر اختصاصی شاخص F_d', codeBadge: '-XP / Penalty' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۴۰ به تمام کردن کار در کنار زمان بها می‌دهد.',
    impactExplanationFa: 'با افزایش، کار ناتمام بیشتر اثر می‌گذارد. با کاهش، زمان مهم‌تر می‌شود.',
  },
  {
    key: 'effectiveDayFulfillmentThresholdPct',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'آستانه درصد تحقق برنامه برای محسوب شدن «روز فعال مؤثر»',
    symbol: 'θ_F,eff',
    descriptionFa: 'حد تحقق برنامه برای مؤثر شمردن فعالیت.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 50,
    min: 10,
    max: 95,
    step: 5,
    usedInFormulas: [
      'F_d ≥ θ_F ÷ 100  OR  (minutes ≥ M_min AND done ≥ 1 AND (q missing OR q ≥ q_min))',
    ],
    relatedMetrics: [
      'تشخیص روز فعال آموزشی (isEffectivelyActive)',
      'زنجیره روزهای متوالی عدم فعالیت (k_d)',
      'جریمه روزانه سطح کل (P_d)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و شرط روز فعال', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: '۵۰٪ یعنی انجام نیمی از برنامه برای مسیر تحقق کافی است.',
    impactExplanationFa: 'افزایش، رسیدن به حد را سخت‌تر می‌کند. کاهش، احتمال جریمه را کم می‌کند. مسیر حداقل زمان هم وجود دارد.',
  },
  {
    key: 'effectiveDayMinStudyMinutes',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'حداقل دقیقه مطالعه واقعی برای شرط جایگزین روز فعال مؤثر',
    symbol: 'M_min,eff',
    descriptionFa: 'حداقل زمان روز در مسیر جایگزین تحقق برنامه.',
    unitLabelFa: 'دقیقه',
    defaultValue: 30,
    min: 10,
    max: 120,
    step: 5,
    usedInFormulas: [
      'F_d ≥ θ_F ÷ 100  OR  (minutes ≥ M_min AND done ≥ 1 AND (q missing OR q ≥ q_min))',
    ],
    relatedMetrics: [
      'تشخیص روز فعال آموزشی (isEffectivelyActive)',
      'تعداد روزهای فعال آموزشی (totalActiveEducationalDays)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و شرط روز فعال', codeBadge: '-XP / Penalty' },
    ],
    rationaleFa: '۳۰ دقیقه فرصتی برای روزی است که هدف آن خیلی بزرگ بوده.',
    impactExplanationFa: 'حد بالاتر نیاز به زمان بیشتری دارد. حد پایین‌تر روزهای کوتاه را هم می‌پذیرد. ثبت کار کامل یا ناقص و شرط کیفیت لازم است.',
  },
  {
    key: 'effectiveDayMinQualityScore',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'حداقل کیفیت یادگیری مجاز در شرط جایگزین روز فعال و عمق درس',
    symbol: 'q_min,eff',
    descriptionFa: 'حد کیفیت از ۱۰ برای مسیر زمانی روز و ارزیابی نوبت درس.',
    unitLabelFa: 'نمره از ۱۰',
    defaultValue: 4.0,
    min: 1.0,
    max: 8.0,
    step: 0.5,
    usedInFormulas: [
      'hasAcceptableQuality = (q̄_w ≥ q_min,eff)',
      'اگر q̄_w,s < q_min,eff آنگاه XP_day,s = round2(raw_day,s × M_depth × k_shallow)',
    ],
    relatedMetrics: [
      'تشخیص روز فعال آموزشی (isEffectivelyActive)',
      'ضریب عمق یادگیری درس (M_depth)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی)', codeBadge: '-XP / Penalty' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP و ضریب عمق یادگیری درس (M_depth)', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۴ مرزی پایین‌تر از نیمه است تا فقط کیفیت پایین محدود شود.',
    impactExplanationFa: 'حد بالاتر جلسه‌های بیشتری را مشمول کاهش سکهٔ درس می‌کند. حد کمتر آسان‌گیرتر است. کیفیت ثبت‌نشده رد نمی‌شود.',
  },
  {
    key: 'globalBasePenaltyRatePct',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'درصد جریمه پایه روزانه سطح کل از میانگین XP روزهای فعال',
    symbol: 'p_B,global',
    descriptionFa: 'درصدی از میانگین سکهٔ روزهای فعال برای پایهٔ جریمه.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 10,
    min: 1,
    max: 50,
    step: 1,
    usedInFormulas: ['B = clamp(AvgActiveDailyXP × (p_B,global ÷ 100), B_min, B_max)'],
    relatedMetrics: [
      'جریمه پایه روزانه سطح کل (B)',
      'جریمه کسرشده روزانه (P_d = B × r_d × M_d)',
      'XP خالص کل (netTotalXp)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: '۱۰٪ یعنی حدود یک دهم دستاورد معمول روز.',
    impactExplanationFa: 'افزایش یا کاهش، جریمهٔ روز ازدست‌رفته را بین کف و سقف تغییر می‌دهد.',
  },
  {
    key: 'globalBasePenaltyMinXp',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'حداقل (کف) جریمه پایه روزانه سطح کل',
    symbol: 'B_min',
    descriptionFa: 'کف جریمهٔ پایهٔ روز، پیش از ضریب تکرار.',
    unitLabelFa: 'واحد XP',
    defaultValue: 1.0,
    min: 0.1,
    max: 5.0,
    step: 0.1,
    usedInFormulas: ['B = max(B_min, min(B_max, AvgActiveDailyXP × p_B,global ÷ 100))'],
    relatedMetrics: ['جریمه پایه روزانه سطح کل (B)', 'جریمه روزانه سطح کل (P_d)'],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
    ],
    rationaleFa: 'یک سکه حد کوچکی برای سابقهٔ کم است.',
    impactExplanationFa: 'افزایش کف، جریمهٔ روزهای کم‌امتیاز را بالا می‌برد. کاهش، فشار را کمتر می‌کند.',
  },
  {
    key: 'globalBasePenaltyMaxXp',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'حداکثر (سقف) جریمه پایه روزانه سطح کل',
    symbol: 'B_max',
    descriptionFa: 'سقف جریمهٔ پایهٔ روز، پیش از ضریب تکرار.',
    unitLabelFa: 'واحد XP',
    defaultValue: 10.0,
    min: 2.0,
    max: 30.0,
    step: 0.5,
    usedInFormulas: ['B = max(B_min, min(B_max, AvgActiveDailyXP × p_B,global ÷ 100))'],
    relatedMetrics: ['جریمه پایه روزانه سطح کل (B)', 'جریمه روزانه سطح کل (P_d)'],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
    ],
    rationaleFa: '۱۰ سکه معادل دو کار کامل است.',
    impactExplanationFa: 'افزایش، اجازهٔ کسر پایهٔ بیشتر در سابقهٔ قوی می‌دهد. کاهش، افت را محدود می‌کند.',
  },
  {
    key: 'globalFallbackAvgDailyXp',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'میانگین پیش‌فرض XP روزانه در صورت نبود سابقه روز فعال قبلی',
    symbol: 'XP_avg,init',
    descriptionFa: 'میانگین فرضی روز فعال پیش از اولین سابقهٔ قابل استفاده.',
    unitLabelFa: 'واحد XP',
    defaultValue: 12.0,
    min: 2.0,
    max: 40.0,
    step: 1.0,
    usedInFormulas: ['AvgActiveDailyXP = count > 0 ? mean(ActiveXPs) : XP_avg,init'],
    relatedMetrics: ['جریمه پایه روزانه سطح کل (B)'],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
    ],
    rationaleFa: '۱۲ با نرخ اولیه، پایهٔ ۱٫۲ سکه می‌دهد.',
    impactExplanationFa: 'افزایش یا کاهش فقط جریمهٔ آغاز کار را تغییر می‌دهد. این عدد به موجودی اضافه نمی‌شود.',
  },
  {
    key: 'globalStreakEscalationStep',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'گام افزایش ضریب تشدید به ازای هر روز غیبت متوالی سطح کل',
    symbol: 'Δr_global',
    descriptionFa: 'افزایش ضریب جریمه با هر روز برنامه‌دار ازدست‌رفتهٔ پیاپی.',
    unitLabelFa: 'گام ضریب',
    defaultValue: 0.5,
    min: 0.1,
    max: 2.0,
    step: 0.05,
    usedInFormulas: ['r_d(k_d) = min(r_max,global , 1.0 + Δr_global × (k_d - 1))'],
    relatedMetrics: [
      'ضریب تشدید روزهای متوالی وقفه (r_d)',
      'جریمه روزانه سطح کل (P_d)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و ضریب تشدید r_d', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: '۰٫۵ یعنی بار دوم یک‌ونیم برابر پایه.',
    impactExplanationFa: 'گام بزرگ‌تر افت پیاپی را سریع‌تر می‌کند. گام کوچک‌تر زمان بیشتری تا سقف می‌دهد.',
  },
  {
    key: 'globalStreakEscalationCap',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'سقف نهایی ضریب تشدید روزهای متوالی عدم فعالیت کل',
    symbol: 'r_max,global',
    descriptionFa: 'حد ضریب تکرار جریمهٔ روزانه.',
    unitLabelFa: 'ضریب (×)',
    defaultValue: 4.0,
    min: 1.0,
    max: 10.0,
    step: 0.25,
    usedInFormulas: ['r_d(k_d) = min(r_max,global , 1.0 + Δr_global × (k_d - 1))'],
    relatedMetrics: ['ضریب تشدید روزهای متوالی وقفه (r_d)', 'جریمه روزانه سطح کل (P_d)'],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و ضریب تشدید r_d', codeBadge: '-XP / Penalty' },
    ],
    rationaleFa: '۴ جلوی رشد نامحدود جریمه را می‌گیرد.',
    impactExplanationFa: 'سقف بالاتر غیبت‌های طولانی را سنگین‌تر می‌کند. سقف یک یعنی همیشه جریمهٔ پایه.',
  },
  {
    key: 'restrictedOveruseGraceMinutes',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'آستانهٔ ارفاق تخطی زمان سرگرمی پیش از کسر سکه',
    symbol: 'G_ent',
    descriptionFa: 'مقدار دقیقهٔ مازاد بر زمان مجاز سرگرمی که بدون کسر سکه بخشیده می‌شود (فقط روی C و DS اثر دارد).',
    unitLabelFa: 'دقیقه',
    defaultValue: 15,
    min: 0,
    max: 120,
    step: 5,
    usedInFormulas: ['Excess_billable = max(0, OveruseMinutes - G_ent)'],
    relatedMetrics: [
      'کسر سکه بابت تخطی سرگرمی (P_ent)',
      'کنترل سرگرمی (C)',
      'موجودی خالص سکه‌ها (XP_net)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-5-restricted-control-c', labelFa: '۵. شاخص کنترل فعالیت‌های محدودشونده / سرگرمی (C)', codeBadge: 'C' },
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: '۱۵ دقیقه ارفاق باعث می‌شود تخطی‌های جزئی انگیزهٔ ثبت صادقانهٔ سرگرمی را از بین نبرد.',
    impactExplanationFa: 'افزایش این مقدار کسر سکه را فقط به تخطی‌های بزرگ‌تر محدود می‌کند. مقدار صفر یعنی از همان دقیقهٔ اول تخطی حساب می‌شود.',
  },
  {
    key: 'restrictedOverusePenaltyPer30Min',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'نرخ کسر سکه به ازای هر ۳۰ دقیقه تخطی مازاد سرگرمی',
    symbol: 'p_ent',
    descriptionFa: 'تعداد سکهٔ XP که بابت هر ۳۰ دقیقه اضافه‌روی بالای آستانهٔ ارفاق در فعالیت‌های سرگرمی کسر می‌شود (مقدار ۰ = غیرفعال).',
    unitLabelFa: 'سکه XP / ۳۰ دقیقه',
    defaultValue: 1.0,
    min: 0,
    max: 5.0,
    step: 0.5,
    usedInFormulas: ['P_ent = min(P_ent,max , round2((max(0, Overuse - G_ent) ÷ 30) × p_ent))'],
    relatedMetrics: [
      'کسر سکه بابت تخطی سرگرمی (P_ent)',
      'تغییر خالص سکه‌های روز',
      'موجودی خالص سکه‌ها (XP_net)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-5-restricted-control-c', labelFa: '۵. شاخص کنترل فعالیت‌های محدودشونده / سرگرمی (C)', codeBadge: 'C' },
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: '۱ سکه به ازای هر ۳۰ دقیقه تخطی مازاد، پیامد ملموس اما غیرتنبیهی ایجاد می‌کند.',
    impactExplanationFa: 'با مقدار ۰ این جریمه کاملاً غیرفعال می‌شود. افزایش آن حساسیت سکه‌ها به اضافه‌روی در گوشی و بازی را بیشتر می‌کند.',
  },
  {
    key: 'restrictedOveruseDailyPenaltyCap',
    groupId: 'global_fulfillment_penalty',
    titleFa: 'سقف روزانهٔ کسر سکه بابت تخطی سرگرمی',
    symbol: 'P_ent,max',
    descriptionFa: 'حداکثر تعداد سکهٔ XP که در یک روز بابت اضافه‌روی در فعالیت‌های سرگرمی کسر می‌شود.',
    unitLabelFa: 'واحد XP',
    defaultValue: 5.0,
    min: 0,
    max: 20.0,
    step: 0.5,
    usedInFormulas: ['P_ent = min(P_ent,max , round2((max(0, Overuse - G_ent) ÷ 30) × p_ent))'],
    relatedMetrics: [
      'کسر سکه بابت تخطی سرگرمی (P_ent)',
      'موجودی خالص سکه‌ها (XP_net)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-12-negative-xp-penalty-demotion', labelFa: '۱۲. مکانیسم هوشمند کسر امتیاز (XP منفی) و تنزل سطح/پله', codeBadge: '-XP / Penalty' },
      { id: 'metric-18-net-global-level-balance', labelFa: '۱۸. تراز خالص سطح کل و دفتر کل تجمعی XP', codeBadge: 'XP_net' },
    ],
    rationaleFa: 'سقف ۵ سکه در روز از افت شدید و دلسردکنندهٔ موجودی جلوگیری می‌کند و صداقت دانش‌آموز را حفظ می‌کند.',
    impactExplanationFa: 'کاهش سقف یا صفر کردن آن اثر جریمهٔ سرگرمی را محدود یا غیرفعال می‌کند.',
  },

  // =========================================================================
  // GROUP 4: Subject Progression, M_depth & Subject Penalty
  // =========================================================================
  {
    key: 'subjectMasteryQualityWeightPct',
    groupId: 'subject_progression',
    titleFa: 'وزن کیفیت یادگیری نرمال‌شده در شاخص تسلط درس (Mastery)',
    symbol: 'w_M,qual',
    descriptionFa: 'وزن کیفیت ثبت‌شده در برآورد تسلط درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 45,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Mastery_s = (w_M,qual×Q_norm + w_M,edu×E_norm + w_M,task×TaskRatio + w_M,cons×Cons_norm) ÷ Σw_M',
    ],
    relatedMetrics: [
      'شاخص تسلط درس (MasteryIndex_s)',
      'ضریب عمق یادگیری درس (M_depth)',
      'XP ناخالص و خالص درس',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
      { id: 'metric-3-learning-quality-l', labelFa: '۳. شاخص کیفیت یادگیری وزنی (L و Q_w)', codeBadge: 'L / Q_w' },
    ],
    rationaleFa: '۴۵ بیشترین سهم مستقیم را به کیفیت می‌دهد. کیفیت در E درس هم نقش دارد.',
    impactExplanationFa: 'افزایش، برآورد را به کیفیت نزدیک می‌کند. کاهش، اتکا به خودارزیابی را کمتر می‌کند.',
  },
  {
    key: 'subjectMasteryEduWeightPct',
    groupId: 'subject_progression',
    titleFa: 'وزن امتیاز آموزشی درس (E_s) در شاخص تسلط درس (Mastery)',
    symbol: 'w_M,edu',
    descriptionFa: 'وزن امتیاز آموزشی درس در برآورد تسلط.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 35,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Mastery_s = (w_M,qual×Q_norm + w_M,edu×E_norm + w_M,task×TaskRatio + w_M,cons×Cons_norm) ÷ Σw_M',
    ],
    relatedMetrics: [
      'امتیاز آموزشی اختصاصی درس (E_s)',
      'ضریب عمق یادگیری درس (M_depth)',
      'XP ناخالص درس',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
      { id: 'metric-4-educational-score-e', labelFa: '۴. امتیاز مستقیم آموزشی (E)', codeBadge: 'E' },
    ],
    rationaleFa: '۳۵ سهمی برای ترکیب زمان، تمرین و کیفیت است.',
    impactExplanationFa: 'افزایش، تسلط را به E درس نزدیک‌تر می‌کند. کاهش، اثر مستقل تکمیل و استمرار را بیشتر می‌کند.',
  },
  {
    key: 'subjectMasteryTaskWeightPct',
    groupId: 'subject_progression',
    titleFa: 'وزن نرخ تکمیل جلسات درس در شاخص تسلط درس (Mastery)',
    symbol: 'w_M,task',
    descriptionFa: 'سهم نسبت تکمیل برنامه‌های درس در برآورد تسلط.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 10,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Mastery_s = (w_M,qual×Q_norm + w_M,edu×E_norm + w_M,task×TaskRatio + w_M,cons×Cons_norm) ÷ Σw_M',
    ],
    relatedMetrics: ['ضریب عمق یادگیری درس (M_depth)', 'XP ناخالص درس'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۱۰ اثر تعداد تکلیف‌ها را محدود می‌کند.',
    impactExplanationFa: 'افزایش، کامل انجام دادن کار را مهم‌تر می‌کند. کاهش، اثر کارهای ناتمام را کم می‌کند.',
  },
  {
    key: 'subjectMasteryConsistencyWeightPct',
    groupId: 'subject_progression',
    titleFa: 'وزن استمرار روزهای فعال مطالعه در شاخص تسلط درس (Mastery)',
    symbol: 'w_M,cons',
    descriptionFa: 'سهم روزهای فعال در برآورد تسلط درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 10,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Mastery_s = (w_M,qual×Q_norm + w_M,edu×E_norm + w_M,task×TaskRatio + w_M,cons×Cons_norm) ÷ Σw_M',
    ],
    relatedMetrics: [
      'تعداد روزهای فعال درس (D_active,s)',
      'ضریب عمق یادگیری درس (M_depth)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۱۰ برای تشویق مرور در روزهای مختلف است.',
    impactExplanationFa: 'با وزن بیشتر، فاصله تا سقف روزها اثر بیشتری دارد. با وزن کمتر، شروع درس تازه آسان‌تر است.',
  },
  {
    key: 'subjectConsistencyMaxDaysCap',
    groupId: 'subject_progression',
    titleFa: 'سقف روزهای فعال برای رسیدن به استمرار کامل درس (۱۰۰٪)',
    symbol: 'D_cap,cons',
    descriptionFa: 'تعداد روز لازم برای گرفتن سهم کامل استمرار.',
    unitLabelFa: 'روز فعال',
    defaultValue: 25,
    min: 5,
    max: 90,
    step: 1,
    usedInFormulas: ['ConsistencyNorm_s = min(1.0, D_active,s ÷ D_cap,cons)'],
    relatedMetrics: ['ضریب عمق یادگیری درس (M_depth)'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۲۵ روز، رشد تدریجی طی چند هفته را ممکن می‌کند.',
    impactExplanationFa: 'افزایش، رسیدن به سهم کامل را کند می‌کند. کاهش، آن را جلو می‌اندازد. روزهای بیشتر از سقف امتیاز اضافی استمرار ندارند.',
  },
  {
    key: 'subjectDepthBaseIntercept',
    groupId: 'subject_progression',
    titleFa: 'عرض از مبدأ (پایه حداقل) فرمول ضریب عمق یادگیری درس',
    symbol: 'α_depth',
    descriptionFa: 'بخش ثابت ضریب عمق برای تبدیل تلاش به سکهٔ درس.',
    unitLabelFa: 'ضریب پایه',
    defaultValue: 0.28,
    min: 0.1,
    max: 1.0,
    step: 0.02,
    usedInFormulas: ['M_depth = round2(α_depth + β_depth × Mastery_s)'],
    relatedMetrics: [
      'ضریب عمق یادگیری / ضریب اثربخشی درس (M_depth)',
      'XP ناخالص درس (XP_gross,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۰٫۲۸ حتی در تسلط صفر بخشی از تلاش را حفظ می‌کند.',
    impactExplanationFa: 'افزایش یا کاهش، پاداش همهٔ سطوح تسلط را به یک اندازه به ازای هر سکهٔ خام جابه‌جا می‌کند.',
  },
  {
    key: 'subjectDepthSlope',
    groupId: 'subject_progression',
    titleFa: 'شیب اثر شاخص تسلط بر ضریب عمق یادگیری درس',
    symbol: 'β_depth',
    descriptionFa: 'میزان تغییر ضریب عمق با تسلط درس.',
    unitLabelFa: 'ضریب شیب',
    defaultValue: 0.97,
    min: 0.1,
    max: 2.0,
    step: 0.03,
    usedInFormulas: ['M_depth = round2(α_depth + β_depth × Mastery_s)'],
    relatedMetrics: [
      'ضریب عمق یادگیری / ضریب اثربخشی درس (M_depth)',
      'XP ناخالص درس (XP_gross,s)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۰٫۹۷ با پایهٔ اولیه، در تسلط کامل ضریب ۱٫۲۵ می‌دهد.',
    impactExplanationFa: 'شیب بالاتر تفاوت پاداش بین تسلط کم و زیاد را بیشتر می‌کند. شیب کمتر آن را کاهش می‌دهد.',
  },
  {
    key: 'subjectShallowQualityPenaltyFactor',
    groupId: 'subject_progression',
    titleFa: 'ضریب تعدیل (کاهش) عمق یادگیری در صورت کیفیت سطحی درس',
    symbol: 'k_shallow',
    descriptionFa: 'سهم باقی‌مانده از سکهٔ درس در روز کم‌کیفیت.',
    unitLabelFa: 'ضریب (۰ تا ۱)',
    defaultValue: 0.65,
    min: 0.2,
    max: 1.0,
    step: 0.05,
    usedInFormulas: ['اگر q̄_w,s < q_min,eff آنگاه XP_day,s = round2(raw_day,s × M_depth × k_shallow)'],
    relatedMetrics: ['ضریب عمق یادگیری درس (M_depth)', 'XP ناخالص درس (XP_gross,s)'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری (M_depth) و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۰٫۶۵ یعنی ۶۵٪ باقی می‌ماند و ۳۵٪ کم می‌شود.',
    impactExplanationFa: 'افزایش به سمت یک، کسر را کم می‌کند. کاهش، سکهٔ کمتری باقی می‌گذارد. فقط همان روز اثر می‌گیرد.',
  },
  {
    key: 'subjectEffectiveMinStudyMinutes',
    groupId: 'subject_progression',
    titleFa: 'حداقل دقیقه مطالعه واقعی برای جلسه مؤثر تک‌درس',
    symbol: 'M_min,subj',
    descriptionFa: 'حداقل دقیقهٔ مطالعهٔ یک درس در مسیر جایگزین تحقق.',
    unitLabelFa: 'دقیقه',
    defaultValue: 25,
    min: 5,
    max: 90,
    step: 5,
    usedInFormulas: [
      '(q missing OR q ≥ q_min) AND (F_s ≥ θ_F ÷ 100 OR (minutes ≥ M_min,s AND done ≥ 1))',
    ],
    relatedMetrics: [
      'تعداد نوبت‌های متوالی ازدست‌رفته درس (k_s)',
      'آخرین تاریخ مطالعه مؤثر درس',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار درس', codeBadge: 'XP_subj,net' },
    ],
    rationaleFa: '۲۵ از حد روز کوتاه‌تر است چون ممکن است چند درس داشته باشی.',
    impactExplanationFa: 'افزایش، مؤثر شمردن جلسهٔ کوتاه را سخت‌تر می‌کند. کاهش، مرورهای کوتاه را هم می‌پذیرد. شرط کیفیت برقرار است.',
  },
  {
    key: 'subjectBasePenaltyRatePct',
    groupId: 'subject_progression',
    titleFa: 'درصد جریمه پایه هر نوبت ازدست‌رفته درس از میانگین XP جلسه',
    symbol: 'p_B,subj',
    descriptionFa: 'درصد میانگین پاداش جلسه‌های مؤثر برای جریمهٔ پایهٔ درس.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 12,
    min: 1,
    max: 50,
    step: 1,
    usedInFormulas: ['B_s = clamp(AvgSessionXP_s × (p_B,subj ÷ 100), B_s,min, B_s,max)'],
    relatedMetrics: [
      'جریمه پایه نوبت ازدست‌رفته درس (B_s)',
      'مجموع جریمه کسرشده درس (subjectPenaltyXp)',
      'XP خالص درس (subjectXp)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و جریمه درس (B_s)', codeBadge: 'Subject XP' },
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار درس', codeBadge: 'XP_subj,net' },
    ],
    rationaleFa: '۱۲٪ یعنی حدود یک هشتم پاداش معمول آن درس.',
    impactExplanationFa: 'در محدودهٔ کف و سقف، نرخ بالاتر یا پایین‌تر به همان نسبت جریمهٔ درس را تغییر می‌دهد.',
  },
  {
    key: 'subjectBasePenaltyMinXp',
    groupId: 'subject_progression',
    titleFa: 'حداقل (کف) جریمه پایه هر نوبت ازدست‌رفته درس',
    symbol: 'B_s,min',
    descriptionFa: 'کف جریمهٔ پایهٔ یک نوبت درس.',
    unitLabelFa: 'واحد XP',
    defaultValue: 0.6,
    min: 0.1,
    max: 3.0,
    step: 0.1,
    usedInFormulas: ['B_s = max(B_s,min, min(B_s,max, AvgSessionXP_s × p_B,subj ÷ 100))'],
    relatedMetrics: ['جریمه پایه درس (B_s)', 'XP خالص درس (subjectXp)'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و جریمه درس (B_s)', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۰٫۶ کمتر از کف روز است تا افت یک درس کوچک بماند.',
    impactExplanationFa: 'کف بالاتر برای درس کم‌سکه سخت‌تر است. کف کمتر افت را محدود می‌کند.',
  },
  {
    key: 'subjectBasePenaltyMaxXp',
    groupId: 'subject_progression',
    titleFa: 'حداکثر (سقف) جریمه پایه هر نوبت ازدست‌رفته درس',
    symbol: 'B_s,max',
    descriptionFa: 'سقف جریمهٔ پایهٔ یک نوبت درس.',
    unitLabelFa: 'واحد XP',
    defaultValue: 4.5,
    min: 1.0,
    max: 15.0,
    step: 0.25,
    usedInFormulas: ['B_s = max(B_s,min, min(B_s,max, AvgSessionXP_s × p_B,subj ÷ 100))'],
    relatedMetrics: ['جریمه پایه درس (B_s)', 'XP خالص درس (subjectXp)'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و جریمه درس (B_s)', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۴٫۵ کمی کمتر از پاداش خام یک کار کامل است.',
    impactExplanationFa: 'افزایش، کسر پایهٔ بیشتری را مجاز می‌کند. کاهش، از افت زیاد در درس‌های پرامتیاز جلوگیری می‌کند.',
  },
  {
    key: 'subjectStreakEscalationStep',
    groupId: 'subject_progression',
    titleFa: 'گام افزایش ضریب تشدید به ازای هر نوبت متوالی ازدست‌رفته درس',
    symbol: 'Δr_subj',
    descriptionFa: 'گام افزایش جریمه برای نوبت‌های پیاپی ازدست‌رفتهٔ درس.',
    unitLabelFa: 'گام ضریب',
    defaultValue: 0.35,
    min: 0.05,
    max: 1.5,
    step: 0.05,
    usedInFormulas: ['r_s(k_s) = min(r_max,subj , 1.0 + Δr_subj × (k_s - 1))'],
    relatedMetrics: [
      'ضریب تشدید نوبت‌های متوالی درس (r_s)',
      'جریمه نوبت ازدست‌رفته درس',
      'XP خالص درس (subjectXp)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و ضرایب تشدید r_s', codeBadge: 'Subject XP' },
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار درس', codeBadge: 'XP_subj,net' },
    ],
    rationaleFa: '۰٫۳۵ یعنی بار دوم ۳۵٪ بیشتر از پایه.',
    impactExplanationFa: 'گام بزرگ‌تر جریمه را سریع‌تر به سقف می‌رساند. گام کمتر فرصت جبران بیشتری می‌دهد.',
  },
  {
    key: 'subjectStreakEscalationCap',
    groupId: 'subject_progression',
    titleFa: 'سقف نهایی ضریب تشدید نوبت‌های متوالی ازدست‌رفته درس',
    symbol: 'r_max,subj',
    descriptionFa: 'بیشترین ضریب تکرار جریمهٔ درس.',
    unitLabelFa: 'ضریب (×)',
    defaultValue: 2.5,
    min: 1.0,
    max: 6.0,
    step: 0.25,
    usedInFormulas: ['r_s(k_s) = min(r_max,subj , 1.0 + Δr_subj × (k_s - 1))'],
    relatedMetrics: ['ضریب تشدید نوبت‌های متوالی درس (r_s)', 'XP خالص درس (subjectXp)'],
    relatedDefinitionIds: [
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و ضرایب تشدید r_s', codeBadge: 'Subject XP' },
    ],
    rationaleFa: '۲٫۵ رشد جریمه را زودتر از جریمهٔ روز متوقف می‌کند.',
    impactExplanationFa: 'سقف بالاتر افت طولانی را سنگین‌تر می‌کند. سقف یک اثر تکرار را حذف می‌کند.',
  },

  // =========================================================================
  // GROUP 5: 7-Day XP Velocity & Subject Continuity Thresholds
  // =========================================================================
  {
    key: 'velocityCalendarWeightPct',
    groupId: 'velocity_continuity',
    titleFa: 'وزن نرخ تقویمی ۷ روزه در سرعت مؤثر روزانه کسب XP',
    symbol: 'w_V,cal',
    descriptionFa: 'وزن میانگین خالص هفت روز در سرعت مؤثر رشد.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 45,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Rate_7d,eff = (w_V,cal×Rate_cal + w_V,acc×Rate_acc + w_V,trim×Rate_trim) ÷ Σw_V',
    ],
    relatedMetrics: [
      'سرعت مؤثر روزانه کسب XP (dailyRate7dEffective)',
      'تخمین روزهای باقیمانده تا پله بعد (estimatedDaysToNextLevel)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-15-xp-daily-velocity', labelFa: '۱۵. سرعت روزانه کسب XP (۷، ۱۴ و ۳۰ روزه)', codeBadge: 'Velocity' },
      { id: 'metric-17-next-level-prediction', labelFa: '۱۷. پیش‌بینی هوشمند زمان صعود به سطح / پله بعد', codeBadge: 'ETA' },
    ],
    rationaleFa: '۴۵ بیشترین سهم را به هفتهٔ کامل می‌دهد.',
    impactExplanationFa: 'افزایش، پیش‌بینی را به میانگین تقویمی نزدیک‌تر می‌کند. کاهش، اثر روزهای بدون برنامه را کم می‌کند.',
  },
  {
    key: 'velocityAccountableWeightPct',
    groupId: 'velocity_continuity',
    titleFa: 'وزن نرخ روزهای تعهددار در سرعت مؤثر روزانه کسب XP',
    symbol: 'w_V,acc',
    descriptionFa: 'وزن میانگین روزهای فعال و برنامه‌های ازدست‌رفته در سرعت رشد.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 35,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Rate_7d,eff = (w_V,cal×Rate_cal + w_V,acc×Rate_acc + w_V,trim×Rate_trim) ÷ Σw_V',
    ],
    relatedMetrics: [
      'سرعت مؤثر روزانه کسب XP (dailyRate7dEffective)',
      'تخمین روزهای باقیمانده تا پله بعد',
    ],
    relatedDefinitionIds: [
      { id: 'metric-15-xp-daily-velocity', labelFa: '۱۵. سرعت روزانه کسب XP (۷، ۱۴ و ۳۰ روزه)', codeBadge: 'Velocity' },
      { id: 'metric-17-next-level-prediction', labelFa: '۱۷. پیش‌بینی هوشمند زمان صعود به سطح / پله بعد', codeBadge: 'ETA' },
    ],
    rationaleFa: '۳۵ برای دیدن ریتم روزهای دارای مسئولیت است.',
    impactExplanationFa: 'افزایش، روزهای بدون برنامه را کم‌اثرتر می‌کند. کاهش، پیش‌بینی را به کل هفته نزدیک می‌کند.',
  },
  {
    key: 'velocityTrimmedWeightPct',
    groupId: 'velocity_continuity',
    titleFa: 'وزن میانگین پیراسته (حذف کمینه و بیشینه) در سرعت مؤثر کسب XP',
    symbol: 'w_V,trim',
    descriptionFa: 'وزن میانگین پنج روز میانی پس از کنار گذاشتن دو سر هفته از نظر سکه.',
    unitLabelFa: 'درصد (٪)',
    defaultValue: 20,
    min: 0,
    max: 100,
    step: 5,
    usedInFormulas: [
      'Rate_7d,eff = (w_V,cal×Rate_cal + w_V,acc×Rate_acc + w_V,trim×Rate_trim) ÷ Σw_V',
    ],
    relatedMetrics: [
      'سرعت مؤثر روزانه کسب XP (dailyRate7dEffective)',
      'تخمین روزهای باقیمانده تا پله بعد',
    ],
    relatedDefinitionIds: [
      { id: 'metric-15-xp-daily-velocity', labelFa: '۱۵. سرعت روزانه کسب XP (۷، ۱۴ و ۳۰ روزه)', codeBadge: 'Velocity' },
      { id: 'metric-16-xp-weekly-trend-alignment', labelFa: '۱۶. روند سرعت پیشرفت هفتگی و هم‌سنجی با E', codeBadge: 'Trend & E' },
    ],
    rationaleFa: '۲۰ اثر یک جهش یا افت استثنایی را محدود می‌کند.',
    impactExplanationFa: 'افزایش، پیش‌بینی را کمتر به یک روز خاص وابسته می‌کند. کاهش، اثر روزهای غیرمعمول را بیشتر می‌کند.',
  },
  {
    key: 'subjectAttentionDaysThreshold',
    groupId: 'velocity_continuity',
    titleFa: 'آستانه روزهای فاصله از آخرین مطالعه درس برای وضعیت «نیازمند توجه»',
    symbol: 'D_att,subj',
    descriptionFa: 'فاصله از آخرین مطالعهٔ مؤثر برای یادآوری مرور.',
    unitLabelFa: 'روز',
    defaultValue: 6,
    min: 2,
    max: 21,
    step: 1,
    usedInFormulas: [
      'اگر k_s == 1 یا DaysSinceLastStudy > D_att,subj آنگاه وضعیت = «نیازمند توجه»',
    ],
    relatedMetrics: [
      'وضعیت پیوستگی درس (continuityStatus)',
      'فاصله از آخرین مطالعه مؤثر (daysSinceLastStudy)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار هر درس', codeBadge: 'XP_subj,net' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'بیش از ۶ روز یعنی حدود یک هفته فاصله.',
    impactExplanationFa: 'حد بیشتر یادآوری را دیرتر و حد کمتر زودتر نشان می‌دهد. یک نوبت ازدست‌رفته هم می‌تواند هشدار بدهد.',
  },
  {
    key: 'subjectCriticalDaysThreshold',
    groupId: 'velocity_continuity',
    titleFa: 'آستانه روزهای فاصله از آخرین مطالعه درس برای وضعیت «استمرار ضعیف»',
    symbol: 'D_crit,subj',
    descriptionFa: 'فاصله برای هشدار جدی استمرار در درس دارای دست‌کم دو روز برنامه.',
    unitLabelFa: 'روز',
    defaultValue: 12,
    min: 4,
    max: 45,
    step: 1,
    usedInFormulas: [
      'اگر k_s ≥ 3 یا (DaysSinceLastStudy > D_crit,subj و PlannedDays ≥ 2) آنگاه وضعیت = «استمرار ضعیف»',
    ],
    relatedMetrics: [
      'وضعیت پیوستگی درس (continuityStatus)',
      'فاصله از آخرین مطالعه مؤثر (daysSinceLastStudy)',
    ],
    relatedDefinitionIds: [
      { id: 'metric-19-subject-net-xp-and-continuity-status', labelFa: '۱۹. تراز XP اختصاصی و وضعیت چهارگانه استمرار هر درس', codeBadge: 'XP_subj,net' },
      { id: 'metric-14-subject-xp-continuity', labelFa: '۱۴. سیستم XP، ضریب عمق یادگیری و پیوستگی درس', codeBadge: 'Subject XP' },
    ],
    rationaleFa: 'بیش از ۱۲ روز نزدیک به دو چرخهٔ هفتگی است.',
    impactExplanationFa: 'حد بیشتر هشدار را عقب می‌اندازد و حد کمتر جلو می‌آورد. سه نوبت پیاپی ازدست‌رفته هم کافی است.',
  },
];

/**
 * Bidirectional mapping from each Definition Accordion ID in MetricsDefinitionsView
 * to its corresponding row in ComprehensiveMetricsTable and its configurable coefficients.
 */
export const METRIC_DEFINITION_TO_TABLE_ROW_MAP: Record<string, string> = {
  'metric-1-study-time-t': 'row-metric-t',
  'metric-2-exercises-q': 'row-metric-q',
  'metric-3-learning-quality-l': 'row-metric-qw-and-l',
  'metric-4-educational-score-e': 'row-metric-e',
  'metric-5-restricted-control-c': 'row-metric-c',
  'metric-6-final-daily-score-ds': 'row-metric-ds',
  'metric-7-daily-time-budget': 'row-budget-day',
  'metric-8-plan-adherence-variance': 'row-adherence-pct',
  'metric-9-period-aggregation': 'row-period-aggregates',
  'metric-10-subject-share-comparison': 'row-period-aggregates',
  'metric-11-positive-xp-formula': 'row-xp-pos-total',
  'metric-12-negative-xp-penalty-demotion': 'row-metric-fd',
  'metric-13-global-39-stages': 'row-metric-xp-net-global',
  'metric-14-subject-xp-continuity': 'row-subject-m-depth',
  'metric-15-xp-daily-velocity': 'row-velocity-rates',
  'metric-16-xp-weekly-trend-alignment': 'row-velocity-rates',
  'metric-17-next-level-prediction': 'row-est-days-next-stage',
  'metric-18-net-global-level-balance': 'row-metric-xp-net-global',
  'metric-19-subject-net-xp-and-continuity-status': 'row-subject-continuity-status',
};

export function getCoefficientsForDefinitionId(
  definitionId: string
): CoefficientMetadataItem[] {
  return COEFFICIENT_METADATA_CATALOG.filter((item) =>
    item.relatedDefinitionIds.some((rel) => rel.id === definitionId)
  );
}

const METADATA_BY_KEY = new Map<keyof AnalyticsCoefficientsConfig, CoefficientMetadataItem>(
  COEFFICIENT_METADATA_CATALOG.map((item) => [item.key, item])
);

let cachedCoefficients: AnalyticsCoefficientsConfig | null = null;

export const weightGroups: (keyof AnalyticsCoefficientsConfig)[][] = [
  ['studyTimeWeightPct', 'exercisesWeightPct', 'learningQualityWeightPct'],
  ['educationalCompositeWeightPct', 'restrictedControlWeightPct'],
  ['dailyFulfillmentTimeWeightPct', 'dailyFulfillmentTaskWeightPct'],
  ['subjectMasteryQualityWeightPct', 'subjectMasteryEduWeightPct', 'subjectMasteryTaskWeightPct', 'subjectMasteryConsistencyWeightPct'],
  ['velocityCalendarWeightPct', 'velocityAccountableWeightPct', 'velocityTrimmedWeightPct'],
];

export function coefficientConflict(c: AnalyticsCoefficientsConfig): string | undefined {
  const empty = weightGroups.find(keys => keys.every(key => c[key] === 0));
  if (empty) return 'حداقل یک وزن باید مثبت باشد در گروه ' + empty.map(key => METADATA_BY_KEY.get(key)?.symbol).join('، ');
  if (c.globalBasePenaltyMinXp > c.globalBasePenaltyMaxXp) return 'کف جریمهٔ روز از سقف بالاتر است.';
  if (c.subjectBasePenaltyMinXp > c.subjectBasePenaltyMaxXp) return 'کف جریمهٔ درس از سقف بالاتر است.';
  if (c.subjectAttentionDaysThreshold >= c.subjectCriticalDaysThreshold) return 'حد یادآوری باید کمتر از حد هشدار جدی باشد.';
  if (c.xpPartialActivity > c.xpCompletedActivity) return 'پاداش کار ناقص نباید بیشتر از کار کامل باشد.';
}

function sanitizeSingleValue(
  key: keyof AnalyticsCoefficientsConfig,
  rawVal: unknown
): number {
  const meta = METADATA_BY_KEY.get(key);
  const fallback = DEFAULT_ANALYTICS_COEFFICIENTS[key];
  if (!meta) return fallback;

  const num = Number(rawVal);
  if (!Number.isFinite(num)) return fallback;

  const clamped = Math.max(meta.min, Math.min(meta.max, num));
  return Math.round(clamped * 1000) / 1000;
}

export function validateCoefficientValue(
  key: keyof AnalyticsCoefficientsConfig,
  rawVal: unknown
): { valid: boolean; numericValue: number; errorFa?: string } {
  const meta = METADATA_BY_KEY.get(key);
  if (!meta) {
    return { valid: false, numericValue: 0, errorFa: 'ضریب نامعتبر است.' };
  }

  if (String(rawVal).trim() === '' || rawVal === null || rawVal === undefined) {
    return {
      valid: false,
      numericValue: meta.defaultValue,
      errorFa: 'لطفاً یک مقدار عددی وارد کنید.',
    };
  }

  const num = Number(rawVal);
  if (!Number.isFinite(num)) {
    return {
      valid: false,
      numericValue: meta.defaultValue,
      errorFa: 'مقدار واردشده باید عدد معتبر باشد.',
    };
  }

  if (['subjectAttentionDaysThreshold','subjectCriticalDaysThreshold','subjectConsistencyMaxDaysCap'].includes(key) && !Number.isInteger(num)) {
    return { valid: false, numericValue: num, errorFa: 'تعداد روز باید عدد صحیح باشد.' };
  }
  if (num < meta.min || num > meta.max) {
    return {
      valid: false,
      numericValue: num,
      errorFa: `مقدار مجاز بین ${meta.min} تا ${meta.max} (${meta.unitLabelFa}) است.`,
    };
  }

  return {
    valid: true,
    numericValue: Math.round(num * 1000) / 1000,
  };
}

export function getAnalyticsCoefficients(): AnalyticsCoefficientsConfig {
  if (cachedCoefficients) {
    return cachedCoefficients;
  }

  const merged: AnalyticsCoefficientsConfig = { ...DEFAULT_ANALYTICS_COEFFICIENTS };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(ANALYTICS_COEFFICIENTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<keyof AnalyticsCoefficientsConfig, unknown>>;
        if (parsed && typeof parsed === 'object') {
          for (const item of COEFFICIENT_METADATA_CATALOG) {
            if (parsed[item.key] !== undefined) {
              merged[item.key] = sanitizeSingleValue(item.key, parsed[item.key]);
            }
          }
        }
      }
    } catch {
      // Fallback to defaults on malformed storage
    }
  }

  // Repair only invalid legacy combinations in memory.
  for (const keys of weightGroups) {
    if (keys.every(key => merged[key] === 0)) {
      for (const key of keys) merged[key] = DEFAULT_ANALYTICS_COEFFICIENTS[key];
    }
  }
  merged.globalBasePenaltyMinXp = Math.min(merged.globalBasePenaltyMinXp, merged.globalBasePenaltyMaxXp);
  merged.subjectBasePenaltyMinXp = Math.min(merged.subjectBasePenaltyMinXp, merged.subjectBasePenaltyMaxXp);
  merged.subjectCriticalDaysThreshold = Math.max(merged.subjectCriticalDaysThreshold, merged.subjectAttentionDaysThreshold + 1);
  merged.xpPartialActivity = Math.min(merged.xpPartialActivity, merged.xpCompletedActivity);
  cachedCoefficients = merged;
  return merged;
}

function notifyCoefficientsChanged() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ANALYTICS_COEFFICIENTS_CHANGED_EVENT));
  }
}

export function saveAnalyticsCoefficients(
  partialUpdate: Partial<AnalyticsCoefficientsConfig>
): AnalyticsCoefficientsConfig {
  const current = getAnalyticsCoefficients();
  const next: AnalyticsCoefficientsConfig = { ...current };

  for (const item of COEFFICIENT_METADATA_CATALOG) {
    if (partialUpdate[item.key] !== undefined) {
      next[item.key] = sanitizeSingleValue(item.key, partialUpdate[item.key]);
    }
  }

  const conflict = coefficientConflict(next);
  if (conflict) throw new RangeError(conflict);

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(ANALYTICS_COEFFICIENTS_STORAGE_KEY, JSON.stringify(next));
  }
  cachedCoefficients = next;
  notifyCoefficientsChanged();
  return next;
}

export function resetSingleAnalyticsCoefficient(
  key: keyof AnalyticsCoefficientsConfig
): AnalyticsCoefficientsConfig {
  return saveAnalyticsCoefficients({
    [key]: DEFAULT_ANALYTICS_COEFFICIENTS[key],
  });
}

export function resetAllAnalyticsCoefficients(): AnalyticsCoefficientsConfig {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(ANALYTICS_COEFFICIENTS_STORAGE_KEY);
  }
  cachedCoefficients = { ...DEFAULT_ANALYTICS_COEFFICIENTS };
  notifyCoefficientsChanged();
  return cachedCoefficients;
}

export function getAnalyticsCoefficientsSignature(): string {
  const c = getAnalyticsCoefficients();
  return COEFFICIENT_METADATA_CATALOG.map((m) => `${m.key}=${c[m.key]}`).join('&');
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === ANALYTICS_COEFFICIENTS_STORAGE_KEY) {
      cachedCoefficients = null;
      notifyCoefficientsChanged();
    }
  });
}
