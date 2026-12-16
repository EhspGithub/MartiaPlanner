import type { PlanHistory } from '../utils/backupHistory.ts';
/**
 * MartiaPlanner — Intelligent Conflict Detection, Tombstone-Aware & Per-Record Smart Merge Engine
 *
 * Ensures switching between Offline and Cloud (or between Cloud engines / devices):
 * 1. NEVER overwrites data silently
 * 2. NEVER duplicates records
 * 3. NEVER resurrects deleted items (honors soft-delete tombstones)
 * 4. Exposes itemized conflicting records so users can inspect & choose Local vs Cloud per record
 */

export interface SyncTombstone {
  entity_type: string;
  entity_id: string;
  deleted_at: string;
  deleted_by_uid?: string;
}

export interface ConflictingRecordItem {
  key: string; // e.g. "daily_plan:<id>" or "subject:<id>"
  entityType: 'daily_plan' | 'subject';
  id: string;
  title: string;
  date?: string;
  localSummaryText: string;
  remoteSummaryText: string;
  localUpdatedAt: string | null;
  remoteUpdatedAt: string | null;
  recommendedSide: 'local' | 'remote';
}

export interface WorkspaceDiffSummary {
  subjectsCount: number;
  plansCount: number;
  activitiesCount: number;
  educationalRecordsCount: number;
  performancesCount: number;
  tombstonesCount: number;
  latestUpdatedAt: string | null;
}

export interface WorkspaceDiffReport {
  isIdentical: boolean;
  hasConflict: boolean;
  localSummary: WorkspaceDiffSummary;
  remoteSummary: WorkspaceDiffSummary;
  localOnlyPlansCount: number;
  remoteOnlyPlansCount: number;
  bothDifferentPlansCount: number;
  localOnlySubjectsCount: number;
  remoteOnlySubjectsCount: number;
  bothDifferentSubjectsCount: number;
  tombstoneDeletionsCount: number;
  conflictingRecords: ConflictingRecordItem[];
}

export interface SmartMergeResult {
  mergedPayload: any;
  stats: {
    totalSubjects: number;
    totalPlans: number;
    totalPerformances: number;
    addedFromLocal: number;
    addedFromRemote: number;
    conflictsResolvedByTimestamp: number;
    conflictsResolvedManually: number;
    honoredDeletionsCount: number;
  };
}

function unwrapDataRoot(raw: any): any {
  if (!raw || typeof raw !== 'object') return {};
  if (raw.data && typeof raw.data === 'object' && Array.isArray(raw.data.daily_plans)) {
    return raw.data;
  }
  return raw;
}

function getRecordTimestampMs(item: any): number {
  if (!item || typeof item !== 'object') return 0;
  const candidate = item.updated_at || item.logged_at || item.created_at || '';
  if (!candidate) return 0;
  const ms = Date.parse(String(candidate));
  return Number.isNaN(ms) ? 0 : ms;
}

function getLatestTimestampIso(items: any[]): string | null {
  let maxMs = 0;
  let maxIso: string | null = null;
  for (const item of items) {
    const candidate = item?.updated_at || item?.logged_at || item?.created_at || item?.deleted_at;
    if (!candidate) continue;
    const ms = Date.parse(String(candidate));
    if (!Number.isNaN(ms) && ms > maxMs) {
      maxMs = ms;
      maxIso = String(candidate);
    }
  }
  return maxIso;
}

function stableRecordFingerprint(item: any): string {
  if (!item || typeof item !== 'object') return '';
  const { updated_at: _u, ...rest } = item;
  return JSON.stringify(rest);
}

function normalizeBudgetsArray(root: any): any[] {
  if (Array.isArray(root.daily_time_budgets)) {
    return root.daily_time_budgets.filter((b: any) => b && b.plan_date);
  }
  if (root.daily_time_budgets && typeof root.daily_time_budgets === 'object') {
    return Object.values(root.daily_time_budgets).filter((b: any) => b && b.plan_date);
  }
  return [];
}

function normalizeTombstones(root: any): SyncTombstone[] {
  if (!Array.isArray(root.sync_tombstones)) return [];
  return root.sync_tombstones
    .filter((t: any) => t && t.entity_type && t.entity_id && t.deleted_at)
    .map((t: any) => ({
      entity_type: String(t.entity_type),
      entity_id: String(t.entity_id),
      deleted_at: String(t.deleted_at),
      deleted_by_uid: t.deleted_by_uid ? String(t.deleted_by_uid) : 'local',
    }));
}

function buildTombstoneMap(localList: SyncTombstone[], remoteList: SyncTombstone[]): Map<string, SyncTombstone> {
  const map = new Map<string, SyncTombstone>();
  for (const t of [...remoteList, ...localList]) {
    const key = `${t.entity_type}:${t.entity_id}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, t);
    } else {
      const existingMs = Date.parse(existing.deleted_at) || 0;
      const incomingMs = Date.parse(t.deleted_at) || 0;
      if (incomingMs > existingMs) {
        map.set(key, t);
      }
    }
  }
  return map;
}

function isDeletedByTombstone(
  entityType: string,
  item: any,
  tombstoneMap: Map<string, SyncTombstone>,
  keyField = 'id'
): boolean {
  if (!item) return false;
  const entityId = item[keyField] ?? item.id;
  if (!entityId) return false;
  const t = tombstoneMap.get(`${entityType}:${entityId}`);
  if (!t) return false;
  const deletedMs = Date.parse(t.deleted_at) || 0;
  const recordMs = getRecordTimestampMs(item);
  return deletedMs >= recordMs;
}

function hasCollectionDiff(
  localItems: any[],
  remoteItems: any[],
  keyField: string,
  entityType?: string,
  tombstoneMap?: Map<string, SyncTombstone>
): boolean {
  const localMap = new Map<string, any>();
  for (const item of localItems) {
    if (!item || !item[keyField]) continue;
    if (entityType && tombstoneMap && isDeletedByTombstone(entityType, item, tombstoneMap, keyField)) continue;
    localMap.set(String(item[keyField]), item);
  }
  const remoteMap = new Map<string, any>();
  for (const item of remoteItems) {
    if (!item || !item[keyField]) continue;
    if (entityType && tombstoneMap && isDeletedByTombstone(entityType, item, tombstoneMap, keyField)) continue;
    remoteMap.set(String(item[keyField]), item);
  }
  if (localMap.size !== remoteMap.size) return true;
  for (const [key, lItem] of localMap.entries()) {
    const rItem = remoteMap.get(key);
    if (!rItem || stableRecordFingerprint(lItem) !== stableRecordFingerprint(rItem)) {
      return true;
    }
  }
  return false;
}

function formatPlanBrief(plan: any, perf?: any): string {
  const mins = Number(plan?.predicted_minutes || 0);
  const statusFa =
    plan?.status === 'completed'
      ? 'تکمیل‌شده'
      : plan?.status === 'partial'
      ? 'ناقص'
      : 'در انتظار';
  const perfPart = perf ? ` | عملکرد: ${Number(perf.actual_minutes || 0)} دقیقه` : '';
  return `زمان برنامه‌ریزی: ${mins} دقیقه | وضعیت: ${statusFa}${perfPart}`;
}

function buildSummary(root: any): WorkspaceDiffSummary {
  const subjects: any[] = Array.isArray(root.subjects) ? root.subjects : [];
  const units: any[] = Array.isArray(root.subject_units) ? root.subject_units : [];
  const plans: any[] = Array.isArray(root.daily_plans) ? root.daily_plans : [];
  const perfs: any[] = Array.isArray(root.performance_logs) ? root.performance_logs : [];
  const tombstones = normalizeTombstones(root);
  const nonStudyActivities = plans.filter((p) => Number(p?.is_study) === 0).length;

  return {
    subjectsCount: subjects.length,
    plansCount: plans.length,
    activitiesCount: nonStudyActivities > 0 ? nonStudyActivities : plans.length,
    educationalRecordsCount: subjects.length + units.length + perfs.length,
    performancesCount: perfs.length,
    tombstonesCount: tombstones.length,
    latestUpdatedAt: getLatestTimestampIso([...plans, ...perfs, ...tombstones]),
  };
}

export function inspectWorkspaceSyncDiff(localRaw: any, remoteRaw: any): WorkspaceDiffReport {
  const localRoot = unwrapDataRoot(localRaw);
  const remoteRoot = unwrapDataRoot(remoteRaw);

  const localSubjects: any[] = Array.isArray(localRoot.subjects) ? localRoot.subjects : [];
  const remoteSubjects: any[] = Array.isArray(remoteRoot.subjects) ? remoteRoot.subjects : [];

  const localPlans: any[] = Array.isArray(localRoot.daily_plans) ? localRoot.daily_plans : [];
  const remotePlans: any[] = Array.isArray(remoteRoot.daily_plans) ? remoteRoot.daily_plans : [];

  const localPerfs: any[] = Array.isArray(localRoot.performance_logs)
    ? localRoot.performance_logs
    : [];
  const remotePerfs: any[] = Array.isArray(remoteRoot.performance_logs)
    ? remoteRoot.performance_logs
    : [];

  const localTombstones = normalizeTombstones(localRoot);
  const remoteTombstones = normalizeTombstones(remoteRoot);
  const mergedTombstones = buildTombstoneMap(localTombstones, remoteTombstones);

  const localSubjMap = new Map(localSubjects.map((s) => [s.id, s]));
  const remoteSubjMap = new Map(remoteSubjects.map((s) => [s.id, s]));

  let localOnlySubjectsCount = 0;
  let bothDifferentSubjectsCount = 0;
  const conflictingRecords: ConflictingRecordItem[] = [];

  for (const [id, ls] of localSubjMap.entries()) {
    const rs = remoteSubjMap.get(id);
    if (!rs) {
      localOnlySubjectsCount++;
    } else if (stableRecordFingerprint(ls) !== stableRecordFingerprint(rs)) {
      bothDifferentSubjectsCount++;
      const lMs = getRecordTimestampMs(ls);
      const rMs = getRecordTimestampMs(rs);
      conflictingRecords.push({
        key: `subject:${id}`,
        entityType: 'subject',
        id: String(id),
        title: `درس: ${ls.name || rs.name || id}`,
        localSummaryText: `نام: ${ls.name} | پایه: ${ls.grade_level || '—'} | آرشیو: ${ls.is_archived ? 'بله' : 'خیر'}`,
        remoteSummaryText: `نام: ${rs.name} | پایه: ${rs.grade_level || '—'} | آرشیو: ${rs.is_archived ? 'بله' : 'خیر'}`,
        localUpdatedAt: ls.updated_at || ls.created_at || null,
        remoteUpdatedAt: rs.updated_at || rs.created_at || null,
        recommendedSide: lMs >= rMs ? 'local' : 'remote',
      });
    }
  }

  let remoteOnlySubjectsCount = 0;
  for (const id of remoteSubjMap.keys()) {
    if (!localSubjMap.has(id)) remoteOnlySubjectsCount++;
  }

  const localPlanMap = new Map(localPlans.map((p) => [p.id, p]));
  const remotePlanMap = new Map(remotePlans.map((p) => [p.id, p]));
  const localPerfByPlan = new Map(localPerfs.map((pf) => [pf.plan_id, pf]));
  const remotePerfByPlan = new Map(remotePerfs.map((pf) => [pf.plan_id, pf]));

  let localOnlyPlansCount = 0;
  let remoteOnlyPlansCount = 0;
  let bothDifferentPlansCount = 0;
  let tombstoneDeletionsCount = 0;

  for (const [id, lp] of localPlanMap.entries()) {
    const rp = remotePlanMap.get(id);
    if (!rp) {
      if (isDeletedByTombstone('daily_plan', lp, mergedTombstones)) {
        tombstoneDeletionsCount++;
      } else {
        localOnlyPlansCount++;
      }
    } else {
      const lpf = localPerfByPlan.get(id);
      const rpf = remotePerfByPlan.get(id);
      if (
        stableRecordFingerprint(lp) !== stableRecordFingerprint(rp) ||
        stableRecordFingerprint(lpf) !== stableRecordFingerprint(rpf)
      ) {
        bothDifferentPlansCount++;
        const lMs = Math.max(getRecordTimestampMs(lp), getRecordTimestampMs(lpf));
        const rMs = Math.max(getRecordTimestampMs(rp), getRecordTimestampMs(rpf));
        const label =
          lp.subject_name_snapshot ||
          rp.subject_name_snapshot ||
          lp.category_title_snapshot ||
          rp.category_title_snapshot ||
          'فعالیت روزانه';
        conflictingRecords.push({
          key: `daily_plan:${id}`,
          entityType: 'daily_plan',
          id: String(id),
          title: `${label}${lp.unit_title_snapshot ? ` — ${lp.unit_title_snapshot}` : ''}`,
          date: lp.plan_date || rp.plan_date,
          localSummaryText: formatPlanBrief(lp, lpf),
          remoteSummaryText: formatPlanBrief(rp, rpf),
          localUpdatedAt: lpf?.updated_at || lp.updated_at || null,
          remoteUpdatedAt: rpf?.updated_at || rp.updated_at || null,
          recommendedSide: lMs >= rMs ? 'local' : 'remote',
        });
      }
    }
  }

  for (const [id, rp] of remotePlanMap.entries()) {
    if (!localPlanMap.has(id)) {
      if (isDeletedByTombstone('daily_plan', rp, mergedTombstones)) {
        tombstoneDeletionsCount++;
      } else {
        remoteOnlyPlansCount++;
      }
    }
  }

  const hasAuxDiff =
    hasCollectionDiff(
      Array.isArray(localRoot.subject_units) ? localRoot.subject_units : [],
      Array.isArray(remoteRoot.subject_units) ? remoteRoot.subject_units : [],
      'id',
      'subject_unit',
      mergedTombstones
    ) ||
    hasCollectionDiff(
      Array.isArray(localRoot.daily_study_goals) ? localRoot.daily_study_goals : [],
      Array.isArray(remoteRoot.daily_study_goals) ? remoteRoot.daily_study_goals : [],
      'goal_date'
    ) ||
    hasCollectionDiff(
      normalizeBudgetsArray(localRoot),
      normalizeBudgetsArray(remoteRoot),
      'plan_date'
    ) ||
    hasCollectionDiff(
      Array.isArray(localRoot.activity_categories) ? localRoot.activity_categories : [],
      Array.isArray(remoteRoot.activity_categories) ? remoteRoot.activity_categories : [],
      'id',
      'activity_category',
      mergedTombstones
    ) ||
    hasCollectionDiff(
      Array.isArray(localRoot.study_activity_types) ? localRoot.study_activity_types : [],
      Array.isArray(remoteRoot.study_activity_types) ? remoteRoot.study_activity_types : [],
      'id',
      'study_activity_type',
      mergedTombstones
    );

  const isIdentical =
    localOnlyPlansCount === 0 &&
    remoteOnlyPlansCount === 0 &&
    bothDifferentPlansCount === 0 &&
    localOnlySubjectsCount === 0 &&
    remoteOnlySubjectsCount === 0 &&
    bothDifferentSubjectsCount === 0 &&
    tombstoneDeletionsCount === 0 &&
    !hasAuxDiff;

  const hasConflict =
    !isIdentical &&
    ((localOnlyPlansCount > 0 && remoteOnlyPlansCount > 0) ||
      bothDifferentPlansCount > 0 ||
      bothDifferentSubjectsCount > 0 ||
      tombstoneDeletionsCount > 0 ||
      (localOnlyPlansCount > 0 && remotePlans.length > 0));

  return {
    isIdentical,
    hasConflict,
    localSummary: buildSummary(localRoot),
    remoteSummary: buildSummary(remoteRoot),
    localOnlyPlansCount,
    remoteOnlyPlansCount,
    bothDifferentPlansCount,
    localOnlySubjectsCount,
    remoteOnlySubjectsCount,
    bothDifferentSubjectsCount,
    tombstoneDeletionsCount,
    conflictingRecords,
  };
}

function mergeArrayByKey(
  localItems: any[],
  remoteItems: any[],
  keyField: string,
  options?: {
    entityType?: string;
    tombstoneMap?: Map<string, SyncTombstone>;
    perRecordChoices?: Record<string, 'local' | 'remote'>;
    counters?: {
      addedFromLocal: number;
      addedFromRemote: number;
      conflicts: number;
      manualConflicts: number;
      honoredDeletions: number;
    };
  }
): any[] {
  const mergedMap = new Map<string, any>();
  const { entityType, tombstoneMap, perRecordChoices, counters } = options || {};

  for (const rItem of remoteItems) {
    if (!rItem || !rItem[keyField]) continue;
    if (entityType && tombstoneMap && isDeletedByTombstone(entityType, rItem, tombstoneMap, keyField)) {
      if (counters) counters.honoredDeletions++;
      continue;
    }
    mergedMap.set(String(rItem[keyField]), rItem);
    if (counters) counters.addedFromRemote++;
  }

  for (const lItem of localItems) {
    if (!lItem || !lItem[keyField]) continue;
    if (entityType && tombstoneMap && isDeletedByTombstone(entityType, lItem, tombstoneMap, keyField)) {
      if (counters) counters.honoredDeletions++;
      continue;
    }
    const key = String(lItem[keyField]);
    const existing = mergedMap.get(key);
    if (!existing) {
      mergedMap.set(key, lItem);
      if (counters) counters.addedFromLocal++;
    } else {
      const same = stableRecordFingerprint(existing) === stableRecordFingerprint(lItem);
      if (!same) {
        const manualChoice =
          entityType && perRecordChoices ? perRecordChoices[`${entityType}:${key}`] : undefined;
        if (manualChoice === 'local') {
          mergedMap.set(key, lItem);
          if (counters) counters.manualConflicts++;
        } else if (manualChoice === 'remote') {
          mergedMap.set(key, existing);
          if (counters) counters.manualConflicts++;
        } else {
          const localTs = getRecordTimestampMs(lItem);
          const remoteTs = getRecordTimestampMs(existing);
          if (localTs >= remoteTs) {
            mergedMap.set(key, lItem);
          }
          if (counters) counters.conflicts++;
        }
      }
    }
  }

  return Array.from(mergedMap.values());
}

export function smartMergeBackupPayloads(
  localRaw: any,
  remoteRaw: any,
  perRecordChoices?: Record<string, 'local' | 'remote'>
): SmartMergeResult {
  const localRoot = unwrapDataRoot(localRaw);
  const remoteRoot = unwrapDataRoot(remoteRaw);

  const counters = {
    addedFromLocal: 0,
    addedFromRemote: 0,
    conflicts: 0,
    manualConflicts: 0,
    honoredDeletions: 0,
  };

  const tombstoneMap = buildTombstoneMap(
    normalizeTombstones(localRoot),
    normalizeTombstones(remoteRoot)
  );
  const mergedTombstones = Array.from(tombstoneMap.values())
    .sort((a, b) => (Date.parse(b.deleted_at) || 0) - (Date.parse(a.deleted_at) || 0))
    .slice(0, 2000);

  const subjects = mergeArrayByKey(
    Array.isArray(localRoot.subjects) ? localRoot.subjects : [],
    Array.isArray(remoteRoot.subjects) ? remoteRoot.subjects : [],
    'id',
    {
      entityType: 'subject',
      tombstoneMap,
      perRecordChoices,
      counters,
    }
  );

  const subjectUnits = mergeArrayByKey(
    Array.isArray(localRoot.subject_units) ? localRoot.subject_units : [],
    Array.isArray(remoteRoot.subject_units) ? remoteRoot.subject_units : [],
    'id',
    {
      entityType: 'subject_unit',
      tombstoneMap,
      counters,
    }
  );

  const dailyPlans = mergeArrayByKey(
    Array.isArray(localRoot.daily_plans) ? localRoot.daily_plans : [],
    Array.isArray(remoteRoot.daily_plans) ? remoteRoot.daily_plans : [],
    'id',
    {
      entityType: 'daily_plan',
      tombstoneMap,
      perRecordChoices,
      counters,
    }
  );

  const validPlanIds = new Set(dailyPlans.map((p) => String(p.id)));

  // Performance logs deduplicated strictly by plan_id & honoring plan-level user choice
  const perfChoices: Record<string, 'local' | 'remote'> = {};
  if (perRecordChoices) {
    for (const [k, side] of Object.entries(perRecordChoices)) {
      if (k.startsWith('daily_plan:')) {
        perfChoices[`performance_log:${k.slice('daily_plan:'.length)}`] = side;
      }
    }
  }

  const localPerfs = Array.isArray(localRoot.performance_logs) ? localRoot.performance_logs : [];
  const remotePerfs = Array.isArray(remoteRoot.performance_logs)
    ? remoteRoot.performance_logs
    : [];
  const performanceLogs = mergeArrayByKey(localPerfs, remotePerfs, 'plan_id', {
    entityType: 'performance_log',
    tombstoneMap,
    perRecordChoices: perfChoices,
    counters,
  }).filter((pf) => validPlanIds.has(String(pf.plan_id)));

  const activityCategories = mergeArrayByKey(
    Array.isArray(localRoot.activity_categories) ? localRoot.activity_categories : [],
    Array.isArray(remoteRoot.activity_categories) ? remoteRoot.activity_categories : [],
    'id',
    {
      entityType: 'activity_category',
      tombstoneMap,
      counters,
    }
  );

  const studyActivityTypes = mergeArrayByKey(
    Array.isArray(localRoot.study_activity_types) ? localRoot.study_activity_types : [],
    Array.isArray(remoteRoot.study_activity_types) ? remoteRoot.study_activity_types : [],
    'id',
    {
      entityType: 'study_activity_type',
      tombstoneMap,
      counters,
    }
  );

  const priorityLevels = mergeArrayByKey(
    Array.isArray(localRoot.priority_levels) ? localRoot.priority_levels : [],
    Array.isArray(remoteRoot.priority_levels) ? remoteRoot.priority_levels : [],
    'code'
  );

  const dailyTimeBudgets = mergeArrayByKey(
    normalizeBudgetsArray(localRoot),
    normalizeBudgetsArray(remoteRoot),
    'plan_date'
  );

  const dailyStudyGoals = mergeArrayByKey(
    Array.isArray(localRoot.daily_study_goals) ? localRoot.daily_study_goals : [],
    Array.isArray(remoteRoot.daily_study_goals) ? remoteRoot.daily_study_goals : [],
    'goal_date'
  );

  const mergedPrefs = {
    ...(remoteRaw?.client_preferences && typeof remoteRaw.client_preferences === 'object'
      ? remoteRaw.client_preferences
      : {}),
    ...(localRaw?.client_preferences && typeof localRaw.client_preferences === 'object'
      ? localRaw.client_preferences
      : {}),
  };

  // Audit entries are immutable. Retain both histories for surviving plans.
  const audit = new Map<string, PlanHistory>();
  for (const source of [remoteRoot, localRoot]) {
    if (!Array.isArray(source.plan_history_audit)) continue;
    for (const row of source.plan_history_audit) {
      if (row?.id && validPlanIds.has(String(row.plan_id))) audit.set(String(row.id), row);
    }
  }
  const mergedPayload = {
    exportedAt: new Date().toISOString(),
    app: 'MartiaPlanner',
    version: String(localRaw?.version || remoteRaw?.version || '1.51.0'),
    schemaVersion: 2,
    activity_categories: activityCategories,
    study_activity_types: studyActivityTypes,
    priority_levels: priorityLevels,
    subjects,
    subject_units: subjectUnits,
    daily_plans: dailyPlans,
    performance_logs: performanceLogs,
    plan_history_audit: Array.from(audit.values()),
    daily_study_goals: dailyStudyGoals,
    daily_time_budgets: dailyTimeBudgets,
    sync_tombstones: mergedTombstones,
    client_preferences: mergedPrefs,
  };

  return {
    mergedPayload,
    stats: {
      totalSubjects: subjects.length,
      totalPlans: dailyPlans.length,
      totalPerformances: performanceLogs.length,
      addedFromLocal: counters.addedFromLocal,
      addedFromRemote: counters.addedFromRemote,
      conflictsResolvedByTimestamp: counters.conflicts,
      conflictsResolvedManually: counters.manualConflicts,
      honoredDeletionsCount: counters.honoredDeletions,
    },
  };
}
