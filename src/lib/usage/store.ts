// Where usage records are kept: the project's Redis, one list per day (Korea
// time), each deleted 90 days after it was last written to. A day that is over
// is packed, which makes it about five times smaller.
//
// The same Redis holds trips that people shared. If it filled up, sharing would
// stop working, so usage records stop being written first: at a daily limit,
// and when the whole store is 75% full (sharing stops at 80%).

import { gunzipSync, gzipSync } from 'node:zlib';
import type Redis from 'ioredis';
import { after } from 'next/server';
import { redis } from '@/lib/live/cache';
import type { Batch } from '@/lib/usage/events';
import { koreaDay } from '@/lib/usage/values';

export const KEEP_DAYS = 90;
const KEEP_SECONDS = KEEP_DAYS * 86_400;
const BYTES_PER_DAY = 500_000; // about 1,500 visits, before packing
const FULL = 0.75;
const SMALLEST_PLAN = 30_000_000; // assumed when the store does not say its size

// Preview deployments share the store, so they get their own keys.
const ENV = process.env.VERCEL_ENV === 'production' ? 'prod' : 'dev';
const keyOf = (kind: string, id: string) => `usage:${ENV}:${kind}:${id}`;
/** The last `count` days, oldest first, today included. */
const lastDays = (count: number) => Array.from({ length: count }, (_, i) => koreaDay(Date.now() - (count - 1 - i) * 86_400_000));

/**
 * Something done in the store, or null when there is none, it fails or it does
 * not answer. It usually takes milliseconds; nobody should wait for one in trouble.
 */
async function inStore<T>(run: (r: Redis) => Promise<T>, ms = 5_000): Promise<T | null> {
  const r = redis();
  if (!r) return null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>(resolve => { timer = setTimeout(() => resolve(null), ms); });
  try {
    return await Promise.race([run(r), late]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export interface Storage { used: number; max: number }

async function memory(): Promise<Storage | null> {
  const info = await inStore(r => r.info('memory'));
  if (!info) return null;
  const pick = (name: string) => Number(new RegExp(`^${name}:(\\d+)`, 'm').exec(info)?.[1] ?? 0);
  return { used: pick('used_memory'), max: pick('maxmemory') || SMALLEST_PLAN };
}

let room = { at: 0, left: Promise.resolve(true) };
function roomLeft(): Promise<boolean> {
  if (Date.now() - room.at > 10 * 60_000) {
    room = { at: Date.now(), left: memory().then(m => !m || m.used / m.max < FULL) };
  }
  return room.left;
}

function unpack(packed: string | null | undefined): string[] {
  if (!packed) return [];
  try { return gunzipSync(Buffer.from(packed, 'base64')).toString().split('\n'); } catch { return []; }
}

/**
 * Packs the lists of days that are over. Should it stop halfway, a day is there
 * twice, packed and as a list; the same line never counts twice.
 */
async function packDays(r: Redis): Promise<void> {
  const days = lastDays(KEEP_DAYS).slice(0, -1);
  const read = r.pipeline();
  for (const day of days) read.exists(keyOf('log', day));
  const listed = await read.exec();
  for (const day of days.filter((_, i) => listed?.[i][1] === 1)) {
    const [log, pack] = [keyOf('log', day), keyOf('pack', day)];
    const [lines, before, left] = await Promise.all([r.lrange(log, 0, -1), r.get(pack), r.ttl(log)]);
    const packed = gzipSync([...new Set([...unpack(before), ...lines])].join('\n'), { level: 9 }).toString('base64');
    if (await r.set(pack, packed, 'EX', left > 0 ? left : KEEP_SECONDS) === 'OK') await r.del(log);
  }
}

export async function saveBatch(batch: Batch): Promise<boolean> {
  const day = koreaDay();
  const line = JSON.stringify(batch);
  const bytes = Buffer.byteLength(line);
  let firstOfDay = false;
  const saved = await inStore(async r => {
    const size = await r.multi().incrby(keyOf('size', day), bytes).expire(keyOf('size', day), KEEP_SECONDS).exec();
    firstOfDay = Number(size?.[0][1]) === bytes;
    const keep = Number(size?.[0][1]) <= BYTES_PER_DAY && await roomLeft();
    await (keep
      ? r.multi().rpush(keyOf('log', day), line).expire(keyOf('log', day), KEEP_SECONDS)
      : r.multi().incr(keyOf('dropped', day)).expire(keyOf('dropped', day), KEEP_SECONDS)).exec();
    return keep;
  });
  if (firstOfDay) await inStore(packDays, 20_000);
  return saved ?? false;
}

/** Counts a call to one of the public AI tools. Only the tool name is kept. */
export async function countToolCall(via: 'mcp' | 'api', tool: string): Promise<void> {
  const key = keyOf('tools', koreaDay());
  await inStore(r => r.multi().hincrby(key, `${via}:${tool}`, 1).expire(key, KEEP_SECONDS).exec());
}

/** Services outside this site. Their Korean names are in labels.ts. */
export type Service = 'gemini' | 'vercel-gateway' | 'photon' | 'nominatim' | 'rates' | 'naver' | 'google' | 'mrt';
/**
 * timeout: no answer in time. busy: too many calls or the quota is used up.
 * down: no connection or an error status. bad: an answer nobody can use.
 */
export type Failure = 'timeout' | 'busy' | 'down' | 'bad';

/**
 * Counts that an outside service let the site down, for the owner's page.
 * Only the service and the kind of failure are kept, nothing about the visitor
 * or what was asked. Written after the answer went out.
 */
export function noteFailure(service: Service, why: Failure): void {
  const count = async () => {
    const key = keyOf('failed', koreaDay());
    await inStore(r => r.multi().hincrby(key, `${service}:${why}`, 1).expire(key, KEEP_SECONDS).exec());
  };
  try {
    after(count);
  } catch {
    void count(); // after() works only while a request is being answered
  }
}

export interface Loaded {
  /** The days covered, oldest first, as YYYY-MM-DD. */
  days: string[];
  batches: Batch[];
  /** "mcp:tool_name" -> calls */
  tools: Record<string, number>;
  /** Failures of outside services, one entry per day, service and kind. */
  failed: { day: string; service: string; why: string; count: number }[];
  dropped: number;
  storage: Storage | null;
}

/**
 * Everything recorded in the last `count` days, today included. null when the
 * store cannot be read: that must not look like days without visitors.
 */
export async function loadDays(count: number): Promise<Loaded | null> {
  const list = lastDays(count);
  const out: Loaded = { days: list, batches: [], tools: {}, failed: [], dropped: 0, storage: null };
  const replies = await inStore(r => {
    const read = r.pipeline();
    for (const day of list) {
      read.lrange(keyOf('log', day), 0, -1);
      read.get(keyOf('pack', day));
      read.get(keyOf('dropped', day));
      read.hgetall(keyOf('tools', day));
      read.hgetall(keyOf('failed', day));
    }
    return read.exec();
  }, 5_000 + count * 150);
  if (!replies || replies.some(([error]) => error)) return null;
  for (let i = 0; i < list.length; i++) {
    const [log, pack, dropped, tools, failed] = [0, 1, 2, 3, 4].map(k => replies[i * 5 + k]?.[1]);
    for (const line of new Set([...unpack(pack as string | null), ...((log as string[] | null) ?? [])])) {
      try { out.batches.push(JSON.parse(line) as Batch); } catch { /* skip a broken line */ }
    }
    out.dropped += Number(dropped ?? 0);
    for (const [tool, n] of Object.entries((tools as Record<string, string> | null) ?? {})) {
      out.tools[tool] = (out.tools[tool] ?? 0) + Number(n);
    }
    for (const [what, n] of Object.entries((failed as Record<string, string> | null) ?? {})) {
      const [service, why] = what.split(':');
      out.failed.push({ day: list[i], service, why, count: Number(n) });
    }
  }
  out.storage = await memory();
  return out;
}

// ── Codes for signing in on another device ──

const PAIR_SECONDS = 600;

export async function savePairCode(code: string): Promise<boolean> {
  return (await inStore(r => r.set(keyOf('pair', code), '1', 'EX', PAIR_SECONDS))) === 'OK';
}

/**
 * True once per code: using it deletes it. null when that could not be checked.
 * After 300 wrong codes in an hour no code is accepted until the hour is over
 * (the owner key still works). There are 850 billion codes, so that many
 * guesses find nothing, and a stranger cannot easily lock the owner out.
 */
export async function takePairCode(code: string): Promise<boolean | null> {
  const wrong = keyOf('wrong', new Date().toISOString().slice(0, 13));
  return inStore(async r => {
    if (Number(await r.get(wrong)) >= 300) return false;
    if ((await r.del(keyOf('pair', code))) === 1) return true;
    await r.multi().incr(wrong).expire(wrong, 3_600).exec();
    return false;
  });
}
