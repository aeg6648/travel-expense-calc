// Links into Google Maps. They need no key and no billing.
// https://developers.google.com/maps/documentation/urls/get-started

import { pointOf, type TravelMode } from '@/lib/trips/route';
import type { Activity } from '@/lib/trips/types';

/**
 * Places found through the free geocoder carry OpenStreetMap ids ("osm:N123").
 * Google does not know those, so only its own ids are passed on.
 */
export function googleId(a: Pick<Activity, 'locationPlaceId'>): string | undefined {
  return a.locationPlaceId && !a.locationPlaceId.startsWith('osm:') ? a.locationPlaceId : undefined;
}

/** The words for the place of an activity: "우에노공원·아메요코" → "우에노공원 아메요코". */
export const placeWords = (a: Pick<Activity, 'location' | 'title'>) =>
  a.location.replace(/\s*·\s*/g, ' ').trim() || a.title;

/** "한시장" → "한시장 다낭". An address already says where it is. */
export const withCity = (name: string, city: string) =>
  (city && !name.includes(city) && !name.includes(',') ? `${name} ${city}` : name);

/**
 * What to look for in Google Maps. `city` is the trip's city: a name like
 * "한시장" alone could be anywhere.
 */
export const searchText = (a: Pick<Activity, 'location' | 'title' | 'city'>, city = '') =>
  withCity(placeWords(a), a.city || city);

export function placeUrl(a: Activity, city?: string): string {
  const q = new URLSearchParams({ api: '1', query: searchText(a, city) });
  const id = googleId(a);
  if (id) q.set('query_place_id', id);
  return `https://www.google.com/maps/search/?${q}`;
}

function stop(a: Activity, city?: string): string {
  const p = pointOf(a);
  return p && !googleId(a) ? `${p.lat},${p.lng}` : searchText(a, city);
}

/** Whether a stop is somewhere at all. "저녁 자유시간" is not. */
export const hasPlace = (a: Activity) => a.location !== '' || pointOf(a) !== null;

/** Google shows at most 9 stops between the first and the last. */
const MAX_BETWEEN = 9;

function directionsUrl(stops: Activity[], city?: string, mode?: TravelMode): string {
  const first = stops[0];
  const last = stops[stops.length - 1];
  const between = stops.slice(1, -1);
  const q = new URLSearchParams({ api: '1', origin: stop(first, city), destination: stop(last, city) });
  if (googleId(first)) q.set('origin_place_id', googleId(first)!);
  if (googleId(last)) q.set('destination_place_id', googleId(last)!);
  if (between.length > 0) {
    q.set('waypoints', between.map(a => stop(a, city)).join('|'));
    // The list of ids has to be as long as the list of places.
    if (between.every(a => googleId(a))) q.set('waypoint_place_ids', between.map(a => googleId(a)!).join('|'));
  }
  if (mode) q.set('travelmode', mode);
  return `https://www.google.com/maps/dir/?${q}`;
}

/** Directions between two stops. */
export const hopUrl = (from: Activity, to: Activity, mode?: TravelMode, city?: string) => directionsUrl([from, to], city, mode);

/** Directions for a whole day, in several links when there are many stops. */
export function dayRouteUrls(day: Activity[], city?: string): string[] {
  const stops = day.filter(hasPlace);
  const urls: string[] = [];
  for (let i = 0; i < stops.length - 1; i += MAX_BETWEEN + 1) {
    urls.push(directionsUrl(stops.slice(i, i + MAX_BETWEEN + 2), city));
  }
  return urls;
}
