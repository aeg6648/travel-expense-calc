// Finds where the places of a trip are, through /api/geocode. The map, the
// distances and the route order work with these positions. Runs outside the
// components, so it goes on when the visitor opens another screen.

import { useSyncExternalStore } from 'react';
import { primaryCity } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { cityPoint, isNearCountry } from '@/lib/trips/cities';
import { hasPlace, placeWords, withCity } from '@/lib/trips/maps';
import { LOCAL_NAMES } from '@/lib/trips/plan-names';
import { distanceKm, pointOf, type Point } from '@/lib/trips/route';
import { editTrip, readTrips } from '@/lib/trips/store';
import type { Activity, ActivityType, Trip } from '@/lib/trips/types';

export interface Place {
  name: string;
  address: string;
  lat: number;
  lng: number;
  placeId?: string;
  /** What one does there, for places where that is clear. */
  type?: ActivityType;
}

type Where = Pick<Trip, 'countryCode' | 'cities'>;

interface Answer { place?: Partial<Place> | null; retryAfter?: number }

interface Question { q: string; near?: Point }

/** Cities closer together than this are one search. */
const SAME_AREA_KM = 60;
const MAX_QUESTIONS = 3;

/**
 * What to ask the map, best guess first. The city goes along as a position and
 * not as a word: the search knows "오사카성" but not "오사카성 오사카".
 */
function questions(text: string, trip: Where, city?: string): Question[] {
  const list: Question[] = [];
  // Courses from the AI name a quarter here ("난바"), which has no position.
  const own = city && cityPoint(trip.countryCode, [city]) ? [city] : [];
  for (const name of [...own, ...(trip.cities ?? [])]) {
    const near = cityPoint(trip.countryCode, [name]);
    if (!near) list.push({ q: withCity(text, name) });
    else if (!list.some(x => x.near && distanceKm(x.near, near) < SAME_AREA_KM)) list.push({ q: text, near });
  }
  if (list.length === 0) {
    const main = primaryCity(trip.countryCode);
    list.push({ q: text, near: main && { lat: main.lat, lng: main.lon } });
  }
  return list.slice(0, MAX_QUESTIONS);
}

/**
 * Null when nothing fitting was found, 'failed' when the search did not work.
 * A search that is busy is asked once more if it wants to be left alone for no
 * longer than `patience` seconds.
 */
export async function findPlace(text: string, trip: Where, city?: string, patience = 5): Promise<Place | null | 'failed'> {
  for (const question of questions(text, trip, city)) {
    const place = await answerTo(question, trip, patience);
    if (place) return place;
  }
  return null;
}

async function answerTo({ q: query, near }: Question, trip: Where, patience: number): Promise<Place | null | 'failed'> {
  const q = new URLSearchParams({ q: query, ...(near ? { lat: String(near.lat), lng: String(near.lng) } : {}) });
  const ask = async () => {
    // Missing in Safari before version 16.
    const signal = 'timeout' in AbortSignal ? AbortSignal.timeout(12_000) : undefined;
    const res = await fetch(`/api/geocode?${q}`, { signal });
    return { ok: res.ok, answer: await res.json() as Answer };
  };
  try {
    let { ok, answer } = await ask();
    const later = answer.retryAfter ?? 0;
    if (!ok && later > 0 && later <= patience) {
      await new Promise(go => setTimeout(go, later * 1000));
      ({ ok, answer } = await ask());
    }
    if (!ok) return 'failed';
    const p = answer.place;
    if (!p || typeof p.lat !== 'number' || typeof p.lng !== 'number') return null;
    if (!isNearCountry(trip.countryCode, { lat: p.lat, lng: p.lng })) return null;
    return { name: String(p.name ?? query), address: String(p.address ?? ''), lat: p.lat, lng: p.lng, ...(p.placeId ? { placeId: p.placeId } : {}) };
  } catch {
    return 'failed';
  }
}

interface Suggested { name?: unknown; address?: unknown; placeId?: unknown; types?: unknown; location?: { lat?: unknown; lng?: unknown } | null }

const TYPE_OF = new Map<unknown, ActivityType>([['restaurant', 'food'], ['cafe', 'food'], ['bar', 'food'], ['lodging', 'accommodation']]);

/**
 * Places that fit what is being typed. Empty when there are none or when the
 * search is down: typing goes on without them.
 */
export async function suggestPlaces(text: string, trip: Where, signal: AbortSignal): Promise<Place[]> {
  const country = getCountryByCode(trip.countryCode)?.nameKR.replace(/\s*\(.*$/, '') ?? '';
  try {
    const res = await fetch(`/api/places?${new URLSearchParams({ q: `${text.trim()} ${country}`, lang: 'ko' })}`, { signal });
    const { places } = await res.json() as { places?: (Suggested | null)[] };
    return (Array.isArray(places) ? places : []).flatMap((p): Place[] => {
      const { lat, lng } = p?.location ?? {};
      if (!p || typeof p.name !== 'string' || !p.name || typeof lat !== 'number' || typeof lng !== 'number') return [];
      if (!isNearCountry(trip.countryCode, { lat, lng })) return [];
      const type = Array.isArray(p.types) ? TYPE_OF.get(p.types[0]) : undefined;
      return [{ name: p.name, address: typeof p.address === 'string' ? p.address : '', lat, lng, ...(typeof p.placeId === 'string' ? { placeId: p.placeId } : {}), ...(type ? { type } : {}) }];
    }).slice(0, 5);
  } catch {
    return [];
  }
}

/** Stops the map does not know yet. Getting from A to B is not a place. */
export const withoutPosition = (activities: Activity[]) =>
  activities.filter(a => a.type !== 'transport' && a.type !== 'flight' && hasPlace(a) && !pointOf(a));

// ── Several places in the background ──

export interface Progress {
  done: number;
  total: number;
  found: number;
  /** The search is down, so the rest was not looked up. */
  down?: boolean;
}

interface Job {
  progress: Progress;
  /** Still to be looked up, with better search words if there are any. */
  left: { id: string; query?: string }[];
}

const jobs = new Map<string, Job>();
const listeners = new Set<() => void>();
const tellAll = () => listeners.forEach(tell => tell());

/** Null when no search is running for this trip. */
export const useLocating = (tripId: string): Progress | null => useSyncExternalStore(
  tell => { listeners.add(tell); return () => { listeners.delete(tell); }; },
  () => jobs.get(tripId)?.progress ?? null,
  () => null,
);

const AT_ONCE = 3;
/** Seconds to wait for a busy search: nobody is looking at a form here. */
const PATIENCE = 20;
const GIVE_UP_AFTER = 3;

/**
 * Looks up `wanted` places of a stored trip and saves each position as it
 * arrives. `queries` holds better search words than the activity itself has.
 * Places asked for while a search is running join that search.
 */
export async function locateAll(owner: string, tripId: string, wanted: string[], queries?: Map<string, string>): Promise<Progress> {
  if (wanted.length === 0) return { done: 0, total: 0, found: 0 };
  const more = wanted.map(id => ({ id, query: queries?.get(id) }));
  const running = jobs.get(tripId);
  if (running) {
    running.left.push(...more);
    running.progress = { ...running.progress, total: running.progress.total + more.length };
    tellAll();
    return running.progress;
  }

  const job: Job = { left: more, progress: { done: 0, total: more.length, found: 0 } };
  let failures = 0;
  jobs.set(tripId, job);
  tellAll();
  const work = async () => {
    for (let next = job.left.shift(); next; next = job.left.shift()) {
      const { id, query } = next;
      const trip = readTrips(owner).find(t => t.id === tripId);
      const a = trip?.activities.find(x => x.id === id);
      let found = 0;
      if (trip && a && !pointOf(a)) {
        const place = await findPlace(query ?? LOCAL_NAMES[a.location] ?? placeWords(a), trip, a.city, PATIENCE);
        failures = place === 'failed' ? failures + 1 : 0;
        if (failures === GIVE_UP_AFTER) {
          job.left.length = 0;
          job.progress = { ...job.progress, down: true };
        }
        if (place && place !== 'failed') {
          found = 1;
          editTrip(owner, tripId, t => ({
            ...t,
            // The visitor may have changed or placed it in the meantime.
            activities: t.activities.map(x => (x.id === id && x.location === a.location && !pointOf(x)
              ? { ...x, lat: place.lat, lng: place.lng, locationPlaceId: x.locationPlaceId ?? place.placeId, unverified: undefined }
              : x)),
          }));
        }
      }
      job.progress = { ...job.progress, done: job.progress.done + 1, found: job.progress.found + found };
      tellAll();
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, more.length) }, work));
  jobs.delete(tripId);
  tellAll();
  return job.progress;
}

/** Finds the sights of a finished plan that was just added to the list. */
export const locatePlan = (owner: string, trip: Trip) =>
  locateAll(owner, trip.id, withoutPosition(trip.activities).filter(a => LOCAL_NAMES[a.location]).map(a => a.id));
