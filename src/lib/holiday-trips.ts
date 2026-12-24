// Everything the /holiday pages show, computed from the public holiday
// calendar (holidays.ts) and the measured fares of each departure day
// (fares-daily.ts). Server only.

import { CITIES, type City } from '@/lib/destinations';
import { holidayBreaks, holidayName, isOff, leavePlans, workdays, type LeavePlan } from '@/lib/holidays';
import { fareOn } from '@/lib/fares-daily';
import { FARES_CHECKED_AT, measuredDay, monthFare, routeFares, type FareZone } from '@/lib/fares';
import { addDays } from '@/lib/utils';

export interface HolidayTrip {
  slug: string;
  /** "설 연휴" */
  name: string;
  year: number;
  /** public holidays and the weekend they touch */
  start: string;
  end: string;
  /** departure days worth looking at */
  from: string;
  to: string;
  /** one line on how the days fall this year */
  shape: string;
}

// One address per holiday, reused every year.
export const HOLIDAY_TRIPS: HolidayTrip[] = [
  { slug: 'seollal', name: '설 연휴', year: 2027, start: '2027-02-06', end: '2027-02-09', from: '2027-02-04', to: '2027-02-10', shape: '설날(2월 7일)이 일요일이라 9일 화요일이 대체공휴일이에요.' },
  { slug: 'samiljeol', name: '삼일절 연휴', year: 2027, start: '2027-02-27', end: '2027-03-01', from: '2027-02-25', to: '2027-03-02', shape: '3월 1일이 월요일이라 주말과 붙어 3일을 쉬어요.' },
  { slug: 'may', name: '5월 연휴', year: 2027, start: '2027-05-01', end: '2027-05-05', from: '2027-04-29', to: '2027-05-05', shape: '노동절(1일)이 토요일이라 3일 월요일이 대체공휴일이에요. 4일 화요일 하루만 쉬면 어린이날까지 이어져요.' },
  { slug: 'buddha', name: '부처님오신날 연휴', year: 2027, start: '2027-05-13', end: '2027-05-16', from: '2027-05-12', to: '2027-05-16', shape: '5월 13일이 목요일이라 14일 금요일 하루를 쉬면 4일이 돼요.' },
  { slug: 'july', name: '제헌절 연휴', year: 2027, start: '2027-07-17', end: '2027-07-19', from: '2027-07-15', to: '2027-07-20', shape: '제헌절(17일)이 토요일이라 19일 월요일이 대체공휴일이에요.' },
  { slug: 'august', name: '광복절 연휴', year: 2027, start: '2027-08-14', end: '2027-08-16', from: '2027-08-12', to: '2027-08-17', shape: '광복절(15일)이 일요일이라 16일 월요일이 대체공휴일이에요.' },
  { slug: 'chuseok', name: '추석 연휴', year: 2027, start: '2027-09-14', end: '2027-09-16', from: '2027-09-10', to: '2027-09-16', shape: '화·수·목 3일이라 13일 월요일과 17일 금요일을 쉬면 9일이 돼요.' },
  { slug: 'october', name: '10월 연휴', year: 2027, start: '2027-10-02', end: '2027-10-11', from: '2027-10-01', to: '2027-10-10', shape: '개천절과 한글날이 모두 주말이라 4일과 11일 월요일이 대체공휴일이에요.' },
];

export function getHolidayTrip(slug: string): HolidayTrip | undefined {
  return HOLIDAY_TRIPS.find(h => h.slug === slug);
}

/** The holiday page a run of days off belongs to. */
export function tripForDay(start: string, end: string): HolidayTrip | undefined {
  return HOLIDAY_TRIPS.find(h => start <= h.end && end >= h.start);
}

export const WEEKDAY_KR = ['일', '월', '화', '수', '목', '금', '토'];
export const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** "2월 6일(토)" */
export function dayLabel(date: string): string {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일(${WEEKDAY_KR[weekdayOf(date)]})`;
}

export function daysOf(h: Pick<HolidayTrip, 'from' | 'to'>): string[] {
  const out: string[] = [];
  for (let d = h.from; d <= h.to; d = addDays(d, 1)) out.push(d);
  return out;
}

export interface DepartureFare {
  date: string;
  back: string;
  fare: number;
  /** working days the trip takes */
  leave: number;
}

export interface CityFares {
  city: City;
  /** cities that share the airport ("오사카·교토") */
  label: string;
  zone: FareZone;
  nights: number;
  direct: boolean;
  /** fare of an ordinary day of the month */
  ordinary: number | null;
  days: DepartureFare[];
  cheapest: DepartureFare;
}

/** Fares of every measured city for the departure days of one holiday, cheapest first. */
export function cityFares(h: HolidayTrip): CityFares[] {
  const out: CityFares[] = [];
  const seen = new Set<string>();
  const dates = daysOf(h);
  const month = Number(h.start.slice(5, 7)) - 1;
  for (const city of CITIES) {
    if (seen.has(city.iata)) continue;
    seen.add(city.iata);
    const route = routeFares(city.iata);
    if (!route) continue;
    const days = dates.flatMap((date): DepartureFare[] => {
      const fare = fareOn(city.iata, date);
      if (fare === null) return [];
      const back = addDays(date, route.nights);
      return [{ date, back, fare, leave: workdays(date, back) }];
    });
    if (!days.length) continue;
    out.push({
      city,
      label: CITIES.filter(c => c.iata === city.iata).map(c => c.nameKR).join('·'),
      zone: route.zone,
      nights: route.nights,
      direct: route.direct,
      ordinary: monthFare(city.iata, month),
      days,
      cheapest: days.reduce((a, b) => (b.fare < a.fare ? b : a)),
    });
  }
  return out.sort((a, b) => a.cheapest.fare - b.cheapest.fare);
}

/** Cheapest departure for at most this much leave. */
export function cheapestWithin(c: CityFares, leave: number): DepartureFare | null {
  const ok = c.days.filter(d => d.leave <= leave);
  return ok.length ? ok.reduce((a, b) => (b.fare < a.fare ? b : a)) : null;
}

export const ZONES: Exclude<FareZone, 'all'>[] = ['jp', 'cn', 'sea', 'far'];

export interface ZoneDay { date: string; factor: number | null }

/**
 * Region by departure day: median over its routes of the fare against an
 * ordinary day of the same month. The estimates use the same numbers.
 */
export function zoneDays(h: HolidayTrip): Record<Exclude<FareZone, 'all'>, ZoneDay[]> {
  const row = (z: FareZone) => daysOf(h).map(date => ({ date, factor: measuredDay(date, z) }));
  return { jp: row('jp'), cn: row('cn'), sea: row('sea'), far: row('far') };
}
/** Highest and lowest measured day of a region, or null when nothing was on sale. */
export function zoneRange(rows: ZoneDay[]): { high: ZoneDay & { factor: number }; low: ZoneDay & { factor: number } } | null {
  const ok = rows.filter((r): r is ZoneDay & { factor: number } => r.factor !== null);
  if (!ok.length) return null;
  return {
    high: ok.reduce((a, b) => (b.factor > a.factor ? b : a)),
    low: ok.reduce((a, b) => (b.factor < a.factor ? b : a)),
  };
}

/** Longest breaks this holiday can make with 0-5 days of leave. */
export function plansFor(h: HolidayTrip): { leave: number; plan: LeavePlan }[] {
  const lo = addDays(h.start, -12); const hi = addDays(h.end, 12);
  const names = new Set<string>();
  for (let d = h.start; d <= h.end; d = addDays(d, 1)) { const n = holidayName(d); if (n) names.add(n); }
  return [0, 1, 2, 3, 4, 5].flatMap(leave => {
    const hit = leavePlans(leave, lo, hi).find(p => p.holidays.some(x => names.has(x)));
    return hit ? [{ leave, plan: hit }] : [];
  });
}

export { FARES_CHECKED_AT, holidayBreaks, isOff, leavePlans };
