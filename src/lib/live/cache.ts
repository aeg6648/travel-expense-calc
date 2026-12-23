// Shared cache for upstream price lookups.
// Uses the project's Redis (REDIS_URL) so every serverless instance shares
// results; falls back to per-instance memory. Entries keep a "fresh" window
// and a longer "stale" window that is served when the upstream is rate
// limited or down.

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

interface Entry<T> { v: T; at: number }
const mem = new Map<string, Entry<unknown>>();

async function withTimeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  let t: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>(res => { t = setTimeout(() => res(null), ms); });
  try {
    return (await Promise.race([p, timeout])) as T | null;
  } catch {
    return null;
  } finally {
    if (t) clearTimeout(t);
  }
}

export async function cacheGet<T>(key: string): Promise<Entry<T> | null> {
  const m = mem.get(key) as Entry<T> | undefined;
  if (m) return m;
  const r = redis();
  if (!r) return null;
  const raw = await withTimeout(r.get(`live:${key}`), 800);
  if (!raw) return null;
  try {
    const e = JSON.parse(raw) as Entry<T>;
    mem.set(key, e);
    return e;
  } catch {
    return null;
  }
}

export async function cacheSet<T>(key: string, v: T, keepSeconds: number): Promise<void> {
  const e: Entry<T> = { v, at: Date.now() };
  mem.set(key, e);
  if (mem.size > 500) mem.delete(mem.keys().next().value as string);
  const r = redis();
  if (!r) return;
  await withTimeout(r.set(`live:${key}`, JSON.stringify(e), 'EX', keepSeconds), 800);
}

// Upstream circuit breaker: after a 429 we stop calling for a while.
let blockedUntil = 0;
export function upstreamBlocked(): boolean {
  return Date.now() < blockedUntil;
}
export function blockUpstream(ms = 60_000) {
  blockedUntil = Date.now() + ms;
}

/**
 * Returns a cached value when fresh; otherwise calls `fn`. When `fn` fails
 * (rate limit, timeout) a stale value is returned if one exists.
 */
export async function cached<T>(key: string, freshMs: number, keepSeconds: number, fn: () => Promise<T>): Promise<{ v: T; at: number; stale: boolean }> {
  const hit = await cacheGet<T>(key);
  if (hit && Date.now() - hit.at < freshMs) return { v: hit.v, at: hit.at, stale: false };
  if (upstreamBlocked()) {
    if (hit) return { v: hit.v, at: hit.at, stale: true };
    throw new Error('upstream rate limited');
  }
  try {
    const v = await fn();
    await cacheSet(key, v, keepSeconds);
    return { v, at: Date.now(), stale: false };
  } catch (e) {
    if (hit) return { v: hit.v, at: hit.at, stale: true };
    throw e;
  }
}
