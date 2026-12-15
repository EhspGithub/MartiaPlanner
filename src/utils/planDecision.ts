import type { DailyPlanItem } from '../types';
export const reasons = ['اهمال‌کاری', 'تغییر برنامه', 'بیماری', 'کمبود وقت', 'سایر دلایل'];
export type Decision = { kind: 'move' | 'skip' | 'cancel'; from: string; to?: string; reason: string };
type Event = {
  from_date: string;
  to_date?: string;
  transferred_at: string;
  kind?: Decision['kind'];
  reason?: string;
};

export function history(p: Pick<DailyPlanItem, 'transfer_history_json'>): Event[] {
  try {
    const rows = JSON.parse(p.transfer_history_json || '[]');
    return Array.isArray(rows) ? rows.filter((r) => r && typeof r.from_date === 'string') : [];
  } catch {
    return [];
  }
}
export function closed(p: DailyPlanItem) {
  if (p.performance) return;
  const last = history(p).at(-1);
  if (last?.from_date === p.plan_date && (last.kind === 'cancel' || last.kind === 'skip')) return last;
}
export const unresolved = (p: DailyPlanItem) => p.status === 'pending' && !p.performance && !closed(p);
export function decide(p: DailyPlanItem, d: Decision, now: string, order: number) {
  if (!unresolved(p) || p.plan_date !== d.from)
    throw Error('وضعیت فعالیت تغییر کرده است. صفحه را تازه کنید.');
  if (
    !['move', 'skip', 'cancel'].includes(d.kind) ||
    typeof d.reason !== 'string' ||
    !d.reason.trim() ||
    d.reason.length > 80
  )
    throw Error('علت را مشخص کنید.');
  const moving = d.kind === 'move';
  const to = moving ? d.to : p.plan_date;
  if (
    !to ||
    !/^\d{4}-\d\d-\d\d$/.test(to) ||
    !Number.isFinite(Date.parse(to)) ||
    new Date(to).toISOString().slice(0, 10) !== to ||
    (moving && to <= d.from)
  )
    throw Error('روز مقصد باید بعد از روز مبدأ باشد.');
  const rows = JSON.parse(p.transfer_history_json || '[]');
  if (!Array.isArray(rows)) throw Error('سوابق انتقال قابل خواندن نیست.');
  rows.push({
    from_date: d.from,
    to_date: moving ? to : undefined,
    transferred_at: now,
    kind: d.kind,
    reason: d.reason.trim(),
  });
  return {
    plan_date: to,
    transfer_history_json: JSON.stringify(rows),
    updated_at: now,
    transferred_from_date: moving ? d.from : (p.transferred_from_date ?? null),
    transfer_count: Number(p.transfer_count || 0) + Number(moving),
    custom_sort_order: moving ? order : p.custom_sort_order,
  };
}
