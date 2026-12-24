// Trips are kept in this browser's localStorage: one list per Google account
// and one for visitors who are not signed in. Nothing is sent to a server.
//
// Several tabs may be open, so an edit is always a change applied to what is
// stored at that moment, never a whole list written back from memory. When the
// browser refuses to store something, the change stays on screen, is tried
// again with the next edit, and `problem` says so.

import { useSyncExternalStore } from 'react';
import { cleanTrips } from '@/lib/trips/clean';
import type { Trip } from '@/lib/trips/types';

/** Stands in for the account number of visitors who are not signed in. */
export const GUEST = 'guest';

const PREFIX = 'trip-b-itineraries-';
const keyOf = (owner: string) => `${PREFIX}${owner}`;
// Not under PREFIX, so it is never taken for a list of trips.
const unreadableKey = (owner: string) => `trip-b-unreadable-${owner}`;
const STAY_KEY = 'trip-b-guest-stay';

export interface TripList {
  trips: Trip[];
  /** Why the last change could not be stored. */
  problem: 'full' | 'blocked' | null;
  /** Something stored could not be read; the original is kept aside. */
  unreadable: boolean;
}

interface Shelf {
  list: TripList;
  /** The stored text `list` was made from. */
  text: string | null;
  loaded: boolean;
  /** Changes the browser refused to store. Null means removed. */
  pending: Map<string, Trip | null>;
  listeners: Set<() => void>;
}

const EMPTY: TripList = { trips: [], problem: null, unreadable: false };
const shelves = new Map<string, Shelf>();

function shelfOf(owner: string): Shelf {
  let shelf = shelves.get(owner);
  if (!shelf) {
    shelf = { list: EMPTY, text: null, loaded: false, pending: new Map(), listeners: new Set() };
    shelves.set(owner, shelf);
  }
  return shelf;
}

function readText(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function withPending(trips: Trip[], pending: Shelf['pending']): Trip[] {
  if (pending.size === 0) return trips;
  const stored = new Set(trips.map(t => t.id));
  const added = [...pending].flatMap(([id, t]) => (t && !stored.has(id) ? [t] : []));
  return [...added, ...trips.map(t => (pending.has(t.id) ? pending.get(t.id)! : t)).filter(Boolean)];
}

function setAside(owner: string, text: string): void {
  // The first copy is the most complete one, so it is not replaced.
  try {
    if (localStorage.getItem(unreadableKey(owner)) === null) localStorage.setItem(unreadableKey(owner), text);
  } catch { /* no room: the stored list itself is still untouched */ }
}

/** Reads the list again if another tab changed it. */
function refresh(owner: string): Shelf {
  const shelf = shelfOf(owner);
  const text = readText(keyOf(owner));
  if (shelf.loaded && text === shelf.text) return shelf;
  let parsed: unknown = [];
  let broken = false;
  if (text) {
    try { parsed = JSON.parse(text); } catch { broken = true; }
  }
  const { trips, dropped } = cleanTrips(parsed);
  if (text && (broken || dropped > 0)) setAside(owner, text);
  shelf.text = text;
  shelf.loaded = true;
  shelf.list = {
    ...shelf.list,
    trips: withPending(trips, shelf.pending),
    unreadable: broken || dropped > 0 || readText(unreadableKey(owner)) !== null,
  };
  return shelf;
}

const announce = (shelf: Shelf) => shelf.listeners.forEach(tell => tell());

/** The list as it is stored now. */
export const readTrips = (owner: string): Trip[] => refresh(owner).list.trips;

/** Applies a change to the stored list. Returns false when it was not stored. */
export function editTrips(owner: string, change: (trips: Trip[]) => Trip[]): boolean {
  const shelf = refresh(owner);
  const before = shelf.list.trips;
  const known = new Set(before);
  const now = new Date().toISOString();
  const after = change(before).map(t => (known.has(t) ? t : { ...t, updatedAt: now }));
  if (after.length === before.length && after.every((t, i) => t === before[i])) return true;

  let problem: TripList['problem'] = null;
  const text = JSON.stringify(after);
  try {
    localStorage.setItem(keyOf(owner), text);
    shelf.text = text;
    shelf.pending.clear();
  } catch (e) {
    problem = e instanceof DOMException && /quota/i.test(e.name) ? 'full' : 'blocked';
    const left = new Set(after.map(t => t.id));
    for (const t of after) if (!known.has(t)) shelf.pending.set(t.id, t);
    for (const t of before) if (!left.has(t.id)) shelf.pending.set(t.id, null);
  }
  shelf.list = { ...shelf.list, trips: after, problem };
  announce(shelf);
  return problem === null;
}

/** Changes one trip. Does nothing when it is no longer there. */
export function editTrip(owner: string, id: string, change: (trip: Trip) => Trip): boolean {
  return editTrips(owner, trips => trips.map(t => (t.id === id ? change(t) : t)));
}

// ── Other tabs ──

let watching = false;
function watchOtherTabs(): void {
  if (watching) return;
  watching = true;
  const recheck = () => {
    for (const [owner, shelf] of shelves) {
      const before = shelf.list;
      refresh(owner);
      if (shelf.list !== before) announce(shelf);
    }
  };
  window.addEventListener('storage', e => { if (e.key === null || e.key.startsWith(PREFIX)) recheck(); });
  // A page that was asleep did not hear about changes in the meantime.
  window.addEventListener('pageshow', e => { if (e.persisted) recheck(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') recheck(); });
}

/** The trips of `owner`, kept up to date with other tabs. */
export function useTrips(owner: string): TripList {
  return useSyncExternalStore(
    tell => {
      watchOtherTabs();
      const shelf = shelfOf(owner);
      shelf.listeners.add(tell);
      return () => { shelf.listeners.delete(tell); };
    },
    () => (shelfOf(owner).loaded ? shelfOf(owner) : refresh(owner)).list,
    () => EMPTY,
  );
}

// ── Data that could not be read ──

export const unreadableText = (owner: string): string | null => readText(unreadableKey(owner)) ?? shelfOf(owner).text;

export function forgetUnreadable(owner: string): void {
  try { localStorage.removeItem(unreadableKey(owner)); } catch { /* storage is blocked */ }
  const shelf = shelfOf(owner);
  shelf.list = { ...shelf.list, unreadable: false };
  announce(shelf);
}

// ── Signing in ──

const newer = (a: Trip, b: Trip) => ((a.updatedAt ?? a.createdAt) >= (b.updatedAt ?? b.createdAt) ? a : b);

/** Both lists without duplicates; of two versions the later one is kept. */
export function mergeTrips(into: Trip[], from: Trip[]): Trip[] {
  const other = new Map(from.map(t => [t.id, t]));
  const merged = into.map(t => {
    const twin = other.get(t.id);
    other.delete(t.id);
    return twin ? newer(t, twin) : t;
  });
  return [...other.values(), ...merged];
}

export interface Move {
  moved: Trip[];
  /** Ids of trips that the account had as well. */
  twins: string[];
  failed: boolean;
}

/**
 * Moves trips made before signing in to the account's list. Trips the person
 * moved back with "되돌리기" stay where they are.
 */
export function adoptGuestTrips(owner: string): Move {
  const stay = new Set((readText(STAY_KEY) ?? '').split(' '));
  const guest = readTrips(GUEST);
  const moving = guest.filter(t => !stay.has(t.id));
  if (owner === GUEST || moving.length === 0) return { moved: [], twins: [], failed: false };
  const had = new Set(readTrips(owner).map(t => t.id));
  // Free the space first: a nearly full browser has no room for two copies.
  editTrips(GUEST, trips => trips.filter(t => !moving.includes(t)));
  if (editTrips(owner, trips => mergeTrips(trips, moving))) return { moved: moving, twins: moving.flatMap(t => (had.has(t.id) ? [t.id] : [])), failed: false };
  const ids = new Set(moving.map(t => t.id));
  editTrips(owner, trips => trips.filter(t => !ids.has(t.id)));
  editTrips(GUEST, trips => mergeTrips(trips, moving));
  return { moved: [], twins: [], failed: true };
}

/** Undoes adoptGuestTrips. Trips the account had as well stay there too. */
export function returnToGuest(owner: string, { moved, twins }: Pick<Move, 'moved' | 'twins'>): void {
  const now = new Map(readTrips(owner).map(t => [t.id, t]));
  const back = moved.flatMap(t => (twins.includes(t.id) ? [t] : now.get(t.id) ?? []));
  const leaving = new Set(moved.map(t => t.id).filter(id => !twins.includes(id)));
  editTrips(owner, list => list.filter(t => !leaving.has(t.id)));
  editTrips(GUEST, list => mergeTrips(list, back));
  const here = new Set(readTrips(GUEST).map(t => t.id));
  const stay = new Set([...(readText(STAY_KEY) ?? '').split(' ').filter(id => here.has(id)), ...back.map(t => t.id)]);
  try { localStorage.setItem(STAY_KEY, [...stay].join(' ')); } catch { /* they move again next time */ }
}
