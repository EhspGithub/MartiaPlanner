type Log = { id: string; logged_at?: string; updated_at?: string };

export function newPerformanceId(log: Log | null | undefined) {
  return log?.id && log.logged_at && log.logged_at === log.updated_at ? log.id : null;
}

// Carry event IDs on the existing snapshot. A replay, edit or plan-only change
// cannot create a new ID. Exclude deleted records and cap metadata size.
export function performanceEvents(logs: Log[], ...sources: unknown[]): string[] {
  const present = new Set((Array.isArray(logs) ? logs : []).map(log => log.id));
  const ids = sources.flatMap(source => Array.isArray(source) ? source : []);
  return [...new Set(ids.filter(id => typeof id === 'string' && present.has(id)))].slice(-256);
}

export function unseenPerformances(known: string[] | null, received: string[]) {
  if (known === null) return []; // first join establishes the baseline
  const seen = new Set(known);
  return received.filter(id => !seen.has(id));
}
