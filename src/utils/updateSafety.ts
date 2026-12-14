import { hasUnpersistedChanges } from './safeStorage.ts';

export const LOCAL_DATA_KEY = 'martia_planner_sqlite_v1';

export function parseLocalData(raw: string): unknown {
  const data = JSON.parse(raw);
  if (!data || ![undefined, 1, 2].includes(data.version) ||
      !['categories', 'studyTypes', 'priorities', 'subjects', 'units', 'plans', 'performances']
        .every(key => Array.isArray(data[key]))) {
    throw new Error('invalid-data');
  }
  return data;
}

function readSnapshot() {
  if (hasUnpersistedChanges()) throw new Error('unsaved');
  const raw = localStorage.getItem(LOCAL_DATA_KEY);
  if (raw !== null) parseLocalData(raw);
  const values: Record<string, string> = {};
  for (const key of Object.keys(localStorage).sort()) {
    if (key === LOCAL_DATA_KEY || /^martia_(user_account_|micro_celebrations_|daily_goal_|theme_|appearance_|analytics_|motivational_|fired_|smart_reminder_|notification_|profile_|student_|connection_mode_)/.test(key)) {
      values[key] = localStorage.getItem(key)!;
    }
  }
  return JSON.stringify(values);
}

// Keep one local recovery point independent of the application's live keys.
export async function snapshotBeforeInstall(pending: () => boolean) {
  if (pending()) throw new Error('unsaved');
  const snapshot = readSnapshot();
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('martia-update-recovery', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('snapshots');
    request.onerror = request.onblocked = () => reject(new Error('backup'));
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction('snapshots', 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(new Error('backup'));
        tx.objectStore('snapshots').put(snapshot, LOCAL_DATA_KEY in JSON.parse(snapshot) ? 'previous' : 'preferences');
      } catch (error) { reject(error); }
      finally { db.close(); }
    };
  });
  if (pending() || readSnapshot() !== snapshot) throw new Error('unsaved');
}
