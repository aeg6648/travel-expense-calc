// The order of activities within a day. Every activity on a day carries its
// position in `order`; each function here returns a new list in which the days
// it touched are numbered 0, 1, 2 … again.

import type { Activity, DayPart, NewActivity } from '@/lib/trips/types';
import { newId } from '@/lib/trips/clean';

const PART_MINUTES: Record<DayPart, number> = { morning: 9 * 60, lunch: 12 * 60, afternoon: 15 * 60, evening: 18 * 60 + 30, night: 21 * 60 };
export const PART_LABELS: Record<DayPart, string> = { morning: '오전', lunch: '점심', afternoon: '오후', evening: '저녁', night: '밤' };

type Timed = Pick<Activity, 'time' | 'part'>;

/** Minutes after midnight, roughly for a time of day, null for neither. */
export function minuteOf(a: Timed): number | null {
  if (/^\d{2}:\d{2}$/.test(a.time)) return Number(a.time.slice(0, 2)) * 60 + Number(a.time.slice(3));
  return a.part ? PART_MINUTES[a.part] : null;
}

export const timeLabel = (a: Timed) => a.time || (a.part ? PART_LABELS[a.part] : '');

// Trips saved before 25 Dec 2026 may have activities without a position. Those
// come after the ones that have one, by time.
function inOrder(a: Activity, b: Activity): number {
  if (a.order !== undefined && b.order !== undefined && a.order !== b.order) return a.order - b.order;
  if ((a.order === undefined) !== (b.order === undefined)) return a.order === undefined ? 1 : -1;
  return (minuteOf(a) ?? -1) - (minuteOf(b) ?? -1);
}

export function activitiesOn(all: Activity[], day: number): Activity[] {
  return all.filter(a => a.day === day).sort(inOrder);
}

function withDay(all: Activity[], day: number, list: Activity[]): Activity[] {
  return [...all.filter(a => a.day !== day), ...list.map((a, order) => ({ ...a, day, order }))];
}

/** Where something at `a`'s time belongs in a day; the end when it has none. */
function slotFor(list: Activity[], a: Timed): number {
  const at = minuteOf(a);
  if (at === null) return list.length;
  const times = list.map(minuteOf);
  // After the last stop that starts no later …
  for (let i = times.length - 1; i >= 0; i--) if (times[i] !== null && times[i]! <= at) return i + 1;
  // … or else before the first one that starts later.
  const next = times.findIndex(t => t !== null && t > at);
  return next === -1 ? list.length : next;
}

function put(all: Activity[], a: Activity): Activity[] {
  const list = activitiesOn(all, a.day);
  const at = slotFor(list, a);
  return withDay(all, a.day, [...list.slice(0, at), a, ...list.slice(at)]);
}

/** Adds activities where their time puts them. */
export function addActivities(all: Activity[], added: (NewActivity | Activity)[]): Activity[] {
  return added.reduce<Activity[]>((list, a) => put(list, { ...a, id: 'id' in a && a.id ? a.id : newId() }), all);
}

export function removeActivity(all: Activity[], id: string): Activity[] {
  const gone = all.find(a => a.id === id);
  return gone ? withDay(all, gone.day, activitiesOn(all, gone.day).filter(a => a.id !== id)) : all;
}

/** Puts a removed activity back where it was. */
export function restoreActivity(all: Activity[], a: Activity): Activity[] {
  if (all.some(x => x.id === a.id)) return all;
  const list = activitiesOn(all, a.day);
  const at = Math.min(a.order ?? list.length, list.length);
  return withDay(all, a.day, [...list.slice(0, at), a, ...list.slice(at)]);
}

/** Saves an edited activity. It only changes place when its day or time did. */
export function replaceActivity(all: Activity[], next: Activity): Activity[] {
  const old = all.find(a => a.id === next.id);
  if (!old) return all;
  if (old.day === next.day && old.time === next.time && old.part === next.part) {
    return all.map(a => (a.id === next.id ? { ...next, order: old.order } : a));
  }
  return put(removeActivity(all, next.id), next);
}

/** Puts an activity on `day` in front of `beforeId`, or at the end. */
export function placeActivity(all: Activity[], id: string, day: number, beforeId: string | null): Activity[] {
  const moved = all.find(a => a.id === id);
  if (!moved || beforeId === id) return all;
  const rest = removeActivity(all, id);
  const list = activitiesOn(rest, day);
  const at = beforeId === null ? list.length : list.findIndex(a => a.id === beforeId);
  if (at === -1) return all;
  return withDay(rest, day, [...list.slice(0, at), { ...moved, day }, ...list.slice(at)]);
}

/** Moves an activity one place up (-1) or down (1) within its day. */
export function stepActivity(all: Activity[], id: string, step: -1 | 1): Activity[] {
  const moved = all.find(a => a.id === id);
  if (!moved) return all;
  const list = activitiesOn(all, moved.day);
  const from = list.findIndex(a => a.id === id);
  const to = from + step;
  if (to < 0 || to >= list.length) return all;
  [list[from], list[to]] = [list[to], list[from]];
  return withDay(all, moved.day, list);
}

/** Moves an activity to another day, to where its time puts it. */
export function changeDay(all: Activity[], id: string, day: number): Activity[] {
  const moved = all.find(a => a.id === id);
  return moved && moved.day !== day ? put(removeActivity(all, id), { ...moved, day }) : all;
}

/**
 * Gives a day the order `ids`. The day's times stay where they were, so the
 * first stop still starts at the first time.
 */
export function reorderDay(all: Activity[], day: number, ids: string[]): Activity[] {
  const list = activitiesOn(all, day);
  const next = ids.map(id => list.find(a => a.id === id)).filter((a): a is Activity => a !== undefined);
  if (next.length !== list.length) return all;
  return withDay(all, day, next.map((a, i) => ({ ...a, time: list[i].time, part: list[i].part })));
}

/** Activities after the last day of a trip. */
export const beyond = (all: Activity[], days: number) => all.filter(a => a.day > days);

const plain = (s: string) => s.normalize('NFC').toLowerCase().replace(/[\s·・,.()[\]'"~\-–—]/g, '');

/** Splits new activities into ones to add and ones already on the same day. */
export function withoutRepeats<T extends Pick<Activity, 'day' | 'title'>>(all: Activity[], added: T[]): { fresh: T[]; repeats: T[] } {
  const seen = new Set(all.map(a => `${a.day}|${plain(a.title)}`));
  const fresh: T[] = [];
  const repeats: T[] = [];
  for (const a of added) {
    const key = `${a.day}|${plain(a.title)}`;
    (seen.has(key) ? repeats : fresh).push(a);
    seen.add(key);
  }
  return { fresh, repeats };
}
