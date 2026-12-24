// Calendar arithmetic for trips. A trip date is a day on the calendar, not a
// moment in time: 14 January stays 14 January wherever the visitor's clock is.
// `new Date('2027-01-14')` means midnight in London, which is still 13 January
// in New York, so dates are never parsed that way here.

import { MAX_DAYS, type Trip } from '@/lib/trips/types';

const DAY_MS = 86_400_000;

/** Days since 1970 for a YYYY-MM-DD date, or null if it is not a real date. */
export function dayNumber(date: string | undefined): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date ?? '');
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const at = Date.UTC(y, mo - 1, d);
  const back = new Date(at);
  if (y < 1970 || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return at / DAY_MS;
}

export function fromDayNumber(n: number): string {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const n = dayNumber(date);
  return n === null ? '' : fromDayNumber(n + days);
}

/** Today's date where the visitor is. */
export function localToday(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

type Dated = Pick<Trip, 'startDate' | 'endDate' | 'nights'>;

/** Calendar days in the trip. Leaving and returning on one day is 1 day. */
export function tripDayCount(trip: Dated): number {
  const start = dayNumber(trip.startDate);
  const end = dayNumber(trip.endDate);
  if (start !== null && end !== null) return Math.min(MAX_DAYS, Math.max(1, end - start + 1));
  return Math.min(MAX_DAYS, Math.max(1, (trip.nights ?? 0) + 1));
}

/** "3박 4일", or "당일" for a day trip. */
export function lengthLabel(days: number): string {
  return days <= 1 ? '당일' : `${days - 1}박 ${days}일`;
}

/** The calendar date of day `day` (counted from 1), or ''. */
export function dateOfDay(trip: Dated, day: number): string {
  return dayNumber(trip.startDate) === null ? '' : addDays(trip.startDate, day - 1);
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "1월 14일 (목)" */
export function dateLabel(date: string): string {
  const n = dayNumber(date);
  if (n === null) return '';
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일 (${WEEKDAYS[(n + 4) % 7]})`;
}

/** "1/14" for tight places. */
export function shortDate(date: string): string {
  if (dayNumber(date) === null) return '';
  const [, m, d] = date.split('-').map(Number);
  return `${m}/${d}`;
}

/** "2027.1.14 (목) ~ 1.17 (일)" */
export function rangeLabel(trip: Dated): string {
  const start = dayNumber(trip.startDate);
  if (start === null) return '';
  const part = (date: string, withYear: boolean) => {
    const [y, m, d] = date.split('-').map(Number);
    return `${withYear ? `${y}.` : ''}${m}.${d} (${WEEKDAYS[(dayNumber(date)! + 4) % 7]})`;
  };
  const end = dayNumber(trip.endDate);
  if (end === null || end <= start) return part(trip.startDate, true);
  return `${part(trip.startDate, true)} ~ ${part(trip.endDate, trip.endDate.slice(0, 4) !== trip.startDate.slice(0, 4))}`;
}

export type Phase =
  | { kind: 'before'; days: number }
  | { kind: 'during'; day: number; total: number }
  | { kind: 'after'; days: number };

/** Where `today` falls relative to the trip, or null without a start date. */
export function phaseOf(trip: Dated, today: string): Phase | null {
  const start = dayNumber(trip.startDate);
  const now = dayNumber(today);
  if (start === null || now === null) return null;
  const total = tripDayCount(trip);
  if (now < start) return { kind: 'before', days: start - now };
  if (now >= start + total) return { kind: 'after', days: now - (start + total - 1) };
  return { kind: 'during', day: now - start + 1, total };
}

export function phaseLabel(phase: Phase): string {
  if (phase.kind === 'before') return `D-${phase.days}`;
  if (phase.kind === 'after') return `다녀온 지 ${phase.days}일`;
  return phase.total === 1 ? '오늘 떠나요' : `여행 중 · Day ${phase.day}/${phase.total}`;
}

/** Trips under way first, then the next one to leave, undated ones, past ones. */
export function compareTrips(a: Trip, b: Trip, today: string): number {
  const rank = (t: Trip): [number, number] => {
    const p = phaseOf(t, today);
    if (!p) return [2, 0];
    if (p.kind === 'during') return [0, p.day];
    return p.kind === 'before' ? [1, p.days] : [3, p.days];
  };
  const [ra, na] = rank(a);
  const [rb, nb] = rank(b);
  return ra - rb || na - nb || (b.createdAt ?? '').localeCompare(a.createdAt ?? '');
}
