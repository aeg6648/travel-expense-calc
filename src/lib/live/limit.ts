// How often MyRealTrip may be asked. Its public service allows about five calls
// a minute for the whole site and then answers RATE_LIMITED for a while, so
// every call takes one of five "slots" first. The slots live in Redis, shared
// by all server instances. Without Redis each instance counts for itself.

import { tryRedis } from '@/lib/live/cache';

const PER_MINUTE = 5;
const WINDOW = 60_000;
const SLOTS = Array.from({ length: PER_MINUTE }, (_, i) => `live:slot:${i}`);
const PAUSE = 'live:pause';

/**
 * Why there is no answer.
 *   busy: we asked too often, ask again after `retryAfter` seconds
 *   down: the service did not answer properly
 */
export class LiveError extends Error {
  constructor(readonly kind: 'busy' | 'down', readonly retryAfter: number, message: string) {
    super(message);
    this.name = 'LiveError';
  }
}

const seconds = (ms: number) => Math.max(1, Math.ceil(ms / 1000));
const busy = (waitMs: number) => new LiveError('busy', seconds(waitMs), 'too many price lookups this minute');

let localUntil = 0;
let localKind: 'busy' | 'down' = 'busy';
let taken: number[] = [];

function localSlot(keepFree: number, now: number): void {
  taken = taken.filter(t => t > now - WINDOW);
  const need = taken.length + keepFree + 1 - PER_MINUTE;
  if (need > 0) throw busy(taken[need - 1] + WINDOW - now);
  taken.push(now);
}

/**
 * Takes a slot or throws a LiveError. `keepFree` leaves that many slots to
 * others: things a visitor can do without must not use up the last ones.
 */
export async function takeSlot(keepFree = 0): Promise<void> {
  for (let round = 0; round < 3; round++) {
    const now = Date.now();
    if (now < localUntil) throw new LiveError(localKind, seconds(localUntil - now), 'price lookups are paused');

    const seen = await tryRedis(r => r.mget(PAUSE, ...SLOTS));
    if (!seen.ok) return localSlot(keepFree, now);
    const [pause, ...slots] = seen.v;
    const until = Number(pause ?? 0);
    if (until > now) throw busy(until - now);

    const used = slots.filter((x): x is string => x !== null).map(Number).sort((a, b) => a - b);
    const need = used.length + keepFree + 1 - PER_MINUTE;
    if (need > 0) throw busy(Math.max(1000, used[need - 1] + WINDOW - now));

    for (let i = 0; i < SLOTS.length; i++) {
      if (slots[i] !== null) continue;
      const got = await tryRedis(r => r.set(SLOTS[i], String(now), 'PX', WINDOW, 'NX'));
      if (!got.ok) return localSlot(keepFree, now);
      if (got.v === 'OK') return;
    }
    // Others were faster on every free slot. Look again, now to see how long it takes.
  }
  throw busy(WINDOW / 2);
}

/** The service said "too many calls": nobody asks again before the time it gave. */
export async function pauseCalls(retryAfterSeconds: number): Promise<number> {
  const s = Math.min(600, Math.max(5, Math.ceil(retryAfterSeconds)));
  localKind = 'busy';
  localUntil = Date.now() + s * 1000;
  await tryRedis(r => r.set(PAUSE, String(localUntil), 'PX', s * 1000));
  return s;
}

// During an outage every visitor would otherwise wait for the full timeout.
const GIVE_UP_AFTER = 3;
const OUTAGE_PAUSE = 45_000;
let failures = 0;

export function callWorked(): void {
  failures = 0;
}

export function callFailed(): void {
  failures += 1;
  if (failures < GIVE_UP_AFTER) return;
  failures = 0;
  localKind = 'down';
  localUntil = Date.now() + OUTAGE_PAUSE;
}
