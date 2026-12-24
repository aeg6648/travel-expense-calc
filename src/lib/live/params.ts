// Checks what visitors (and scripts) put into the address of the live price
// routes. Numbers outside the range are moved to its edge without a fuss; a date
// that does not exist is an error, because guessing another one would show the
// prices of a trip nobody asked for. Only checked values reach MyRealTrip and
// the cache keys.

import { addDays, isDay } from '@/lib/days';

/** Nobody can book a flight that leaves tomorrow through these searches. */
export const FIRST_DAY = 2;
/** Airlines sell at most 361 days ahead. */
export const LAST_DAY = 361;

/** "3" → 3, "3.7" → 4, "-3" and "500" → the nearest limit, "abc", "1e1" and "" → fallback. */
export function whole(raw: string | null, lo: number, hi: number, fallback: number): number {
  if (raw === null || !/^-?\d{1,9}(\.\d{1,9})?$/.test(raw.trim())) return fallback;
  return Math.min(hi, Math.max(lo, Math.round(Number(raw))));
}

/** A budget in won, or null when it says nothing usable. */
export function won(raw: string | null): number | null {
  if (raw === null || !/^\d{1,12}$/.test(raw.trim())) return null;
  return Math.min(1_000_000_000, Number(raw)) || null;
}

export interface Departure {
  date: string;
  /** the visitor asked for an earlier day than can be searched */
  moved: boolean;
  /** too far ahead: not on sale yet */
  early: boolean;
}

/** null when the address holds something that is not a date. */
export function departure(raw: string | null, today: string, usual = 21): Departure | null {
  if (!raw) return { date: addDays(today, usual), moved: false, early: false };
  if (!isDay(raw)) return null;
  const first = addDays(today, FIRST_DAY);
  if (raw < first) return { date: first, moved: true, early: false };
  return { date: raw, moved: false, early: raw > addDays(today, LAST_DAY) };
}

/** Robots get stored prices only: they would use up the calls that visitors need. */
export function isRobot(req: Request): boolean {
  return /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|kakaotalk-scrap|yeti/i.test(req.headers.get('user-agent') ?? '');
}
