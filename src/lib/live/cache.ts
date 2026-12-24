// Shared cache for upstream price lookups.
//
// Redis (REDIS_URL) holds the answers so that every server instance shares
// them, and each instance keeps a copy in memory. An answer is "fresh" for a
// while. After that a new one is fetched, and the old one is only served, and
// marked as such, when fetching fails. Without Redis everything still works
// from memory.

import Redis from 'ioredis';

let client: Redis | null | undefined;
/** Shared connection, also used by the usage records (lib/usage/store.ts). */
export function redis(): Redis | null {
  if (client !== undefined) return client;
  const url = process.env.REDIS_URL;
  if (!url) { client = null; return client; }
  try {
    client = new Redis(url, { lazyConnect: false, maxRetriesPerRequest: 1, connectTimeout: 3000, enableReadyCheck: true });
    client.on('error', () => { /* swallow; we fall back to memory */ });
  } catch {
    client = null;
  }
  return client;
}

const REDIS_WAIT = 800;
const REDIS_PAUSE = 30_000;
let redisOffUntil = 0;

/**
 * One Redis operation that may fail. After a failure Redis is left alone for a
 * while, otherwise every lookup of an outage would first wait for its timeout.
 */
export async function tryRedis<T>(run: (r: Redis) => Promise<T>): Promise<{ ok: true; v: T } | { ok: false }> {
  const r = redis();
  if (!r || Date.now() < redisOffUntil) return { ok: false };
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const late = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('redis timeout')), REDIS_WAIT); });
    return { ok: true, v: await Promise.race([run(r), late]) };
  } catch {
    redisOffUntil = Date.now() + REDIS_PAUSE;
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

// Shared trips live in the same small store and must never be pushed out by
// prices, so prices stop being written well before it is full.
const FULL = 0.7;
const SMALLEST_PLAN = 30_000_000;
let roomCheckedAt = 0;
let hasRoom = true;
async function roomLeft(): Promise<boolean> {
  if (Date.now() - roomCheckedAt > 5 * 60_000) {
    roomCheckedAt = Date.now();
    const info = await tryRedis(r => r.info('memory'));
    if (info.ok) {
      const pick = (name: string) => Number(new RegExp(`^${name}:(\\d+)`, 'm').exec(info.v)?.[1] ?? 0);
      hasRoom = pick('used_memory') / (pick('maxmemory') || SMALLEST_PLAN) < FULL;
    }
  }
  return hasRoom;
}

export interface Entry<T> { v: T; at: number }

const mem = new Map<string, { e: Entry<unknown>; until: number }>();
const MEM_MAX = 400;
const MEM_KEEP = 10 * 60_000; // for copies whose lifetime only Redis knows

function memGet<T>(key: string): Entry<T> | null {
  const m = mem.get(key);
  if (!m) return null;
  if (m.until <= Date.now()) { mem.delete(key); return null; }
  return m.e as Entry<T>;
}

function memSet(key: string, e: Entry<unknown>, keepMs: number): void {
  mem.delete(key); // so that the oldest write is the first in line to go
  mem.set(key, { e, until: Date.now() + keepMs });
  if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value as string);
}

async function redisGet<T>(key: string): Promise<Entry<T> | null> {
  const got = await tryRedis(r => r.get(`live:${key}`));
  if (!got.ok || !got.v) return null;
  try {
    const e = JSON.parse(got.v) as Entry<T>;
    if (typeof e?.at !== 'number') return null;
    memSet(key, e, MEM_KEEP);
    return e;
  } catch {
    return null;
  }
}

/** Whatever is stored, however old. Never calls anybody. */
export async function cacheGet<T>(key: string): Promise<Entry<T> | null> {
  return memGet<T>(key) ?? redisGet<T>(key);
}

export async function cacheSet<T>(key: string, v: T, keepSeconds: number): Promise<void> {
  const e: Entry<T> = { v, at: Date.now() };
  memSet(key, e, keepSeconds * 1000);
  if (await roomLeft()) await tryRedis(r => r.set(`live:${key}`, JSON.stringify(e), 'EX', keepSeconds));
}

export interface Cached<T> { v: T; at: number; stale: boolean }

const running = new Map<string, Promise<Cached<unknown>>>();
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const LOCK_MS = 25_000;

/**
 * The stored answer while it is fresh, otherwise a new one from `fn`. If `fn`
 * fails, the old answer is returned with `stale: true`, or the error when there
 * is none. Any number of visitors asking for the same key cause one call.
 *
 * `freshMs` may look at the value: "nothing found" is worth asking again sooner.
 */
export async function cached<T>(
  key: string,
  freshMs: number | ((v: T) => number),
  keepSeconds: number,
  fn: () => Promise<T>,
): Promise<Cached<T>> {
  const fresh = (e: Entry<T> | null): Cached<T> | null =>
    (e && Date.now() - e.at < (typeof freshMs === 'function' ? freshMs(e.v) : freshMs) ? { ...e, stale: false } : null);

  const near = memGet<T>(key);
  const now = fresh(near);
  if (now) return now;
  const same = running.get(key);
  if (same) return same as Promise<Cached<T>>;

  const answer = async (): Promise<Cached<T>> => {
    const far = await redisGet<T>(key);
    const old = far && (!near || far.at >= near.at) ? far : near;
    const shared = fresh(old);
    if (shared) return shared;

    // Another instance may be fetching the same thing at this moment.
    const lock = `live:lock:${key}`;
    const got = await tryRedis(r => r.set(lock, '1', 'PX', LOCK_MS, 'NX'));
    const mine = got.ok && got.v === 'OK';
    if (got.ok && !mine) {
      for (let i = 0; i < 20; i++) {
        await sleep(400);
        const theirs = fresh(await redisGet<T>(key));
        if (theirs) return theirs;
        const held = await tryRedis(r => r.exists(lock));
        if (!held.ok || held.v === 0) break;
      }
      if (old) return { ...old, stale: true };
    }

    try {
      const v = await fn();
      await cacheSet(key, v, keepSeconds);
      return { v, at: Date.now(), stale: false };
    } catch (e) {
      if (old) return { ...old, stale: true };
      throw e;
    } finally {
      if (mine) await tryRedis(r => r.del(lock));
    }
  };

  const p = answer().finally(() => running.delete(key));
  running.set(key, p as Promise<Cached<unknown>>);
  return p;
}
