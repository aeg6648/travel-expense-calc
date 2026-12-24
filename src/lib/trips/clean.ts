// Checks trips that come from outside the program: what an earlier version of
// the site saved, a backup file, a shared page, a request to the server. Every
// field is checked by itself, so one odd value never costs the whole trip.

import { getCountryByCode } from '@/lib/travel-data';
import { dayNumber, fromDayNumber } from '@/lib/trips/dates';
import {
  ACTIVITY_TYPES, DAY_PARTS, MAX_DAYS,
  type Activity, type ActivityType, type DayPart, type PackingItem, type Trip, type TripShare, type TripTheme,
} from '@/lib/trips/types';

type Raw = Record<string, unknown>;

export function newId(): string {
  // randomUUID is missing in older Safari versions.
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
}

const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null && !Array.isArray(x);

function text(x: unknown, max: number): string {
  if (typeof x !== 'string' && typeof x !== 'number') return '';
  // Cut by characters, so an emoji at the limit is not split in half.
  const s = String(x).replace(/\u0000/g, '').trim();
  return s.length <= max ? s : Array.from(s).slice(0, max).join('');
}

function amount(x: unknown): number {
  const n = Number(x);
  return Number.isFinite(n) && n > 0 ? Math.min(1e12, n) : 0;
}

function within(x: unknown, min: number, max: number): number | undefined {
  if (x === null || x === '' || typeof x === 'boolean') return undefined;
  const n = Number(x);
  return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
}

const day = (x: unknown) => (typeof x === 'string' && dayNumber(x) !== null ? x : '');

function moment(x: unknown): string {
  return typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x.slice(0, 40) : '';
}

/** A web address that is safe to use as a link. */
export function webLink(x: unknown): string | undefined {
  if (typeof x !== 'string' || x.length > 1000) return undefined;
  try {
    const u = new URL(x.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined;
  } catch {
    return undefined;
  }
}

/** A picture address that can be put inside url("…"). */
export function pictureUrl(x: unknown): string | undefined {
  if (typeof x !== 'string' || x.length > 1000) return undefined;
  const s = x.trim();
  return /^https:\/\/[^\s"'()\\<>]+$/.test(s) ? s : undefined;
}

const currency = (x: unknown, fallback: string) => (typeof x === 'string' && /^[A-Z]{3}$/.test(x) ? x : fallback);

const OLD_PART_NAMES: Record<string, DayPart> = { 아침: 'morning', 오전: 'morning', 점심: 'lunch', 오후: 'afternoon', 저녁: 'evening', 밤: 'night' };

function clock(x: unknown): { time: string; part?: DayPart } {
  const s = text(x, 20);
  const m = /^(\d{1,2}):(\d{2})/.exec(s);
  if (m && Number(m[1]) < 24 && Number(m[2]) < 60) return { time: `${m[1].padStart(2, '0')}:${m[2]}` };
  return { time: '', part: OLD_PART_NAMES[s] };
}

function cleanActivity(raw: unknown, tripCurrency: string): Activity | null {
  if (!isObject(raw)) return null;
  const title = text(raw.title, 120);
  const location = text(raw.location, 200);
  if (!title && !location) return null;
  const { time, part } = clock(raw.time);
  const lat = within(raw.lat, -90, 90);
  const lng = within(raw.lng, -180, 180);
  const placed = lat !== undefined && lng !== undefined && (lat !== 0 || lng !== 0);
  const order = within(raw.order, 0, 1e6);
  const menuItems = Array.isArray(raw.menuItems) ? raw.menuItems.map(m => text(m, 100)).filter(Boolean).slice(0, 20) : [];
  const a: Activity = {
    id: text(raw.id, 80) || newId(),
    day: Math.round(within(raw.day, 1, 366) ?? 1),
    time,
    title: title || location,
    location,
    cost: amount(raw.cost),
    currency: currency(raw.currency, tripCurrency),
    type: ACTIVITY_TYPES.includes(raw.type as ActivityType) ? raw.type as ActivityType : 'other',
    notes: text(raw.notes, 2000),
  };
  const givenPart = DAY_PARTS.includes(raw.part as DayPart) ? raw.part as DayPart : part;
  if (givenPart && !time) a.part = givenPart;
  if (typeof raw.locationPlaceId === 'string' && /^[\w:-]{1,300}$/.test(raw.locationPlaceId)) a.locationPlaceId = raw.locationPlaceId;
  const rating = within(raw.rating, 0.1, 5);
  if (rating !== undefined) a.rating = rating;
  const link = webLink(raw.link);
  if (link) a.link = link;
  const city = text(raw.city, 60);
  if (city) a.city = city;
  if (menuItems.length > 0) a.menuItems = menuItems;
  const transportMode = text(raw.transportMode, 200);
  if (transportMode) a.transportMode = transportMode;
  if (order !== undefined) a.order = order;
  if (placed) { a.lat = lat; a.lng = lng; }
  if (raw.unverified === true) a.unverified = true;
  return a;
}

function cleanPacking(raw: unknown): PackingItem[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  return raw.filter(isObject).flatMap((item): PackingItem[] => {
    const label = text(item.label, 200);
    const category = text(item.category, 40);
    return label ? [{ id: text(item.id, 80) || newId(), label, checked: item.checked === true, ...(category ? { category } : {}) }] : [];
  }).slice(0, 300);
}

function cleanTheme(raw: unknown): TripTheme | undefined {
  if (!isObject(raw)) return undefined;
  const url = pictureUrl(raw.url);
  if (raw.kind === 'photo' && url) return { kind: 'photo', url };
  const hex = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{3,8}$/i.test(x);
  return raw.kind === 'color' && hex(raw.from) && hex(raw.to) ? { kind: 'color', from: raw.from, to: raw.to } : undefined;
}

/** Shape of the ids in /trip/<id>. Older ones are UUIDs. */
export const isShareId = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(x);

function cleanShare(raw: unknown): TripShare | undefined {
  if (!isObject(raw) || !isShareId(raw.id)) return undefined;
  const at = moment(raw.sharedAt);
  const name = text(raw.name, 40);
  return {
    id: raw.id,
    ...(typeof raw.key === 'string' && /^[\w-]{16,100}$/.test(raw.key) ? { key: raw.key } : {}),
    sharedAt: at,
    updatedAt: moment(raw.updatedAt) || at,
    ...(raw.anonymous === true ? { anonymous: true } : {}),
    ...(name ? { name } : {}),
    ...(raw.hideCosts === true ? { hideCosts: true } : {}),
    ...(raw.hideNotes === true ? { hideNotes: true } : {}),
    ...(typeof raw.mark === 'string' && /^[a-z0-9]{1,20}$/.test(raw.mark) ? { mark: raw.mark } : {}),
  };
}

const uniqueIds = <T extends { id: string }>(items: T[]): T[] => {
  const seen = new Set<string>();
  return items.map(item => {
    const next = seen.has(item.id) ? { ...item, id: newId() } : item;
    seen.add(next.id);
    return next;
  });
};

/** Null when there is nothing in it that could be shown as a trip. */
export function cleanTrip(raw: unknown): Trip | null {
  if (!isObject(raw)) return null;
  const name = text(raw.name, 100);
  if (!name && !Array.isArray(raw.activities)) return null;

  const code = typeof raw.countryCode === 'string' && /^[A-Z]{2}$/.test(raw.countryCode) ? raw.countryCode : '';
  const cur = currency(raw.currency, getCountryByCode(code)?.currency ?? 'KRW');
  const startDate = day(raw.startDate);
  let endDate = day(raw.endDate);
  if (startDate && endDate) {
    const start = dayNumber(startDate)!;
    endDate = fromDayNumber(Math.min(start + MAX_DAYS - 1, Math.max(start, dayNumber(endDate)!)));
  }
  const nights = within(raw.nights, 0, MAX_DAYS - 1);
  const trip: Trip = {
    id: text(raw.id, 80) || newId(),
    name: name || '이름 없는 여행',
    countryCode: code,
    startDate,
    endDate,
    budget: amount(raw.budget),
    currency: cur,
    notes: text(raw.notes, 5000),
    activities: uniqueIds((Array.isArray(raw.activities) ? raw.activities : [])
      .slice(0, 1000)
      .map(a => cleanActivity(a, cur))
      .filter((a): a is Activity => a !== null)),
    createdAt: moment(raw.createdAt),
  };
  const cities = Array.isArray(raw.cities) ? [...new Set(raw.cities.map(c => text(c, 40)).filter(Boolean))].slice(0, 12) : [];
  if (cities.length > 0) trip.cities = cities;
  if (nights !== undefined && !(startDate && endDate)) trip.nights = Math.round(nights);
  const packingList = cleanPacking(raw.packingList);
  if (packingList) trip.packingList = uniqueIds(packingList);
  const theme = cleanTheme(raw.theme);
  if (theme) trip.theme = theme;
  const updatedAt = moment(raw.updatedAt);
  if (updatedAt) trip.updatedAt = updatedAt;
  const share = cleanShare(raw.share);
  if (share) trip.share = share;
  const from = text(raw.from, 100);
  if (/^(?:plan|trip):[\w-]+$/.test(from)) trip.from = from;
  return trip;
}

export interface CleanResult {
  trips: Trip[];
  /** How many entries could not be used at all. */
  dropped: number;
}

export function cleanTrips(raw: unknown): CleanResult {
  if (!Array.isArray(raw)) return { trips: [], dropped: raw === null || raw === undefined ? 0 : 1 };
  const trips = raw.map(cleanTrip);
  const kept = trips.filter((t): t is Trip => t !== null);
  return { trips: uniqueIds(kept), dropped: trips.length - kept.length };
}
