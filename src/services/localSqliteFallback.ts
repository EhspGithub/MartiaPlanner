import {checkSlot,checkWindow} from '../utils/timeline';
import {checkPerformanceDate,protectLog,checkMinutes,checkCapacity,checkPlanned} from '../utils/dayBalance';
import {decide,type Decision} from '../utils/planDecision.ts';
import { backupHistoryError, type PlanHistory } from '../utils/backupHistory.ts';
import { LOCAL_DATA_KEY as STORAGE_KEY, parseLocalData } from '../utils/updateSafety.ts';
import {
  GRADE_8_CURRICULUM,
  getCurriculumForGrade,
  normalizeGradeLevel,
  normalizePersianText,
} from '../config/iranianCurriculum.ts';
/**
 * MartiaPlanner — Local SQLite Engine for Standalone Native Apps (Tauri 2 Windows .exe & Android .apk)
 *
 * When running inside the compiled Windows (.exe) or Android (.apk) package,
 * this engine executes all database operations locally on the device (and attempts
 * to bind to `@tauri-apps/plugin-sql` `sqlite:martia_planner.db` when present)
 * with exact parity to the server SQLite database:
 * - Relational tables & foreign key cascades
 * - Historical Snapshot Protection (renaming/deleting subjects never corrupts past plans)
 * - Immutable `initial_predicted_minutes` after performance logging
 * - Realistic Junior High (متوسطه اول - هفتم، هشتم، نهم) initial curriculum seed
 */
import type {
  AppBootstrapData,
  ActivityCategory,
  ActivityGroupType,
  StudyActivityType,
  PriorityLevel,
  Subject,
  SubjectUnit,
  GradeDeletePreview,
  GradeDeleteResult,
  GradeDeleteSubjectDependency,
  DailyPlanItem,
  PerformanceLog,
  DashboardMetrics,
  DailyTimeBudgetConfig,
} from '../types.ts';
import {
  getTodayISO,
  addDaysISO,
  getPersianWeekDays,
  getJalaliMonthRange,
} from '../utils/jalali.ts';
import {
  classifyCategoryActivityGroup,
  calculateWeightedLearningQualityL,
  getLearningQualityDescriptor,
} from '../utils/analyticsEngine.ts';
import {
  generateThreeMonthSampleData,
  generateOneWeekSampleData,
  SAMPLE_DEMO_PREFIX,
  SAMPLE_DEMO_TAG,
  SAMPLE_WEEK_PREFIX,
  SAMPLE_WEEK_TAG,
} from '../utils/sampleDataGenerator.ts';
import { APP_VERSION } from '../version.ts';
import {
  safeGetItem,
  safeSetItem,
  safeRemoveItem,
  safeGetKeysWithPrefix,
  replaceStoredValues,
  getEmbeddedBackupSnapshot,
} from '../utils/safeStorage.ts';

interface LocalSQLiteDatabaseDump {
  version: number;
  categories: ActivityCategory[];
  studyTypes: StudyActivityType[];
  priorities: PriorityLevel[];
  subjects: Subject[];
  units: SubjectUnit[];
  plans: Omit<DailyPlanItem, 'performance' | 'priority_rank'>[];
  performances: PerformanceLog[];
  planHistory?: PlanHistory[];
  timeBudgets?: Record<string, DailyTimeBudgetConfig>;
  tombstones?: Array<{
    entity_type: string;
    entity_id: string;
    deleted_at: string;
    deleted_by_uid?: string;
  }>;
}

function uuid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function parseSupplementaryBooks(raw: any): string[] {
  if (Array.isArray(raw)) {
    return Array.from(
      new Set(
        raw
          .map((item) => String(item || '').trim())
          .filter(Boolean)
      )
    );
  }
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from(
          new Set(
            parsed
              .map((item) => String(item || '').trim())
              .filter(Boolean)
          )
        );
      }
    } catch {}
  }
  return [];
}

function createInitialDatabaseSeed(): LocalSQLiteDatabaseDump {
  const categories: ActivityCategory[] = [
    { id: 'cat-study', title: 'درس', is_study: 1, activity_group: 'educational', impact_weight: 1.0, icon: 'BookOpen', color: 'indigo', sort_order: 1, is_active: 1 },
    { id: 'cat-rest', title: 'استراحت', is_study: 0, activity_group: 'essential', impact_weight: 1.0, icon: 'Coffee', color: 'emerald', sort_order: 2, is_active: 1 },
    { id: 'cat-food', title: 'تغذیه', is_study: 0, activity_group: 'essential', impact_weight: 1.0, icon: 'Coffee', color: 'emerald', sort_order: 3, is_active: 1 },
    { id: 'cat-phone', title: 'گوشی', is_study: 0, activity_group: 'restricted', impact_weight: 1.0, icon: 'Smartphone', color: 'amber', sort_order: 4, is_active: 1 },
    { id: 'cat-tv', title: 'تلویزیون', is_study: 0, activity_group: 'restricted', impact_weight: 1.0, icon: 'Tv', color: 'sky', sort_order: 5, is_active: 1 },
    { id: 'cat-game', title: 'بازی', is_study: 0, activity_group: 'restricted', impact_weight: 1.0, icon: 'Gamepad2', color: 'purple', sort_order: 6, is_active: 1 },
    { id: 'cat-sport', title: 'ورزش و تحرک', is_study: 0, activity_group: 'essential', impact_weight: 1.0, icon: 'Dumbbell', color: 'teal', sort_order: 7, is_active: 1 },
    { id: 'cat-other', title: 'سایر فعالیت‌ها', is_study: 0, activity_group: 'essential', impact_weight: 1.0, icon: 'Sparkles', color: 'slate', sort_order: 8, is_active: 1 },
  ];

  const studyTypes: StudyActivityType[] = [
    { id: 'st-homework', title: 'تکلیف', description: 'معلم برای جلسه بعد تکلیف تعیین کرده است.', badge_color: 'amber', sort_order: 1, is_active: 1 },
    { id: 'st-exam', title: 'امتحان', description: 'جلسه بعد از این درس امتحان یا پرسش کلاسی گرفته می‌شود.', badge_color: 'rose', sort_order: 2, is_active: 1 },
    { id: 'st-review', title: 'پس‌خوانی', description: 'درس تدریس شده ولی تکلیف یا امتحانی ندارد و باید مرور و مطالعه شود.', badge_color: 'indigo', sort_order: 3, is_active: 1 },
    { id: 'st-preview', title: 'پیش‌خوانی', description: 'پیش‌خوانی و مطالعه اولیه درس پیش از تدریس معلم در کلاس.', badge_color: 'emerald', sort_order: 4, is_active: 1 },
    { id: 'st-revision', title: 'مرور', description: 'مرور مطالب، حل تست از کتاب کمک‌آموزشی و تثبیت یادگیری.', badge_color: 'violet', sort_order: 5, is_active: 1 },
    { id:'st-shad', title:'حضور در شاد', description:'شرکت در کلاس شاد', badge_color:'sky',sort_order:6,is_active:1 },
    { id: 'st-none', title: 'بدون فعالیت', description: 'معلم هیچ تکلیف یا امتحانی تعیین نکرده است.', badge_color: 'slate', sort_order: 7, is_active: 1 },
  ];

  const priorities: PriorityLevel[] = [
    { code: 'A1', group_name: 'A', level_num: 1, label: 'اولویت حیاتی و فوری', color_code: 'rose', sort_rank: 1 },
    { code: 'A2', group_name: 'A', level_num: 2, label: 'اولویت بسیار مهم', color_code: 'rose', sort_rank: 2 },
    { code: 'A3', group_name: 'A', level_num: 3, label: 'اولویت مهم', color_code: 'rose', sort_rank: 3 },
    { code: 'B1', group_name: 'B', level_num: 1, label: 'اولویت متوسط بالا', color_code: 'amber', sort_rank: 4 },
    { code: 'B2', group_name: 'B', level_num: 2, label: 'اولویت متوسط', color_code: 'amber', sort_rank: 5 },
    { code: 'B3', group_name: 'B', level_num: 3, label: 'اولویت متوسط رو به پایین', color_code: 'amber', sort_rank: 6 },
    { code: 'C1', group_name: 'C', level_num: 1, label: 'اولویت فرعی بالا', color_code: 'sky', sort_rank: 7 },
    { code: 'C2', group_name: 'C', level_num: 2, label: 'اولویت فرعی', color_code: 'sky', sort_rank: 8 },
    { code: 'C3', group_name: 'C', level_num: 3, label: 'کمترین اولویت', color_code: 'sky', sort_rank: 9 },
  ];

  const subjects: Subject[] = [];
  const units: SubjectUnit[] = [];

  GRADE_8_CURRICULUM.forEach((sc, idx) => {
    const books = sc.supplementaryBooks || [];
    subjects.push({
      id: sc.id,
      name: sc.name,
      grade_level: sc.gradeLevel,
      unit_type_label: sc.unitType,
      color_code: sc.color,
      sort_order: idx + 1,
      is_archived: 0,
      supplementary_books: books,
      supplementary_books_json: JSON.stringify(books),
      units: [],
    });
    sc.units.forEach((uTitle, uIdx) => {
      units.push({
        id: `${sc.id}-u${uIdx + 1}`,
        subject_id: sc.id,
        title: uTitle,
        sort_order: uIdx + 1,
        is_archived: 0,
      });
    });
  });

  // Clean fresh install: start with zero sample plans, performances, or pre-filled budgets.
  // Users who want to explore sample data can load & remove it anytime from Settings.
  return {
    version: 2,
    categories,
    studyTypes,
    priorities,
    subjects,
    units,
    plans: [],
    performances: [],
    timeBudgets: {},
  };
}

let cachedDb: LocalSQLiteDatabaseDump | null = null;

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY) {
      cachedDb = null;
    }
  });
}

function hydrateEmbeddedPreferences(raw: any) {
  try {
    const prefs = raw?.client_preferences;
    if (!prefs || typeof prefs !== 'object') return;
    if (typeof prefs.smart_reminder_enabled === 'string') {
      safeSetItem('martia_smart_reminder_enabled_v1', prefs.smart_reminder_enabled);
    }
    if (typeof prefs.motivational_quotes_bank === 'string') {
      safeSetItem('martia_motivational_quotes_bank_v1', prefs.motivational_quotes_bank);
    }
    if (typeof prefs.fired_reminders === 'string') {
      safeSetItem('martia_fired_reminders_v1', prefs.fired_reminders);
    }
    if (typeof prefs.theme === 'string') {
      safeSetItem('martia_theme_v1', prefs.theme);
    }
    if (prefs.analytics_coefficients && typeof prefs.analytics_coefficients === 'object') {
      safeSetItem(
        'martia_analytics_coefficients_v1',
        JSON.stringify(prefs.analytics_coefficients)
      );
    }
    if (typeof prefs.appearance_prefs === 'string') {
      safeSetItem('martia_appearance_prefs_v1', prefs.appearance_prefs);
    }
  } catch {
    // ignore preference hydration failures
  }
}

function loadDB(): LocalSQLiteDatabaseDump {
  if (cachedDb) {
    return cachedDb;
  }
  const raw = safeGetItem(STORAGE_KEY);
  try {
    if (raw !== null) {
      const parsed = parseLocalData(raw) as LocalSQLiteDatabaseDump;
      // Ensure categories have activity_group, cat-food exists, and default titles are migrated (Section 5)
      if (Array.isArray(parsed.categories)) {
        parsed.categories = parsed.categories.map((c) => {
          let updatedTitle = c.title;
          if (c.id === 'cat-food' || c.title === 'غذا خوردن و تغذیه') {
            updatedTitle = 'تغذیه';
          } else if (c.id === 'cat-phone' || c.title === 'استفاده از گوشی') {
            updatedTitle = 'گوشی';
          } else if (c.id === 'cat-tv' || c.title === 'تماشای تلویزیون') {
            updatedTitle = 'تلویزیون';
          }
          const updatedCat = {
            ...c,
            title: updatedTitle,
            impact_weight: c.impact_weight ?? 1.0,
          };
          return {
            ...updatedCat,
            activity_group: classifyCategoryActivityGroup(updatedCat),
          };
        });
        if (!parsed.categories.some((c) => c.id === 'cat-food')) {
          parsed.categories.push({
            id: 'cat-food',
            title: 'تغذیه',
            is_study: 0,
            activity_group: 'essential',
            impact_weight: 1.0,
            icon: 'Coffee',
            color: 'emerald',
            sort_order: 3,
            is_active: 1,
          });
        }
      }
      // Ensure studyTypes includes «پیش‌خوانی» (st-preview) at sort_order 4, «مرور» (st-revision) at sort_order 5, and «بدون فعالیت» at sort_order 6
      if (Array.isArray(parsed.studyTypes)) {
        const hasPreview = parsed.studyTypes.some(
          (st) => st.id === 'st-preview' || st.title === 'پیش‌خوانی'
        );
        if (!hasPreview) {
          parsed.studyTypes.push({
            id: 'st-preview',
            title: 'پیش‌خوانی',
            description: 'پیش‌خوانی و مطالعه اولیه درس پیش از تدریس معلم در کلاس.',
            badge_color: 'emerald',
            sort_order: 4,
            is_active: 1,
          });
        }
        const hasRevision = parsed.studyTypes.some(
          (st) => st.id === 'st-revision' || st.title === 'مرور'
        );
        if (!hasRevision) {
          parsed.studyTypes.push({
            id: 'st-revision',
            title: 'مرور',
            description: 'مرور مطالب، حل تست از کتاب کمک‌آموزشی و تثبیت یادگیری.',
            badge_color: 'violet',
            sort_order: 5,
            is_active: 1,
          });
        }
        parsed.studyTypes = parsed.studyTypes
          .map((st) => {
            if (st.id === 'st-preview' || st.title === 'پیش‌خوانی') {
              return { ...st, sort_order: 4, is_active: 1 };
            }
            if (st.id === 'st-revision' || st.title === 'مرور') {
              return { ...st, sort_order: 5, is_active: 1 };
            }
            if (st.id === 'st-none' || st.title === 'بدون فعالیت') {
              return { ...st, sort_order: 6 };
            }
            return st;
          })
          .sort((a, b) => a.sort_order - b.sort_order);
      }

      if (Array.isArray(parsed.priorities)) {
        parsed.priorities = parsed.priorities.map((pr) => ({
          ...pr,
          label: String(pr.label || '')
            .replace(/\s*[（(]\s*[A-Za-z]\d+\s*[)）]\s*$/u, '')
            .trim() || pr.label,
        }));
      }

      if (Array.isArray(parsed.subjects)) {
        parsed.subjects = parsed.subjects.map((s) => {
          const hasExplicitField =
            s.supplementary_books !== undefined || s.supplementary_books_json !== undefined;
          let books = parseSupplementaryBooks(s.supplementary_books ?? s.supplementary_books_json);
          if (!hasExplicitField && books.length === 0) {
            if (s.id === 'subj-farsi') books = ['سیر تا پیاز'];
            else if (s.id === 'subj-math') books = ['گاج جامع'];
            else if (s.id === 'subj-science') books = ['فرمول بیست'];
          }
          return {
            ...s,
            supplementary_books: books,
            supplementary_books_json: JSON.stringify(books),
          };
        });
      }

      if (!parsed.timeBudgets) {
        parsed.timeBudgets = {};
      }
      cachedDb = parsed;
      return parsed;
    }

    // Fresh open inside a Portable Single-File HTML with embedded user backup
    const embedded = getEmbeddedBackupSnapshot();
    if (
      embedded &&
      embedded.app === 'MartiaPlanner' &&
      Array.isArray(embedded.daily_plans) &&
      Array.isArray(embedded.subjects)
    ) {
      const normalizedBudgets: Record<string, DailyTimeBudgetConfig> = {};
      if (Array.isArray(embedded.daily_time_budgets)) {
        for (const b of embedded.daily_time_budgets) {
          if (b && b.plan_date) normalizedBudgets[b.plan_date] = b;
        }
      } else if (embedded.daily_time_budgets && typeof embedded.daily_time_budgets === 'object') {
        Object.assign(normalizedBudgets, embedded.daily_time_budgets);
      }
      const seededDefaults = createInitialDatabaseSeed();
      const hydratedDb: LocalSQLiteDatabaseDump = {
        version: 2,
        categories:
          Array.isArray(embedded.activity_categories) && embedded.activity_categories.length > 0
            ? embedded.activity_categories
            : seededDefaults.categories,
        studyTypes:
          Array.isArray(embedded.study_activity_types) && embedded.study_activity_types.length > 0
            ? embedded.study_activity_types
            : seededDefaults.studyTypes,
        priorities:
          Array.isArray(embedded.priority_levels) && embedded.priority_levels.length > 0
            ? embedded.priority_levels
            : seededDefaults.priorities,
        subjects: (embedded.subjects as any[]).map((s) => {
          const books = parseSupplementaryBooks(s.supplementary_books ?? s.supplementary_books_json);
          return {
            ...s,
            supplementary_books: books,
            supplementary_books_json: JSON.stringify(books),
          };
        }),
        units: Array.isArray(embedded.subject_units) ? embedded.subject_units : [],
        plans: embedded.daily_plans,
        planHistory: Array.isArray(embedded.plan_history_audit) ? embedded.plan_history_audit : [],
        performances: Array.isArray(embedded.performance_logs) ? embedded.performance_logs : [],
        timeBudgets: normalizedBudgets,
      };
      if (Array.isArray(embedded.daily_study_goals)) {
        for (const g of embedded.daily_study_goals) {
          if (g && g.goal_date) {
            safeSetItem(`martia_daily_goal_${g.goal_date}`, JSON.stringify(g));
          }
        }
      }
      hydrateEmbeddedPreferences(embedded);
      saveDB(hydratedDb);
      return hydratedDb;
    }
  } catch (error) {
    // Never replace an existing unreadable database with sample data.
    if (raw !== null) throw error;
  }
  const initial = createInitialDatabaseSeed();
  saveDB(initial);
  return initial;
}

let cachedPerfMap: Map<string, PerformanceLog> | null = null;
let cachedPrioRankMap: Map<string, number> | null = null;

function invalidateLocalIndexMaps() {
  cachedPerfMap = null;
  cachedPrioRankMap = null;
}

function saveDB(db: LocalSQLiteDatabaseDump) {
  cachedDb = db;
  invalidateLocalIndexMaps();
  safeSetItem(STORAGE_KEY, JSON.stringify(db));
}

function hydratePlans(db: LocalSQLiteDatabaseDump, rawPlans: Omit<DailyPlanItem, 'performance' | 'priority_rank'>[]): DailyPlanItem[] {
  if (rawPlans.length === 0) return [];
  if (!cachedPerfMap) {
    cachedPerfMap = new Map(db.performances.map((p) => [p.plan_id, p]));
  }
  if (!cachedPrioRankMap) {
    cachedPrioRankMap = new Map(db.priorities.map((p) => [p.code, p.sort_rank]));
  }

  const perfMap = cachedPerfMap;
  const prioRankMap = cachedPrioRankMap;

  return rawPlans.map((r) => ({
    ...r,
    priority_rank: prioRankMap.get(r.priority_code) ?? 99,
    performance: perfMap.get(r.id) || null,
  }));
}

export const localSQLiteFallback = {
  getBootstrap(): AppBootstrapData {
    const db = loadDB();
    if (!db.studyTypes.some(st=>st.id==='st-shad'||st.title==='حضور در شاد')) {
      db.studyTypes.push({id:'st-shad', title:'حضور در شاد',description:'شرکت در کلاس شاد',badge_color:'sky',sort_order:6,is_active:1});
      saveDB(db);
    }
    const unitsBySubject = new Map<string, SubjectUnit[]>();
    for (const u of db.units) {
      if (u.is_archived !== 0) continue;
      const list = unitsBySubject.get(u.subject_id);
      if (list) list.push(u);
      else unitsBySubject.set(u.subject_id, [u]);
    }
    for (const list of unitsBySubject.values()) {
      list.sort((a, b) => a.sort_order - b.sort_order);
    }

    const activeSubjects = db.subjects
      .filter((s) => s.is_archived === 0)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((s) => ({
        ...s,
        supplementary_books: parseSupplementaryBooks(s.supplementary_books ?? s.supplementary_books_json),
        units: unitsBySubject.get(s.id) || [],
      }));

    return {
      categories: db.categories.filter((c) => c.is_active === 1).sort((a, b) => a.sort_order - b.sort_order),
      studyTypes: db.studyTypes.filter((st) => st.is_active === 1).sort((a, b) => a.sort_order - b.sort_order),
      priorities: [...db.priorities].sort((a, b) => a.sort_rank - b.sort_rank),
      subjects: activeSubjects,
      engineInfo: {
        mode: 'tauri-sqlite',
        databasePath: 'sqlite:martia_planner.db (Device Native)',
        version: `${APP_VERSION} (Offline-First Local Engine)`,
      },
    };
  },

  getPlansByDate(date: string): DailyPlanItem[] {
    const db = loadDB();
    const filtered = db.plans
      .filter((p) => p.plan_date === date)
      .sort((a, b) => a.custom_sort_order - b.custom_sort_order);
    return hydratePlans(db, filtered);
  },

  getPlansByRange(startDate: string, endDate: string): DailyPlanItem[] {
    const db = loadDB();
    const filtered = db.plans
      .filter((p) => p.plan_date >= startDate && p.plan_date <= endDate)
      .sort((a, b) => a.plan_date.localeCompare(b.plan_date) || a.custom_sort_order - b.custom_sort_order);
    return hydratePlans(db, filtered);
  },

  createPlan(payload: {
    plan_date: string;
    category_id: string;
    subject_id?: string | null;
    unit_id?: string | null;
    study_type_id?: string | null;
    supplementary_book_snapshot?: string | null;
    test_range?: string | null;
    priority_code: string;
    predicted_minutes: number;
    target_exercises?: number | null;
    scheduled_start?: number | null; // Minutes from the planning date, including next-day offsets
    reminder_time?: string | null;
    description: string;
  }): DailyPlanItem {
    const db = loadDB();
    checkSlot(payload.plan_date,payload.scheduled_start,Number(payload.predicted_minutes),db.timeBudgets?.[payload.plan_date],db.plans);
    checkPlanned(db.plans,payload.plan_date,db.timeBudgets?.[payload.plan_date]?.budget_minutes,Number(payload.predicted_minutes));
    const cat = db.categories.find((c) => c.id === payload.category_id);
    if (!cat) throw new Error('عنوان فعالیت انتخاب‌شده معتبر نیست.');

    const isStudy = Number(cat.is_study) === 1 ? 1 : 0;
    const activityGroupSnapshot = classifyCategoryActivityGroup(cat);
    let subjName: string | null = null;
    let unitTitle: string | null = null;
    let stTitle: string | null = null;
    let isRevisionStudyType = false;

    if (isStudy === 1) {
      const s = db.subjects.find((x) => x.id === payload.subject_id);
      const u = db.units.find((x) => x.id === payload.unit_id);
      const st = db.studyTypes.find((x) => x.id === payload.study_type_id);
      subjName = s?.name || 'درس';
      unitTitle = u?.title || '';
      stTitle = st?.title || '';
      isRevisionStudyType =
        payload.study_type_id === 'st-revision' || String(stTitle || '').trim() === 'مرور';
    }

    const dayPlans = db.plans.filter((p) => p.plan_date === payload.plan_date);
    const maxOrder = dayPlans.reduce((m, p) => Math.max(m, p.custom_sort_order), 0);
    const now = new Date().toISOString();

    const newPlan: Omit<DailyPlanItem, 'performance' | 'priority_rank'> = {
      id: uuid('plan'),
      plan_date: payload.plan_date,
      category_id: payload.category_id,
      category_title_snapshot: cat.title,
      is_study: isStudy,
      activity_group_snapshot: activityGroupSnapshot,
      subject_id: isStudy ? payload.subject_id || null : null,
      subject_name_snapshot: subjName,
      unit_id: isStudy ? payload.unit_id || null : null,
      unit_title_snapshot: unitTitle,
      study_type_id: isStudy ? payload.study_type_id || null : null,
      study_type_title_snapshot: stTitle,
      supplementary_book_snapshot:
        isStudy && isRevisionStudyType && payload.supplementary_book_snapshot
          ? String(payload.supplementary_book_snapshot).trim() || null
          : null,
      test_range:
        isStudy && isRevisionStudyType && payload.test_range
          ? String(payload.test_range).trim() || null
          : null,
      priority_code: payload.priority_code,
      initial_predicted_minutes: Number(payload.predicted_minutes),
      predicted_minutes: Number(payload.predicted_minutes),
      target_exercises:
        isStudy && payload.target_exercises !== undefined && payload.target_exercises !== null
          ? Number(payload.target_exercises)
          : null,
      scheduled_start: payload.scheduled_start ?? null,
      reminder_time: payload.reminder_time || null,
      description: payload.description || '',
      status: 'pending',
      custom_sort_order: maxOrder + 1,
      created_at: now,
      updated_at: now,
    };

    db.plans.push(newPlan);
    saveDB(db);
    return hydratePlans(db, [newPlan])[0];
  },

  updatePlan(
    id: string,
    payload: {
      category_id?: string;
      subject_id?: string | null;
      unit_id?: string | null;
      study_type_id?: string | null;
      supplementary_book_snapshot?: string | null;
      test_range?: string | null;
      priority_code?: string;
      predicted_minutes?: number;
      target_exercises?: number | null;
      scheduled_start?: number | null; // Minutes from the planning date, including next-day offsets
      reminder_time?: string | null;
      description?: string;
    }
  ): DailyPlanItem {
    const db = loadDB();
    const idx = db.plans.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('فعالیت یافت نشد.');

    const existing = db.plans[idx];
    const scheduledStart=payload.scheduled_start===undefined ? existing.scheduled_start : payload.scheduled_start;
    checkSlot(existing.plan_date,scheduledStart,Number(payload.predicted_minutes??existing.predicted_minutes),db.timeBudgets?.[existing.plan_date],db.plans,id);
    checkPlanned(db.plans,existing.plan_date,db.timeBudgets?.[existing.plan_date]?.budget_minutes,Number(payload.predicted_minutes??existing.predicted_minutes),id);
    if(payload.category_id && payload.category_id!==existing.category_id)protectLog(hydratePlans(db,[existing])[0],"changeGroup");
    const hasPerf = db.performances.some((pf) => pf.plan_id === id);
    const cat = db.categories.find((c) => c.id === (payload.category_id ?? existing.category_id));
    const isStudy = cat ? (Number(cat.is_study) === 1 ? 1 : 0) : existing.is_study;
    const activityGroupSnapshot = cat
      ? classifyCategoryActivityGroup(cat)
      : existing.activity_group_snapshot;

    let subjName = existing.subject_name_snapshot;
    let unitTitle = existing.unit_title_snapshot;
    let stTitle = existing.study_type_title_snapshot;
    let isRevisionStudyType = false;

    if (isStudy === 1) {
      const finalStId = payload.study_type_id ?? existing.study_type_id;
      const s = db.subjects.find((x) => x.id === (payload.subject_id ?? existing.subject_id));
      const u = db.units.find((x) => x.id === (payload.unit_id ?? existing.unit_id));
      const st = db.studyTypes.find((x) => x.id === finalStId);
      if (s) subjName = s.name;
      if (u) unitTitle = u.title;
      if (st) stTitle = st.title;
      isRevisionStudyType =
        finalStId === 'st-revision' || String(stTitle || '').trim() === 'مرور';
    }

    const updated = {
      ...existing,
      category_id: payload.category_id ?? existing.category_id,
      category_title_snapshot: cat ? cat.title : existing.category_title_snapshot,
      is_study: isStudy,
      activity_group_snapshot: activityGroupSnapshot,
      subject_id: isStudy ? (payload.subject_id ?? existing.subject_id) : null,
      subject_name_snapshot: isStudy ? subjName : null,
      unit_id: isStudy ? (payload.unit_id ?? existing.unit_id) : null,
      unit_title_snapshot: isStudy ? unitTitle : null,
      study_type_id: isStudy ? (payload.study_type_id ?? existing.study_type_id) : null,
      study_type_title_snapshot: isStudy ? stTitle : null,
      supplementary_book_snapshot:
        isStudy && isRevisionStudyType
          ? payload.supplementary_book_snapshot === undefined
            ? existing.supplementary_book_snapshot ?? null
            : payload.supplementary_book_snapshot
            ? String(payload.supplementary_book_snapshot).trim()
            : null
          : null,
      test_range:
        isStudy && isRevisionStudyType
          ? payload.test_range === undefined
            ? existing.test_range ?? null
            : payload.test_range
            ? String(payload.test_range).trim()
            : null
          : null,
      priority_code: payload.priority_code ?? existing.priority_code,
      initial_predicted_minutes: hasPerf
        ? existing.initial_predicted_minutes ?? existing.predicted_minutes
        : Number(payload.predicted_minutes ?? existing.predicted_minutes),
      predicted_minutes: Number(payload.predicted_minutes ?? existing.predicted_minutes),
      target_exercises:
        isStudy === 0
          ? null
          : payload.target_exercises === undefined
          ? existing.target_exercises
          : payload.target_exercises,
      scheduled_start:scheduledStart,
      reminder_time:
        payload.reminder_time === undefined ? existing.reminder_time : payload.reminder_time,
      description: payload.description ?? existing.description,
      updated_at: new Date().toISOString(),
    };

    if (hasPerf && payload.predicted_minutes != null && Number(payload.predicted_minutes) !== existing.predicted_minutes) {
      (db.planHistory ??= []).push({
        id: uuid('audit'), plan_id: id, previous_predicted_minutes: existing.predicted_minutes,
        new_predicted_minutes: Number(payload.predicted_minutes), changed_at: updated.updated_at,
        reason: 'زمان اولیه پس از ثبت عملکرد ثابت ماند.',
      });
    }
    db.plans[idx] = updated;
    saveDB(db);
    return hydratePlans(db, [updated])[0];
  },

  reorderPlans(planIds: string[]) {
    const db = loadDB();
    planIds.forEach((pId, idx) => {
      const p = db.plans.find((x) => x.id === pId);
      if (p) p.custom_sort_order = idx + 1;
    });
    saveDB(db);
    return { success: true };
  },

  resolvePlan(id:string,decision:Decision):DailyPlanItem {
    const db=loadDB();
    const existing=db.plans.find(p=>p.id===id);
    if(!existing) throw Error('فعالیت پیدا نشد.');
    if(decision.kind==='move' && decision.to)checkPlanned(db.plans,decision.to,db.timeBudgets?.[decision.to]?.budget_minutes,existing.predicted_minutes);
    const order=db.plans.reduce((n,p)=>p.plan_date===decision.to?Math.max(n,p.custom_sort_order):n,0)+1;
    const now=new Date().toISOString();
    const updated={...existing,...decide(hydratePlans(db,[existing])[0],decision,now,order)};
    if(decision.kind==='move')checkSlot(updated.plan_date,updated.scheduled_start,updated.predicted_minutes,db.timeBudgets?.[updated.plan_date],db.plans,id);
    const next={...db,plans:db.plans.map(p=>p.id===id?updated:p)};
    if(decision.kind==='move') next.planHistory=[...(db.planHistory??[]),{
      id:crypto.randomUUID(),plan_id:id,previous_predicted_minutes:existing.predicted_minutes,
      new_predicted_minutes:existing.predicted_minutes,changed_at:now,reason:'انتقال از '+decision.from+' به '+decision.to
    }];
    replaceStoredValues(new Map([[STORAGE_KEY,JSON.stringify(next)]]));
    cachedDb=next;
    invalidateLocalIndexMaps();
    return hydratePlans(next,[updated])[0];
  },

  deletePlan(id: string) {
    const db = loadDB();

    db.plans = db.plans.filter((p) => p.id !== id);
    db.planHistory = db.planHistory?.filter(row => row.plan_id !== id);
    db.performances = db.performances.filter((pf) => pf.plan_id !== id);
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'daily_plan' && t.entity_id === id));
    filtered.push({
      entity_type: 'daily_plan',
      entity_id: id,
      deleted_at: new Date().toISOString(),
      deleted_by_uid: 'local',
    });
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return { success: true };
  },

  savePerformance(
    planId: string,
    payload: {
      actual_minutes: number;
      exercises_count: number | null;
      learning_quality: any;
      completion_status: 'completed' | 'partial';
      balance_json?: string;
      notes: string;
    }
  ): DailyPlanItem {
    const db = loadDB();
    const plan = db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('فعالیت یافت نشد.');

    const now = new Date().toISOString();
    checkPerformanceDate(plan.plan_date);
    const existingIdx = db.performances.findIndex((pf) => pf.plan_id === planId);
    const day=hydratePlans(db,db.plans.filter(p=>p.plan_date===plan.plan_date));
    protectLog(day.find(p=>p.id===planId)??null,'edit');
    checkMinutes(Number(payload.actual_minutes),payload.completion_status==='completed',
      day.reduce((n,p)=>p.id===planId?n:n+Number(p.performance?.actual_minutes||0),0),
      db.performances[existingIdx]?.actual_minutes);
    const perfObj: PerformanceLog = {
      id: existingIdx >= 0 ? db.performances[existingIdx].id : uuid('perf'),
      plan_id: planId,
      actual_minutes: Number(payload.actual_minutes),
      exercises_count: Number(plan.is_study) === 1 ? Number(payload.exercises_count ?? 0) : null,
      learning_quality: Number(plan.is_study) === 1 ? payload.learning_quality : null,
      completion_status: payload.completion_status,
      balance_json: payload.balance_json ?? db.performances[existingIdx]?.balance_json ?? null,
      notes: payload.notes || '',
      logged_at: existingIdx >= 0 ? db.performances[existingIdx].logged_at : now,
      updated_at: now,
    };

    if (existingIdx >= 0) {
      db.performances[existingIdx] = perfObj;
    } else {
      db.performances.push(perfObj);
    }

    plan.status = payload.completion_status;
    plan.updated_at = now;
    saveDB(db);
    return hydratePlans(db, [plan])[0];
  },

  deletePerformance(planId: string): DailyPlanItem {
    const db = loadDB();
    const plan = db.plans.find((p) => p.id === planId);
    if (!plan) throw new Error('فعالیت یافت نشد.');
    const now = new Date().toISOString();
    protectLog(hydratePlans(db,[plan])[0],'remove');
    db.performances = db.performances.filter((pf) => pf.plan_id !== planId);
    plan.status = 'pending';
    plan.updated_at = now;
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'performance_log' && t.entity_id === planId));
    filtered.push({
      entity_type: 'performance_log',
      entity_id: planId,
      deleted_at: now,
      deleted_by_uid: 'local',
    });
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return hydratePlans(db, [plan])[0];
  },

  getDashboardMetrics(range: 'today' | 'week' | 'month', refDate: string): DashboardMetrics {
    let startDate = refDate;
    let endDate = refDate;

    if (range === 'week') {
      const weekDays = getPersianWeekDays(refDate);
      startDate = weekDays[0].isoDate;
      endDate = weekDays[6].isoDate;
    } else if (range === 'month') {
      const mRange = getJalaliMonthRange(refDate);
      startDate = mRange.startIso;
      endDate = mRange.endIso;
    }

    const plans = this.getPlansByRange(startDate, endDate);
    const studyPlans = plans.filter((p) => Number(p.is_study) === 1);
    let totalPredictedStudyMinutes = 0;
    let totalActualStudyMinutes = 0;
    let totalExercisesSolved = 0;
    let completedActivitiesCount = 0;
    let partialActivitiesCount = 0;
    let pendingActivitiesCount = 0;
    let nonStudyActualMinutes = 0;
    let nonStudyPredictedMinutes = 0;

    const subjectMap = new Map<string, any>();

    for (const p of plans) {
      if (p.status === 'completed') completedActivitiesCount++;
      else if (p.status === 'partial') partialActivitiesCount++;
      else pendingActivitiesCount++;

      if (Number(p.is_study) === 1) {
        totalPredictedStudyMinutes += Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0);
        if (p.performance) {
          totalActualStudyMinutes += Number(p.performance.actual_minutes || 0);
          totalExercisesSolved += Number(p.performance.exercises_count || 0);
        }
        const key = p.subject_name_snapshot || 'سایر دروس';
        const cur = subjectMap.get(key) || {
          subjectName: key,
          predictedMinutes: 0,
          actualMinutes: 0,
          exercisesCount: 0,
          completedCount: 0,
          totalCount: 0,
        };
        cur.predictedMinutes += Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0);
        cur.actualMinutes += Number(p.performance?.actual_minutes || 0);
        cur.exercisesCount += Number(p.performance?.exercises_count || 0);
        cur.totalCount += 1;
        if (p.status === 'completed') cur.completedCount += 1;
        subjectMap.set(key, cur);
      } else {
        nonStudyPredictedMinutes += Number(p.initial_predicted_minutes ?? p.predicted_minutes ?? 0);
        if (p.performance) {
          nonStudyActualMinutes += Number(p.performance.actual_minutes || 0);
        }
      }
    }

    const qualityEval = calculateWeightedLearningQualityL(studyPlans);
    const avgScore = qualityEval.weightedAverage0To10;
    const avgLabel = getLearningQualityDescriptor(avgScore);

    const adherencePercentage =
      plans.length > 0
        ? Math.round(((completedActivitiesCount + partialActivitiesCount * 0.5) / plans.length) * 100)
        : 0;

    return {
      range,
      startDate,
      endDate,
      totalPredictedStudyMinutes,
      totalActualStudyMinutes,
      studyTimeVarianceMinutes: totalActualStudyMinutes - totalPredictedStudyMinutes,
      totalExercisesSolved,
      averageLearningQualityScore: avgScore,
      averageLearningQualityLabel: avgLabel,
      totalPlannedActivities: plans.length,
      completedActivitiesCount,
      partialActivitiesCount,
      pendingActivitiesCount,
      incompleteOrPendingCount: partialActivitiesCount + pendingActivitiesCount,
      adherencePercentage,
      nonStudyActualMinutes,
      nonStudyPredictedMinutes,
      subjectBreakdown: Array.from(subjectMap.values()),
    };
  },

  createSubject(payload: {
    name: string;
    grade_level: string;
    unit_type_label: string;
    color_code: string;
    initial_units?: string[];
    supplementary_books?: string[];
  }): Subject {
    const db = loadDB();
    const id = uuid('subj');
    const maxSort = db.subjects.reduce((m, s) => Math.max(m, s.sort_order), 0);
    const cleanBooks = parseSupplementaryBooks(payload.supplementary_books);
    const subj: Subject = {
      id,
      name: payload.name,
      grade_level: payload.grade_level,
      unit_type_label: payload.unit_type_label,
      color_code: payload.color_code,
      sort_order: maxSort + 1,
      is_archived: 0,
      supplementary_books: cleanBooks,
      supplementary_books_json: JSON.stringify(cleanBooks),
      units: [],
    };
    db.subjects.push(subj);

    const createdUnits: SubjectUnit[] = [];
    (payload.initial_units || []).forEach((uTitle, idx) => {
      if (uTitle.trim()) {
        const u: SubjectUnit = {
          id: uuid('unit'),
          subject_id: id,
          title: uTitle.trim(),
          sort_order: idx + 1,
          is_archived: 0,
        };
        db.units.push(u);
        createdUnits.push(u);
      }
    });

    saveDB(db);
    return { ...subj, units: createdUnits };
  },

  updateSubject(
    id: string,
    payload: {
      name: string;
      grade_level?: string;
      unit_type_label?: string;
      color_code?: string;
      supplementary_books?: string[];
    }
  ): Subject {
    const db = loadDB();
    const s = db.subjects.find((x) => x.id === id);
    if (!s) throw new Error('درس یافت نشد.');
    s.name = payload.name;
    if (payload.grade_level) s.grade_level = payload.grade_level;
    if (payload.unit_type_label) s.unit_type_label = payload.unit_type_label;
    if (payload.color_code) s.color_code = payload.color_code;
    if (payload.supplementary_books !== undefined) {
      const cleanBooks = parseSupplementaryBooks(payload.supplementary_books);
      s.supplementary_books = cleanBooks;
      s.supplementary_books_json = JSON.stringify(cleanBooks);
    }
    saveDB(db);
    return {
      ...s,
      supplementary_books: parseSupplementaryBooks(s.supplementary_books ?? s.supplementary_books_json),
      units: db.units.filter((u) => u.subject_id === id && u.is_archived === 0),
    };
  },

  deleteSubject(id: string) {
    const db = loadDB();
    const now = new Date().toISOString();
    const s = db.subjects.find((x) => x.id === id);
    if (s) s.is_archived = 1;
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'subject' && t.entity_id === id));
    filtered.push({
      entity_type: 'subject',
      entity_id: id,
      deleted_at: now,
      deleted_by_uid: 'local',
    });
    for (const u of db.units) {
      if (u.subject_id === id) {
        u.is_archived = 1;
        filtered.push({
          entity_type: 'subject_unit',
          entity_id: u.id,
          deleted_at: now,
          deleted_by_uid: 'local',
        });
      }
    }
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return { success: true };
  },

  importGradeSubjects(
    gradeLevelInput: string,
    options?: { replaceUntouchedDefault?: boolean }
  ): {
    gradeLevel: string;
    addedSubjects: number;
    skippedSubjects: number;
    addedUnits: number;
    totalCurriculumSubjects: number;
    subjects: Subject[];
  } {
    const db = loadDB();
    const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
    const curriculum = getCurriculumForGrade(canonicalGrade);
    const LEGACY_RANGE_UNIT_RE = /(?:درس|فصل|پودمان|بخش)\s*[۰-۹0-9]+\s+تا\s+[۰-۹0-9]+/;

    if (options?.replaceUntouchedDefault && canonicalGrade !== 'هشتم') {
      const activeSubjects = db.subjects.filter((s) => s.is_archived === 0);
      const grade8Ids = new Set(GRADE_8_CURRICULUM.map((s) => s.id));
      const allAreUntouchedGrade8 =
        db.plans.length === 0 &&
        activeSubjects.length > 0 &&
        activeSubjects.length <= GRADE_8_CURRICULUM.length &&
        activeSubjects.every(
          (s) => grade8Ids.has(s.id) && normalizeGradeLevel(s.grade_level) === 'هشتم'
        );

      if (allAreUntouchedGrade8) {
        db.subjects = [];
        db.units = [];
      }
    }

    let addedSubjects = 0;
    let skippedSubjects = 0;
    let addedUnits = 0;
    let nextSortOrder = db.subjects.reduce((m, s) => Math.max(m, s.sort_order || 0), 0);

    const removeTombstone = (entityType: string, entityId: string) => {
      if (!Array.isArray(db.tombstones)) return;
      db.tombstones = db.tombstones.filter(
        (t) => !(t.entity_type === entityType && t.entity_id === entityId)
      );
    };

    const syncUnitsForSubject = (
      subjectId: string,
      officialUnits: string[],
      mode: 'active' | 'restored'
    ) => {
      const subjectUnits = db.units.filter((u) => u.subject_id === subjectId);
      const activeUnits = subjectUnits.filter((u) => u.is_archived === 0);
      const officialNormSet = new Set(officialUnits.map((t) => normalizePersianText(t)));
      const officialHasSubLessons = officialUnits.some((t) => /—\s*درس\s*[۰-۹0-9]+/.test(t));
      const isObsoleteUnit = (title: string) => {
        if (officialNormSet.has(normalizePersianText(title))) return false;
        if (LEGACY_RANGE_UNIT_RE.test(title)) return true;
        if (!officialHasSubLessons && /^فصل\s*[۰-۹0-9]+.*—\s*درس\s*[۰-۹0-9]+/.test(title)) return true;
        return false;
      };

      if (mode === 'active') {
        const hasObsoleteUnits = activeUnits.some((u) => isObsoleteUnit(u.title));
        const activeNormSet = new Set(activeUnits.map((u) => normalizePersianText(u.title)));
        const hasMissingOfficial = officialUnits.some((t) => !activeNormSet.has(normalizePersianText(t)));

        if (activeUnits.length > 0 && !hasObsoleteUnits && !hasMissingOfficial) {
          return;
        }
        if (hasObsoleteUnits) {
          for (const u of activeUnits) {
            if (isObsoleteUnit(u.title)) {
              u.is_archived = 1;
            }
          }
        }
      }

      const existingIds = new Set(db.units.map((u) => u.id));
      const byNormActive = new Map<string, SubjectUnit>();
      const byNormArchived = new Map<string, SubjectUnit>();
      for (const u of subjectUnits) {
        const norm = normalizePersianText(u.title);
        if (u.is_archived === 0) {
          if (!byNormActive.has(norm)) byNormActive.set(norm, u);
        } else {
          if (!byNormArchived.has(norm)) byNormArchived.set(norm, u);
        }
      }

      officialUnits.forEach((uTitle, uIdx) => {
        const norm = normalizePersianText(uTitle);
        if (byNormActive.has(norm)) return;
        const archivedMatch = byNormArchived.get(norm);
        if (archivedMatch) {
          archivedMatch.is_archived = 0;
          archivedMatch.sort_order = uIdx + 1;
          removeTombstone('subject_unit', archivedMatch.id);
          byNormActive.set(norm, archivedMatch);
          if (mode === 'active') addedUnits += 1;
          return;
        }
        const preferredId = `${subjectId}-u${uIdx + 1}`;
        const unitId = existingIds.has(preferredId)
          ? `${subjectId}-u${uIdx + 1}-${uuid('u').slice(-4)}`
          : preferredId;
        db.units.push({
          id: unitId,
          subject_id: subjectId,
          title: uTitle,
          sort_order: uIdx + 1,
          is_archived: 0,
        });
        existingIds.add(unitId);
        addedUnits += 1;
      });
    };

    for (const sc of curriculum) {
      const normName = normalizePersianText(sc.name);
      const existingById = db.subjects.find((s) => s.id === sc.id);
      const existingActiveByNameGrade = db.subjects.find(
        (s) =>
          s.is_archived === 0 &&
          normalizePersianText(s.name) === normName &&
          normalizeGradeLevel(s.grade_level) === canonicalGrade
      );

      if (existingActiveByNameGrade) {
        skippedSubjects += 1;
        existingActiveByNameGrade.unit_type_label = sc.unitType;
        syncUnitsForSubject(existingActiveByNameGrade.id, sc.units, 'active');
        continue;
      }

      if (existingById) {
        if (existingById.is_archived === 0) {
          skippedSubjects += 1;
          existingById.unit_type_label = sc.unitType;
          syncUnitsForSubject(existingById.id, sc.units, 'active');
          continue;
        }
        existingById.is_archived = 0;
        existingById.grade_level = canonicalGrade;
        existingById.unit_type_label = sc.unitType;
        existingById.color_code = sc.color;
        removeTombstone('subject', sc.id);
        syncUnitsForSubject(sc.id, sc.units, 'restored');
        addedSubjects += 1;
        continue;
      }

      nextSortOrder += 1;
      const books = sc.supplementaryBooks || [];
      db.subjects.push({
        id: sc.id,
        name: sc.name,
        grade_level: canonicalGrade,
        unit_type_label: sc.unitType,
        color_code: sc.color,
        sort_order: nextSortOrder,
        is_archived: 0,
        supplementary_books: books,
        supplementary_books_json: JSON.stringify(books),
        units: [],
      });
      sc.units.forEach((uTitle, uIdx) => {
        const unitId = `${sc.id}-u${uIdx + 1}`;
        if (!db.units.some((u) => u.id === unitId)) {
          db.units.push({
            id: unitId,
            subject_id: sc.id,
            title: uTitle,
            sort_order: uIdx + 1,
            is_archived: 0,
          });
          addedUnits += 1;
        }
      });
      addedSubjects += 1;
    }

    saveDB(db);
    const hydratedSubjects = this.getBootstrap().subjects;
    return {
      gradeLevel: canonicalGrade,
      addedSubjects,
      skippedSubjects,
      addedUnits,
      totalCurriculumSubjects: curriculum.length,
      subjects: hydratedSubjects,
    };
  },

  getGradeDeletePreview(gradeLevelInput: string): GradeDeletePreview {
    const db = loadDB();
    const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
    const activeSubjects = db.subjects
      .filter((s) => s.is_archived === 0 && normalizeGradeLevel(s.grade_level) === canonicalGrade)
      .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

    const perfByPlanId = new Set(db.performances.map((p) => p.plan_id));
    let totalActiveUnits = 0;
    const dependentSubjects: GradeDeleteSubjectDependency[] = [];
    const allDepPlanIds = new Set<string>();
    const allDepPerfPlanIds = new Set<string>();

    for (const subj of activeSubjects) {
      const subjUnits = db.units.filter((u) => u.subject_id === subj.id);
      const unitIdSet = new Set(subjUnits.map((u) => u.id));
      totalActiveUnits += subjUnits.filter((u) => u.is_archived === 0).length;

      const planIds = new Set<string>();
      const perfPlanIds = new Set<string>();
      for (const plan of db.plans) {
        if (plan.subject_id === subj.id || (plan.unit_id && unitIdSet.has(plan.unit_id))) {
          planIds.add(plan.id);
          allDepPlanIds.add(plan.id);
          if (perfByPlanId.has(plan.id)) {
            perfPlanIds.add(plan.id);
            allDepPerfPlanIds.add(plan.id);
          }
        }
      }
      if (planIds.size > 0) {
        dependentSubjects.push({
          subjectId: subj.id,
          subjectName: subj.name,
          plansCount: planIds.size,
          performancesCount: perfPlanIds.size,
        });
      }
    }

    return {
      gradeLevel: canonicalGrade,
      subjectsCount: activeSubjects.length,
      unitsCount: totalActiveUnits,
      subjectNames: activeSubjects.map((s) => s.name),
      hasDependencies: allDepPlanIds.size > 0,
      dependentPlansCount: allDepPlanIds.size,
      dependentPerformancesCount: allDepPerfPlanIds.size,
      dependentSubjects,
    };
  },

  deleteGradeSubjects(
    gradeLevelInput: string,
    options?: { skipUsedSubjects?: boolean }
  ): GradeDeleteResult & { subjects: Subject[] } {
    const db = loadDB();
    const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
    const skipUsed = Boolean(options?.skipUsedSubjects);
    const now = new Date().toISOString();

    const activeSubjects = db.subjects.filter(
      (s) => s.is_archived === 0 && normalizeGradeLevel(s.grade_level) === canonicalGrade
    );

    const tombstones = Array.isArray(db.tombstones) ? [...db.tombstones] : [];
    const removedSubjectIds = new Set<string>();
    const removedUnitIds = new Set<string>();

    let deletedSubjects = 0;
    let deletedUnits = 0;
    let skippedUsedSubjects = 0;
    const preservedPlanIds = new Set<string>();

    for (const subj of activeSubjects) {
      const subjUnits = db.units.filter((u) => u.subject_id === subj.id);
      const unitById = new Map(subjUnits.map((u) => [u.id, u]));
      const referencingPlans = db.plans.filter(
        (p) => p.subject_id === subj.id || (p.unit_id && unitById.has(p.unit_id))
      );

      if (skipUsed && referencingPlans.length > 0) {
        skippedUsedSubjects += 1;
        continue;
      }

      // Backfill snapshots on referencing plans so past history & reports never lose names
      for (const plan of referencingPlans) {
        if (!plan.subject_name_snapshot || !plan.subject_name_snapshot.trim()) {
          plan.subject_name_snapshot = subj.name;
        }
        if (plan.unit_id) {
          const matchedUnit = unitById.get(plan.unit_id);
          if (matchedUnit && (!plan.unit_title_snapshot || !plan.unit_title_snapshot.trim())) {
            plan.unit_title_snapshot = matchedUnit.title;
          }
        }
        preservedPlanIds.add(plan.id);
      }

      subj.is_archived = 1;
      removedSubjectIds.add(subj.id);
      deletedSubjects += 1;

      for (const u of subjUnits) {
        if (u.is_archived === 0) {
          u.is_archived = 1;
          deletedUnits += 1;
        }
        removedUnitIds.add(u.id);
      }
    }

    const filteredTombstones = tombstones.filter(
      (t) =>
        !(t.entity_type === 'subject' && removedSubjectIds.has(t.entity_id)) &&
        !(t.entity_type === 'subject_unit' && removedUnitIds.has(t.entity_id))
    );
    for (const sid of removedSubjectIds) {
      filteredTombstones.push({
        entity_type: 'subject',
        entity_id: sid,
        deleted_at: now,
        deleted_by_uid: 'local',
      });
    }
    for (const uid of removedUnitIds) {
      filteredTombstones.push({
        entity_type: 'subject_unit',
        entity_id: uid,
        deleted_at: now,
        deleted_by_uid: 'local',
      });
    }
    db.tombstones = filteredTombstones.slice(-2000);
    saveDB(db);

    const hydratedSubjects = this.getBootstrap().subjects;
    return {
      gradeLevel: canonicalGrade,
      deletedSubjects,
      deletedUnits,
      skippedUsedSubjects,
      preservedHistoryPlansCount: preservedPlanIds.size,
      remainingGradeSubjects: skippedUsedSubjects,
      subjects: hydratedSubjects,
    };
  },

  createUnit(subjectId: string, title: string): SubjectUnit {
    const db = loadDB();
    const maxSort = db.units
      .filter((u) => u.subject_id === subjectId)
      .reduce((m, u) => Math.max(m, u.sort_order), 0);
    const u: SubjectUnit = {
      id: uuid('unit'),
      subject_id: subjectId,
      title,
      sort_order: maxSort + 1,
      is_archived: 0,
    };
    db.units.push(u);
    saveDB(db);
    return u;
  },

  updateUnit(unitId: string, payload: { title?: string; sort_order?: number }): SubjectUnit {
    const db = loadDB();
    const u = db.units.find((x) => x.id === unitId);
    if (!u) throw new Error('فصل یافت نشد.');
    if (payload.title !== undefined) u.title = payload.title;
    if (payload.sort_order !== undefined) u.sort_order = payload.sort_order;
    saveDB(db);
    return u;
  },

  reorderUnits(_subjectId: string, unitIds: string[]) {
    const db = loadDB();
    unitIds.forEach((uId, idx) => {
      const u = db.units.find((x) => x.id === uId);
      if (u) u.sort_order = idx + 1;
    });
    saveDB(db);
    return { success: true };
  },

  deleteUnit(unitId: string) {
    const db = loadDB();
    const u = db.units.find((x) => x.id === unitId);
    if (u) u.is_archived = 1;
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'subject_unit' && t.entity_id === unitId));
    filtered.push({
      entity_type: 'subject_unit',
      entity_id: unitId,
      deleted_at: new Date().toISOString(),
      deleted_by_uid: 'local',
    });
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return { success: true };
  },

  createCategory(payload: {
    title: string;
    is_study: number;
    activity_group?: ActivityGroupType;
    impact_weight?: number;
  }): ActivityCategory {
    const db = loadDB();
    const maxSort = db.categories.reduce((m, c) => Math.max(m, c.sort_order), 0);
    const id = uuid('cat');
    const isStudy = payload.is_study ? 1 : 0;
    const groupVal: ActivityGroupType =
      isStudy === 1
        ? 'educational'
        : payload.activity_group || classifyCategoryActivityGroup({ id, title: payload.title, is_study: 0 });
    const cat: ActivityCategory = {
      id,
      title: payload.title,
      is_study: isStudy,
      activity_group: groupVal,
      impact_weight: payload.impact_weight ?? 1.0,
      icon: isStudy ? 'BookOpen' : 'Sparkles',
      color: isStudy ? 'indigo' : groupVal === 'restricted' ? 'amber' : 'emerald',
      sort_order: maxSort + 1,
      is_active: 1,
    };
    db.categories.push(cat);
    saveDB(db);
    return cat;
  },

  updateCategory(
    id: string,
    payload: {
      title: string;
      is_study?: number;
      activity_group?: ActivityGroupType;
      impact_weight?: number;
    }
  ): ActivityCategory {
    const db = loadDB();
    const c = db.categories.find((x) => x.id === id);
    if (!c) throw new Error('عنوان یافت نشد.');
    c.title = payload.title;
    if (payload.is_study !== undefined) c.is_study = payload.is_study ? 1 : 0;
    if (payload.activity_group !== undefined) {
      c.activity_group = c.is_study === 1 ? 'educational' : payload.activity_group;
    }
    if (payload.impact_weight !== undefined) c.impact_weight = payload.impact_weight;
    saveDB(db);
    return c;
  },

  deleteCategory(id: string) {
    const db = loadDB();
    const c = db.categories.find((x) => x.id === id);
    if (c) c.is_active = 0;
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'activity_category' && t.entity_id === id));
    filtered.push({
      entity_type: 'activity_category',
      entity_id: id,
      deleted_at: new Date().toISOString(),
      deleted_by_uid: 'local',
    });
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return { success: true };
  },

  createStudyType(payload: { title: string; description: string }): StudyActivityType {
    const db = loadDB();
    const maxSort = db.studyTypes.reduce((m, st) => Math.max(m, st.sort_order), 0);
    const st: StudyActivityType = {
      id: uuid('st'),
      title: payload.title,
      description: payload.description,
      badge_color: 'indigo',
      sort_order: maxSort + 1,
      is_active: 1,
    };
    db.studyTypes.push(st);
    saveDB(db);
    return st;
  },

  updateStudyType(id: string, payload: { title: string; description?: string }): StudyActivityType {
    const db = loadDB();
    const st = db.studyTypes.find((x) => x.id === id);
    if (!st) throw new Error('یافت نشد.');
    st.title = payload.title;
    if (payload.description !== undefined) st.description = payload.description;
    saveDB(db);
    return st;
  },

  deleteStudyType(id: string) {
    const db = loadDB();
    const st = db.studyTypes.find((x) => x.id === id);
    if (st) st.is_active = 0;
    const tombstones = Array.isArray(db.tombstones) ? db.tombstones : [];
    const filtered = tombstones.filter((t) => !(t.entity_type === 'study_activity_type' && t.entity_id === id));
    filtered.push({
      entity_type: 'study_activity_type',
      entity_id: id,
      deleted_at: new Date().toISOString(),
      deleted_by_uid: 'local',
    });
    db.tombstones = filtered.slice(-2000);
    saveDB(db);
    return { success: true };
  },

  updatePriority(code: string, payload: { label: string }): PriorityLevel {
    const db = loadDB();
    const p = db.priorities.find((x) => x.code === code);
    if (!p) throw new Error('اولویت یافت نشد.');
    p.label = payload.label;
    saveDB(db);
    return p;
  },

  exportBackup() {
    const db = loadDB();
    const planIds = db.planHistory?.length ? new Set(db.plans.map(p => p.id)) : null;
    const dailyStudyGoals: any[] = [];
    try {
      const entries = safeGetKeysWithPrefix('martia_daily_goal_');
      for (const entry of entries) {
        try {
          const parsed = JSON.parse(entry.value);
          if (parsed && parsed.goal_date) {
            dailyStudyGoals.push(parsed);
          }
        } catch {}
      }
    } catch {}

    return {
      exportedAt: new Date().toISOString(),
      app: 'MartiaPlanner',
      version: APP_VERSION,
      schemaVersion: 2,
      activity_categories: db.categories,
      study_activity_types: db.studyTypes,
      priority_levels: db.priorities,
      subjects: db.subjects,
      subject_units: db.units,
      daily_plans: db.plans,
      performance_logs: db.performances,
      plan_history_audit: db.planHistory?.filter(row => planIds?.has(row.plan_id)) ?? [],
      daily_study_goals: dailyStudyGoals,
      daily_time_budgets: Object.values(db.timeBudgets || {}),
      sync_tombstones: Array.isArray(db.tombstones) ? db.tombstones : [],
    };
  },

  importBackup(rawPayload: any) {
    if (!rawPayload || typeof rawPayload !== 'object' || rawPayload.app !== 'MartiaPlanner') {
      throw new Error('فایل انتخاب‌شده متعلق به سامانه Martia Planner نیست.');
    }

    const payload =
      rawPayload.data && typeof rawPayload.data === 'object' && Array.isArray(rawPayload.data.daily_plans)
        ? rawPayload.data
        : rawPayload;

    if (!Array.isArray(payload.daily_plans) || !Array.isArray(payload.subjects)) {
      throw new Error('ساختار فایل پشتیبان ناقص یا خراب است.');
    }

    const error = backupHistoryError(payload);
    if (error) throw new Error(error);
    const previousSnapshot = loadDB();

    try {
      let normalizedBudgets: Record<string, DailyTimeBudgetConfig> = {};
      if (Array.isArray(payload.daily_time_budgets)) {
        for (const b of payload.daily_time_budgets) {
          if (b && b.plan_date) {
            normalizedBudgets[b.plan_date] = b;
          }
        }
      } else if (payload.daily_time_budgets && typeof payload.daily_time_budgets === 'object') {
        normalizedBudgets = payload.daily_time_budgets;
      }

      const db: LocalSQLiteDatabaseDump = {
        version: 2,
        categories:
          Array.isArray(payload.activity_categories) && payload.activity_categories.length > 0
            ? payload.activity_categories
            : previousSnapshot.categories,
        studyTypes:
          Array.isArray(payload.study_activity_types) && payload.study_activity_types.length > 0
            ? payload.study_activity_types
            : previousSnapshot.studyTypes,
        priorities:
          Array.isArray(payload.priority_levels) && payload.priority_levels.length > 0
            ? payload.priority_levels
            : previousSnapshot.priorities,
        subjects: payload.subjects || [],
        units: payload.subject_units || [],
        plans: payload.daily_plans || [],
        performances: payload.performance_logs || [],
        planHistory: payload.plan_history_audit ?? [],
        timeBudgets: normalizedBudgets,
        tombstones: Array.isArray(payload.sync_tombstones)
          ? payload.sync_tombstones
          : previousSnapshot.tombstones || [],
      };
      // Stage every value first. Keep celebration flags and unrelated preferences intact.
      const writes = new Map<string, string | null>();
      if (Array.isArray(payload.daily_study_goals)) {
        for (const {key} of safeGetKeysWithPrefix('martia_daily_goal_')) {
          if (/^martia_daily_goal_\d{4}-\d{2}-\d{2}$/.test(key)) writes.set(key, null);
        }
        for (const g of payload.daily_study_goals) {
          if (!g?.goal_date) throw new Error('تاریخ هدف در پشتیبان موجود نیست.');
          const custom = Array.isArray(g.custom_goals) ? g.custom_goals : JSON.parse(g.custom_goals_json || '[]');
          if (!Array.isArray(custom)) throw new Error('ساختار هدف روزانه معتبر نیست.');
          writes.set('martia_daily_goal_' + g.goal_date, JSON.stringify({
            ...g,
            target_study_minutes: Number(g.target_study_minutes ?? 210),
            target_exercises_count: Number(g.target_exercises_count ?? 50),
            target_completed_tasks: Number(g.target_completed_tasks ?? 3),
            custom_goals: custom,
            updated_at: g.updated_at || new Date().toISOString(),
          }));
        }
      }
      const raw = JSON.stringify(db);
      parseLocalData(raw);
      writes.set(STORAGE_KEY, raw);
      replaceStoredValues(writes);
      cachedDb = db;
      invalidateLocalIndexMaps();
      return { success: true };
    } catch (err: any) {
      throw new Error(err?.message || 'خطا در بازیابی اطلاعات؛ وضعیت قبلی حفظ شد.');
    }
  },

  getDailyGoal(date: string) {
    const key = `martia_daily_goal_${date}`;
    try {
      const raw = safeGetItem(key);
      if (raw) return JSON.parse(raw);
    } catch {}
    return {
      goal_date: date,
      target_study_minutes: 210,
      target_exercises_count: 50,
      target_completed_tasks: 3,
      custom_goals: [
        {
          id: 'cgoal-vocab',
          title: 'حفظ لغات جدید (زبان و عربی)',
          unitLabel: 'لغت',
          targetValue: 15,
          currentValue: 12,
          color: 'purple' as const,
        },
      ],
      updated_at: new Date().toISOString(),
    };
  },

  getDailyGoalsByRange(startDate: string, endDate: string) {
    const result = [];
    let cur = startDate;
    let guard = 0;
    while (cur <= endDate && guard < 3660) {
      result.push(this.getDailyGoal(cur));
      cur = addDaysISO(cur, 1);
      guard++;
    }
    return result;
  },

  saveDailyGoal(payload: {
    goal_date: string;
    target_study_minutes: number;
    target_exercises_count: number;
    target_completed_tasks: number;
    custom_goals: any[];
  }) {
    const key = `martia_daily_goal_${payload.goal_date}`;
    const saved = {
      ...payload,
      updated_at: new Date().toISOString(),
    };
    safeSetItem(key, JSON.stringify(saved));
    return saved;
  },

  getTimeBudget(date: string): DailyTimeBudgetConfig {
    const db = loadDB();
    const map = db.timeBudgets || {};
    if (map[date]) {
      return map[date];
    }
    return {
      plan_date: date,
      budget_minutes: null,
      input_unit: 'hours',
      updated_at: new Date().toISOString(),
    };
  },

  getTimeBudgetsByRange(startDate: string, endDate: string): DailyTimeBudgetConfig[] {
    const db = loadDB();
    const map = db.timeBudgets || {};
    return Object.values(map).filter(
      (b) => b.plan_date >= startDate && b.plan_date <= endDate
    );
  },

  saveTimeBudget(payload: {
    plan_date: string;
    window_start?: number | null;
    budget_minutes: number | null;
    input_unit: 'hours' | 'minutes';
  }): DailyTimeBudgetConfig {
    const db = loadDB();
    if (!db.timeBudgets) db.timeBudgets = {};
    const parsedMinutes =
      payload.budget_minutes === null || Number(payload.budget_minutes) <= 0
        ? null
        : Math.min(1440, Math.max(15, Math.round(Number(payload.budget_minutes))));
    const windowStart=payload.window_start===undefined ? db.timeBudgets[payload.plan_date]?.window_start??null : payload.window_start;
    checkWindow(payload.plan_date,{window_start:windowStart,budget_minutes:parsedMinutes},db.plans);
    checkCapacity(payload.plan_date,db.timeBudgets[payload.plan_date]?.budget_minutes,parsedMinutes,
      hydratePlans(db,db.plans.filter(p=>p.plan_date===payload.plan_date)));
    const saved: DailyTimeBudgetConfig = {
      plan_date: payload.plan_date,
      window_start:windowStart,
      budget_minutes: parsedMinutes,
      input_unit: payload.input_unit === 'minutes' ? 'minutes' : 'hours',
      updated_at: new Date().toISOString(),
    };
    db.timeBudgets[payload.plan_date] = saved;
    saveDB(db);
    return saved;
  },

  getSampleDataStatus() {
    const db = loadDB();
    const samplePlans = db.plans.filter((p) => p.id.startsWith(SAMPLE_DEMO_PREFIX));
    const samplePerfs = db.performances.filter((pf) => pf.id.startsWith(SAMPLE_DEMO_PREFIX));
    const distinctDates = new Set(samplePlans.map((p) => p.plan_date));

    const weeklyPlans = db.plans.filter((p) => p.id.startsWith(SAMPLE_WEEK_PREFIX));
    const weeklyPerfs = db.performances.filter((pf) => pf.id.startsWith(SAMPLE_WEEK_PREFIX));
    const weeklyDates = new Set(weeklyPlans.map((p) => p.plan_date));

    return {
      hasSampleData: samplePlans.length > 0,
      samplePlansCount: samplePlans.length,
      samplePerformancesCount: samplePerfs.length,
      sampleDaysCount: distinctDates.size,
      hasWeeklySampleData: weeklyPlans.length > 0,
      weeklySamplePlansCount: weeklyPlans.length,
      weeklySamplePerformancesCount: weeklyPerfs.length,
      weeklySampleDaysCount: weeklyDates.size,
    };
  },

  seedSampleData() {
    const currentStatus = this.getSampleDataStatus();
    if (currentStatus.hasSampleData) {
      return {
        ...currentStatus,
        alreadyLoaded: true,
      };
    }

    const db = loadDB();
    const generated = generateThreeMonthSampleData(
      {
        subjects: db.subjects.filter((s) => s.is_archived === 0),
        units: db.units.filter((u) => u.is_archived === 0),
        categories: db.categories.filter((c) => c.is_active === 1),
        studyTypes: db.studyTypes.filter((st) => st.is_active === 1),
      },
      getTodayISO()
    );

    const existingPlanIds = new Set(db.plans.map((p) => p.id));
    for (const p of generated.plans) {
      if (!existingPlanIds.has(p.id)) {
        db.plans.push(p);
      }
    }

    const existingPerfIds = new Set(db.performances.map((pf) => pf.id));
    for (const pf of generated.performances) {
      if (!existingPerfIds.has(pf.id)) {
        db.performances.push(pf);
      }
    }

    if (!db.timeBudgets) db.timeBudgets = {};
    for (const tb of generated.timeBudgets) {
      if (!db.timeBudgets[tb.plan_date]) {
        db.timeBudgets[tb.plan_date] = tb;
      }
    }

    try {
      for (const sg of generated.studyGoals) {
        const key = `martia_daily_goal_${sg.goal_date}`;
        if (!safeGetItem(key)) {
          safeSetItem(key, JSON.stringify(sg));
        }
      }
    } catch {}

    saveDB(db);
    return {
      ...this.getSampleDataStatus(),
      alreadyLoaded: false,
    };
  },

  deleteSampleData() {
    const db = loadDB();
    const beforeCount = db.plans.length;
    db.plans = db.plans.filter((p) => !p.id.startsWith(SAMPLE_DEMO_PREFIX));
    const removedPlansCount = beforeCount - db.plans.length;

    db.performances = db.performances.filter(
      (pf) =>
        !pf.id.startsWith(SAMPLE_DEMO_PREFIX) && !pf.plan_id.startsWith(SAMPLE_DEMO_PREFIX)
    );

    if (db.timeBudgets) {
      for (const [dateKey, cfg] of Object.entries(db.timeBudgets)) {
        if (cfg && typeof cfg.updated_at === 'string' && cfg.updated_at.endsWith(SAMPLE_DEMO_TAG)) {
          delete db.timeBudgets[dateKey];
        }
      }
    }

    try {
      const entries = safeGetKeysWithPrefix('martia_daily_goal_');
      for (const entry of entries) {
        if (entry.value.includes(SAMPLE_DEMO_TAG)) {
          safeRemoveItem(entry.key);
        }
      }
    } catch {}

    saveDB(db);
    return {
      ...this.getSampleDataStatus(),
      removedPlansCount,
    };
  },

  seedWeeklySampleData(replace = false) {
    const currentStatus = this.getSampleDataStatus();
    if (currentStatus.hasWeeklySampleData && !replace) {
      return {
        ...currentStatus,
        alreadyLoaded: true,
        replaced: false,
      };
    }

    const db = loadDB();
    if (replace) {
      db.plans = db.plans.filter((p) => !p.id.startsWith(SAMPLE_WEEK_PREFIX));
      db.performances = db.performances.filter(
        (pf) =>
          !pf.id.startsWith(SAMPLE_WEEK_PREFIX) && !pf.plan_id.startsWith(SAMPLE_WEEK_PREFIX)
      );
    }

    const generated = generateOneWeekSampleData({
      subjects: db.subjects.filter((s) => s.is_archived === 0),
      units: db.units.filter((u) => u.is_archived === 0),
      categories: db.categories.filter((c) => c.is_active === 1),
      studyTypes: db.studyTypes.filter((st) => st.is_active === 1),
    });

    const existingPlanIds = new Set(db.plans.map((p) => p.id));
    for (const p of generated.plans) {
      if (!existingPlanIds.has(p.id)) {
        db.plans.push(p);
      }
    }

    const existingPerfIds = new Set(db.performances.map((pf) => pf.id));
    for (const pf of generated.performances) {
      if (!existingPerfIds.has(pf.id)) {
        db.performances.push(pf);
      }
    }

    if (!db.timeBudgets) db.timeBudgets = {};
    for (const tb of generated.timeBudgets) {
      db.timeBudgets[tb.plan_date] = {
        ...tb,
        updated_at: `${tb.updated_at}_${SAMPLE_WEEK_TAG}`,
      };
    }

    try {
      for (const sg of generated.studyGoals) {
        const key = `martia_daily_goal_${sg.goal_date}`;
        safeSetItem(
          key,
          JSON.stringify({
            ...sg,
            updated_at: `${sg.updated_at}_${SAMPLE_WEEK_TAG}`,
          })
        );
      }
    } catch {}

    saveDB(db);
    return {
      ...this.getSampleDataStatus(),
      alreadyLoaded: false,
      replaced: replace,
    };
  },

  deleteWeeklySampleData() {
    const db = loadDB();
    const beforeCount = db.plans.length;
    db.plans = db.plans.filter((p) => !p.id.startsWith(SAMPLE_WEEK_PREFIX));
    const removedWeeklyPlansCount = beforeCount - db.plans.length;

    db.performances = db.performances.filter(
      (pf) =>
        !pf.id.startsWith(SAMPLE_WEEK_PREFIX) && !pf.plan_id.startsWith(SAMPLE_WEEK_PREFIX)
    );

    if (db.timeBudgets) {
      for (const [dateKey, cfg] of Object.entries(db.timeBudgets)) {
        if (cfg && typeof cfg.updated_at === 'string' && cfg.updated_at.includes(SAMPLE_WEEK_TAG)) {
          delete db.timeBudgets[dateKey];
        }
      }
    }

    try {
      const entries = safeGetKeysWithPrefix('martia_daily_goal_');
      for (const entry of entries) {
        if (entry.value.includes(SAMPLE_WEEK_TAG)) {
          safeRemoveItem(entry.key);
        }
      }
    } catch {}

    saveDB(db);
    return {
      ...this.getSampleDataStatus(),
      removedWeeklyPlansCount,
    };
  },
};


