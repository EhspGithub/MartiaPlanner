/**
 * MartiaPlanner — Subject Chapter Analytics, Shamsi Timeframe Resolver & Local Smart Learning Insights
 *
 * Strictly separates data aggregation & analytical logic from UI presentation.
 * NEVER modifies XP, Level, Step, Penalty, Coin, M-Depth, or Continuity formulas in `analyticsEngine.ts`.
 *
 * Key Data Integrity Guarantees (Phase 5):
 * 1. Uses ONLY logged actual study time (`performance.actual_minutes`); never mixes `predicted_minutes`.
 * 2. Deduplicates plans strictly by `plan.id` (zero double-counting).
 * 3. Missing learning quality is NEVER treated as 0 (tracked via `validQualityRatingsCount` & `null`).
 * 4. Chapters with no actual activity are explicitly marked «هنوز مطالعه نشده».
 * 5. Chapters with activity but no quality ratings are marked «کیفیت ثبت نشده».
 * 6. Legacy records without a chapter ID are preserved under «فصل مشخص نشده».
 * 7. Multi-chapter activities are never split/guessed or multiplied; grouped under «فصل تفکیک‌نشده (چندفصلی)».
 * 8. Mathematical rollup invariant: sum(all chapter buckets) === subject period totals.
 */
import { hasStudyEffort, normalizeTitle as normalizePersianTitle, plannedMinutes } from './studyRecords.ts';
import * as jalaali from 'jalaali-js';
import type { DailyPlanItem, Subject, SubjectUnit } from '../types.ts';
import {
  addDaysISO,
  formatJalaliCompact,
  formatJalaliShortMonthDay,
  getJalaliMonthRangeByOffset,
  isoToJalali,
  toPersianDigits,
  formatHoursAndMinutesPersian,
} from './jalali.ts';
import {
  calculateWeightedLearningQualityL,
  parseLearningQuality0To10,
} from './analyticsEngine.ts';

// ── Timeframe Presets (Phase 3.3) ────────────────────────────────────────────

export type LeagueTimeframePreset =
  | 'today'
  | 'last_7d'
  | 'last_30d'
  | 'current_jalali_month'
  | 'academic_year'
  | 'all_time'
  | 'custom';

export interface ResolvedLeagueTimeframe {
  preset: LeagueTimeframePreset;
  start: string;
  end: string;
  prevStart: string | null;
  prevEnd: string | null;
  label: string;
}

function jalaliToIso(jy: number, jm: number, jd: number): string {
  const g = jalaali.toGregorian(jy, jm, jd);
  return `${g.gy}-${String(g.gm).padStart(2, '0')}-${String(g.gd).padStart(2, '0')}`;
}

function daysBetweenIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const utc2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.max(0, Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24)));
}

/**
 * Resolves any of the 7 Persian/Shamsi timeframe presets into Gregorian ISO bounds
 * plus an equal-length immediately preceding comparison period (for trend insights).
 */
export function resolveLeagueTimeframeRange(params: {
  preset: LeagueTimeframePreset;
  todayIso: string;
  customStart?: string;
  customEnd?: string;
}): ResolvedLeagueTimeframe {
  const { preset, todayIso, customStart, customEnd } = params;

  if (preset === 'today') {
    const prev = addDaysISO(todayIso, -1);
    return {
      preset,
      start: todayIso,
      end: todayIso,
      prevStart: prev,
      prevEnd: prev,
      label: `امروز (${formatJalaliCompact(todayIso)})`,
    };
  }

  if (preset === 'last_7d') {
    const start = addDaysISO(todayIso, -6);
    return {
      preset,
      start,
      end: todayIso,
      prevStart: addDaysISO(start, -7),
      prevEnd: addDaysISO(start, -1),
      label: `۷ روز اخیر (${formatJalaliCompact(start)} تا ${formatJalaliCompact(todayIso)})`,
    };
  }

  if (preset === 'last_30d') {
    const start = addDaysISO(todayIso, -29);
    return {
      preset,
      start,
      end: todayIso,
      prevStart: addDaysISO(start, -30),
      prevEnd: addDaysISO(start, -1),
      label: `۳۰ روز اخیر (${formatJalaliCompact(start)} تا ${formatJalaliCompact(todayIso)})`,
    };
  }

  if (preset === 'current_jalali_month') {
    const cur = getJalaliMonthRangeByOffset(todayIso, 0);
    const prev = getJalaliMonthRangeByOffset(todayIso, -1);
    return {
      preset,
      start: cur.startIso,
      end: cur.endIso,
      prevStart: prev.startIso,
      prevEnd: prev.endIso,
      label: `ماه جاری شمسی (${cur.monthLabel})`,
    };
  }

  if (preset === 'academic_year') {
    // Iranian Academic Year: 1 Mehr (month 7, day 1) to 31 Shahrivar (month 6, day 31) of next Jalali year
    const { jy, jm } = isoToJalali(todayIso);
    const startJy = jm >= 7 ? jy : jy - 1;
    const startIso = jalaliToIso(startJy, 7, 1);
    const endIso = jalaliToIso(startJy + 1, 6, 31);
    const prevStartIso = jalaliToIso(startJy - 1, 7, 1);
    const prevEndIso = jalaliToIso(startJy, 6, 31);
    return {
      preset,
      start: startIso,
      end: endIso,
      prevStart: prevStartIso,
      prevEnd: prevEndIso,
      label: `سال تحصیلی ${toPersianDigits(startJy)}–${toPersianDigits(startJy + 1)}`,
    };
  }

  if (preset === 'all_time') {
    return {
      preset,
      start: '2020-01-01',
      end: '2099-12-31',
      prevStart: null,
      prevEnd: null,
      label: 'کل دوره',
    };
  }

  // Custom range
  const rawS = customStart || addDaysISO(todayIso, -6);
  const rawE = customEnd || todayIso;
  const start = rawS <= rawE ? rawS : rawE;
  const end = rawS <= rawE ? rawE : rawS;
  const spanDays = daysBetweenIso(start, end) + 1;
  return {
    preset: 'custom',
    start,
    end,
    prevStart: addDaysISO(start, -spanDays),
    prevEnd: addDaysISO(start, -1),
    label: `بازه دلخواه (${formatJalaliCompact(start)} تا ${formatJalaliCompact(end)})`,
  };
}

// ── Chapter Comparison Metrics & Data Types ──────────────────────────────────

export type ChapterMetricKey =
  | 'study_minutes'
  | 'tests_and_exercises'
  | 'learning_quality'
  | 'tests_count'
  | 'exercises_count'
  | 'sessions_count'
  | 'study_days'
  | 'last_study'
  | 'review_count'
  | 'chapter_progress_pct';

export type ChapterSortMode = 'book_order' | 'desc' | 'asc';

export type ChapterStatusKind =
  | 'not_studied'
  | 'unrated'
  | 'preliminary'
  | 'strong'
  | 'moderate'
  | 'needs_attention';

export interface ChapterSessionDetail {
  planId: string;
  planDate: string;
  dateJalali: string;
  studyTypeTitle: string;
  actualMinutes: number;
  predictedMinutes: number;
  totalExercisesCount: number;
  testsCount: number;
  practiceExercisesCount: number;
  quality0To10: number | null;
  isReview: boolean;
  completionStatus: string;
  supplementaryBook: string | null;
  testRange: string | null;
  notes: string;
  description: string;
}

export interface ChapterDailyPoint {
  dateIso: string;
  label: string;
  actualMinutes: number;
  exercisesCount: number;
  quality0To10: number | null;
}

export interface ChapterAnalyticsItem {
  id: string;
  title: string;
  sortOrder: number;
  kind: 'unit' | 'unspecified' | 'multi_chapter' | 'historical_unit';
  actualMinutes: number;
  predictedMinutes: number;
  totalExercisesCount: number;
  testsCount: number;
  practiceExercisesCount: number;
  sessionsCount: number;
  plannedSessionsCount: number;
  completedSessionsCount: number;
  ratedDays: number;
  studyDaysCount: number;
  weightedQuality0To10: number | null;
  validQualityRatingsCount: number;
  lastStudyDate: string | null;
  lastStudyJalali: string;
  daysSinceLastStudy: number | null;
  reviewCount: number;
  chapterProgressPct: number | null;
  status: ChapterStatusKind;
  statusLabelFa: string;
  supplementaryBooks: string[];
  testRanges: string[];
  sessions: ChapterSessionDetail[];
  dailyTimeline: ChapterDailyPoint[];
  previousPeriodMinutes: number;
  previousPeriodQuality: number | null;
}

export interface SubjectPeriodSummary {
  totalActualMinutes: number;
  totalPredictedMinutes: number;
  totalExercisesCount: number;
  totalTestsCount: number;
  totalPracticeCount: number;
  totalSessionsCount: number;
  activeDaysCount: number;
  avgQuality0To10: number | null;
  validQualityRatingsCount: number;
  definedChaptersCount: number;
  studiedDefinedChaptersCount: number;
  bookCoveragePct: number | null;
  unspecifiedMinutes: number;
  multiChapterMinutes: number;
  lastStudyDate: string | null;
  lastStudyJalali: string;
}

export interface SubjectChapterAnalyticsResult {
  subjectId: string;
  subjectName: string;
  gradeLevel: string;
  unitTypeLabel: string;
  timeframeLabel: string;
  chapters: ChapterAnalyticsItem[];
  summary: SubjectPeriodSummary;
}

// ── Classification & Normalization Helpers ───────────────────────────────────

function isMultiChapterSnapshot(title: string): boolean {
  const t = normalizePersianTitle(title);
  if (!t) return false;
  // Detect explicit multi-chapter phrasing like "فصل ۱ و ۲", "درس اول و دوم", "فصل ۱، ۲", "فصل ۱ + ۲"
  if (/(?:فصل|درس|بخش)\s*[\d۰-۹]+.*(?:و|،|,|\+|تا)\s*(?:فصل|درس|بخش)?\s*[\d۰-۹]+/.test(t)) {
    return true;
  }
  if (/(?:فصل|درس|بخش)\s+\S+\s+و\s+(?:فصل|درس|بخش)\s+\S+/.test(t)) {
    return true;
  }
  return false;
}

function isReviewSession(plan: DailyPlanItem): boolean {
  if (plan.study_type_id === 'st-revision' || plan.study_type_id === 'st-review') {
    return true;
  }
  const st = normalizePersianTitle(plan.study_type_title_snapshot);
  return st.includes('مرور') || st.includes('پسخوانی') || st.includes('پس‌خوانی');
}

/**
 * Classifies `performance.exercises_count` cleanly into `testsCount` vs `practiceExercisesCount`
 * without ever multiplying or changing their sum (`testsCount + practiceExercisesCount === total`).
 */
function classifyTestsAndPractice(plan: DailyPlanItem, totalCount: number): {
  testsCount: number;
  practiceExercisesCount: number;
} {
  if (totalCount <= 0) {
    return { testsCount: 0, practiceExercisesCount: 0 };
  }
  const hasTestRange = Boolean(plan.test_range && plan.test_range.trim().length > 0);
  const combinedText = normalizePersianTitle(
    `${plan.study_type_title_snapshot || ''} ${plan.description || ''} ${plan.performance?.notes || ''}`
  );
  const mentionsTest =
    hasTestRange ||
    combinedText.includes('تست') ||
    combinedText.includes('آزمون') ||
    combinedText.includes('چهارگزینه');

  if (mentionsTest) {
    return { testsCount: totalCount, practiceExercisesCount: 0 };
  }
  return { testsCount: 0, practiceExercisesCount: totalCount };
}

function doesPlanBelongToSubject(plan: DailyPlanItem, subject: Subject): boolean {
  if (Number(plan.is_study) !== 1) return false;
  if (plan.subject_id && plan.subject_id === subject.id) return true;
  if (!plan.subject_id && plan.subject_name_snapshot) {
    return normalizePersianTitle(plan.subject_name_snapshot) === normalizePersianTitle(subject.name);
  }
  return false;
}



const UNSPECIFIED_CHAPTER_ID = '__unspecified__';
const MULTI_CHAPTER_ID = '__multi_chapter__';

// ── Main Chapter Analytics Engine ────────────────────────────────────────────

export function computeSubjectChapterAnalytics(params: {
  subject: Subject;
  allTimePlans: DailyPlanItem[];
  startDate: string;
  endDate: string;
  todayIso: string;
  timeframeLabel: string;
  // Reports already resolve ambiguous legacy subject names before bucketing.
  subjectPlans?: DailyPlanItem[];
  prevStartDate?: string | null;
  prevEndDate?: string | null;
}): SubjectChapterAnalyticsResult {
  const {
    subject,
    allTimePlans,
    startDate,
    endDate,
    todayIso,
    timeframeLabel,
    prevStartDate = null,
    prevEndDate = null,
  } = params;

  // 1. Strict deduplication by plan.id & subject match
  const seenPlanIds = new Set<string>();
  const subjectAllPlans: DailyPlanItem[] = [];
  for (const p of params.subjectPlans ?? allTimePlans) {
    if (!p || !p.id || seenPlanIds.has(p.id)) continue;
    if (p.plan_date > todayIso || (!params.subjectPlans && !doesPlanBelongToSubject(p, subject))) continue;
    seenPlanIds.add(p.id);
    subjectAllPlans.push(p);
  }

  const periodPlans = subjectAllPlans.filter(
    (p) => p.plan_date >= startDate && p.plan_date <= endDate
  );
  const prevPeriodPlans =
    prevStartDate && prevEndDate
      ? subjectAllPlans.filter((p) => p.plan_date >= prevStartDate && p.plan_date <= prevEndDate)
      : [];

  // 2. Build chapter registry from REAL active book units
  const activeUnits: SubjectUnit[] = [...(subject.units || [])]
    .filter((u) => Number(u.is_archived) === 0)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  const unitById = new Map<string, SubjectUnit>();
  const unitByNormTitle = new Map<string, SubjectUnit | null>();
  for (const u of activeUnits) {
    unitById.set(u.id, u);
    const nt = normalizePersianTitle(u.title);
    if (nt) unitByNormTitle.set(nt, unitByNormTitle.has(nt) ? null : u);
  }

  interface BucketAccumulator {
    id: string;
    title: string;
    sortOrder: number;
    kind: ChapterAnalyticsItem['kind'];
    plans: DailyPlanItem[];
    prevPlans: DailyPlanItem[];
  }

  const buckets = new Map<string, BucketAccumulator>();
  activeUnits.forEach((u, idx) => {
    buckets.set(u.id, {
      id: u.id,
      title: u.title,
      sortOrder: idx + 1,
      kind: 'unit',
      plans: [],
      prevPlans: [],
    });
  });

  const resolveBucketKey = (plan: DailyPlanItem): { id: string; title: string; kind: ChapterAnalyticsItem['kind']; sortOrder: number } => {
    // 1. Exact ID match against active units
    if (plan.unit_id && unitById.has(plan.unit_id)) {
      const u = unitById.get(plan.unit_id)!;
      return { id: u.id, title: u.title, kind: 'unit', sortOrder: u.sort_order };
    }
    const rawTitle = String(plan.unit_title_snapshot || '').trim();
    const normTitle = normalizePersianTitle(rawTitle);

    // 2. Exact title match against active units
    if (!plan.unit_id && normTitle && unitByNormTitle.get(normTitle)) {
      const u = unitByNormTitle.get(normTitle)!;
      return { id: u.id, title: u.title, kind: 'unit', sortOrder: u.sort_order };
    }

    // 3. Multi-chapter plan (do NOT guess or duplicate across chapters!)
    if (rawTitle && isMultiChapterSnapshot(rawTitle)) {
      return {
        id: MULTI_CHAPTER_ID,
        title: 'فصل تفکیک‌نشده (چندفصلی)',
        kind: 'multi_chapter',
        sortOrder: 9998,
      };
    }

    // 4. Legacy/unspecified chapter
    if (!rawTitle || normTitle === 'بدون فصل' || normTitle === 'سایر' || normTitle === 'فصل مشخص نشده') {
      return {
        id: UNSPECIFIED_CHAPTER_ID,
        title: 'فصل مشخص نشده',
        kind: 'unspecified',
        sortOrder: 9999,
      };
    }

    // 5. Historical/archived unit snapshot (never discard historical user data!)
    const histId = plan.unit_id ? `hist-unit-${plan.unit_id}` : `hist-title-${normTitle}`;
    return {
      id: histId,
      title: rawTitle,
      kind: 'historical_unit',
      sortOrder: 9000,
    };
  };

  for (const p of periodPlans) {
    const resolved = resolveBucketKey(p);
    let b = buckets.get(resolved.id);
    if (!b) {
      b = {
        id: resolved.id,
        title: resolved.title,
        sortOrder: resolved.sortOrder,
        kind: resolved.kind,
        plans: [],
        prevPlans: [],
      };
      buckets.set(resolved.id, b);
    }
    b.plans.push(p);
  }

  for (const p of prevPeriodPlans) {
    const resolved = resolveBucketKey(p);
    const b = buckets.get(resolved.id);
    if (b) {
      b.prevPlans.push(p);
    }
  }

  // 3. Aggregate metrics strictly for each bucket
  const chapters: ChapterAnalyticsItem[] = [];
  const allPeriodActiveDays = new Set<string>();
  let totalActualMinutes = 0;
  let totalPredictedMinutes = 0;
  let totalExercisesCount = 0;
  let totalTestsCount = 0;
  let totalPracticeCount = 0;
  let totalSessionsCount = 0;
  let unspecifiedMinutes = 0;
  let multiChapterMinutes = 0;
  let subjectLastStudyDate: string | null = null;

  for (const bucket of buckets.values()) {
    let actualMinutes = 0;
    let predictedMinutes = 0;
    let bucketExercises = 0;
    let bucketTests = 0;
    let bucketPractice = 0;
    let sessionsCount = 0;
    let plannedSessionsCount = bucket.plans.length;
    let completedSessionsCount = 0;
    let reviewCount = 0;
    let validQualityRatingsCount = 0;
    let lastStudyDate: string | null = null;
    const studyDaysSet = new Set<string>();
    const booksSet = new Set<string>();
    const testRangesSet = new Set<string>();
    const sessions: ChapterSessionDetail[] = [];
    const dailyMap = new Map<
      string,
      { actualMinutes: number; exercisesCount: number; plans: DailyPlanItem[] }
    >();

    for (const p of bucket.plans) {
      predictedMinutes += plannedMinutes(p);
      if (hasStudyEffort(p) && p.status === 'completed') completedSessionsCount += 1;
      if (p.supplementary_book_snapshot?.trim()) {
        booksSet.add(p.supplementary_book_snapshot.trim());
      }
      if (p.test_range?.trim()) {
        testRangesSet.add(p.test_range.trim());
      }

      if (hasStudyEffort(p)) {
        const mins = Math.max(0, Number(p.performance?.actual_minutes || 0));
        const ex = Math.max(0, Number(p.performance?.exercises_count || 0));
        const { testsCount, practiceExercisesCount } = classifyTestsAndPractice(p, ex);
        const qVal = mins > 0 ? parseLearningQuality0To10(p.performance?.learning_quality ?? null) : null;
        const review = isReviewSession(p);

        actualMinutes += mins;
        bucketExercises += ex;
        bucketTests += testsCount;
        bucketPractice += practiceExercisesCount;
        sessionsCount += 1;
        if (review) reviewCount += 1;
        if (qVal !== null) validQualityRatingsCount += 1;

        studyDaysSet.add(p.plan_date);
        allPeriodActiveDays.add(p.plan_date);

        if (!lastStudyDate || p.plan_date > lastStudyDate) {
          lastStudyDate = p.plan_date;
        }
        if (!subjectLastStudyDate || p.plan_date > subjectLastStudyDate) {
          subjectLastStudyDate = p.plan_date;
        }

        const dayEntry = dailyMap.get(p.plan_date) || {
          actualMinutes: 0,
          exercisesCount: 0,
          plans: [],
        };
        dayEntry.actualMinutes += mins;
        dayEntry.exercisesCount += ex;
        dayEntry.plans.push(p);
        dailyMap.set(p.plan_date, dayEntry);

        sessions.push({
          planId: p.id,
          planDate: p.plan_date,
          dateJalali: formatJalaliCompact(p.plan_date),
          studyTypeTitle: p.study_type_title_snapshot || 'مطالعه',
          actualMinutes: mins,
          predictedMinutes: plannedMinutes(p),
          totalExercisesCount: ex,
          testsCount,
          practiceExercisesCount,
          quality0To10: qVal,
          isReview: review,
          completionStatus: p.performance?.completion_status || p.status,
          supplementaryBook: p.supplementary_book_snapshot?.trim() || null,
          testRange: p.test_range?.trim() || null,
          notes: p.performance?.notes?.trim() || '',
          description: p.description?.trim() || '',
        });
      }
    }

    // Use project's official weighted learning quality formula (never treating missing as 0)
    const qualityResult = calculateWeightedLearningQualityL(bucket.plans);
    const weightedQuality0To10 = qualityResult.weightedAverage0To10;

    // Previous period rollup for trend insights
    const prevLogged = bucket.prevPlans.filter(hasStudyEffort);
    const previousPeriodMinutes = prevLogged.reduce(
      (sum, p) => sum + Math.max(0, Number(p.performance?.actual_minutes || 0)),
      0
    );
    const prevQualityRes = calculateWeightedLearningQualityL(bucket.prevPlans);
    const previousPeriodQuality = prevQualityRes.weightedAverage0To10;

    // Skip empty non-unit virtual buckets (only show unspecified/multi_chapter if they actually have data)
    if (bucket.kind !== 'unit' && sessionsCount === 0 && plannedSessionsCount === 0) {
      continue;
    }

    const daysSinceLastStudy =
      lastStudyDate !== null
        ? lastStudyDate <= todayIso
          ? daysBetweenIso(lastStudyDate, todayIso)
          : 0
        : null;

    const chapterProgressPct =
      plannedSessionsCount > 0
        ? Math.min(100, Math.round((completedSessionsCount / plannedSessionsCount) * 100))
        : null;

    const ratedDays = [...dailyMap.values()].filter(day =>
      day.plans.some(p => Number(p.performance?.actual_minutes) > 0 &&
        parseLearningQuality0To10(p.performance?.learning_quality) !== null)
    ).length;
    let status: ChapterStatusKind;
    let statusLabelFa: string;
    if (sessionsCount === 0) {
      status = 'not_studied';
      statusLabelFa = 'هنوز مطالعه نشده';
    } else if (weightedQuality0To10 === null) {
      status = 'unrated';
      statusLabelFa = 'کیفیت ثبت نشده';
    } else if (ratedDays < 2) {
      status = 'preliminary';
      statusLabelFa = 'ارزیابی اولیه';
    } else if (weightedQuality0To10 >= 7.5) {
      status = 'strong';
      statusLabelFa = 'کیفیت بالا';
    } else if (weightedQuality0To10 >= 5.5) {
      status = 'moderate';
      statusLabelFa = 'کیفیت متوسط';
    } else {
      status = 'needs_attention';
      statusLabelFa = 'نیازمند مرور';
    }

    const dailyTimeline: ChapterDailyPoint[] = Array.from(dailyMap.entries())
      .sort(([d1], [d2]) => (d1 < d2 ? -1 : d1 > d2 ? 1 : 0))
      .map(([dateIso, val]) => {
        const dq = calculateWeightedLearningQualityL(val.plans);
        return {
          dateIso,
          label: formatJalaliShortMonthDay(dateIso),
          actualMinutes: val.actualMinutes,
          exercisesCount: val.exercisesCount,
          quality0To10: dq.weightedAverage0To10,
        };
      });

    sessions.sort((a, b) => (a.planDate < b.planDate ? 1 : a.planDate > b.planDate ? -1 : 0));

    totalActualMinutes += actualMinutes;
    totalPredictedMinutes += predictedMinutes;
    totalExercisesCount += bucketExercises;
    totalTestsCount += bucketTests;
    totalPracticeCount += bucketPractice;
    totalSessionsCount += sessionsCount;
    if (bucket.kind === 'unspecified') unspecifiedMinutes += actualMinutes;
    if (bucket.kind === 'multi_chapter') multiChapterMinutes += actualMinutes;

    chapters.push({
      id: bucket.id,
      title: bucket.title,
      sortOrder: bucket.sortOrder,
      kind: bucket.kind,
      actualMinutes,
      predictedMinutes,
      totalExercisesCount: bucketExercises,
      testsCount: bucketTests,
      practiceExercisesCount: bucketPractice,
      sessionsCount,
      plannedSessionsCount,
      completedSessionsCount,
      ratedDays,
      studyDaysCount: studyDaysSet.size,
      weightedQuality0To10,
      validQualityRatingsCount,
      lastStudyDate,
      lastStudyJalali: lastStudyDate ? formatJalaliCompact(lastStudyDate) : 'ثبت نشده',
      daysSinceLastStudy,
      reviewCount,
      chapterProgressPct,
      status,
      statusLabelFa,
      supplementaryBooks: Array.from(booksSet),
      testRanges: Array.from(testRangesSet),
      sessions,
      dailyTimeline,
      previousPeriodMinutes,
      previousPeriodQuality,
    });
  }

  chapters.sort((a, b) => a.sortOrder - b.sortOrder);

  const periodQualityResult = calculateWeightedLearningQualityL(periodPlans);
  const validQualityRatingsCount = chapters.reduce((s, c) => s + c.validQualityRatingsCount, 0);
  const definedUnits = chapters.filter((c) => c.kind === 'unit');
  const studiedDefinedUnits = definedUnits.filter((c) => c.sessionsCount > 0);
  const bookCoveragePct =
    definedUnits.length > 0
      ? Math.round((studiedDefinedUnits.length / definedUnits.length) * 100)
      : null;

  return {
    subjectId: subject.id,
    subjectName: subject.name,
    gradeLevel: subject.grade_level,
    unitTypeLabel: subject.unit_type_label || 'فصل',
    timeframeLabel,
    chapters,
    summary: {
      totalActualMinutes,
      totalPredictedMinutes,
      totalExercisesCount,
      totalTestsCount,
      totalPracticeCount,
      totalSessionsCount,
      activeDaysCount: allPeriodActiveDays.size,
      avgQuality0To10: periodQualityResult.weightedAverage0To10,
      validQualityRatingsCount,
      definedChaptersCount: definedUnits.length,
      studiedDefinedChaptersCount: studiedDefinedUnits.length,
      bookCoveragePct,
      unspecifiedMinutes,
      multiChapterMinutes,
      lastStudyDate: subjectLastStudyDate,
      lastStudyJalali: subjectLastStudyDate ? formatJalaliCompact(subjectLastStudyDate) : 'ثبت نشده',
    },
  };
}

// ── Local Algorithmic Smart Learning Insights (Phase 6) ──────────────────────

export interface SmartInsightThresholds {
  minTotalMinutesForInsights: number;
  minChaptersForComparison: number;
  minQualityRatingsPerChapter: number;
  highEffortMinMinutes: number;
  lowQualityGapBelowAvg: number;
  staleDaysThreshold: number;
  maxInsights: number;
}

export const DEFAULT_SMART_INSIGHT_THRESHOLDS: SmartInsightThresholds = {
  minTotalMinutesForInsights: 20,
  minChaptersForComparison: 2,
  minQualityRatingsPerChapter: 1,
  highEffortMinMinutes: 45,
  lowQualityGapBelowAvg: 1.0,
  staleDaysThreshold: 10,
  maxInsights: 3,
};

export type SmartInsightTone = 'positive' | 'warning' | 'info' | 'tip';

export interface SmartLearningInsightItem {
  id: string;
  tone: SmartInsightTone;
  text: string;
  chapterId?: string;
}

export interface SmartLearningInsightsResult {
  hasEnoughData: boolean;
  emptyMessage: string;
  insights: SmartLearningInsightItem[];
}

/**
 * Generates up to 3 data-driven, local-first, motivating Persian learning insights
 * strictly from real chapter analytics (zero external API, zero XP mutation).
 */
export function generateSmartLearningInsights(
  analytics: SubjectChapterAnalyticsResult,
  customThresholds?: Partial<SmartInsightThresholds>
): SmartLearningInsightsResult {
  const cfg: SmartInsightThresholds = {
    ...DEFAULT_SMART_INSIGHT_THRESHOLDS,
    ...(customThresholds || {}),
  };

  const realChapters = analytics.chapters.filter(
    (c) => c.kind === 'unit' || c.kind === 'historical_unit'
  );
  const studiedChapters = realChapters.filter((c) => c.sessionsCount > 0 && c.actualMinutes > 0);

  if (
    analytics.summary.totalActualMinutes < cfg.minTotalMinutesForInsights ||
    studiedChapters.length === 0
  ) {
    return {
      hasEnoughData: false,
      emptyMessage: 'داده کافی برای تحلیل وجود ندارد',
      insights: [],
    };
  }

  const candidates: Array<{ priority: number; item: SmartLearningInsightItem }> = [];
  const subjectName = analytics.subjectName;
  const avgQ = analytics.summary.avgQuality0To10;

  // 1. High study effort + below-average quality (highest pedagogical value)
  if (avgQ !== null && studiedChapters.length >= cfg.minChaptersForComparison) {
    const struggling = studiedChapters
      .filter(
        (c) =>
          c.actualMinutes >= cfg.highEffortMinMinutes &&
          c.weightedQuality0To10 !== null &&
          c.ratedDays >= 2 && c.validQualityRatingsCount >= cfg.minQualityRatingsPerChapter &&
          avgQ - c.weightedQuality0To10 >= cfg.lowQualityGapBelowAvg
      )
      .sort((a, b) => b.actualMinutes - a.actualMinutes)[0];

    if (struggling) {
      candidates.push({
        priority: 100,
        item: {
          id: `effort-vs-quality-${struggling.id}`,
          tone: 'warning',
          chapterId: struggling.id,
          text: `با وجود زمان مطالعه زیاد در «${struggling.title}» (${formatHoursAndMinutesPersian(
            struggling.actualMinutes
          )})، کیفیت یادگیری ثبت‌شده (${toPersianDigits(
            String(struggling.weightedQuality0To10).replace('.', '/')
          )} از ۱۰) پایین‌تر از میانگین کتاب است؛ تغییر روش مطالعه یا حل نمونه سؤال بیشتر می‌تواند کمک کند.`,
        },
      });
    }
  }

  // 2. Highest study time chapter
  const topStudy = [...studiedChapters].sort((a, b) => b.actualMinutes - a.actualMinutes)[0];
  if (topStudy) {
    candidates.push({
      priority: 80,
      item: {
        id: `top-study-${topStudy.id}`,
        tone: 'info',
        chapterId: topStudy.id,
        text: `بیشترین زمان مطالعه ${subjectName} را به «${topStudy.title}» (${formatHoursAndMinutesPersian(
          topStudy.actualMinutes
        )}) اختصاص داده‌ای.`,
      },
    });
  }

  // 3. Highest self-reported quality chapter (requires sufficient ratings & ≥2 rated chapters)
  const ratedChapters = studiedChapters.filter(
    (c) =>
      c.weightedQuality0To10 !== null &&
      c.ratedDays >= 2 && c.validQualityRatingsCount >= cfg.minQualityRatingsPerChapter
  );
  if (ratedChapters.length >= cfg.minChaptersForComparison) {
    const bestQ = [...ratedChapters].sort(
      (a, b) => (b.weightedQuality0To10 ?? 0) - (a.weightedQuality0To10 ?? 0)
    )[0];
    const worstQ = [...ratedChapters].sort(
      (a, b) => (a.weightedQuality0To10 ?? 10) - (b.weightedQuality0To10 ?? 10)
    )[0];

    if (bestQ && ratedChapters.every(c => c === bestQ || c.weightedQuality0To10 !== bestQ.weightedQuality0To10) && bestQ.id !== worstQ?.id && (bestQ.weightedQuality0To10 ?? 0) >= 7) {
      candidates.push({
        priority: 85,
        item: {
          id: `best-quality-${bestQ.id}`,
          tone: 'positive',
          chapterId: bestQ.id,
          text: `کیفیت یادگیری ثبت‌شده در «${bestQ.title}» (${toPersianDigits(
            String(bestQ.weightedQuality0To10).replace('.', '/')
          )} از ۱۰ در ${toPersianDigits(bestQ.validQualityRatingsCount)} ارزیابی) بالاتر از فصل‌های دیگر با حداقل دو روز ارزیابی است.`,
        },
      });
    }

    if (
      worstQ &&
      ratedChapters.every(c => c === worstQ || c.weightedQuality0To10 !== worstQ.weightedQuality0To10) &&
      worstQ.id !== bestQ?.id &&
      (worstQ.weightedQuality0To10 ?? 10) <= 6.5 &&
      !candidates.some((c) => c.item.chapterId === worstQ.id && c.item.tone === 'warning')
    ) {
      candidates.push({
        priority: 75,
        item: {
          id: `lowest-quality-${worstQ.id}`,
          tone: 'tip',
          chapterId: worstQ.id,
          text: `مرور کوتاه «${worstQ.title}» (کیفیت ${toPersianDigits(
            String(worstQ.weightedQuality0To10).replace('.', '/')
          )} از ۱۰) می‌تواند تعادل یادگیری این کتاب را بهتر کند.`,
        },
      });
    }
  }

  // 4. Stale / neglected chapter (long time since last study)
  const staleChapter = studiedChapters
    .filter((c) => c.daysSinceLastStudy !== null && c.daysSinceLastStudy >= cfg.staleDaysThreshold)
    .sort((a, b) => (b.daysSinceLastStudy ?? 0) - (a.daysSinceLastStudy ?? 0))[0];

  if (staleChapter) {
    candidates.push({
      priority: 90,
      item: {
        id: `stale-${staleChapter.id}`,
        tone: 'warning',
        chapterId: staleChapter.id,
        text: `${toPersianDigits(staleChapter.daysSinceLastStudy)} روز از آخرین مطالعه در این بازه برای «${staleChapter.title}» گذشته است؛ یک مرور کوتاه از فراموشی جلوگیری می‌کند.`,
      },
    });
  }

  // 5. Neglected unstudied chapters when other chapters are active
  const unstudiedDefined = analytics.chapters.filter(
    (c) => c.kind === 'unit' && c.sessionsCount === 0
  );
  if (unstudiedDefined.length > 0 && studiedChapters.length >= 1) {
    const sampleNames = unstudiedDefined
      .slice(0, 2)
      .map((u) => `«${u.title}»`)
      .join(' و ');
    candidates.push({
      priority: 65,
      item: {
        id: 'neglected-unstudied',
        tone: 'tip',
        chapterId: unstudiedDefined[0].id,
        text:
          unstudiedDefined.length === 1
            ? `در این بازه هنوز فعالیتی برای ${sampleNames} ثبت نشده است.`
            : `${toPersianDigits(unstudiedDefined.length)} فصل از جمله ${sampleNames} در این بازه هنوز مطالعه نشده‌اند.`,
      },
    });
  }

  // 6. Top exercises/tests chapter
  const topTests = [...studiedChapters]
    .filter((c) => c.totalExercisesCount > 0)
    .sort((a, b) => b.totalExercisesCount - a.totalExercisesCount)[0];
  if (topTests && topTests.id !== topStudy?.id) {
    candidates.push({
      priority: 60,
      item: {
        id: `top-exercises-${topTests.id}`,
        tone: 'positive',
        chapterId: topTests.id,
        text: `بیشترین تست و تمرین این درس در «${topTests.title}» (${toPersianDigits(
          topTests.totalExercisesCount
        )} مورد) ثبت شده است.`,
      },
    });
  }

  // 7. Period-over-period improvement trend
  const improvedChapter = studiedChapters
    .filter((c) => c.previousPeriodMinutes >= 20 && c.actualMinutes >= c.previousPeriodMinutes * 1.35)
    .sort((a, b) => b.actualMinutes - a.previousPeriodMinutes - (a.actualMinutes - b.previousPeriodMinutes))[0];
  if (improvedChapter) {
    candidates.push({
      priority: 72,
      item: {
        id: `trend-up-${improvedChapter.id}`,
        tone: 'positive',
        chapterId: improvedChapter.id,
        text: `روند مطالعه در «${improvedChapter.title}» نسبت به دوره قبل رشد چشمگیری داشته است.`,
      },
    });
  }

  // Sort by priority, keep unique messages, cap at maxInsights (3)
  candidates.sort((a, b) => b.priority - a.priority);
  const finalInsights = candidates.slice(0, cfg.maxInsights).map((c) => c.item);

  if (finalInsights.length === 0) {
    return {
      hasEnoughData: false,
      emptyMessage: 'داده کافی برای تحلیل وجود ندارد',
      insights: [],
    };
  }

  return {
    hasEnoughData: true,
    emptyMessage: '',
    insights: finalInsights,
  };
}

/**
 * Formats minutes cleanly into Persian hours & minutes (e.g. "۴ ساعت و ۲۸ دقیقه", "۴۵ دقیقه", "۰ دقیقه").
 */
export function formatStudyDurationFa(totalMinutes: number): string {
  const mins = Math.max(0, Math.round(Number(totalMinutes) || 0));
  if (mins === 0) return '۰ دقیقه';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${toPersianDigits(m)} دقیقه`;
  if (m === 0) return `${toPersianDigits(h)} ساعت`;
  return `${toPersianDigits(h)} ساعت و ${toPersianDigits(m)} دقیقه`;
}

/**
 * Helper to sort chapters according to user's selected sort mode & active metric.
 */
export function sortChaptersForDisplay(
  chapters: ChapterAnalyticsItem[],
  metric: ChapterMetricKey,
  sortMode: ChapterSortMode
): ChapterAnalyticsItem[] {
  const list = [...chapters];
  if (sortMode === 'book_order') {
    return list.sort((a, b) => a.sortOrder - b.sortOrder);
  }

  const getMetricScore = (c: ChapterAnalyticsItem): number => {
    switch (metric) {
      case 'study_minutes':
        return c.actualMinutes;
      case 'tests_and_exercises':
        return c.totalExercisesCount;
      case 'tests_count':
        return c.testsCount;
      case 'exercises_count':
        return c.practiceExercisesCount;
      case 'learning_quality':
        return c.weightedQuality0To10 ?? -1;
      case 'sessions_count':
        return c.sessionsCount;
      case 'study_days':
        return c.studyDaysCount;
      case 'review_count':
        return c.reviewCount;
      case 'chapter_progress_pct':
        return c.chapterProgressPct ?? -1;
      case 'last_study':
        return c.lastStudyDate ? Date.parse(c.lastStudyDate) : -1;
    }
  };

  return list.sort((a, b) => {
    const va = getMetricScore(a);
    const vb = getMetricScore(b);
    if (va === vb) return a.sortOrder - b.sortOrder;
    return sortMode === 'desc' ? vb - va : va - vb;
  });
}
