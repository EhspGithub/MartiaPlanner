/**
 * MartiaPlanner — Relational SQLite Database Engine (better-sqlite3)
 *
 * Architectural Highlights:
 * 1. Foreign Keys & Normalization: Subjects -> SubjectUnits, Categories, StudyTypes, Priorities, DailyPlans -> PerformanceLogs
 * 2. Historical Snapshot Protection: Every DailyPlan stores `category_title_snapshot`, `subject_name_snapshot`,
 *    `unit_title_snapshot`, and `study_type_title_snapshot`. Modifying or deleting base entities in Settings or
 *    Subjects NEVER corrupts historical plans or analytics.
 * 3. Immutable Predicted Time Baseline: `initial_predicted_minutes` is locked once performance is logged,
 *    and edits are recorded in `plan_history_audit` so predicted vs. actual variance remains 100% accurate.
 * 4. Realistic Junior High (متوسطه اول - پایه‌های هفتم، هشتم، نهم) Seed Data for immediate testing & exploration.
 */

import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import {
  GRADE_8_CURRICULUM,
  getCurriculumForGrade,
  normalizeGradeLevel,
  normalizePersianText,
} from '../config/iranianCurriculum.ts';
import type {
  GradeDeletePreview,
  GradeDeleteResult,
  GradeDeleteSubjectDependency,
} from '../types.ts';

const DB_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DB_DIR)) {
  fs.mkdirSync(DB_DIR, { recursive: true });
}

export const DB_FILE_PATH = path.join(DB_DIR, 'martia_planner.sqlite');

export const db = new Database(DB_FILE_PATH);
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('temp_store = MEMORY');
db.pragma('cache_size = -16000');
db.pragma('busy_timeout = 5000');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS activity_categories (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      is_study INTEGER NOT NULL DEFAULT 0,
      icon TEXT NOT NULL DEFAULT 'BookOpen',
      color TEXT NOT NULL DEFAULT 'indigo',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS study_activity_types (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      badge_color TEXT NOT NULL DEFAULT 'blue',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS priority_levels (
      code TEXT PRIMARY KEY,
      group_name TEXT NOT NULL,
      level_num INTEGER NOT NULL,
      label TEXT NOT NULL,
      color_code TEXT NOT NULL,
      sort_rank INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      grade_level TEXT NOT NULL DEFAULT 'هشتم',
      unit_type_label TEXT NOT NULL DEFAULT 'درس',
      color_code TEXT NOT NULL DEFAULT 'indigo',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_archived INTEGER NOT NULL DEFAULT 0,
      supplementary_books_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subject_units (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      title TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_archived INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_plans (
      id TEXT PRIMARY KEY,
      plan_date TEXT NOT NULL,
      category_id TEXT NOT NULL,
      category_title_snapshot TEXT NOT NULL,
      is_study INTEGER NOT NULL DEFAULT 1,
      subject_id TEXT,
      subject_name_snapshot TEXT,
      unit_id TEXT,
      unit_title_snapshot TEXT,
      study_type_id TEXT,
      study_type_title_snapshot TEXT,
      supplementary_book_snapshot TEXT,
      test_range TEXT,
      priority_code TEXT NOT NULL,
      initial_predicted_minutes INTEGER NOT NULL,
      predicted_minutes INTEGER NOT NULL,
      reminder_time TEXT,
      description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      custom_sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_daily_plans_date ON daily_plans(plan_date);
    CREATE INDEX IF NOT EXISTS idx_daily_plans_priority ON daily_plans(priority_code);

    CREATE TABLE IF NOT EXISTS performance_logs (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL UNIQUE,
      actual_minutes INTEGER NOT NULL,
      exercises_count INTEGER,
      learning_quality TEXT,
      completion_status TEXT NOT NULL DEFAULT 'completed',
      notes TEXT NOT NULL DEFAULT '',
      logged_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (plan_id) REFERENCES daily_plans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS plan_history_audit (
      id TEXT PRIMARY KEY,
      plan_id TEXT NOT NULL,
      previous_predicted_minutes INTEGER NOT NULL,
      new_predicted_minutes INTEGER NOT NULL,
      changed_at TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (plan_id) REFERENCES daily_plans(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_study_goals (
      goal_date TEXT PRIMARY KEY,
      target_study_minutes INTEGER NOT NULL DEFAULT 210,
      target_exercises_count INTEGER NOT NULL DEFAULT 50,
      target_completed_tasks INTEGER NOT NULL DEFAULT 3,
      custom_goals_json TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS daily_time_budgets (
      plan_date TEXT PRIMARY KEY,
      budget_minutes INTEGER,
      input_unit TEXT NOT NULL DEFAULT 'hours',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sync_tombstones (
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      deleted_at TEXT NOT NULL,
      deleted_by_uid TEXT NOT NULL DEFAULT 'local',
      PRIMARY KEY (entity_type, entity_id)
    );

    CREATE TABLE IF NOT EXISTS system_admin_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  // Safe migrations for existing databases
  let addedSupplementaryBooksColumn = false;
  try {
    db.exec("ALTER TABLE subjects ADD COLUMN supplementary_books_json TEXT NOT NULL DEFAULT '[]'");
    addedSupplementaryBooksColumn = true;
  } catch {
    // Column already exists
  }

  const safeMigrations = [
    'ALTER TABLE daily_plans ADD COLUMN scheduled_start INTEGER',
    'ALTER TABLE daily_time_budgets ADD COLUMN window_start INTEGER',
    'ALTER TABLE daily_plans ADD COLUMN reminder_time TEXT',
    'ALTER TABLE daily_plans ADD COLUMN activity_group_snapshot TEXT',
    'ALTER TABLE performance_logs ADD COLUMN balance_json TEXT',
    'ALTER TABLE daily_plans ADD COLUMN target_exercises INTEGER',
    'ALTER TABLE daily_plans ADD COLUMN transferred_from_date TEXT',
    'ALTER TABLE daily_plans ADD COLUMN transfer_count INTEGER NOT NULL DEFAULT 0',
    'ALTER TABLE daily_plans ADD COLUMN transfer_history_json TEXT',
    'ALTER TABLE daily_plans ADD COLUMN supplementary_book_snapshot TEXT',
    'ALTER TABLE daily_plans ADD COLUMN test_range TEXT',
    "ALTER TABLE activity_categories ADD COLUMN activity_group TEXT NOT NULL DEFAULT 'essential'",
    'ALTER TABLE activity_categories ADD COLUMN impact_weight REAL NOT NULL DEFAULT 1.0',
  ];
  for (const sql of safeMigrations) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }

  if (addedSupplementaryBooksColumn) {
    try {
      db.prepare("UPDATE subjects SET supplementary_books_json = ? WHERE id = 'subj-farsi' AND supplementary_books_json = '[]'").run(
        JSON.stringify(['سیر تا پیاز'])
      );
      db.prepare("UPDATE subjects SET supplementary_books_json = ? WHERE id = 'subj-science' AND supplementary_books_json = '[]'").run(
        JSON.stringify(['فرمول بیست'])
      );
      db.prepare("UPDATE subjects SET supplementary_books_json = ? WHERE id = 'subj-math' AND supplementary_books_json = '[]'").run(
        JSON.stringify(['گاج جامع'])
      );
    } catch {}
  }

  // Composite & foreign-key indexes for fast range scans, joins, status filters, and audits
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_daily_plans_date_order ON daily_plans(plan_date, custom_sort_order);
    CREATE INDEX IF NOT EXISTS idx_daily_plans_subject_date ON daily_plans(subject_id, plan_date);
    CREATE INDEX IF NOT EXISTS idx_daily_plans_study_date ON daily_plans(is_study, plan_date);
    CREATE INDEX IF NOT EXISTS idx_daily_plans_status_date ON daily_plans(status, plan_date);
    CREATE INDEX IF NOT EXISTS idx_subject_units_subject_archived ON subject_units(subject_id, is_archived, sort_order);
    CREATE INDEX IF NOT EXISTS idx_performance_logs_plan_id ON performance_logs(plan_id);
    CREATE INDEX IF NOT EXISTS idx_plan_history_audit_plan_id ON plan_history_audit(plan_id);
  `);

  seedInitialDataIfEmpty();

  // Ensure activity_group, category titles, and study_activity_types are accurately migrated on existing databases
  try {
    db.prepare(
      "UPDATE activity_categories SET activity_group = 'educational' WHERE is_study = 1"
    ).run();
    db.prepare(
      "UPDATE activity_categories SET activity_group = 'restricted' WHERE is_study = 0 AND (id IN ('cat-phone', 'cat-tv', 'cat-game') OR title LIKE '%گوشی%' OR title LIKE '%تلویزیون%' OR title LIKE '%بازی%' OR title LIKE '%شبکه%' OR title LIKE '%سرگرمی%')"
    ).run();
    db.prepare(
      "INSERT OR IGNORE INTO activity_categories (id, title, is_study, activity_group, impact_weight, icon, color, sort_order, is_active) VALUES ('cat-food', 'تغذیه', 0, 'essential', 1.0, 'Coffee', 'emerald', 3, 1)"
    ).run();

    // Migrate default category titles safely without altering IDs or historical plans (Section 5)
    db.prepare(
      "UPDATE activity_categories SET title = 'تغذیه' WHERE id = 'cat-food' OR title = 'غذا خوردن و تغذیه'"
    ).run();
    db.prepare(
      "UPDATE activity_categories SET title = 'گوشی' WHERE id = 'cat-phone' OR title = 'استفاده از گوشی'"
    ).run();
    db.prepare(
      "UPDATE activity_categories SET title = 'تلویزیون' WHERE id = 'cat-tv' OR title = 'تماشای تلویزیون'"
    ).run();

    // Migrate study_activity_types to include «پیش‌خوانی» (st-preview) at sort_order 4, «مرور» (st-revision) at sort_order 5, and «بدون فعالیت» at sort_order 6
    const existingPreview = db
      .prepare(
        "SELECT id FROM study_activity_types WHERE id = 'st-preview' OR title = 'پیش‌خوانی' LIMIT 1"
      )
      .get() as { id: string } | undefined;
    if (!existingPreview) {
      db.prepare(
        "INSERT INTO study_activity_types (id, title, description, badge_color, sort_order, is_active) VALUES ('st-preview', 'پیش‌خوانی', 'پیش‌خوانی و مطالعه اولیه درس پیش از تدریس معلم در کلاس.', 'emerald', 4, 1)"
      ).run();
    } else {
      db.prepare(
        "UPDATE study_activity_types SET sort_order = 4, is_active = 1 WHERE id = ?"
      ).run(existingPreview.id);
    }

    const existingRevision = db
      .prepare(
        "SELECT id FROM study_activity_types WHERE id = 'st-revision' OR title = 'مرور' LIMIT 1"
      )
      .get() as { id: string } | undefined;
    if (!existingRevision) {
      db.prepare(
        "INSERT INTO study_activity_types (id, title, description, badge_color, sort_order, is_active) VALUES ('st-revision', 'مرور', 'مرور مطالب، حل تست از کتاب کمک‌آموزشی و تثبیت یادگیری.', 'violet', 5, 1)"
      ).run();
    } else {
      db.prepare(
        "UPDATE study_activity_types SET sort_order = 5, is_active = 1 WHERE id = ?"
      ).run(existingRevision.id);
    }

    db.prepare("UPDATE study_activity_types SET sort_order = 7 WHERE id = 'st-none' OR title = 'بدون فعالیت'").run();
    db.prepare("INSERT OR IGNORE INTO study_activity_types (id,title,description,badge_color,sort_order,is_active) SELECT 'st-shad','حضور در شاد','شرکت در کلاس شاد','sky',6,1 WHERE NOT EXISTS (SELECT 1 FROM study_activity_types WHERE title='حضور در شاد')").run();
  } catch {}
}

function seedInitialDataIfEmpty() {
  const countCategories = db
    .prepare('SELECT COUNT(*) as cnt FROM activity_categories')
    .get() as { cnt: number };

  if (countCategories.cnt === 0) {
    const insertCategory = db.prepare(`
      INSERT INTO activity_categories (id, title, is_study, activity_group, impact_weight, icon, color, sort_order, is_active)
      VALUES (?, ?, ?, ?, 1.0, ?, ?, ?, 1)
    `);

    const defaultCategories = [
      ['cat-study', 'درس', 1, 'educational', 'BookOpen', 'indigo', 1],
      ['cat-rest', 'استراحت', 0, 'essential', 'Coffee', 'emerald', 2],
      ['cat-food', 'تغذیه', 0, 'essential', 'Coffee', 'emerald', 3],
      ['cat-phone', 'گوشی', 0, 'restricted', 'Smartphone', 'amber', 4],
      ['cat-tv', 'تلویزیون', 0, 'restricted', 'Tv', 'sky', 5],
      ['cat-game', 'بازی', 0, 'restricted', 'Gamepad2', 'purple', 6],
      ['cat-sport', 'ورزش و تحرک', 0, 'essential', 'Dumbbell', 'teal', 7],
      ['cat-other', 'سایر فعالیت‌ها', 0, 'essential', 'Sparkles', 'slate', 8],
    ];

    for (const c of defaultCategories) {
      insertCategory.run(c[0], c[1], c[2], c[3], c[4], c[5], c[6]);
    }
  }

  const countStudyTypes = db
    .prepare('SELECT COUNT(*) as cnt FROM study_activity_types')
    .get() as { cnt: number };

  if (countStudyTypes.cnt === 0) {
    const insertStudyType = db.prepare(`
      INSERT INTO study_activity_types (id, title, description, badge_color, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);

    const defaultStudyTypes = [
      [
        'st-homework',
        'تکلیف',
        'معلم برای جلسه بعد تکلیف تعیین کرده است.',
        'amber',
        1,
      ],
      [
        'st-exam',
        'امتحان',
        'جلسه بعد از این درس امتحان یا پرسش کلاسی گرفته می‌شود.',
        'rose',
        2,
      ],
      [
        'st-review',
        'پس‌خوانی',
        'درس تدریس شده ولی تکلیف یا امتحانی ندارد و باید مرور و مطالعه شود.',
        'indigo',
        3,
      ],
      [
        'st-preview',
        'پیش‌خوانی',
        'پیش‌خوانی و مطالعه اولیه درس پیش از تدریس معلم در کلاس.',
        'emerald',
        4,
      ],
      [
        'st-revision',
        'مرور',
        'مرور مطالب، حل تست از کتاب کمک‌آموزشی و تثبیت یادگیری.',
        'violet',
        5,
      ],
      [
        'st-none',
        'بدون فعالیت',
        'معلم هیچ تکلیف یا امتحانی تعیین نکرده است.',
        'slate',
        6,
      ],
    ];

    for (const st of defaultStudyTypes) {
      insertStudyType.run(st[0], st[1], st[2], st[3], st[4]);
    }
  }

  const countPriorities = db
    .prepare('SELECT COUNT(*) as cnt FROM priority_levels')
    .get() as { cnt: number };

  if (countPriorities.cnt === 0) {
    const insertPriority = db.prepare(`
      INSERT INTO priority_levels (code, group_name, level_num, label, color_code, sort_rank)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const priorities = [
      ['A1', 'A', 1, 'اولویت حیاتی و فوری', 'rose', 1],
      ['A2', 'A', 2, 'اولویت بسیار مهم', 'rose', 2],
      ['A3', 'A', 3, 'اولویت مهم', 'rose', 3],
      ['B1', 'B', 1, 'اولویت متوسط بالا', 'amber', 4],
      ['B2', 'B', 2, 'اولویت متوسط', 'amber', 5],
      ['B3', 'B', 3, 'اولویت متوسط رو به پایین', 'amber', 6],
      ['C1', 'C', 1, 'اولویت فرعی بالا', 'sky', 7],
      ['C2', 'C', 2, 'اولویت فرعی', 'sky', 8],
      ['C3', 'C', 3, 'کمترین اولویت', 'sky', 9],
    ];

    for (const p of priorities) {
      insertPriority.run(p[0], p[1], p[2], p[3], p[4], p[5]);
    }
  } else {
    const existingPrios = db
      .prepare('SELECT code, label FROM priority_levels')
      .all() as Array<{ code: string; label: string }>;
    const updatePrioLabel = db.prepare('UPDATE priority_levels SET label = ? WHERE code = ?');
    for (const row of existingPrios) {
      const cleaned = String(row.label || '')
        .replace(/\s*[（(]\s*[A-Za-z]\d+\s*[)）]\s*$/u, '')
        .trim();
      if (cleaned && cleaned !== row.label) {
        updatePrioLabel.run(cleaned, row.code);
      }
    }
  }

  const countSubjects = db
    .prepare('SELECT COUNT(*) as cnt FROM subjects')
    .get() as { cnt: number };

  if (countSubjects.cnt === 0) {
    const now = new Date().toISOString();
    const insertSubject = db.prepare(`
      INSERT INTO subjects (id, name, grade_level, unit_type_label, color_code, sort_order, is_archived, supplementary_books_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    const insertUnit = db.prepare(`
      INSERT INTO subject_units (id, subject_id, title, sort_order, is_archived)
      VALUES (?, ?, ?, ?, 0)
    `);

    GRADE_8_CURRICULUM.forEach((subj, idx) => {
      insertSubject.run(
        subj.id,
        subj.name,
        subj.gradeLevel,
        subj.unitType,
        subj.color,
        idx + 1,
        JSON.stringify(subj.supplementaryBooks || []),
        now
      );
      subj.units.forEach((unitTitle, uIdx) => {
        insertUnit.run(`${subj.id}-u${uIdx + 1}`, subj.id, unitTitle, uIdx + 1);
      });
    });
  }
}

export interface GradeImportResult {
  gradeLevel: string;
  addedSubjects: number;
  skippedSubjects: number;
  addedUnits: number;
  totalCurriculumSubjects: number;
}

const LEGACY_RANGE_UNIT_RE = /(?:درس|فصل|پودمان|بخش)\s*[۰-۹0-9]+\s+تا\s+[۰-۹0-9]+/;

export function importGradeCurriculumIntoSqlite(
  gradeLevelInput: string,
  options?: { replaceUntouchedDefault?: boolean }
): GradeImportResult {
  const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
  const curriculum = getCurriculumForGrade(canonicalGrade);
  const now = new Date().toISOString();

  let addedSubjects = 0;
  let skippedSubjects = 0;
  let addedUnits = 0;

  const tx = db.transaction(() => {
    if (options?.replaceUntouchedDefault && canonicalGrade !== 'هشتم') {
      const planCount = (db.prepare('SELECT COUNT(*) as c FROM daily_plans').get() as any)?.c || 0;
      const activeSubjects = db
        .prepare('SELECT id, grade_level FROM subjects WHERE is_archived = 0')
        .all() as Array<{ id: string; grade_level: string }>;
      const grade8Ids = new Set(GRADE_8_CURRICULUM.map((s) => s.id));
      const allAreUntouchedGrade8 =
        planCount === 0 &&
        activeSubjects.length > 0 &&
        activeSubjects.length <= GRADE_8_CURRICULUM.length &&
        activeSubjects.every(
          (s) => grade8Ids.has(s.id) && normalizeGradeLevel(s.grade_level) === 'هشتم'
        );

      if (allAreUntouchedGrade8) {
        db.prepare('DELETE FROM subject_units').run();
        db.prepare('DELETE FROM subjects').run();
      }
    }

    const existingSubjects = db
      .prepare('SELECT id, name, grade_level, is_archived FROM subjects')
      .all() as Array<{ id: string; name: string; grade_level: string; is_archived: number }>;

    const maxSortRow = db.prepare('SELECT MAX(sort_order) as m FROM subjects').get() as any;
    let nextSortOrder = Number(maxSortRow?.m || 0);

    const insertSubject = db.prepare(`
      INSERT INTO subjects (id, name, grade_level, unit_type_label, color_code, sort_order, is_archived, supplementary_books_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
    `);
    const restoreSubject = db.prepare(`
      UPDATE subjects SET is_archived = 0, grade_level = ?, unit_type_label = ?, color_code = ? WHERE id = ?
    `);
    const insertUnit = db.prepare(`
      INSERT OR IGNORE INTO subject_units (id, subject_id, title, sort_order, is_archived)
      VALUES (?, ?, ?, ?, 0)
    `);
    const getAllUnitsForSubject = db.prepare(`
      SELECT id, title, sort_order, is_archived FROM subject_units WHERE subject_id = ? ORDER BY sort_order ASC
    `);
    const restoreSingleUnit = db.prepare(`
      UPDATE subject_units SET is_archived = 0, sort_order = ? WHERE id = ?
    `);
    const archiveSingleUnit = db.prepare(`
      UPDATE subject_units SET is_archived = 1 WHERE id = ?
    `);
    const deleteTombstone = db.prepare(`
      DELETE FROM sync_tombstones WHERE entity_type = ? AND entity_id = ?
    `);

    const syncUnitsForSubject = (
      subjectId: string,
      officialUnits: string[],
      mode: 'active' | 'restored'
    ) => {
      const allUnits = getAllUnitsForSubject.all(subjectId) as Array<{
        id: string;
        title: string;
        sort_order: number;
        is_archived: number;
      }>;
      const activeUnits = allUnits.filter((u) => u.is_archived === 0);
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
              archiveSingleUnit.run(u.id);
              u.is_archived = 1;
            }
          }
        }
      }

      const existingIds = new Set(allUnits.map((u) => u.id));
      const byNormActive = new Map<string, { id: string; title: string; sort_order: number; is_archived: number }>();
      const byNormArchived = new Map<string, { id: string; title: string; sort_order: number; is_archived: number }>();

      for (const u of allUnits) {
        const norm = normalizePersianText(u.title);
        if (u.is_archived === 0) {
          if (!byNormActive.has(norm)) byNormActive.set(norm, u);
        } else {
          if (!byNormArchived.has(norm)) byNormArchived.set(norm, u);
        }
      }

      officialUnits.forEach((uTitle, uIdx) => {
        const norm = normalizePersianText(uTitle);
        if (byNormActive.has(norm)) {
          return;
        }
        const archivedMatch = byNormArchived.get(norm);
        if (archivedMatch) {
          restoreSingleUnit.run(uIdx + 1, archivedMatch.id);
          deleteTombstone.run('subject_unit', archivedMatch.id);
          byNormActive.set(norm, archivedMatch);
          if (mode === 'active') addedUnits += 1;
          return;
        }
        const preferredId = `${subjectId}-u${uIdx + 1}`;
        const unitId = existingIds.has(preferredId)
          ? `${subjectId}-u${uIdx + 1}-${crypto.randomUUID().slice(0, 4)}`
          : preferredId;
        const info = insertUnit.run(unitId, subjectId, uTitle, uIdx + 1);
        if (info.changes > 0) {
          existingIds.add(unitId);
          addedUnits += 1;
        }
      });
    };

    for (const sc of curriculum) {
      const normName = normalizePersianText(sc.name);
      const existingById = existingSubjects.find((s) => s.id === sc.id);
      const existingActiveByNameGrade = existingSubjects.find(
        (s) =>
          s.is_archived === 0 &&
          normalizePersianText(s.name) === normName &&
          normalizeGradeLevel(s.grade_level) === canonicalGrade
      );

      if (existingActiveByNameGrade) {
        skippedSubjects += 1;
        db.prepare('UPDATE subjects SET unit_type_label = ? WHERE id = ?').run(
          sc.unitType,
          existingActiveByNameGrade.id
        );
        syncUnitsForSubject(existingActiveByNameGrade.id, sc.units, 'active');
        continue;
      }

      if (existingById) {
        if (existingById.is_archived === 0) {
          skippedSubjects += 1;
          db.prepare('UPDATE subjects SET unit_type_label = ? WHERE id = ?').run(
            sc.unitType,
            existingById.id
          );
          syncUnitsForSubject(existingById.id, sc.units, 'active');
          continue;
        }
        restoreSubject.run(canonicalGrade, sc.unitType, sc.color, sc.id);
        deleteTombstone.run('subject', sc.id);
        syncUnitsForSubject(sc.id, sc.units, 'restored');
        addedSubjects += 1;
        existingById.is_archived = 0;
        continue;
      }

      nextSortOrder += 1;
      insertSubject.run(
        sc.id,
        sc.name,
        canonicalGrade,
        sc.unitType,
        sc.color,
        nextSortOrder,
        JSON.stringify(sc.supplementaryBooks || []),
        now
      );
      sc.units.forEach((uTitle, uIdx) => {
        const info = insertUnit.run(`${sc.id}-u${uIdx + 1}`, sc.id, uTitle, uIdx + 1);
        if (info.changes > 0) addedUnits += 1;
      });
      existingSubjects.push({
        id: sc.id,
        name: sc.name,
        grade_level: canonicalGrade,
        is_archived: 0,
      });
      addedSubjects += 1;
    }
  });

  tx();

  return {
    gradeLevel: canonicalGrade,
    addedSubjects,
    skippedSubjects,
    addedUnits,
    totalCurriculumSubjects: curriculum.length,
  };
}

function collectGradeSubjectDependencies(canonicalGrade: string) {
  const activeSubjects = (
    db
      .prepare('SELECT id, name, grade_level FROM subjects WHERE is_archived = 0 ORDER BY sort_order ASC, name ASC')
      .all() as Array<{ id: string; name: string; grade_level: string }>
  ).filter((s) => normalizeGradeLevel(s.grade_level) === canonicalGrade);

  const unitsStmt = db.prepare('SELECT id, title, is_archived FROM subject_units WHERE subject_id = ?');
  const plansBySubjectStmt = db.prepare(`
    SELECT dp.id, dp.subject_id, dp.unit_id, dp.subject_name_snapshot, dp.unit_title_snapshot,
           CASE WHEN pl.id IS NOT NULL THEN 1 ELSE 0 END AS has_perf
    FROM daily_plans dp
    LEFT JOIN performance_logs pl ON pl.plan_id = dp.id
    WHERE dp.subject_id = ?
  `);

  let totalActiveUnits = 0;
  const dependentSubjects: GradeDeleteSubjectDependency[] = [];
  const allDependentPlanIds = new Set<string>();
  const allDependentPerfPlanIds = new Set<string>();
  const subjectMeta = new Map<
    string,
    {
      subject: { id: string; name: string; grade_level: string };
      allUnits: Array<{ id: string; title: string; is_archived: number }>;
      activeUnitsCount: number;
      planIds: Set<string>;
      perfPlanIds: Set<string>;
    }
  >();

  for (const subj of activeSubjects) {
    const allUnits = unitsStmt.all(subj.id) as Array<{ id: string; title: string; is_archived: number }>;
    const activeUnitsCount = allUnits.filter((u) => u.is_archived === 0).length;
    totalActiveUnits += activeUnitsCount;

    const unitIds = allUnits.map((u) => u.id);
    const planIds = new Set<string>();
    const perfPlanIds = new Set<string>();

    const bySubjectRows = plansBySubjectStmt.all(subj.id) as Array<{ id: string; has_perf: number }>;
    for (const row of bySubjectRows) {
      planIds.add(row.id);
      allDependentPlanIds.add(row.id);
      if (row.has_perf) {
        perfPlanIds.add(row.id);
        allDependentPerfPlanIds.add(row.id);
      }
    }

    if (unitIds.length > 0) {
      const placeholders = unitIds.map(() => '?').join(',');
      const byUnitRows = db
        .prepare(
          `SELECT dp.id, CASE WHEN pl.id IS NOT NULL THEN 1 ELSE 0 END AS has_perf
           FROM daily_plans dp
           LEFT JOIN performance_logs pl ON pl.plan_id = dp.id
           WHERE dp.unit_id IN (${placeholders})`
        )
        .all(...unitIds) as Array<{ id: string; has_perf: number }>;
      for (const row of byUnitRows) {
        planIds.add(row.id);
        allDependentPlanIds.add(row.id);
        if (row.has_perf) {
          perfPlanIds.add(row.id);
          allDependentPerfPlanIds.add(row.id);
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

    subjectMeta.set(subj.id, {
      subject: subj,
      allUnits,
      activeUnitsCount,
      planIds,
      perfPlanIds,
    });
  }

  return {
    activeSubjects,
    totalActiveUnits,
    dependentSubjects,
    dependentPlansCount: allDependentPlanIds.size,
    dependentPerformancesCount: allDependentPerfPlanIds.size,
    subjectMeta,
  };
}

export function getGradeDeletePreviewFromSqlite(gradeLevelInput: string): GradeDeletePreview {
  const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
  const info = collectGradeSubjectDependencies(canonicalGrade);

  return {
    gradeLevel: canonicalGrade,
    subjectsCount: info.activeSubjects.length,
    unitsCount: info.totalActiveUnits,
    subjectNames: info.activeSubjects.map((s) => s.name),
    hasDependencies: info.dependentPlansCount > 0,
    dependentPlansCount: info.dependentPlansCount,
    dependentPerformancesCount: info.dependentPerformancesCount,
    dependentSubjects: info.dependentSubjects,
  };
}

export function deleteGradeCurriculumFromSqlite(
  gradeLevelInput: string,
  options?: { skipUsedSubjects?: boolean }
): GradeDeleteResult {
  const canonicalGrade = normalizeGradeLevel(gradeLevelInput);
  const skipUsed = Boolean(options?.skipUsedSubjects);
  const now = new Date().toISOString();

  let deletedSubjects = 0;
  let deletedUnits = 0;
  let skippedUsedSubjects = 0;
  const preservedPlanIds = new Set<string>();

  const tx = db.transaction(() => {
    const info = collectGradeSubjectDependencies(canonicalGrade);
    const backfillSubjectSnapshot = db.prepare(`
      UPDATE daily_plans
      SET subject_name_snapshot = ?
      WHERE subject_id = ? AND (subject_name_snapshot IS NULL OR TRIM(subject_name_snapshot) = '')
    `);
    const backfillUnitSnapshot = db.prepare(`
      UPDATE daily_plans
      SET unit_title_snapshot = ?
      WHERE unit_id = ? AND (unit_title_snapshot IS NULL OR TRIM(unit_title_snapshot) = '')
    `);
    const archiveSubjectStmt = db.prepare('UPDATE subjects SET is_archived = 1 WHERE id = ?');
    const archiveUnitsStmt = db.prepare(
      'UPDATE subject_units SET is_archived = 1 WHERE subject_id = ? AND is_archived = 0'
    );
    const tombStmt = db.prepare(
      `INSERT OR REPLACE INTO sync_tombstones (entity_type, entity_id, deleted_at, deleted_by_uid)
       VALUES (?, ?, ?, 'local')`
    );

    for (const subj of info.activeSubjects) {
      const meta = info.subjectMeta.get(subj.id)!;
      if (skipUsed && meta.planIds.size > 0) {
        skippedUsedSubjects += 1;
        continue;
      }

      // Preserve historical snapshots so past plans & reports never break
      backfillSubjectSnapshot.run(subj.name, subj.id);
      for (const u of meta.allUnits) {
        backfillUnitSnapshot.run(u.title, u.id);
      }
      for (const pid of meta.planIds) {
        preservedPlanIds.add(pid);
      }

      archiveSubjectStmt.run(subj.id);
      const unitRes = archiveUnitsStmt.run(subj.id);
      deletedUnits += Number(unitRes.changes || 0);
      deletedSubjects += 1;

      tombStmt.run('subject', String(subj.id), now);
      for (const u of meta.allUnits) {
        tombStmt.run('subject_unit', String(u.id), now);
      }
    }
  });

  tx();

  return {
    gradeLevel: canonicalGrade,
    deletedSubjects,
    deletedUnits,
    skippedUsedSubjects,
    preservedHistoryPlansCount: preservedPlanIds.size,
    remainingGradeSubjects: skippedUsedSubjects,
  };
}


