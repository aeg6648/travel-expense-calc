// Festivals, public holidays abroad and opening seasons that change a trip.
// The dates come from the organiser or the government; the page each was read
// on is kept with it (src/data/events.json, made by scripts/data/build-events.mjs).
// Server only: the browser asks lib/trip-check.ts through /api/trip-check.

import data from '@/data/events.json';
import { getCity } from '@/lib/destinations';

export interface TripEvent {
  id: string;
  /** fest: worth going for; crowd: locals travel or have days off; closed: something shuts; season: open only then */
  kind: 'fest' | 'crowd' | 'closed' | 'season';
  country: string;
  cities: string[];
  name: string;
  /** null while the next dates are not announced */
  start: string | null;
  end: string | null;
  /** month it usually falls in, for events without dates */
  month?: number;
  tip: string;
  org: string;
  url: string;
}

const EVENTS = data as TripEvent[];

/** Events of one city that overlap the days from `from` to `to`, both included. */
export function eventsDuring(slug: string, from: string, to: string): TripEvent[] {
  return EVENTS.filter(e => e.cities.includes(slug) && e.start !== null && e.start <= to && e.end! >= from);
}

/** What is still to come in one city: dated events first, then those without dates. */
export function eventsOfCity(slug: string, today: string): TripEvent[] {
  return EVENTS.filter(e => e.cities.includes(slug) && (e.start === null || e.end! >= today));
}

export function eventsOfCountry(code: string, today: string): TripEvent[] {
  return EVENTS.filter(e => e.country === code && (e.start === null || e.end! >= today));
}

/** Events that touch the next such month (1-12): "2월" asked in December means next February. */
export function eventsOfMonth(month: number, today: string): TripEvent[] {
  const [y, m] = today.split('-').map(Number);
  const key = `${month >= m ? y : y + 1}-${String(month).padStart(2, '0')}`;
  return EVENTS.filter(e => (e.start === null ? e.month === month : e.end! >= today && e.start.slice(0, 7) <= key && e.end!.slice(0, 7) >= key));
}

/** "2027년 4월 13~15일", "2027년 9월 18일~10월 3일", "2027년 날짜 미발표". */
export function eventDates(e: TripEvent): string {
  if (!e.start || !e.end) return '날짜 발표 전';
  const [y, m, d] = e.start.split('-').map(Number);
  const [y2, m2, d2] = e.end.split('-').map(Number);
  const first = `${y}년 ${m}월 ${d}일`;
  if (e.start === e.end) return first;
  if (y !== y2) return `${first}~${y2}년 ${m2}월 ${d2}일`;
  return m === m2 ? `${y}년 ${m}월 ${d}~${d2}일` : `${first}~${m2}월 ${d2}일`;
}

/** Names of the cities an event is about, "도쿄·오사카 등 6곳". */
export function eventPlace(e: TripEvent): string {
  const names = e.cities.flatMap(c => getCity(c)?.nameKR ?? []);
  return names.length > 3 ? `${names.slice(0, 2).join('·')} 등 ${names.length}곳` : names.join('·');
}
