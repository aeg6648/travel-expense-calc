// What a trip costs, worked out from measured prices. One data file per part:
//   flight  data/fares.json   fares from Incheon per route and month (MyRealTrip)
//   room    data/stays.json   hotel rates per city and class (MyRealTrip)
//   ground  data/ground.json  what visitors from Korea spend per night: the
//                             visitor surveys of the countries themselves
// scripts/data makes the three files; refresh them there. This file only does
// the arithmetic and is small enough for the browser. Pages use estimate.ts.

import groundData from '@/data/ground.json';
import stayData from '@/data/stays.json';
import { ISLANDS, mainCities, type City } from '@/lib/destinations';
import { fareFor, monthFares, type FareWhen } from '@/lib/fares';
import type { TravelStyle } from '@/types/travel';

// ── Rooms ──

interface StayData {
  checkedAt: string;
  /** What one traveller pays for a room of their own, compared with two sharing it. */
  solo: number;
  /** Friday to Sunday nights compared with the others, per country ("" = everywhere else). */
  weekend: Record<string, number>;
  /** One room for two, one weekday night, taxes included, in 1,000 won, per hotel class (HotelClass): the middle of the year. */
  cities: Record<string, [number, number, number, number] | undefined>;
  /** The same hotels in each month, January first, against the middle of the year. */
  months: Record<string, number[] | undefined>;
  /** Months (0-11) nobody has looked up yet: their value lies between the months around them. */
  gaps: Record<string, number[] | undefined>;
}
const STAYS = stayData as unknown as StayData;

export const STAYS_CHECKED_AT = STAYS.checkedAt;
/** What one person alone pays for a room, compared with two. */
export const SOLO_ROOM = STAYS.solo;

/**
 * 0: the cheaper places up to 3.5 stars that guests rate 4 or better.
 * 1: halfway between an ordinary 3-star and an ordinary 4-star hotel.
 * 2: an ordinary 4-star hotel. 3: an ordinary 5-star hotel.
 */
export type HotelClass = 0 | 1 | 2 | 3;
export const HOTEL_OF_STYLE: Record<TravelStyle, HotelClass> = { budget: 0, standard: 1, luxury: 3 };

// ── On the ground ──

export type GroundPart = 'food' | 'localTransport' | 'activities' | 'shopping';
const PARTS: GroundPart[] = ['food', 'localTransport', 'activities', 'shopping'];

export interface GroundSource {
  /** Who says so, in Korean: "일본 관광청". */
  org: string;
  title: string;
  url: string;
  /** Period the survey covers. */
  year: string;
  /** What to know about it, in Korean. */
  note?: string;
}
interface GroundArea {
  cur: string;
  /** One person, one night, in `cur`: food, transport, activities, shopping. */
  night: [number, number, number, number];
  src: string;
  /** No survey of its own: that of this area, moved by the difference in price levels. */
  from?: string;
  /** Parts the survey does not give on their own; worked out from price levels. */
  filled?: GroundPart[];
}
interface GroundData {
  /** Per US dollar, on the day the data was made. */
  rates: Record<string, number>;
  ratesAt: string;
  areas: Record<string, GroundArea>;
  sources: Record<string, GroundSource>;
}
const GROUND = groundData as unknown as GroundData;

export const BASE_RATES = GROUND.rates;
export const BASE_RATES_AT = GROUND.ratesAt;

/**
 * Spending compared with the average visitor. The surveys give one average, so
 * "standard" is that average; the other two are the site's own choice and are
 * written next to every estimate.
 */
export const GROUND_LEVEL: Record<TravelStyle, number> = { budget: 0.6, standard: 1, luxury: 2 };

const areaOf = (country: string, city?: City): string => (city && ISLANDS[city.slug]) || country;

/** Where the daily spending comes from. `from`: the country whose survey stands in. */
export function groundSource(country: string, city?: City): GroundSource & { from?: string; filled: GroundPart[] } {
  const area = GROUND.areas[areaOf(country, city)];
  return { ...GROUND.sources[area.src], from: area.from?.slice(0, 2), filled: area.filled ?? [] };
}

type Rates = Record<string, number>;
/** Won for one unit of the currency. */
const won = (cur: string, rates: Rates) => (rates.KRW ?? BASE_RATES.KRW) / (rates[cur] ?? BASE_RATES[cur]);

/** Won for one unit of a currency on BASE_RATES_AT. */
export const wonPer = (cur: string): number => won(cur, BASE_RATES);

// ── Putting it together ──

const median = (values: number[]): number => {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Month (0-11) and weekday of the night `i` days after `date`. */
const nightOf = (date: string, i: number) => { const d = new Date(Date.parse(`${date}T00:00:00Z`) + i * 86_400_000); return { month: d.getUTCMonth(), day: d.getUTCDay() }; };

export interface TripParts {
  /** Round trip for one adult. */
  flight: number;
  /** All nights in one room: for two, or for one person alone. */
  room: number;
  /** One person, whole stay. */
  ground: Record<GroundPart, number>;
}

export interface PartsInput {
  country: string;
  city?: City;
  nights: number;
  alone: boolean;
  style: TravelStyle;
  when: FareWhen;
  rates?: Rates;
}

/** Two adults, one weekday night, taxes included. Without a month: the middle of the year. */
function roomNight(country: string, city: City | undefined, hotel: HotelClass, month: number | null): number {
  const rates = (places: City[]) => places.flatMap(c => {
    const rate = STAYS.cities[c.slug]?.[hotel];
    return rate === undefined ? [] : [rate * (month === null ? 1 : STAYS.months[c.slug]?.[month] ?? 1)];
  });
  const own = city ? rates([city]) : [];
  return median(own.length ? own : rates(mainCities(country))) * 1000;
}

/** Rates were looked up for weekday nights; Friday to Sunday cost more. Without a day: the average of the week. */
function nightLevel(country: string, day: number | null): number {
  const more = STAYS.weekend[country] ?? STAYS.weekend[''];
  return day === null ? (4 + 3 * more) / 7 : day === 5 || day === 6 || day === 0 ? more : 1;
}

/** All nights of a stay in one room for two. Every night has the rate of its own month and weekday. */
function roomStay(country: string, city: City | undefined, hotel: HotelClass, nights: number, when: FareWhen): number {
  const units = new Map<number | null, number>();
  for (let i = 0; i < nights; i++) {
    const night = when.date ? nightOf(when.date, i) : null;
    const month = night?.month ?? when.month ?? null;
    units.set(month, (units.get(month) ?? 0) + nightLevel(country, night?.day ?? null));
  }
  return [...units].reduce((sum, [month, n]) => sum + n * roomNight(country, city, hotel, month), 0);
}

/** One room for one night in each hotel class, for one guest alone: the average of the nights of this stay, or of the year. */
export function roomClasses(country: string, city?: City, stay?: { date?: string; nights: number }): number[] {
  const nights = stay?.nights || 1;
  return ([0, 1, 2, 3] as HotelClass[]).map(h => (roomStay(country, city, h, nights, { date: stay?.date }) / nights) * STAYS.solo);
}

/** Room rates of each month (January first) for the two of a style, and whether every month was looked up. */
export function roomsByMonth(city: City, style: TravelStyle): { rates: number[]; complete: boolean } | null {
  if (!STAYS.months[city.slug]) return null;
  return {
    rates: Array.from({ length: 12 }, (_, month) => roomNight(city.countryCode, city, HOTEL_OF_STYLE[style], month) * nightLevel(city.countryCode, null)),
    complete: !STAYS.gaps[city.slug],
  };
}

export function tripParts({ country, city, nights, alone, style, when, rates = BASE_RATES }: PartsInput): TripParts {
  const cities = city ? [city] : mainCities(country);
  const fares = cities.flatMap(c => fareFor(c.iata, style, when) ?? []);

  const area = GROUND.areas[areaOf(country, city)];
  const now = won(area.cur, rates);
  const ground = Object.fromEntries(PARTS.map((p, i) => [p, area.night[i] * now * nights * GROUND_LEVEL[style]])) as Record<GroundPart, number>;

  const room = roomStay(country, city, HOTEL_OF_STYLE[style], nights, when) * (alone ? STAYS.solo : 1) * (now / won(area.cur, BASE_RATES));

  return { flight: fares.length ? median(fares) : 0, room, ground };
}

/** Fare of an ordinary day in each month for one adult; null where no fares are on sale yet. */
export function fareByMonth(country: string, city: City | undefined, style: TravelStyle): (number | null)[] {
  const series = (city ? [city] : mainCities(country)).flatMap(c => { const m = monthFares(c.iata, style); return m ? [m] : []; });
  return Array.from({ length: 12 }, (_, i) => {
    const known = series.flatMap(s => s[i] ?? []);
    return known.length ? median(known) : null;
  });
}
