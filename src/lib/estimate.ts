// Cost of a trip. Every amount on the site comes from estimateTrip: the home
// page, the city, country and budget pages, the simulator, the AI connection.
// The figures behind it are measured, see lib/model.ts.

import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import { typicalFare } from '@/lib/fares';
import { fareByMonth, tripParts } from '@/lib/model';
import type { CostBreakdown, Country, TravelStyle } from '@/types/travel';
import { mainCities, type City } from '@/lib/destinations';

export interface TripEstimate {
  /** group totals in KRW */
  flight: number;
  accommodation: number;
  food: number;
  localTransport: number;
  activities: number;
  shopping: number;
  total: number;
  perPerson: number;
  /** Fare of the departure compared with the middle of the year, 1 = the same. */
  flightMultiplier: number;
}

export interface EstimateInput {
  country: Country;
  /** Without one: the middle of the country's cities. */
  city?: City;
  nights: number;
  adults?: number;
  style: TravelStyle;
  /** YYYY-MM-DD; if omitted we use `month`, or the middle of the year */
  departDate?: string;
  /** month index 0-11 to use instead of departDate */
  month?: number;
  /** Today's rates per US dollar (/api/exchange-rates). Without them the rates of the day the data was made apply. */
  rates?: Record<string, number>;
}

/** Two adults share a room; an odd one has a room of their own. */
export function estimateTrip({ country, city, nights, adults = 1, style, departDate, month, rates }: EstimateInput): TripEstimate {
  const where = { country: country.code, city, nights, style, rates };
  const when = { date: departDate || undefined, month };
  const shared = tripParts({ ...where, when, alone: false });
  const single = adults % 2 === 1 ? tripParts({ ...where, when, alone: true }).room : 0;

  const flight = Math.round(shared.flight) * adults;
  const accommodation = Math.round(shared.room * Math.floor(adults / 2) + single);
  const food = Math.round(shared.ground.food) * adults;
  const localTransport = Math.round(shared.ground.localTransport) * adults;
  const activities = Math.round(shared.ground.activities) * adults;
  const shopping = Math.round(shared.ground.shopping) * adults;
  const total = flight + accommodation + food + localTransport + activities + shopping;
  const usual = tripParts({ ...where, when: {}, alone: false }).flight;
  return {
    flight, accommodation, food, localTransport, activities, shopping, total,
    perPerson: Math.round(total / adults),
    flightMultiplier: usual ? Math.round((shared.flight / usual) * 100) / 100 : 1,
  };
}

export interface StyleCosts {
  /** Cheapest city in its cheapest month. */
  min: number;
  avg: number;
  /** Dearest city in its dearest month. */
  max: number;
  breakdown: CostBreakdown;
}

const known = new Map<string, Record<TravelStyle, StyleCosts>>();

/** One traveller, `defaultDuration` nights: the figures of the country pages and the feed. */
export function countryCosts(country: Country): Record<TravelStyle, StyleCosts> {
  const hit = known.get(country.code);
  if (hit) return hit;
  const nights = country.defaultDuration;
  const of = (style: TravelStyle): StyleCosts => {
    const { flight, accommodation, food, localTransport, activities, shopping, total } = estimateTrip({ country, nights, style });
    const all = mainCities(country.code).flatMap(city => Array.from({ length: 12 }, (_, month) => estimateTrip({ country, city, nights, style, month }).total));
    return { min: Math.min(total, ...all), avg: total, max: Math.max(total, ...all), breakdown: { flight, accommodation, food, localTransport, activities, shopping } };
  };
  const costs = { budget: of('budget'), standard: of('standard'), luxury: of('luxury') };
  known.set(country.code, costs);
  return costs;
}

/** Fare of each month for one adult, null where nothing is on sale yet. */
export function flightMonths(country: Country, city?: City, style: TravelStyle = 'budget'): (number | null)[] {
  return fareByMonth(country.code, city, style).map(v => (v === null ? null : Math.round(v)));
}

/** The city is reached with fares we have measured. */
export const hasFares = (city: City): boolean => typicalFare(city.iata) !== null;

export function countryOf(city: City): Country {
  const c = getCountryByCode(city.countryCode);
  if (!c) throw new Error(`unknown country ${city.countryCode}`);
  return c;
}

export { COUNTRIES };

/** Amounts per night and day, to the nearest 1,000 won: 66,667원 would look like a price somebody quoted. */
export const roughWon = (n: number): string => won(Math.round(n / 1000) * 1000);

export function won(n: number): string {
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}

/** 1,520,000 → "152만원" ; 85,000 → "8.5만원" */
export function manwon(n: number): string {
  if (n >= 100_000_000) return `${(n / 100_000_000).toFixed(1)}억원`;
  if (n >= 1_000_000) return `${Math.round(n / 10_000).toLocaleString('ko-KR')}만원`;
  if (n >= 10_000) return `${(Math.round(n / 1_000) / 10).toLocaleString('ko-KR')}만원`;
  return `${Math.round(n).toLocaleString('ko-KR')}원`;
}
