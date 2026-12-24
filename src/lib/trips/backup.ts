// Backup file with trips in it, and reading one back.

import { cleanTrips, newId } from '@/lib/trips/clean';
import type { Trip } from '@/lib/trips/types';

const MARK = 'tripb-trips';
const MAX_BYTES = 10_000_000;

export function backupText(trips: Trip[], now = new Date()): string {
  return JSON.stringify({ kind: MARK, version: 1, savedAt: now.toISOString(), trips }, null, 1);
}

export type BackupProblem = 'too-big' | 'not-backup' | 'empty';

export function readBackup(text: string): { trips: Trip[]; dropped: number } | { problem: BackupProblem } {
  if (text.length > MAX_BYTES) return { problem: 'too-big' };
  let data: unknown;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { return { problem: 'not-backup' }; }
  const marked = typeof data === 'object' && data !== null && (data as { kind?: unknown }).kind === MARK;
  // A bare list is what the browser itself stores (the "original" download).
  const list = marked ? (data as { trips?: unknown }).trips : data;
  if (!Array.isArray(list)) return { problem: 'not-backup' };
  const { trips, dropped } = cleanTrips(list);
  return trips.length === 0 ? { problem: 'empty' } : { trips, dropped };
}

export interface RestorePlan {
  /** Not on this device yet. */
  fresh: Trip[];
  /** Here already with other contents. */
  changed: Trip[];
  /** Here already, exactly the same. */
  same: number;
}

const content = (t: Trip) => JSON.stringify({ ...t, updatedAt: undefined, share: undefined });

export function planRestore(existing: Trip[], incoming: Trip[]): RestorePlan {
  const here = new Map(existing.map(t => [t.id, t]));
  const plan: RestorePlan = { fresh: [], changed: [], same: 0 };
  for (const t of incoming) {
    const twin = here.get(t.id);
    if (!twin) plan.fresh.push(t);
    else if (content(twin) === content(t)) plan.same += 1;
    else plan.changed.push(t);
  }
  return plan;
}

/** `both` keeps the trip that is here and adds the one from the file next to it. */
export function applyRestore(existing: Trip[], plan: RestorePlan, changed: 'both' | 'replace' | 'skip'): Trip[] {
  const replacing = new Map(changed === 'replace' ? plan.changed.map(t => [t.id, t]) : []);
  const copies = changed === 'both'
    // A copy of its own must not be able to overwrite the shared page.
    ? plan.changed.map(t => ({ ...t, id: newId(), name: `${t.name} (백업)`, share: undefined }))
    : [];
  return [...plan.fresh, ...copies, ...existing.map(t => replacing.get(t.id) ?? t)];
}
