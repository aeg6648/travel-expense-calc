// Which screen of the planner is open is kept in the address (/#trip=<id>), so
// the phone's back button leads from a trip to the list, and a reload opens the
// same trip again.

import { dayNumber } from '@/lib/trips/dates';

/** What the form for a new trip is filled in with. */
export interface Idea {
  country?: string;
  /** Korean name. */
  city?: string;
  nights?: number;
  /** Day of departure, YYYY-MM-DD. */
  start?: string;
  /** For everybody together, in won. */
  budget?: number;
}

export type View = { name: 'list' } | { name: 'new'; idea?: Idea } | { name: 'trip'; id: string };

const PREFIX = '#trip=';
const NEW = `${PREFIX}new`;
// The home page opens its planner tab for this (lib/home/state.ts).
const HOME = '/?t=trip';

const tripHash = (id: string) => `${PREFIX}${encodeURIComponent(id)}`;

/** Address of a trip in the planner, for links from other pages. */
export const tripHref = (id: string) => `${HOME}${tripHash(id)}`;

/**
 * Address of the form for a new trip, for links from other pages:
 *   <Link href={newTripHref({ country: 'JP', city: '오사카', nights: 3 })}>
 */
export function newTripHref({ country, city, nights, start, budget }: Idea): string {
  const q = new URLSearchParams();
  if (country) q.set('country', country);
  if (city) q.set('city', city);
  if (nights !== undefined) q.set('nights', String(nights));
  if (start) q.set('start', start);
  if (budget) q.set('budget', String(Math.round(budget)));
  const query = q.toString();
  return `${HOME}${NEW}${query && `&${query}`}`;
}

export const hashOf = (view: View) => (view.name === 'list' ? '' : view.name === 'new' ? NEW : tripHash(view.id));

function ideaOf(query: string): Idea | undefined {
  const q = new URLSearchParams(query);
  const [country, city, nights, start, budget] = ['country', 'city', 'nights', 'start', 'budget'].map(k => q.get(k)?.trim() ?? '');
  if (!/^[A-Z]{2}$/.test(country)) return undefined;
  return {
    country,
    ...(city ? { city: city.slice(0, 40) } : {}),
    ...(/^\d{1,2}$/.test(nights) ? { nights: Number(nights) } : {}),
    ...(dayNumber(start) !== null ? { start } : {}),
    ...(/^[1-9]\d{0,9}$/.test(budget) ? { budget: Number(budget) } : {}),
  };
}

export function viewOf(hash: string): View {
  if (!hash.startsWith(PREFIX) || hash.length === PREFIX.length) return { name: 'list' };
  if (hash === NEW || hash.startsWith(`${NEW}&`)) {
    const idea = ideaOf(hash.slice(NEW.length + 1));
    return idea ? { name: 'new', idea } : { name: 'new' };
  }
  try { return { name: 'trip', id: decodeURIComponent(hash.slice(PREFIX.length)) }; } catch { return { name: 'list' }; }
}
