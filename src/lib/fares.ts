// Measured round-trip fares from Incheon: one adult, economy, taxes included.
//
// Source: MyRealTrip. The fare calendar gives the lowest fare of every departure
// day (card discounts included); a full search for one ordinary day gives what
// all flights of that day cost. The numbers live in src/data/fares.json, which
// scripts/data makes; run it again to refresh them. This part is small enough
// for the browser. The day-by-day fares are in fares-daily.ts.

import data from '@/data/fares.json';
import type { TravelStyle } from '@/types/travel';

/** Routes move together inside these groups; "all" is what applies when no destination is known. */
export type FareZone = 'all' | 'jp' | 'cn' | 'sea' | 'far';

export interface RouteFares {
  zone: FareZone;
  /** trip length the fares were measured for */
  nights: number;
  /** true: lowest direct flight. false: lowest of all flights, usually with a stop */
  direct: boolean;
  /** there are direct flights, even if the calendar above follows the cheaper ones with a stop */
  nonstop: boolean;
  /** middle of the year in 1,000 won: what a flexible traveller pays */
  typical: number;
  /** median fare of the ordinary days of each month in 1,000 won; null when too few days were on sale */
  months: (number | null)[];
  /**
   * What the three travel styles pay compared with `months`:
   * the cheapest flight of the day, the middle of the direct flights (of all
   * flights where none is direct), Korean Air or Asiana direct.
   */
  styles: [number, number, number];
  /** the middle style is measured on direct flights only */
  mid: boolean;
  /** Korean Air or Asiana fly there direct */
  own: boolean;
  /** business class compared with `months`: Korean Air or Asiana direct, else the middle of all airlines */
  biz: number | null;
}

interface FareData {
  checkedAt: string;
  routes: Record<string, RouteFares | undefined>;
  week: Record<FareZone, number[]>;
  days: Record<string, Partial<Record<FareZone, number>> | undefined>;
  /** Month compared with the middle of the year, for months a route has no fares for; null: nothing on sale in the region. */
  season: Record<FareZone, (number | null)[]>;
}
const FARES = data as unknown as FareData;

/** Day the fares were looked up, YYYY-MM-DD. */
export const FARES_CHECKED_AT = FARES.checkedAt;

export const ZONE_KR: Record<FareZone, string> = {
  all: '전체', jp: '일본', cn: '대만·홍콩·중국', sea: '동남아·괌·사이판', far: '장거리',
};

export function routeFares(iata: string): RouteFares | null {
  return FARES.routes[iata] ?? null;
}

/** Fare of an ordinary day in this month (0-11), in won. */
export function monthFare(iata: string, month: number): number | null {
  const k = FARES.routes[iata]?.months[month];
  return k ? k * 1000 : null;
}

/** Middle of the year, in won: what a flexible traveller pays. */
export function typicalFare(iata: string): number | null {
  const r = FARES.routes[iata];
  return r ? r.typical * 1000 : null;
}

/**
 * Fare level of one departure day compared with an ordinary day of the same
 * month (1 = ordinary). Measured per day around holidays, by weekday elsewhere.
 */
export function dayFareFactor(date: string, zone: FareZone = 'all'): number {
  const t = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(t)) return 1;
  return FARES.days[date]?.[zone] ?? FARES.week[zone][new Date(t).getUTCDay()];
}

/** The same, only for days that were looked at one by one (holidays, the days around them, the summer weeks). */
export function measuredDay(date: string, zone: FareZone): number | null {
  return FARES.days[date]?.[zone] ?? null;
}

/** Fares of a month (0-11) in a region compared with the middle of the year; 1 where nothing is on sale yet. */
export function seasonLevel(zone: FareZone, month: number): number {
  return FARES.season[zone][month] ?? 1;
}

/** Average fare of the departure days from `from` to `to` against an ordinary day of the year. */
export function averageLevel(zone: FareZone, from: string, to: string): number {
  let sum = 0; let n = 0;
  for (let t = Date.parse(`${from}T00:00:00Z`); t <= Date.parse(`${to}T00:00:00Z`); t += 86_400_000, n++) {
    const d = new Date(t).toISOString().slice(0, 10);
    sum += dayFareFactor(d, zone) * seasonLevel(zone, Number(d.slice(5, 7)) - 1);
  }
  return n ? sum / n : 1;
}

/** When the trip starts: a day, a month (0-11), or neither for the middle of the year. */
export interface FareWhen { date?: string; month?: number }

const STYLE_INDEX: Record<TravelStyle, 0 | 1 | 2> = { budget: 0, standard: 1, luxury: 2 };

/** Fare of the calendar on that day, in that month or in the middle of the year. */
function baseFare(iata: string, when: FareWhen): number | null {
  const r = FARES.routes[iata];
  const typical = typicalFare(iata);
  if (!r || typical === null) return null;
  const month = when.date ? Number(when.date.slice(5, 7)) - 1 : when.month;
  const base = month === undefined ? typical : monthFare(iata, month) ?? typical * (FARES.season[r.zone][month] ?? 1);
  return base * (when.date ? dayFareFactor(when.date, r.zone) : 1);
}

/** What one adult pays for the round trip in economy class, in won. */
export function fareFor(iata: string, style: TravelStyle, when: FareWhen = {}): number | null {
  const base = baseFare(iata, when);
  return base === null ? null : base * FARES.routes[iata]!.styles[STYLE_INDEX[style]];
}

/** The same in business class. */
export function businessFare(iata: string, when: FareWhen = {}): number | null {
  const base = baseFare(iata, when);
  const biz = FARES.routes[iata]?.biz;
  return base === null || !biz ? null : base * biz;
}

/** What the fare of a style stands for on this route, for labels. */
export function fareKind(iata: string, style: TravelStyle): string {
  const r = FARES.routes[iata];
  if (!r) return '항공권';
  if (style === 'budget') return r.direct ? '가장 싼 직항' : '가장 싼 항공편(경유 포함)';
  if (style === 'standard') return r.mid ? '직항 중간 가격' : '중간 가격(경유 포함)';
  return r.own ? '대한항공·아시아나 직항' : '비싼 편인 항공사';
}

/** The year at a glance: one fare per month, null where nothing is on sale yet. */
export function monthFares(iata: string, style: TravelStyle): (number | null)[] | null {
  const r = FARES.routes[iata];
  return r ? r.months.map(m => (m === null ? null : m * 1000 * r.styles[STYLE_INDEX[style]])) : null;
}
