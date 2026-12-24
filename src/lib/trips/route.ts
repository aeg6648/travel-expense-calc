// Distances and the visiting order within one day.

import type { Activity } from '@/lib/trips/types';

export interface Point { lat: number; lng: number }

export function pointOf(a: Pick<Activity, 'lat' | 'lng'>): Point | null {
  return a.lat === undefined || a.lng === undefined ? null : { lat: a.lat, lng: a.lng };
}

/** Straight line between two points, in km. */
export function distanceKm(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2
    + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export const kmLabel = (km: number) => (km < 1 ? `${Math.max(10, Math.round(km * 100) * 10)}m` : `${km < 100 ? km.toFixed(1) : Math.round(km).toLocaleString('ko-KR')}km`);

export type TravelMode = 'walking' | 'transit' | 'driving';

export interface Hop { icon: string; name: string; minutes: number; km: number; mode: TravelMode }

/**
 * How to get from one stop to the next, guessed from the straight line between
 * them. Null when a position is unknown or the stops are next to each other.
 */
export function guessHop(from: Activity, to: Activity): Hop | null {
  const a = pointOf(from);
  const b = pointOf(to);
  if (!a || !b) return null;
  const km = distanceKm(a, b);
  if (km < 0.05) return null;
  if (km < 1.2) return { icon: '🚶', name: '도보', minutes: Math.max(5, Math.round(km * 13)), km, mode: 'walking' };
  if (km < 8) return { icon: '🚇', name: '지하철·버스', minutes: Math.round(10 + km * 3), km, mode: 'transit' };
  if (km < 40) return { icon: '🚕', name: '택시', minutes: Math.round(8 + km * 1.8), km, mode: 'driving' };
  if (km < 400) return { icon: '🚄', name: '기차', minutes: Math.round(30 + km * 0.4), km, mode: 'transit' };
  return { icon: '✈️', name: '항공', minutes: Math.round(60 + km * 0.1), km, mode: 'transit' };
}

export const minutesLabel = (min: number) => (min < 60 ? `${min}분` : `${Math.floor(min / 60)}시간${min % 60 ? ` ${min % 60}분` : ''}`);

// ── Shortest order ──

export interface RouteIdea {
  /** The day's activity ids in the new order. */
  ids: string[];
  beforeKm: number;
  afterKm: number;
}

/** Below this the straight lines say too little to bother the visitor. */
const WORTH_IT = 0.95;

/**
 * Looks for a shorter order for one day, given in its current order. Only
 * sights change places. The first stop, meals, hotels, flights and transport
 * stay where they are, and so do stops without a position. Returns null when
 * nothing worth changing is found.
 */
export function shorterRoute(day: Activity[]): RouteIdea | null {
  const movable = day.map((a, i) => i).filter(i =>
    i > 0 && pointOf(day[i]) && (day[i].type === 'activity' || day[i].type === 'other'));
  if (movable.length < 2) return null;

  const length = (order: Activity[]): number => {
    let km = 0;
    let last: Point | null = null;
    for (const a of order) {
      const p = pointOf(a);
      if (!p) continue;
      if (last) km += distanceKm(last, p);
      last = p;
    }
    return km;
  };

  let best = day;
  let bestKm = length(day);
  const beforeKm = bestKm;
  const put = (order: number[]) => {
    const next = [...day];
    movable.forEach((slot, k) => { next[slot] = day[order[k]]; });
    return next;
  };

  if (movable.length <= 8) {
    const walk = (done: number[], left: number[]) => {
      if (left.length === 0) {
        const order = put(done);
        const km = length(order);
        if (km < bestKm - 1e-9) { best = order; bestKm = km; }
        return;
      }
      left.forEach((slot, i) => walk([...done, slot], [...left.slice(0, i), ...left.slice(i + 1)]));
    };
    walk([], movable);
  } else {
    // Too many orders to try them all: keep reversing stretches and swapping
    // pairs for as long as that makes the route shorter.
    let order = [...movable];
    for (let improved = true; improved;) {
      improved = false;
      for (let i = 0; i < order.length - 1; i++) {
        for (let j = i + 1; j < order.length; j++) {
          const reversed = [...order.slice(0, i), ...order.slice(i, j + 1).reverse(), ...order.slice(j + 1)];
          const swapped = [...order];
          [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
          for (const candidate of [reversed, swapped]) {
            const next = put(candidate);
            const km = length(next);
            if (km < bestKm - 1e-9) { best = next; bestKm = km; order = candidate; improved = true; }
          }
        }
      }
    }
  }

  return bestKm < beforeKm * WORTH_IT ? { ids: best.map(a => a.id), beforeKm, afterKm: bestKm } : null;
}
