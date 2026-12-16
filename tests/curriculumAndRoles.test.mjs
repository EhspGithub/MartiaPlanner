import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AVAILABLE_CURRICULUM_GRADES,
  getCurriculumForGrade,
  normalizeGradeLevel,
} from '../src/config/iranianCurriculum.ts';
import {
  resolveEffectivePermissions,
  WORKSPACE_ROLE_LABELS,
} from '../src/utils/permissions.ts';
import {
  registerNewLocalAccount,
  updateAccountIdentity,
  loadUserAccount,
  enterVerifiedSuperAdminAccount,
  exitSuperAdminAccount,
} from '../src/utils/userAccount.ts';
import {
  setFirebaseSuperAdminVerified,
  _resetSuperAdminAuthForTests,
} from '../src/services/superAdminAuth.ts';
import { localSQLiteFallback } from '../src/services/localSqliteFallback.ts';
import { formatImportanceOptionLabel } from '../src/utils/priorityLabels.ts';

// Minimal in-memory localStorage & window shim for Node unit tests
function installMockBrowserStorage() {
  const store = new Map();
  const storage = {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(String(k), String(v));
    },
    removeItem(k) {
      store.delete(String(k));
    },
    clear() {
      store.clear();
    },
    key(i) {
      return Array.from(store.keys())[i] ?? null;
    },
    get length() {
      return store.size;
    },
  };
  globalThis.localStorage = storage;
  if (!globalThis.window) {
    globalThis.window = {
      localStorage: storage,
      dispatchEvent: () => true,
      addEventListener: () => {},
      removeEventListener: () => {},
      location: { hostname: 'localhost' },
    };
  } else {
    globalThis.window.localStorage = storage;
  }
  return store;
}

test('Official Iranian curriculum covers all 10 grade levels with full non-collapsed chapters and complete Grade 8 hierarchy', () => {
  const collapsedRangeRe = /(?:درس|فصل|پودمان|بخش)\s*[۰-۹0-9]+\s+تا\s+[۰-۹0-9]+/;
  assert.ok(AVAILABLE_CURRICULUM_GRADES.length >= 10);
  for (const grade of AVAILABLE_CURRICULUM_GRADES) {
    const books = getCurriculumForGrade(grade);
    assert.ok(books.length >= 7, `Expected at least 7 official books for grade ${grade}`);
    for (const book of books) {
      assert.ok(book.name.trim().length > 0);
      assert.equal(normalizeGradeLevel(book.gradeLevel), normalizeGradeLevel(grade));
      assert.ok(book.units.length >= 3, `Expected complete chapters/lessons for ${book.name} (${grade})`);
      for (const unitTitle of book.units) {
        assert.ok(
          !collapsedRangeRe.test(unitTitle),
          `Unit "${unitTitle}" in ${book.name} (${grade}) must not use a collapsed placeholder range`
        );
      }
    }
  }
  const g8 = getCurriculumForGrade('هشتم');
  assert.equal(g8.length, 12);
  assert.ok(g8.some((b) => b.id === 'subj-math'));
  assert.ok(g8.some((b) => b.id === 'subj-science'));
  assert.ok(g8.some((b) => b.id === 'subj-farsi'));

  const g8Social = g8.find((b) => b.id === 'subj-social');
  assert.ok(g8Social && g8Social.units.length >= 24, 'Grade 8 Social Studies must list all 24 lessons');
  const g8Quran = g8.find((b) => b.id === 'subj-quran');
  assert.ok(g8Quran && g8Quran.units.length >= 12, 'Grade 8 Quran must list all 12 lessons');
  const g8Math = g8.find((b) => b.id === 'subj-math');
  assert.ok(g8Math && g8Math.unitType === 'فصل' && g8Math.units.length === 9, 'Grade 8 Math must list exactly 9 official chapters');

  // Verify ALL grades' Math textbooks use chapter-only entries (no sub-lesson expansions)
  const expectedMathCounts = {
    'چهارم': 7,
    'پنجم': 7,
    'ششم': 7,
    'هفتم': 9,
    'هشتم': 9,
    'نهم': 8,
    'دهم': 7,
    'یازدهم': 7,
    'دوازدهم': 7,
    'کنکور': 7,
  };
  for (const [grade, expectedChapters] of Object.entries(expectedMathCounts)) {
    const mathBook = getCurriculumForGrade(grade).find((b) => b.name.startsWith('ریاضی'));
    assert.ok(mathBook, `Expected Math textbook for grade ${grade}`);
    assert.equal(mathBook.unitType, 'فصل', `Math textbook for ${grade} must have unitType=فصل`);
    assert.equal(
      mathBook.units.length,
      expectedChapters,
      `Math textbook for ${grade} must have exactly ${expectedChapters} chapters`
    );
    for (const ch of mathBook.units) {
      assert.ok(
        !/—\s*درس\s*[۰-۹0-9]+/.test(ch),
        `Math chapter "${ch}" (${grade}) must not contain sub-lesson expansion`
      );
    }
  }
});

test('Importance option formatter outputs concise code + label without the word اولویت', () => {
  assert.equal(formatImportanceOptionLabel('A1', 'اولویت حیاتی و فوری (A1)'), 'A1 – حیاتی');
  assert.equal(formatImportanceOptionLabel('A2', 'اولویت بسیار مهم (A2)'), 'A2 – بسیار مهم');
  assert.equal(formatImportanceOptionLabel('A3', 'اولویت مهم (A3)'), 'A3 – مهم');
  assert.equal(formatImportanceOptionLabel('B2', 'اولویت متوسط'), 'B2 – متوسط');
  assert.equal(formatImportanceOptionLabel('C3', 'کمترین اولویت'), 'C3 – کمترین');
  for (const code of ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3']) {
    assert.ok(!formatImportanceOptionLabel(code, 'اولویت نمونه').includes('اولویت'));
  }
});

test('Fresh installation starts with ZERO sample plans/performances/budgets while keeping official textbooks', () => {
  installMockBrowserStorage();
  const bootstrap = localSQLiteFallback.getBootstrap();
  const allPlans = localSQLiteFallback.getPlansByRange('2020-01-01', '2099-12-31');
  const sampleStatus = localSQLiteFallback.getSampleDataStatus();

  assert.equal(allPlans.length, 0, 'Fresh install must not contain pre-seeded sample activities');
  assert.equal(sampleStatus.hasSampleData, false);
  assert.equal(sampleStatus.samplePlansCount, 0);
  assert.ok(bootstrap.subjects.length >= 10, 'Official Grade 8 textbook hierarchy must exist by default');
  assert.ok(
    bootstrap.subjects.every((s) => (s.units?.length || 0) > 0),
    'Every default textbook must include its chapters/lessons'
  );

  // Manual sample data import & removal still works cleanly
  const seeded = localSQLiteFallback.seedSampleData();
  assert.equal(seeded.hasSampleData, true);
  assert.ok(seeded.samplePlansCount > 0);

  const cleared = localSQLiteFallback.deleteSampleData();
  assert.equal(cleared.hasSampleData, false);
  assert.equal(cleared.samplePlansCount, 0);
});

test('Auto-import on student grade registration and additive multi-grade import without duplicates or data loss', () => {
  installMockBrowserStorage();

  // Brand new 7th-grade student replaces untouched default Grade 8 seed cleanly
  const init7 = localSQLiteFallback.importGradeSubjects('هفتم', { replaceUntouchedDefault: true });
  assert.equal(init7.gradeLevel, 'هفتم');
  assert.ok(init7.addedSubjects >= 10);
  assert.ok(init7.subjects.every((s) => normalizeGradeLevel(s.grade_level) === 'هفتم'));

  // Student adds Grade 9 textbooks from Subjects page -> Grade 7 stays intact + Grade 9 added
  const add9 = localSQLiteFallback.importGradeSubjects('نهم');
  assert.equal(add9.gradeLevel, 'نهم');
  assert.ok(add9.addedSubjects >= 10);
  const g7Books = add9.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'هفتم');
  const g9Books = add9.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'نهم');
  assert.ok(g7Books.length >= 10, 'Existing Grade 7 books must remain untouched');
  assert.ok(g9Books.length >= 10, 'Newly imported Grade 9 books must be present');

  // Re-importing Grade 9 must be idempotent (0 duplicates)
  const repeat9 = localSQLiteFallback.importGradeSubjects('نهم');
  assert.equal(repeat9.addedSubjects, 0);
  assert.equal(repeat9.addedUnits, 0);
  assert.equal(repeat9.skippedSubjects, g9Books.length);
  assert.equal(repeat9.subjects.length, add9.subjects.length);
});

test('Deleting a grade removes only that grade, checks dependencies, preserves historical snapshots, and allows clean re-import', () => {
  installMockBrowserStorage();

  // Start with Grade 7 and add Grade 9
  localSQLiteFallback.importGradeSubjects('هفتم', { replaceUntouchedDefault: true });
  const withBoth = localSQLiteFallback.importGradeSubjects('نهم');
  const g7Before = withBoth.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'هفتم');
  const g9Before = withBoth.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'نهم');
  assert.ok(g7Before.length >= 10);
  assert.ok(g9Before.length >= 10);

  // Preview Grade 9 with zero dependencies
  const cleanPreview = localSQLiteFallback.getGradeDeletePreview('نهم');
  assert.equal(cleanPreview.gradeLevel, 'نهم');
  assert.equal(cleanPreview.subjectsCount, g9Before.length);
  assert.equal(cleanPreview.hasDependencies, false);
  assert.equal(cleanPreview.dependentPlansCount, 0);

  // Create a plan & performance log referencing one Grade 9 book
  const g9Math = g9Before.find((s) => s.name.includes('ریاضی'));
  assert.ok(g9Math && g9Math.units.length > 0);
  const createdPlan = localSQLiteFallback.createPlan({
    plan_date: '2026-05-10',
    category_id: 'cat-study',
    subject_id: g9Math.id,
    unit_id: g9Math.units[0].id,
    study_type_id: 'st-homework',
    priority_code: 'A1',
    predicted_minutes: 45,
    description: 'تمرین ریاضی نهم',
  });
  localSQLiteFallback.savePerformance(createdPlan.id, {
    actual_minutes: 50,
    exercises_count: 15,
    learning_quality: '9',
    completion_status: 'completed',
    notes: 'عالی بود',
  });

  // Preview must detect the dependency accurately
  const depPreview = localSQLiteFallback.getGradeDeletePreview('نهم');
  assert.equal(depPreview.hasDependencies, true);
  assert.equal(depPreview.dependentPlansCount, 1);
  assert.equal(depPreview.dependentPerformancesCount, 1);
  assert.equal(depPreview.dependentSubjects.length, 1);
  assert.equal(depPreview.dependentSubjects[0].subjectId, g9Math.id);

  // Option 1: Delete only unused Grade 9 books -> keeps g9Math, deletes all other Grade 9 books, leaves Grade 7 untouched
  const partialDel = localSQLiteFallback.deleteGradeSubjects('نهم', { skipUsedSubjects: true });
  assert.equal(partialDel.deletedSubjects, g9Before.length - 1);
  assert.equal(partialDel.skippedUsedSubjects, 1);
  assert.equal(partialDel.remainingGradeSubjects, 1);
  const g7AfterPartial = partialDel.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'هفتم');
  const g9AfterPartial = partialDel.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'نهم');
  assert.equal(g7AfterPartial.length, g7Before.length, 'Grade 7 books must stay completely intact');
  assert.equal(g9AfterPartial.length, 1);
  assert.equal(g9AfterPartial[0].id, g9Math.id);

  // Option 2: Delete remaining Grade 9 book -> archives it while preserving historical plan snapshot & performance
  const fullDel = localSQLiteFallback.deleteGradeSubjects('نهم', { skipUsedSubjects: false });
  assert.equal(fullDel.deletedSubjects, 1);
  assert.equal(fullDel.preservedHistoryPlansCount, 1);
  assert.equal(
    fullDel.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'نهم').length,
    0
  );
  assert.equal(
    fullDel.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'هفتم').length,
    g7Before.length
  );

  // Verify past plan & performance log remain intact with snapshots
  const pastPlans = localSQLiteFallback.getPlansByRange('2026-05-01', '2026-05-31');
  assert.equal(pastPlans.length, 1);
  assert.equal(pastPlans[0].subject_name_snapshot, g9Math.name);
  assert.equal(pastPlans[0].unit_title_snapshot, g9Math.units[0].title);
  assert.equal(pastPlans[0].performance?.actual_minutes, 50);

  // Re-importing Grade 9 restores all books and units cleanly
  const reimported = localSQLiteFallback.importGradeSubjects('نهم');
  assert.equal(reimported.addedSubjects, g9Before.length);
  const g9Restored = reimported.subjects.filter((s) => normalizeGradeLevel(s.grade_level) === 'نهم');
  assert.equal(g9Restored.length, g9Before.length);
  assert.ok(g9Restored.every((s) => s.units.length >= 3));
});

test('Student registration saves fatherName, locks userType permanently, and supports direct Super Admin entry/exit', () => {
  installMockBrowserStorage();
  _resetSuperAdminAuthForTests();

  // Direct registration of super_admin works without passcode during development
  const directSuper = registerNewLocalAccount({
    fullName: 'مدیر کل نرم‌افزار',
    username: 'super_admin',
    userType: 'super_admin',
    preferredMode: 'offline',
    forceNewAccount: true,
  });
  assert.equal(directSuper.userType, 'super_admin');

  // Register student with fatherName and gradeLevel
  const student = registerNewLocalAccount({
    fullName: 'مارتیا حسینی',
    fatherName: 'علی',
    username: 'martia_s',
    userType: 'student',
    gradeLevel: 'هفتم',
    schoolName: 'علامه حلی',
    preferredMode: 'offline',
    forceNewAccount: true,
  });

  assert.equal(student.userType, 'student');
  assert.equal(student.fatherName, 'علی');
  assert.equal(student.gradeLevel, 'هفتم');

  // Attempting to mutate role after registration must be ignored
  const updated = updateAccountIdentity({
    fullName: 'مارتیا حسینی جدید',
    fatherName: 'علیرضا',
    userType: 'parent',
  });
  assert.equal(updated.userType, 'student', 'Role must remain locked to student after registration');
  assert.equal(updated.fatherName, 'علیرضا');
  assert.equal(loadUserAccount()?.userType, 'student');

  // Entering Super Admin via helper preserves student account and restores it on exit
  setFirebaseSuperAdminVerified(true);
  const superAdmin = enterVerifiedSuperAdminAccount('مدیر کل نرم‌افزار');
  assert.equal(superAdmin.userType, 'super_admin');
  assert.equal(loadUserAccount()?.userType, 'super_admin');

  const restored = exitSuperAdminAccount();
  assert.equal(restored?.userType, 'student');
  assert.equal(restored?.fullName, 'مارتیا حسینی جدید');
  assert.equal(restored?.fatherName, 'علیرضا');
  _resetSuperAdminAuthForTests();
});

test('RBAC permission matrix enforces student, multi-parent/counselor, and Super Admin (own + inspection) boundaries', () => {
  assert.equal(WORKSPACE_ROLE_LABELS.super_admin, 'مدیر کل نرم‌افزار');

  const studentPerms = resolveEffectivePermissions({
    connectionMode: 'cloud',
    role: 'student',
    membershipStatus: 'active',
    isOwner: true,
  });
  assert.equal(studentPerms.canEditPlans, true);
  assert.equal(studentPerms.canManageSampleData, true);
  assert.equal(studentPerms.canManageMembers, true);
  assert.equal(studentPerms.canManageInvites, true);
  assert.equal(studentPerms.canManageCoefficients, false);
  assert.equal(studentPerms.isSuperAdmin, false);

  const parentReadOnly = resolveEffectivePermissions({
    connectionMode: 'cloud',
    role: 'parent',
    membershipStatus: 'active',
    isOwner: false,
    memberCanEdit: false,
  });
  assert.equal(parentReadOnly.canViewData, true);
  assert.equal(parentReadOnly.canEditPlans, false);
  assert.equal(parentReadOnly.canManageSampleData, false);
  assert.equal(parentReadOnly.isReadOnly, true);

  const counselorEditable = resolveEffectivePermissions({
    connectionMode: 'cloud',
    role: 'counselor',
    membershipStatus: 'active',
    isOwner: false,
    memberCanEdit: true,
  });
  assert.equal(counselorEditable.canEditPlans, true);
  assert.equal(counselorEditable.canManageMembers, false);

  // Invited workspace-scoped manager (isOwner: false) gets workspace management rights ONLY, never super_admin or owner-only close/transfer
  const invitedWorkspaceManager = resolveEffectivePermissions({
    connectionMode: 'cloud',
    role: 'manager',
    membershipStatus: 'active',
    isOwner: false,
    memberCanEdit: true,
  });
  assert.equal(invitedWorkspaceManager.canViewData, true);
  assert.equal(invitedWorkspaceManager.canEditPlans, true);
  assert.equal(invitedWorkspaceManager.canManageCoefficients, true);
  assert.equal(invitedWorkspaceManager.canManageMembers, true);
  assert.equal(invitedWorkspaceManager.canManageInvites, true);
  assert.equal(invitedWorkspaceManager.canManageWorkspaceSettings, true);
  assert.equal(invitedWorkspaceManager.canBackupRestore, true);
  assert.equal(invitedWorkspaceManager.isSuperAdmin, false);
  assert.equal(invitedWorkspaceManager.canTransferOwnership, false);
  assert.equal(invitedWorkspaceManager.canCloseWorkspace, false);

  const superAdminOwn = resolveEffectivePermissions({
    connectionMode: 'offline',
    role: 'super_admin',
    membershipStatus: 'none',
    isOwner: false,
  });
  assert.equal(superAdminOwn.isSuperAdmin, true);
  assert.equal(superAdminOwn.canEditPlans, true);
  assert.equal(superAdminOwn.canManageCoefficients, true);
  assert.equal(superAdminOwn.canManageWorkspaceSettings, true);
  assert.equal(superAdminOwn.canBackupRestore, true);
  assert.equal(superAdminOwn.canManageSampleData, true);
  assert.equal(superAdminOwn.isReadOnly, false);

  // Non-destructive inspection mode: Super Admin inspects student workspace without modifying ownership or pushing writes
  const superAdminInspect = resolveEffectivePermissions({
    connectionMode: 'cloud',
    role: 'super_admin',
    membershipStatus: 'none',
    isOwner: false,
    isInspectingOtherWorkspace: true,
  });
  assert.equal(superAdminInspect.isSuperAdmin, true);
  assert.equal(superAdminInspect.canViewData, true);
  assert.equal(superAdminInspect.canTransferOwnership, false);
  assert.equal(superAdminInspect.canCloseWorkspace, false);
  assert.equal(superAdminInspect.canSyncWithCloud, false);
  assert.equal(superAdminInspect.isReadOnly, true);
});
