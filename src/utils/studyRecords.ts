import type { DailyPlanItem } from '../types.ts';

// A plan is one observation, even if a sync or joined query returned it twice.
export function uniquePlans(plans: DailyPlanItem[]): DailyPlanItem[] {
  const seen = new Set<string>();
  return plans.filter((plan) => {
    if (!plan.id) return true;
    if (seen.has(plan.id)) return false;
    seen.add(plan.id);
    return true;
  });
}

export function plannedMinutes(plan: DailyPlanItem): number {
  return Math.max(0, Number(plan.initial_predicted_minutes ?? plan.predicted_minutes ?? 0));
}

export function normalizeTitle(title?: string | null): string {
  return (title ?? '').replace(/[\u064B-\u065F\u0670\u200B-\u200D\uFEFF]/g, '')
    .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/ۀ|ة/g, 'ه')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

type SubjectRef = { id: string; name: string; grade_level?: string; is_archived?: number };

// A legacy name is safe only when it identifies a single active subject.
export function groupStudyPlans(subjects: SubjectRef[], plans: DailyPlanItem[]) {
  const groups = new Map<string, { id: string; name: string; gradeLevel: string; plans: DailyPlanItem[] }>();
  const byName = new Map<string, string | null>();
  for (const s of subjects) {
    if (Number(s.is_archived ?? 0) !== 0) continue;
    groups.set(s.id, { id: s.id, name: s.name, gradeLevel: s.grade_level || 'هشتم', plans: [] });
    const name = normalizeTitle(s.name);
    if (name) byName.set(name, byName.has(name) ? null : s.id);
  }
  for (const p of uniquePlans(plans)) {
    if (Number(p.is_study) !== 1) continue;
    const name = p.subject_name_snapshot?.trim() || 'نامشخص';
    const key = normalizeTitle(name);
    const id = p.subject_id || byName.get(key) || `hist-${key}`;
    let group = groups.get(id);
    if (!group) {
      group = { id, name, gradeLevel: 'هشتم', plans: [] };
      groups.set(id, group);
    }
    group.plans.push(p);
  }
  return groups;
}

export function hasStudyEffort(plan: DailyPlanItem): boolean {
  return Number(plan.performance?.actual_minutes) > 0 || Number(plan.performance?.exercises_count) > 0;
}
