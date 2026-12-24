// When a trip to each city costs least: the twelve months of every city side by
// side. The amounts are those of the month table on the city page.

import { CITIES, type City } from '@/lib/destinations';
import { countryOf } from '@/lib/estimate';
import { routeFares, type FareZone } from '@/lib/fares';
import { goodMonths, lowestOf, tripMonths, type TripMonths } from '@/lib/month-facts';

/** The same length for every city, and the one the city pages use. */
export const YEAR_NIGHTS = 3;

export interface CityYear extends TripMonths {
  city: City;
  zone: FareZone;
  /** Each month against the middle of the year; null where no flights are on sale yet. */
  level: (number | null)[];
  /** Months (0-11) whose usual weather suits the city. */
  good: number[];
  /** Out of those, the ones in which the trip costs least. */
  best: number[];
}

const middle = (values: number[]) => { const s = [...values].sort((a, b) => a - b); return (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2; };

function yearOf(city: City): CityYear[] {
  const trip = tripMonths(countryOf(city), city, YEAR_NIGHTS);
  if (trip.cheapest.length === 0) return [];
  const usual = middle(trip.totals.filter((_, i) => !trip.unknown.includes(i)));
  const good = goodMonths(city);
  return [{
    ...trip, city, good, zone: routeFares(city.iata)?.zone ?? 'far',
    level: trip.totals.map((t, i) => (trip.unknown.includes(i) ? null : t / usual)),
    best: lowestOf(trip, good),
  }];
}

let years: CityYear[] | undefined;
/** Every city whose fares are known for most of the year. */
export const cityYears = (): CityYear[] => (years ??= CITIES.flatMap(yearOf));

/** How much less (in %) the trip costs in this month than in the middle of the year; negative when it costs more. */
export const saving = (y: CityYear, month: number): number => Math.round((1 - (y.level[month] ?? 1)) * 100);

/** Cities in the order that helps most: those in which going in `month` saves most come first. */
export const bySaving = (list: CityYear[], month: number): CityYear[] =>
  [...list].sort((a, b) => (a.level[month] ?? 1) - (b.level[month] ?? 1) || a.totals[month] - b.totals[month]);

/** The months named most often in `pick`, and by how many of the cities. */
export function commonest(list: CityYear[], pick: (y: CityYear) => number[]): { months: number[]; cities: number } {
  const count = Array.from({ length: 12 }, (_, m) => list.filter(y => pick(y).includes(m)).length);
  const cities = Math.max(0, ...count);
  return { months: cities ? count.flatMap((n, m) => (n === cities ? [m] : [])) : [], cities };
}
