import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import { getFlightMultiplier } from '@/lib/holidays';
import type { Country, TravelStyle } from '@/types/travel';
import type { City } from '@/lib/destinations';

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
  flightMultiplier: number;
}

export interface EstimateInput {
  country: Country;
  city?: City;
  nights: number;
  adults?: number;
  style: TravelStyle;
  /** YYYY-MM-DD; if omitted we use the average month */
  departDate?: string;
  /** month index 0-11 to use instead of departDate */
  month?: number;
}

/** Number of rooms × room-size premium for a party of `adults`. */
export function roomFactor(adults: number): number {
  if (adults <= 1) return 1;
  const rooms = Math.ceil(adults / 2);
  return rooms * 1.15;
}

/**
 * Estimates a trip from the blog-review based country dataset.
 * Country breakdowns are per traveller for `defaultDuration` nights.
 */
export function estimateTrip({ country, city, nights, adults = 1, style, departDate, month }: EstimateInput): TripEstimate {
  const costs = country.costs[style];
  const b = costs.breakdown;
  const ratio = nights / country.defaultDuration;
  const ci = city?.costIndex ?? 1;
  const fi = city?.flightIndex ?? 1;

  let flightMulti = 1;
  if (departDate) {
    flightMulti = getFlightMultiplier(departDate, country.flight.monthlyMultipliers, country.flight.holidayMultiplier);
  } else if (typeof month === 'number') {
    flightMulti = country.flight.monthlyMultipliers[month] ?? 1;
  }

  const flight = Math.round(b.flight * flightMulti * fi) * adults;
  const accommodation = Math.round(b.accommodation * ratio * ci * roomFactor(adults));
  const food = Math.round(b.food * ratio * ci) * adults;
  const localTransport = Math.round(b.localTransport * ratio * ci * (adults >= 3 ? 0.85 : 1)) * adults;
  const activities = Math.round(b.activities * ratio * ci) * adults;
  const shopping = Math.round(b.shopping * ratio) * adults;
  const total = flight + accommodation + food + localTransport + activities + shopping;
  return {
    flight, accommodation, food, localTransport, activities, shopping, total,
    perPerson: Math.round(total / adults),
    flightMultiplier: flightMulti,
  };
}

/** KRW per USD that the country cost dataset was priced at. */
const DATASET_KRW_PER_USD = 1380;

export interface CountryTripCost {
  breakdown: {
    flight: number;
    accommodation: number;
    food: number;
    localTransport: number;
    activities: number;
    shopping: number;
  };
  total: number;
}

/**
 * One traveller's cost for `nights` in a country, as shown in "국가로 찾기"
 * (both the country cards and the detail view, so the two always agree).
 * The flight is paid once and follows the departure date. Everything else
 * scales with the number of nights and the current exchange rate.
 */
export function countryTripCost(
  country: Country,
  style: TravelStyle,
  nights: number,
  departureDate: string,
  krwPerUsd: number,
): CountryTripCost {
  const b = country.costs[style].breakdown;
  const onTheGround = (nights / country.defaultDuration) * (krwPerUsd / DATASET_KRW_PER_USD);
  const flightMulti = getFlightMultiplier(departureDate, country.flight.monthlyMultipliers, country.flight.holidayMultiplier);
  const breakdown = {
    flight: Math.round(b.flight * flightMulti),
    accommodation: Math.round(b.accommodation * onTheGround),
    food: Math.round(b.food * onTheGround),
    localTransport: Math.round(b.localTransport * onTheGround),
    activities: Math.round(b.activities * onTheGround),
    shopping: Math.round(b.shopping * onTheGround),
  };
  const total = Object.values(breakdown).reduce((sum, v) => sum + v, 0);
  return { breakdown, total };
}

/** Cheapest / priciest months to fly based on the monthly multiplier table. */
export function monthRanking(country: Country): { cheapest: number[]; priciest: number[] } {
  const idx = country.flight.monthlyMultipliers.map((m, i) => ({ m, i }));
  const sorted = [...idx].sort((a, b) => a.m - b.m);
  return {
    cheapest: sorted.slice(0, 3).map(x => x.i),
    priciest: sorted.slice(-3).reverse().map(x => x.i),
  };
}

export function countryOf(city: City): Country {
  const c = getCountryByCode(city.countryCode);
  if (!c) throw new Error(`unknown country ${city.countryCode}`);
  return c;
}

export { COUNTRIES };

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
