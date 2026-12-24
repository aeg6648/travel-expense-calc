// Live answers with their cache: what a route calls when it needs prices.
// All cache keys are made here, from checked values only (see params.ts).

import { addDays, koreaToday } from '@/lib/days';
import { packFares, unpackFares, type FareDay, type FarePack } from '@/lib/fare-calendar';
import { cacheGet, cached, type Cached } from '@/lib/live/cache';
import { LiveError } from '@/lib/live/limit';
import { fareCalendar, searchFlights, searchStays, searchTours, type FlightList, type LiveStay, type LiveTour } from '@/lib/live/mrt';
import { FIRST_DAY } from '@/lib/live/params';
import type { LiveBlock } from '@/lib/live/types';
import { stayTier } from '@/lib/plan';

const MIN = 60_000;
const H = 60 * MIN;
const HOURS = 3600; // for the store, in seconds
/** "Nothing found" may change soon, prices not so much. */
const unlessEmpty = <T>(isEmpty: (v: T) => boolean, ms: number) => (v: T) => (isEmpty(v) ? 30 * MIN : ms);

export interface TripQuery { depart: string; ret: string; adults: number }

export function flightsFor(q: TripQuery & { dest: string; origin?: string }): Promise<Cached<FlightList>> {
  const key = q.origin ? ['kf', q.origin, q.dest, q.depart, q.ret, q.adults] : ['f', q.dest, q.depart, q.ret, q.adults];
  return cached(key.join(':'), unlessEmpty(v => v.items.length === 0, 2 * H), 48 * HOURS, () => searchFlights({ ...q, max: 6 }));
}

/** The twelve cheapest and the cheapest of each star class; the rest is never shown. */
function trimStays(list: LiveStay[]): LiveStay[] {
  const keep = new Set(list.slice(0, 12));
  for (const tier of [0, 1, 2, 3]) {
    const s = list.find(x => stayTier(x.description) === tier);
    if (s) keep.add(s);
  }
  return list.filter(s => keep.has(s));
}

/**
 * Places to stay, cheapest first, priced for one room with up to two people
 * (a party of four takes two such rooms). `cap` is what the visitor can spend on
 * a room and night: when little fits, cheaper places are looked up separately,
 * but only while calls are to spare. `domestic`: hotels in Korea for visitors
 * from abroad, whose calculator puts up to four people into one room.
 */
export async function staysFor(q: TripQuery & { keyword: string; cap?: number; domestic?: boolean }): Promise<Cached<LiveStay[]>> {
  const guests = Math.min(q.domestic ? 4 : 2, q.adults);
  const ask = { keyword: q.keyword, checkIn: q.depart, checkOut: q.ret, adults: guests, domestic: q.domestic };
  const key = (cap: number) => [q.domestic ? 'ks' : 's', q.keyword, q.depart, q.ret, guests, cap].join(':');
  const fresh = unlessEmpty<LiveStay[]>(v => v.length === 0, 3 * H);
  const all = await cached(key(0), fresh, 48 * HOURS, async () => trimStays(await searchStays({ ...ask, size: 60 })));
  if (!q.cap || all.stale || all.v.filter(s => s.nightlyWithTax <= q.cap!).length >= 3) return all;

  const cap = Math.max(20_000, Math.ceil(q.cap / 20_000) * 20_000);
  try {
    const low = await cached(key(cap), fresh, 24 * HOURS, async () => trimStays(await searchStays({ ...ask, maxNightly: cap }, 2)));
    const seen = new Set(low.v.map(s => s.gid));
    const v = [...low.v, ...all.v.filter(s => !seen.has(s.gid))].sort((a, b) => a.nightlyWithTax - b.nightlyWithTax);
    return { v, at: Math.min(all.at, low.at), stale: low.stale };
  } catch {
    return all;
  }
}

/** Tours change slowly and are the first thing a visitor can do without. */
export function toursFor(keyword: string): Promise<Cached<LiveTour[]>> {
  return cached(['t', keyword].join(':'), unlessEmpty(v => v.length === 0, 24 * H), 14 * 24 * HOURS, () => searchTours(keyword, 6, 2));
}

// ── Fare calendar ──

/** 1 = the next 180 days, 2 = the 180 days after that. */
export type CalendarPart = 1 | 2;
const calendarKey = (dest: string, nights: number, part: CalendarPart) => ['cal', dest, nights, part].join(':');
/** The parts overlap by two days, so no gap opens when they were asked on different days. */
const calendarFrom = (part: CalendarPart, today: string) => addDays(today, part === 1 ? FIRST_DAY : 180);

/** Days that can still be booked. An answer may be some days old. */
const upcoming = (days: FareDay[], today: string) => days.filter(d => d.date >= addDays(today, FIRST_DAY));

export async function calendarFor(dest: string, nights: number, part: CalendarPart = 1): Promise<Cached<FareDay[]>> {
  const today = koreaToday();
  const got = await cached<FarePack | null>(
    calendarKey(dest, nights, part),
    v => (v === null ? 6 * H : 12 * H),
    7 * 24 * HOURS,
    async () => packFares(await fareCalendar({ dest, nights, from: calendarFrom(part, today) })),
  );
  return { ...got, v: upcoming(unpackFares(got.v), today) };
}

/** What is stored, without ever asking. For pages that are rendered on the server and for robots. */
export async function peekCalendar(dest: string, nights: number, part: CalendarPart = 1): Promise<Cached<FareDay[]> | null> {
  const hit = await cacheGet<FarePack | null>(calendarKey(dest, nights, part));
  if (!hit) return null;
  return { v: upcoming(unpackFares(hit.v), koreaToday()), at: hit.at, stale: Date.now() - hit.at > 12 * H };
}

// ── What became of one part of the page ──

/** Turns an answer or a failure into what the visitor is told. */
export async function settle<T>(p: Promise<Cached<T>>, isEmpty: (v: T) => boolean): Promise<{ v: T | null; block: LiveBlock }> {
  try {
    const r = await p;
    return { v: r.v, block: { state: isEmpty(r.v) ? 'none' : 'ok', at: new Date(r.at).toISOString(), stale: r.stale, retryAfter: null } };
  } catch (e) {
    const known = e instanceof LiveError ? e : null;
    if (!known) console.error('[live]', e);
    return { v: null, block: { state: known?.kind ?? 'down', at: null, stale: false, retryAfter: known?.retryAfter ?? 30 } };
  }
}

/** For parts that were not asked for, with the reason. */
export const skipped = (state: LiveBlock['state']): LiveBlock => ({ state, at: null, stale: false, retryAfter: null });

/**
 * Only a complete and fresh answer may be kept by the CDN: a visitor who presses
 * "try again" must reach us.
 */
export function cacheHeaders(blocks: LiveBlock[], seconds = 900): Record<string, string> {
  const good = blocks.every(b => !b.stale && b.state !== 'busy' && b.state !== 'down');
  return { 'Cache-Control': good ? `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds}` : 'no-store' };
}
