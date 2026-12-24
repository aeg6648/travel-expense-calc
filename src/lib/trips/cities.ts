// Cities to choose from inside a country, and where they are.

import { citiesOfCountry, type City } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { distanceKm, type Point } from '@/lib/trips/route';
import type { Trip } from '@/lib/trips/types';

/** Korean city names for a country. */
export function cityChoices(countryCode: string): string[] {
  return [...new Set([
    ...(getCountryByCode(countryCode)?.cities ?? []),
    ...citiesOfCountry(countryCode).map(c => c.nameKR),
  ])];
}

/** The cities of a trip that the site has weather and festivals for, in the order of the trip. */
export function knownCities(trip: Pick<Trip, 'countryCode' | 'cities'>): City[] {
  const known = citiesOfCountry(trip.countryCode);
  const named = [...new Set(trip.cities ?? [])];
  // Singapore needs no choice of a city.
  if (named.length === 0) return known.length === 1 ? known : [];
  return named.flatMap(name => known.find(c => c.nameKR === name) ?? []);
}

/** The first of these cities whose position is known. */
export function cityPoint(countryCode: string, names: (string | undefined)[]): Point | undefined {
  const known = citiesOfCountry(countryCode);
  for (const name of names) {
    const hit = name && known.find(c => c.nameKR === name || name.includes(c.nameKR));
    if (hit) return { lat: hit.lat, lng: hit.lon };
  }
  return undefined;
}

// Tsushima lies inside this box but belongs to Japan.
const inKorea = ({ lat, lng }: Point) =>
  lat > 33 && lat < 38.7 && lng > 124.5 && lng < 129.6 && !(lat < 34.8 && lng > 129.1);

/**
 * Place names repeat around the world, and searching in Korean mostly finds
 * places in Korea ("오사카성" is a restaurant there). A result counts only
 * within reach of a city we know in that country, and never inside Korea.
 */
export function isNearCountry(countryCode: string, point: Point): boolean {
  if (countryCode !== 'KR' && inKorea(point)) return false;
  const known = citiesOfCountry(countryCode);
  return known.length === 0 || known.some(c => distanceKm(point, { lat: c.lat, lng: c.lon }) < 500);
}
