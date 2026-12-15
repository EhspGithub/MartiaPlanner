export interface PlanHistory {
  id: string;
  plan_id: string;
  previous_predicted_minutes: number;
  new_predicted_minutes: number;
  changed_at: string;
  reason: string;
}

// Reject a broken association before replacing live tables. Older backups can omit audit rows.
export function backupHistoryError(data: Record<string, any>): string | null {
  for (const key of ['subject_units', 'daily_study_goals', 'activity_categories', 'study_activity_types', 'priority_levels', 'sync_tombstones']) {
    if (data[key] !== undefined && !Array.isArray(data[key])) return 'ساختار جدول پشتیبان نامعتبر است.';
  }
  if (data.daily_time_budgets != null && typeof data.daily_time_budgets !== 'object') return 'ساختار زمان‌های پشتیبان نامعتبر است.';
  const plans = new Set<string>();
  for (const plan of data.daily_plans) {
    if (!plan?.id || !plan.plan_date || plans.has(String(plan.id))) return 'برنامهٔ نامعتبر یا تکراری در پشتیبان وجود دارد.';
    plans.add(String(plan.id));
  }
  for (const key of ['performance_logs', 'plan_history_audit']) {
    const entries = data[key];
    if (entries === undefined) continue;
    if (!Array.isArray(entries)) return 'ساختار سوابق پشتیبان معتبر نیست.';
    const ids = new Set<string>();
    const logged = new Set<string>();
    for (const entry of entries) {
      const plan = String(entry?.plan_id);
      if (!entry?.id || !plans.has(plan) || ids.has(String(entry.id)) ||
          (key === 'performance_logs' && logged.has(plan))) {
        return 'پشتیبان حاوی سابقهٔ تکراری یا بدون برنامه است. بازیابی متوقف شد.';
      }
      ids.add(String(entry.id));
      logged.add(plan);
    }
  }
  return null;
}
