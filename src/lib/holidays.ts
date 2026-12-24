// Korean public holidays, the long weekends they make, and what they do to
// fares. Dates are handled as plain calendar days (never as local times), so a
// visitor abroad and the server always get the same answer.
//
// Sources
//   2027: 우주항공청공고 제2026-0078호 "2027년 월력요항" (2026-06-29)
//   2026: 월력요항 2026 plus the April 2026 amendment that made 노동절 and
//         제헌절 public holidays
//   Fares: measured, see lib/fares.ts

import type { HolidayInfo } from '@/types/travel';
import { dayFareFactor, type FareZone } from '@/lib/fares';

/** Every red day except ordinary Sundays. Substitute days carry the same name. */
const HOLIDAYS: Record<string, string> = {
  '2026-01-01': '신정',
  '2026-02-16': '설날', '2026-02-17': '설날', '2026-02-18': '설날',
  '2026-03-01': '삼일절', '2026-03-02': '삼일절',
  '2026-05-01': '노동절', '2026-05-05': '어린이날',
  '2026-05-24': '부처님오신날', '2026-05-25': '부처님오신날',
  '2026-06-03': '지방선거', '2026-06-06': '현충일', '2026-07-17': '제헌절',
  '2026-08-15': '광복절', '2026-08-17': '광복절',
  '2026-09-24': '추석', '2026-09-25': '추석', '2026-09-26': '추석',
  '2026-10-03': '개천절', '2026-10-05': '개천절', '2026-10-09': '한글날',
  '2026-12-25': '성탄절',
  '2027-01-01': '신정',
  '2027-02-06': '설날', '2027-02-07': '설날', '2027-02-08': '설날', '2027-02-09': '설날',
  '2027-03-01': '삼일절',
  '2027-05-01': '노동절', '2027-05-03': '노동절', '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날', '2027-06-06': '현충일',
  '2027-07-17': '제헌절', '2027-07-19': '제헌절',
  '2027-08-15': '광복절', '2027-08-16': '광복절',
  '2027-09-14': '추석', '2027-09-15': '추석', '2027-09-16': '추석',
  '2027-10-03': '개천절', '2027-10-04': '개천절',
  '2027-10-09': '한글날', '2027-10-11': '한글날',
  '2027-12-25': '성탄절', '2027-12-27': '성탄절',
  '2028-01-01': '신정',
};
/** The calendar is complete up to here; later years are not announced yet. */
export const HOLIDAYS_UNTIL = '2027-12-31';

const DAY = 86_400_000;

/** "2027-02-06" → days since 1970, or null when it is not a real date. */
function dayNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = Date.parse(`${date}T00:00:00Z`);
  // "2027-02-30" parses to March in some engines.
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== date) return null;
  return t / DAY;
}
const dateOf = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
/** 0 = Sunday. */
const weekday = (n: number) => (n + 4) % 7;
const isWeekend = (n: number) => weekday(n) === 0 || weekday(n) === 6;
const isDayOff = (n: number) => isWeekend(n) || dateOf(n) in HOLIDAYS;

/** Weekend or public holiday. */
export function isOff(date: string): boolean {
  const n = dayNumber(date);
  return n !== null && isDayOff(n);
}

export interface HolidayBreak {
  /** "설날", "노동절", … (first holiday in the run) */
  name: string;
  start: string;
  end: string;
  days: number;
}

/** Public holidays of a year that fall on a working day, substitutes included. */
export function weekdayHolidays(year: number): number {
  return Object.keys(HOLIDAYS).filter(d => d.startsWith(`${year}-`) && !isWeekend(dayNumber(d)!)).length;
}

/** Name of the public holiday on this day, if any. */
export function holidayName(date: string): string | null {
  return HOLIDAYS[date] ?? null;
}

const breaksCache: HolidayBreak[] = (() => {
  const out: HolidayBreak[] = [];
  for (const date of Object.keys(HOLIDAYS).sort()) {
    if (out.length && date <= out[out.length - 1].end) continue;
    const n = dayNumber(date)!;
    let from = n; let to = n;
    while (isDayOff(from - 1)) from--;
    while (isDayOff(to + 1)) to++;
    out.push({ name: HOLIDAYS[date], start: dateOf(from), end: dateOf(to), days: to - from + 1 });
  }
  return out;
})();

/** Runs of days off around public holidays, weekends included, oldest first. */
export function holidayBreaks(from?: string, minDays = 3): HolidayBreak[] {
  return breaksCache.filter(b => b.days >= minDays && (!from || b.end >= from));
}

/** The holiday break a departure on this day is part of: the run itself or the day before it. */
export function breakFor(date: string): HolidayBreak | null {
  const n = dayNumber(date);
  if (n === null) return null;
  const next = dateOf(n + 1);
  return breaksCache.find(b => (date >= b.start && date <= b.end) || next === b.start) ?? null;
}

/** Working days from start to end, both included: the leave a trip costs. */
export function workdays(start: string, end: string): number {
  const a = dayNumber(start); const b = dayNumber(end);
  if (a === null || b === null) return 0;
  let n = 0;
  for (let d = a; d <= b; d++) if (!isDayOff(d)) n++;
  return n;
}

export interface LeavePlan {
  start: string;
  end: string;
  /** consecutive days off, leave included */
  days: number;
  /** working days to take off */
  leave: string[];
  /** names of the public holidays inside, in order */
  holidays: string[];
}

/** Days off in a row that N days of leave give in a week without holidays. */
const ORDINARY_RUN = [2, 3, 4, 5, 6, 9];

/**
 * The longest breaks `leaveDays` days of annual leave (0-5) can make around
 * public holidays, longest first. One entry per group of holidays; ties go to
 * the plan that keeps the leave after the holiday, then to the earlier one.
 */
export function leavePlans(leaveDays: number, from: string, to: string = HOLIDAYS_UNTIL): LeavePlan[] {
  const first = dayNumber(from); const last = dayNumber(to);
  if (first === null || last === null || leaveDays < 0 || leaveDays >= ORDINARY_RUN.length) return [];
  const best = new Map<string, LeavePlan>();
  for (let s = first; s <= last; s++) {
    // A run that could start a day earlier for free is counted from that day.
    if (isDayOff(s - 1) && s > first) continue;
    const leave: string[] = [];
    const names: string[] = [];
    let e = s;
    while (e <= last) {
      if (!isDayOff(e)) {
        if (leave.length === leaveDays) break;
        leave.push(dateOf(e));
      }
      const h = HOLIDAYS[dateOf(e)];
      if (h && !isWeekend(e) && !names.includes(h)) names.push(h);
      e++;
    }
    const days = e - s;
    if (!names.length || leave.length < leaveDays || days <= ORDINARY_RUN[leaveDays]) continue;
    const plan: LeavePlan = { start: dateOf(s), end: dateOf(e - 1), days, leave, holidays: names };
    const key = names.join('·');
    const old = best.get(key);
    const leaveFirst = (p: LeavePlan) => p.leave.filter(d => d < p.end && !(dateOf(dayNumber(d)! - 1) in HOLIDAYS)).length;
    if (!old || days > old.days || (days === old.days && leaveFirst(plan) < leaveFirst(old))) best.set(key, plan);
  }
  const plans = [...best.values()];
  return plans
    // "노동절" alone says nothing new next to "노동절·어린이날" with the same leave.
    .filter(p => !plans.some(q => q !== p && q.days >= p.days && q.holidays.length > p.holidays.length && p.holidays.every(x => q.holidays.includes(x))))
    .sort((a, b) => b.days - a.days || (a.start < b.start ? -1 : 1));
}

const LUNAR = new Set(['설날', '추석']);

/** A departure day this much above an ordinary day of its month is worth a warning. */
const WARN_FROM = 1.15;

/**
 * Warning for a departure day that is dearer than usual because of a holiday or
 * the peak season. Days that belong to a holiday but are not dearer (typically
 * the last days of a long weekend) return null.
 */
export function getHolidayInfo(date: string, zone: FareZone = 'all'): HolidayInfo | null {
  const n = dayNumber(date);
  if (n === null) return null;
  const factor = dayFareFactor(date, zone);
  if (factor < WARN_FROM) return null;
  // The day itself, or up to two days before a holiday.
  const near = [0, 1, 2].map(k => breakFor(dateOf(n + k))).find(b => b !== null) ?? null;
  const mmdd = date.slice(5);
  if (near) {
    return {
      date,
      name: near.days >= 3 ? `${near.name} 연휴` : near.name,
      type: LUNAR.has(near.name) ? 'lunar' : 'national',
      priceMultiplier: factor,
    };
  }
  if (mmdd >= '12-20' || mmdd <= '01-05') return { date, name: '연말연시', type: 'holiday_season', priceMultiplier: factor };
  if (mmdd >= '07-10' && mmdd <= '08-20') return { date, name: '여름 휴가철', type: 'holiday_season', priceMultiplier: factor };
  return null;
}

export function getUpcomingHolidays(year: number): HolidayInfo[] {
  return Object.entries(HOLIDAYS)
    .filter(([date], i, all) => date.startsWith(`${year}-`) && all[i - 1]?.[1] !== HOLIDAYS[date])
    .map(([date, name]) => ({
      date, name,
      type: LUNAR.has(name) ? 'lunar' as const : 'national' as const,
      priceMultiplier: dayFareFactor(date),
    }));
}
