// Shared copies of trips (/trip/<id>), kept in the project's Redis.
//
// Whoever shares a trip gets an edit key once; only its hash is stored here.
// Changing or removing the copy takes that key, not a Google account, so
// visitors who are not signed in can share too.

import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { redis } from '@/lib/live/cache';
import { cleanTrip, isShareId, pictureUrl } from '@/lib/trips/clean';
import { ANONYMOUS_NAME } from '@/lib/trips/share';
import type { Trip } from '@/lib/trips/types';
import { koreaDay } from '@/lib/usage/values';

export { ANONYMOUS_NAME };

export interface PublicTrip {
  id: string;
  trip: Trip;
  /** SHA-256 of the edit key. */
  keyHash?: string;
  /** Google account number. Only on copies shared before edit keys existed. */
  authorSub?: string;
  authorName: string;
  authorPicture?: string;
  anonymous?: boolean;
  publishedAt: string;
  updatedAt: string;
}

const key = (id: string) => `trip:public:${id}`;

// The store holds 30 MB in all, together with the price cache and the usage
// records. A long trip with notes is about 60 KB.
export const MAX_BODY = 400_000;
const MAX_TRIP = 150_000;
const MAX_ACTIVITIES = 400;
const NEW_PER_DAY = 100;
const BYTES_PER_DAY = 2_000_000;
const FULL = 0.8;
const STORE_SIZE = 30_000_000; // assumed when the store does not say

export type ShareError = 'INVALID' | 'TOO_LARGE' | 'LIMIT' | 'NOT_FOUND' | 'FORBIDDEN' | 'UNAVAILABLE';

export class ShareFailure extends Error {
  constructor(readonly code: ShareError) { super(code); }
}

export const STATUS: Record<ShareError, number> = {
  INVALID: 400, FORBIDDEN: 403, NOT_FOUND: 404, TOO_LARGE: 413, LIMIT: 429, UNAVAILABLE: 503,
};

/** Runs store commands; a store that is missing, slow or full is one error. */
async function withStore<T>(run: (r: NonNullable<ReturnType<typeof redis>>) => Promise<T>): Promise<T> {
  const r = redis();
  if (!r) throw new ShareFailure('UNAVAILABLE');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      run(r),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new ShareFailure('UNAVAILABLE')), 4_000); }),
    ]);
  } catch (e) {
    if (e instanceof ShareFailure) throw e;
    console.warn('[shared trips]', (e as Error).message);
    throw new ShareFailure('UNAVAILABLE');
  } finally {
    clearTimeout(timer);
  }
}

// ── What may be stored ──

/** Google profile pictures only: everyone with the link loads this address. */
function profilePicture(x: unknown): string | undefined {
  const url = pictureUrl(x);
  return url && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(url) ? url : undefined;
}

function displayName(x: unknown): string {
  if (typeof x !== 'string') return '';
  // Characters that turn the text around or hide part of it are left out.
  return Array.from(x.replace(/[\p{Cc}\p{Cf}]/gu, '').trim()).slice(0, 30).join('');
}

/** The trip as everyone may see it. Without budget, packing list and share data. */
function publicTrip(raw: unknown): Trip | null {
  const trip = cleanTrip(raw);
  if (!trip) return null;
  const { theme } = trip;
  return {
    id: '',
    name: trip.name,
    countryCode: trip.countryCode,
    cities: trip.cities,
    startDate: trip.startDate,
    endDate: trip.endDate,
    nights: trip.nights,
    budget: 0,
    currency: trip.currency,
    notes: trip.notes,
    activities: trip.activities.slice(0, MAX_ACTIVITIES),
    // A picture from anywhere else would tell its owner who opens the page.
    theme: theme?.kind === 'photo' && !theme.url.startsWith('https://images.unsplash.com/') ? undefined : theme,
    createdAt: '',
  };
}

function read(id: string, raw: string): PublicTrip | null {
  let p: Record<string, unknown>;
  try { p = JSON.parse(raw); } catch { return null; }
  const trip = publicTrip(p?.trip);
  if (!trip) return null;
  const anonymous = p.anonymous === true;
  const name = displayName(p.authorName);
  const at = (x: unknown) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x : '');
  return {
    id,
    trip,
    ...(typeof p.keyHash === 'string' ? { keyHash: p.keyHash } : {}),
    ...(typeof p.authorSub === 'string' && p.authorSub ? { authorSub: p.authorSub } : {}),
    // Until 24 Dec 2026 anonymous shares were stored with the real name.
    authorName: anonymous || !name ? ANONYMOUS_NAME : name,
    ...(anonymous ? { anonymous } : { authorPicture: profilePicture(p.authorPicture) }),
    publishedAt: at(p.publishedAt),
    updatedAt: at(p.updatedAt) || at(p.publishedAt),
  };
}

// ── Reading ──

/** Null when nothing is shared under this id. Throws when the store is down. */
export async function getPublicTrip(id: string): Promise<PublicTrip | null> {
  if (!isShareId(id)) return null;
  const raw = await withStore(r => r.get(key(id)));
  return raw ? read(id, raw) : null;
}

// ── Writing ──

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
const newShareId = () => Array.from({ length: 14 }, () => LETTERS[randomInt(LETTERS.length)]).join('');
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const same = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)));

export interface Proof { key?: unknown; sub?: unknown }

function mayChange(p: PublicTrip, proof: Proof): boolean {
  if (p.keyHash) return typeof proof.key === 'string' && same(hash(proof.key), p.keyHash);
  return typeof proof.sub === 'string' && proof.sub !== '' && !!p.authorSub && same(proof.sub, p.authorSub);
}

/** Counts today's writes so one person with a script cannot fill the store. */
async function spend(bytes: number, isNew: boolean): Promise<void> {
  await withStore(async r => {
    const info = await r.info('memory').catch(() => '');
    const pick = (name: string) => Number(new RegExp(`^${name}:(\\d+)`, 'm').exec(info)?.[1] ?? 0);
    if (pick('used_memory') > FULL * (pick('maxmemory') || STORE_SIZE)) throw new ShareFailure('LIMIT');
    const day = koreaDay();
    const [size, count] = [`trip:day:${day}:bytes`, `trip:day:${day}:new`];
    const total = await r.incrby(size, bytes);
    const made = isNew ? await r.incr(count) : 0;
    if (total === bytes) await r.expire(size, 2 * 86_400);
    if (made === 1) await r.expire(count, 2 * 86_400);
    if (total > BYTES_PER_DAY || made > NEW_PER_DAY) throw new ShareFailure('LIMIT');
  });
}

export interface ShareRequest {
  trip?: unknown;
  id?: unknown;
  key?: unknown;
  authorSub?: unknown;
  authorName?: unknown;
  authorPicture?: unknown;
  anonymous?: unknown;
}

/** Stores a trip under a new id, or replaces the copy `id` belongs to. */
export async function sharePublicTrip(body: ShareRequest): Promise<{ id: string; key?: string; updatedAt: string }> {
  const trip = publicTrip(body.trip);
  if (!trip) throw new ShareFailure('INVALID');

  let old: PublicTrip | null = null;
  if (body.id !== undefined) {
    if (!isShareId(body.id)) throw new ShareFailure('INVALID');
    old = await getPublicTrip(body.id);
    if (!old) throw new ShareFailure('NOT_FOUND');
    if (!mayChange(old, { key: body.key, sub: body.authorSub })) throw new ShareFailure('FORBIDDEN');
  }

  const id = old?.id ?? newShareId();
  // Copies from before edit keys existed get one with their first update.
  const newKey = old?.keyHash ? undefined : randomBytes(24).toString('base64url');
  const anonymous = body.anonymous === true || !displayName(body.authorName);
  const updatedAt = new Date().toISOString();
  const record: PublicTrip = {
    id,
    trip,
    keyHash: newKey ? hash(newKey) : old!.keyHash,
    authorName: anonymous ? ANONYMOUS_NAME : displayName(body.authorName),
    authorPicture: anonymous ? undefined : profilePicture(body.authorPicture),
    anonymous,
    publishedAt: old?.publishedAt || updatedAt,
    updatedAt,
  };
  const text = JSON.stringify(record);
  const bytes = Buffer.byteLength(text);
  if (bytes > MAX_TRIP) throw new ShareFailure('TOO_LARGE');
  await spend(bytes, !old);
  await withStore(r => r.set(key(id), text));
  return { id, ...(newKey ? { key: newKey } : {}), updatedAt };
}

export async function deletePublicTrip(id: string, proof: Proof | 'owner'): Promise<void> {
  const old = await getPublicTrip(id);
  if (!old) {
    // A copy too broken to read can still be removed by the site owner.
    if (proof === 'owner' && isShareId(id)) { await withStore(r => r.del(key(id))); return; }
    throw new ShareFailure('NOT_FOUND');
  }
  if (proof !== 'owner' && !mayChange(old, proof)) throw new ShareFailure('FORBIDDEN');
  await withStore(r => r.del(key(id)));
}
