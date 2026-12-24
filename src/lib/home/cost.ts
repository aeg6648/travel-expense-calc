// Cost of a trip for a whole party. Every number on the home page (budget
// results, country cards, detail, charts) comes from partyCost, so the same
// conditions always give the same amount, here and on the city pages.

import { estimateTrip } from '@/lib/estimate';
import { mainCities, type City } from '@/lib/destinations';
import type { Country, CostBreakdown, TravelStyle } from '@/types/travel';

export interface TripConditions {
  style: TravelStyle;
  nights: number;
  people: number;
  /** '' while undecided: the middle of the year. */
  depart: string;
  /** Per US dollar, today. */
  rates: Record<string, number>;
}

export interface PartyCost {
  breakdown: CostBreakdown;
  total: number;
  perPerson: number;
  /** Fare of the departure day compared with the middle of the year, 1 = the same. */
  fareLevel: number;
}

export function partyCost(country: Country, c: TripConditions, city?: City): PartyCost {
  const { flight, accommodation, food, localTransport, activities, shopping, total, perPerson, flightMultiplier } = estimateTrip({
    country, city, nights: c.nights, adults: c.people, style: c.style, departDate: c.depart, rates: c.rates,
  });
  return { breakdown: { flight, accommodation, food, localTransport, activities, shopping }, total, perPerson, fareLevel: flightMultiplier };
}

/** The same trip in the cheapest and in the dearest month, and city while none is chosen. */
export function costRange(country: Country, c: TripConditions, city?: City): { min: number; max: number } {
  const totals = (city ? [city] : mainCities(country.code)).flatMap(place => Array.from({ length: 12 }, (_, month) =>
    estimateTrip({ country, city: place, nights: c.nights, adults: c.people, style: c.style, month, rates: c.rates }).total));
  const own = partyCost(country, c, city).total;
  return { min: Math.min(own, ...totals), max: Math.max(own, ...totals) };
}

/** Whole 만원: totals are estimates and are shown, compared and subtracted in this unit. */
export const inMan = (won: number) => Math.round(won / 10_000);

/** 963,000 → "96만원", 148,000,000 → "1억 4,800만원". For totals. */
export const man = (won: number) => manText(inMan(won));

/** The same for an amount that is already in 만원. */
export function manText(amount: number): string {
  if (amount < 10_000) return `${amount.toLocaleString('ko-KR')}만원`;
  const rest = amount % 10_000;
  return `${Math.floor(amount / 10_000).toLocaleString('ko-KR')}억${rest ? ` ${rest.toLocaleString('ko-KR')}만` : ''}원`;
}
