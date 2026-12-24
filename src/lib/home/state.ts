// What the home page shows, and how it is written into the address.
//
// The address is what survives a reload, a copied link and the back button, so
// everything a visitor chose is in its query string:
//
//   t   budget | country | trip      tab
//   b   150                          budget in 만원 (e=1: the amount is per person)
//   n   3                            nights
//   p   2                            people
//   s   budget | standard | luxury   style
//   d   2027-03-10                   departure day
//   o   price | season | region      order of the results
//   r   asia ...                     region filter of the country list
//   v   food ...                     mood filter of the country list
//   c   jp | osaka                   open country, or the open city of a country
//   y   보홀                          chosen city that has no prices of its own
//   vs  osaka,taipei                 destinations picked for /compare
//
// Values equal to the default are left out, and anything unreadable quietly
// becomes the default. Words typed into the search box are not in the address
// on purpose: it can end up in other sites' logs.

import { getCity } from '@/lib/destinations';
import { otherPlaces } from '@/lib/home/places';
import { getCountryByCode } from '@/lib/travel-data';
import { koreaDay, REGION_KEYS } from '@/lib/usage/values';
import { VIBES, type VibeId } from '@/lib/vibes';
import type { TravelStyle } from '@/types/travel';

export type HomeTab = 'budget' | 'country' | 'itinerary';
export type SortBy = 'price' | 'season' | 'region';

export interface HomeState {
  tab: HomeTab;
  /** In 만원, 0 when nothing is entered. */
  money: number;
  /** The amount is for each person instead of the whole party. */
  each: boolean;
  nights: number;
  people: number;
  style: TravelStyle;
  /** YYYY-MM-DD, '' while undecided. */
  depart: string;
  sort: SortBy;
  /** Korean region name as in the data, '전체' for all. */
  region: string;
  mood: VibeId | null;
  country: string | null;
  /** City slug, or the Korean name of a city without prices of its own. */
  city: string | null;
  compare: string[];
}

export const STYLES: TravelStyle[] = ['budget', 'standard', 'luxury'];
export const SORTS: SortBy[] = ['price', 'season', 'region'];

// The simulator and the live fares accept the same range.
export const MAX_NIGHTS = 14;
export const MAX_PEOPLE = 6;
/** 만원, that is 10 billion won. */
export const MAX_MONEY = 1_000_000;
export const MAX_COMPARE = 3;

export const HOME_DEFAULTS: HomeState = {
  tab: 'budget',
  money: 150,
  each: false,
  nights: 3,
  people: 1,
  style: 'standard',
  depart: '',
  sort: 'price',
  region: '전체',
  mood: null,
  country: null,
  city: null,
  compare: [],
};

const TAB_KEYS: Record<HomeTab, string> = { budget: 'budget', country: 'country', itinerary: 'trip' };
const OWN_KEYS = ['t', 'b', 'e', 'n', 'p', 's', 'd', 'o', 'r', 'v', 'c', 'y', 'vs'];

// ── Days ──
// Flights leave from Incheon, so a day is always a Korean calendar day. Plain
// text and UTC arithmetic: a visitor abroad gets the same answer.

const DAY = 86_400_000;

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export function isRealDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const at = Date.parse(`${day}T00:00:00Z`);
  // "2027-02-30" is read as 2 March by some browsers.
  return !Number.isNaN(at) && new Date(at).toISOString().slice(0, 10) === day;
}

/** Fares are on sale from tomorrow until about a year ahead. */
export function departRange(today: string): { min: string; max: string } {
  return { min: addDays(today, 1), max: addDays(today, 365) };
}

export function canDepart(day: string, today: string): boolean {
  const { min, max } = departRange(today);
  return isRealDay(day) && day >= min && day <= max;
}

// ── Reading and writing the address ──

function whole(raw: string | null, lo: number, hi: number, fallback: number): number {
  if (raw === null || !/^\d{1,12}$/.test(raw)) return fallback;
  return Math.min(hi, Math.max(lo, Number(raw)));
}

function oneOf<T extends string>(raw: string | null, allowed: readonly T[], fallback: T): T {
  return allowed.find(a => a === raw) ?? fallback;
}

/** False for a bare address, which leaves the first tab open to the page. */
export function hasOwnParams(search: string): boolean {
  const q = new URLSearchParams(search);
  return OWN_KEYS.some(k => q.has(k));
}

export function parseHome(search: string, today: string = koreaDay()): HomeState {
  const q = new URLSearchParams(search);
  const d = HOME_DEFAULTS;

  let country: string | null = null;
  let city: string | null = null;
  const place = (q.get('c') ?? '').toLowerCase();
  const known = getCity(place);
  if (known) {
    country = known.countryCode;
    city = known.slug;
  } else {
    const found = getCountryByCode(place.toUpperCase());
    if (found) {
      country = found.code;
      const y = q.get('y');
      if (y && otherPlaces(found).includes(y)) city = y;
    }
  }

  const depart = q.get('d') ?? '';
  const region = Object.entries(REGION_KEYS).find(([, key]) => key === q.get('r'))?.[0];
  const compare = (q.get('vs') ?? '').toLowerCase().split(',').filter(slug => getCity(slug));

  return {
    tab: (Object.entries(TAB_KEYS).find(([, key]) => key === q.get('t'))?.[0] as HomeTab | undefined) ?? d.tab,
    money: whole(q.get('b'), 0, MAX_MONEY, d.money),
    each: q.get('e') === '1',
    nights: whole(q.get('n'), 1, MAX_NIGHTS, d.nights),
    people: whole(q.get('p'), 1, MAX_PEOPLE, d.people),
    style: oneOf(q.get('s'), STYLES, d.style),
    depart: canDepart(depart, today) ? depart : '',
    sort: oneOf(q.get('o'), SORTS, d.sort),
    region: region ?? d.region,
    mood: VIBES.find(v => v.id === q.get('v'))?.id ?? null,
    country,
    city,
    compare: [...new Set(compare)].slice(0, MAX_COMPARE),
  };
}

/** The query string for a state, without "?". */
export function homeQuery(s: HomeState): string {
  const d = HOME_DEFAULTS;
  const q = new URLSearchParams({ t: TAB_KEYS[s.tab] });
  if (s.money !== d.money) q.set('b', String(s.money));
  if (s.each) q.set('e', '1');
  if (s.nights !== d.nights) q.set('n', String(s.nights));
  if (s.people !== d.people) q.set('p', String(s.people));
  if (s.style !== d.style) q.set('s', s.style);
  if (s.depart) q.set('d', s.depart);
  if (s.sort !== d.sort) q.set('o', s.sort);
  if (s.region !== d.region) q.set('r', REGION_KEYS[s.region] ?? 'all');
  if (s.mood) q.set('v', s.mood);
  if (s.country) {
    const priced = getCity(s.city);
    q.set('c', priced ? priced.slug : s.country.toLowerCase());
    if (s.city && !priced) q.set('y', s.city);
  }
  if (s.compare.length) q.set('vs', s.compare.join(','));
  return q.toString().replace(/%2C/g, ',');
}

/** Parts of the address that are not ours (utm_source ...), kept as they are. */
export function foreignQuery(search: string): string {
  const q = new URLSearchParams(search);
  OWN_KEYS.forEach(k => q.delete(k));
  return q.toString();
}
