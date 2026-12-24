// Small shared cache and daily counters for the API routes, on the same Redis
// as the live prices (30 MB). Every key gets an expiry, and keys made from
// visitor text are hashed, so their length and number stay bounded.
// Without Redis everything falls back to the memory of one server instance.

import { createHash } from 'node:crypto';
import type Redis from 'ioredis';
import { redis } from '@/lib/live/cache';

const mem = new Map<string, { v: unknown; until: number }>();
const MEM_MAX = 400;

/** The connection, unless it is known to be broken (waiting for it would slow every request down). */
function ready(): Redis | null {
  const r = redis();
  return r && !['reconnecting', 'close', 'end'].includes(r.status) ? r : null;
}

async function within<T>(p: Promise<T>, ms = 800): Promise<T | null> {
  let t: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([p, new Promise<null>(res => { t = setTimeout(() => res(null), ms); })]);
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Cache key for something a visitor typed: the same length whatever it was. */
export function hashed(name: string, parts: unknown[]): string {
  return `${name}:${createHash('sha256').update(JSON.stringify(parts)).digest('base64url').slice(0, 22)}`;
}

function remember(key: string, v: unknown, until: number) {
  mem.delete(key);
  mem.set(key, { v, until });
  if (mem.size > MEM_MAX) mem.delete(mem.keys().next().value as string);
}

/** A stored value, or undefined. `null` is a value ("we looked, there is nothing"). */
export async function recall<T>(key: string): Promise<T | undefined> {
  const m = mem.get(key);
  if (m) {
    if (m.until > Date.now()) return m.v as T;
    mem.delete(key);
  }
  const r = ready();
  if (!r) return undefined;
  const raw = await within(r.get(`api:${key}`));
  if (!raw) return undefined;
  try {
    const { v, until } = JSON.parse(raw) as { v: T; until: number };
    if (!(until > Date.now())) return undefined;
    remember(key, v, until);
    return v;
  } catch {
    return undefined;
  }
}

// Shared trips and the usage records live in the same 30 MB and cannot be
// fetched again, so cached answers leave the last part to them.
const CACHE_SHARE = 0.7;
const SMALLEST_PLAN = 30_000_000; // assumed when the store does not say its size
let fill = { full: false, checked: 0 };

async function roomFor(r: Redis): Promise<boolean> {
  if (Date.now() - fill.checked > 60_000) {
    fill = { full: fill.full, checked: Date.now() };
    const info = await within(r.info('memory'));
    const n = (name: string) => Number(info?.match(new RegExp(`^${name}:(\\d+)`, 'm'))?.[1]);
    fill.full = n('used_memory') > (n('maxmemory') || SMALLEST_PLAN) * CACHE_SHARE;
  }
  return !fill.full;
}

export async function keep(key: string, v: unknown, seconds: number): Promise<void> {
  const until = Date.now() + seconds * 1000;
  remember(key, v, until);
  const r = ready();
  if (r && await roomFor(r)) await within(r.set(`api:${key}`, JSON.stringify({ v, until }), 'EX', seconds));
}

/**
 * A stored answer younger than `freshSec`, else a new one from `fn`. When `fn`
 * fails, the old answer is used as long as it is kept, else the error is passed on.
 */
export async function renewed<T>(key: string, freshSec: number, keepSec: number, fn: () => Promise<T>): Promise<{ v: T; stale: boolean }> {
  const old = await recall<{ v: T; at: number }>(key);
  if (old && Date.now() - old.at < freshSec * 1000) return { v: old.v, stale: false };
  try {
    const v = await fn();
    await keep(key, { v, at: Date.now() }, keepSec);
    return { v, stale: false };
  } catch (e) {
    if (old) return { v: old.v, stale: true };
    throw e;
  }
}

const counters = new Map<string, number>();

/**
 * Counts one use of something that is limited per day for the whole site (free
 * quotas, somebody else's free service). False when today's share is used up.
 */
export async function spend(name: string, limit: number): Promise<boolean> {
  const key = `api:cap:${name}:${new Date().toISOString().slice(0, 10)}`;
  const r = ready();
  if (r) {
    const res = await within(r.multi().incr(key).expire(key, 2 * 86400).exec());
    const n = Number(res?.[0]?.[1]);
    if (n > 0) return n <= limit;
  }
  if (counters.size > 50) counters.clear();
  const n = (counters.get(key) ?? 0) + 1;
  counters.set(key, n);
  return n <= limit;
}

const slots = new Map<string, number>();
const waiting = new Map<string, number>();

/**
 * Takes the next turn of something that allows one call per `everyMs` for the
 * whole site. Waits at most `patienceMs`; false when no turn came up in time
 * or a few others are already waiting here.
 */
export async function takeSlot(name: string, everyMs: number, patienceMs: number): Promise<boolean> {
  const queue = waiting.get(name) ?? 0;
  if (queue >= 3) return false;
  waiting.set(name, queue + 1);
  const until = Date.now() + patienceMs;
  try {
    for (;;) {
      const now = Date.now();
      if (now >= (slots.get(name) ?? 0)) {
        slots.set(name, now + everyMs);
        const r = ready();
        // 'OK' = ours, null = another instance was faster, undefined = no answer from Redis
        const won = r ? await Promise.race([
          r.set(`api:slot:${name}`, '1', 'PX', everyMs, 'NX').catch(() => undefined),
          new Promise<undefined>(res => setTimeout(res, 800)),
        ]) : undefined;
        if (won !== null) return true;
      }
      const pause = Math.max(120, (slots.get(name) ?? 0) - Date.now()) + Math.random() * 80;
      if (Date.now() + pause > until) return false;
      await new Promise(res => setTimeout(res, pause));
    }
  } finally {
    waiting.set(name, (waiting.get(name) ?? 1) - 1);
  }
}