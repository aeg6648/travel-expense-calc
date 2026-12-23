// Where usage records are kept: the project's Redis, one list per day (Korea
// time), each deleted 90 days after it was last written to.
//
// The same Redis holds trips that people shared. If it filled up, sharing would
// stop working, so usage records stop being written first: at a daily limit,
// and when the whole store is 80% full.

import { redis } from '@/lib/live/cache';
import type { Batch } from '@/lib/usage/events';
import { koreaDay } from '@/lib/usage/values';

export const KEEP_DAYS = 90;
const KEEP_SECONDS = KEEP_DAYS * 86_400;
const BYTES_PER_DAY = 300_000; // roughly 300 busy visits
const FULL = 0.8;
const SMALLEST_PLAN = 30_000_000; // assumed when the store does not say its size

// Preview deployments share the store, so they get their own keys.
const ENV = process.env.VERCEL_ENV === 'production' ? 'prod' : 'dev';
const keyOf = (kind: string, id: string) => `usage:${ENV}:${kind}:${id}`;

export interface Storage { used: number; max: number }

async function memory(): Promise<Storage | null> {
  const r = redis();
  if (!r) return null;
  try {
    const info = await r.info('memory');
    const pick = (name: string) => Number(new RegExp(`^${name}:(\\d+)`, 'm').exec(info)?.[1] ?? 0);
    return { used: pick('used_memory'), max: pick('maxmemory') || SMALLEST_PLAN };
  } catch {
    return null;
  }
}

let checkedAt = 0;
let hasRoom = true;
async function roomLeft(): Promise<boolean> {
  if (Date.now() - checkedAt > 10 * 60_000) {
    checkedAt = Date.now();
    const m = await memory();
    hasRoom = !m || m.used / m.max < FULL;
  }
  return hasRoom;
}

export async function saveBatch(batch: Batch): Promise<boolean> {
  const r = redis();
  if (!r) return false;
  const day = koreaDay();
  const line = JSON.stringify(batch);
  try {
    const size = await r.incrby(keyOf('size', day), Buffer.byteLength(line));
    if (size > BYTES_PER_DAY || !(await roomLeft())) {
      await r.multi()
        .incr(keyOf('dropped', day))
        .expire(keyOf('dropped', day), KEEP_SECONDS)
        .expire(keyOf('size', day), KEEP_SECONDS)
        .exec();
      return false;
    }
    await r.multi()
      .rpush(keyOf('log', day), line)
      .expire(keyOf('log', day), KEEP_SECONDS)
      .expire(keyOf('size', day), KEEP_SECONDS)
      .exec();
    return true;
  } catch {
    return false;
  }
}

/** Counts a call to one of the public AI tools. Only the tool name is kept. */
export async function countToolCall(via: 'mcp' | 'api', tool: string): Promise<void> {
  const r = redis();
  if (!r) return;
  const key = keyOf('tools', koreaDay());
  try {
    await r.multi().hincrby(key, `${via}:${tool}`, 1).expire(key, KEEP_SECONDS).exec();
  } catch { /* counting is optional */ }
}

export interface Loaded {
  /** The days covered, oldest first, as YYYY-MM-DD. */
  days: string[];
  batches: Batch[];
  /** "mcp:tool_name" -> calls */
  tools: Record<string, number>;
  dropped: number;
  storage: Storage | null;
}

/** Everything recorded in the last `count` days, today included. */
export async function loadDays(count: number): Promise<Loaded> {
  const list = Array.from({ length: count }, (_, i) => koreaDay(Date.now() - (count - 1 - i) * 86_400_000));
  const out: Loaded = { days: list, batches: [], tools: {}, dropped: 0, storage: null };
  const r = redis();
  if (!r) return out;
  const pipe = r.pipeline();
  for (const day of list) {
    pipe.lrange(keyOf('log', day), 0, -1);
    pipe.get(keyOf('dropped', day));
    pipe.hgetall(keyOf('tools', day));
  }
  const replies = (await pipe.exec()) ?? [];
  for (let i = 0; i < list.length; i++) {
    const [log, dropped, tools] = [0, 1, 2].map(k => replies[i * 3 + k]?.[1]);
    for (const line of (log as string[] | null) ?? []) {
      try { out.batches.push(JSON.parse(line) as Batch); } catch { /* skip a broken line */ }
    }
    out.dropped += Number(dropped ?? 0);
    for (const [tool, n] of Object.entries((tools as Record<string, string> | null) ?? {})) {
      out.tools[tool] = (out.tools[tool] ?? 0) + Number(n);
    }
  }
  out.storage = await memory();
  return out;
}

// ── Codes for signing in on another device ──

const PAIR_SECONDS = 600;

export async function savePairCode(code: string): Promise<boolean> {
  const r = redis();
  if (!r) return false;
  try {
    return (await r.set(keyOf('pair', code), '1', 'EX', PAIR_SECONDS)) === 'OK';
  } catch {
    return false;
  }
}

/**
 * True once per code: using it deletes it. After 30 wrong codes in an hour no
 * code is accepted until the hour is over (the owner key still works).
 */
export async function takePairCode(code: string): Promise<boolean> {
  const r = redis();
  if (!r) return false;
  const wrong = keyOf('wrong', new Date().toISOString().slice(0, 13));
  try {
    if (Number(await r.get(wrong)) >= 30) return false;
    if ((await r.del(keyOf('pair', code))) === 1) return true;
    await r.multi().incr(wrong).expire(wrong, 3_600).exec();
    return false;
  } catch {
    return false;
  }
}
