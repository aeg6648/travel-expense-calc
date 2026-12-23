// Checks what a browser sent before it is stored. Anything that is not
// expected is dropped, so the store can only ever hold listed events with
// short, known-shape values.

import { COUNTRIES } from '@/lib/travel-data';
import { isEventName, type Batch } from '@/lib/usage/events';
import { APP_NAMES, SOURCE_NAMES, pathLabel } from '@/lib/usage/values';

// City names the site itself shows. No other non-ASCII text is ever kept.
const CITY_NAMES = new Set(COUNTRIES.flatMap(c => c.cities ?? []));

const MAX_EVENTS = 60;
const SAFE_VALUE = /^[A-Za-z0-9_+:~./-]{0,80}$/;
const PATH_EVENTS = new Set(['pv', 'link', 'menu', 'footer', 'season_strip']);

const flag = (x: unknown): 0 | 1 => (x === 1 ? 1 : 0);
const whole = (x: unknown, min: number, max: number): number => {
  const n = Math.round(Number(x));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

export function cleanBatch(raw: unknown): Omit<Batch, 't' | 'c' | 'o'> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.s !== 'string' || !/^[a-z0-9]{10}$/.test(b.s)) return null;
  if (!Array.isArray(b.e)) return null;

  const events: Batch['e'] = [];
  for (const item of b.e.slice(0, MAX_EVENTS)) {
    if (!Array.isArray(item)) continue;
    const [name, value, age] = item as unknown[];
    if (!isEventName(name) || typeof value !== 'string') continue;
    if (name === 'leave' && !/^\d{1,5}:\d{1,3}$/.test(value)) continue;
    let kept = '';
    if (PATH_EVENTS.has(name)) kept = value.startsWith('/') ? pathLabel(value) : SAFE_VALUE.test(value) ? value : '';
    else if (SAFE_VALUE.test(value) || CITY_NAMES.has(value.replace(/^city:/, ''))) kept = value;
    events.push([name, kept, whole(age, 0, 86_400)]);
  }
  if (events.length === 0) return null;

  return {
    s: b.s,
    q: whole(b.q, 0, 9_999),
    v: whole(b.v, 1, 999),
    d: b.d === 'm' || b.d === 't' ? b.d : 'd',
    r: SOURCE_NAMES.includes(String(b.r)) ? String(b.r) : 'other',
    a: APP_NAMES.includes(String(b.a)) ? String(b.a) : '',
    l: flag(b.l),
    w: flag(b.w),
    h: flag(b.h),
    e: events,
  };
}
