// Shared plumbing of the JSON routes: clean what a visitor sends, count
// requests per visitor, call other services with a time limit, answer with an
// explicit cache header. Nothing here stores or logs what a visitor typed.

import { NextResponse } from 'next/server';
import { noteFailure, type Failure, type Service } from '@/lib/usage/store';

export const NO_STORE = 'no-store';

export function reply(data: unknown, opts: { status?: number; cache?: string; headers?: Record<string, string> } = {}) {
  return NextResponse.json(data, {
    status: opts.status ?? 200,
    headers: { 'Cache-Control': opts.cache ?? NO_STORE, ...opts.headers },
  });
}

/** 429 and 503 with the number of seconds after which a retry makes sense. */
export function retryLater(data: Record<string, unknown>, status: 429 | 503, seconds: number, headers: Record<string, string> = {}) {
  return reply({ ...data, retryAfter: seconds }, { status, headers: { 'Retry-After': String(seconds), ...headers } });
}

// ── What visitors send ──────────────────────────────────────────

export type Body = { ok: true; value: unknown } | { ok: false; status: 400 | 413 };

/** Reads the body as JSON and stops at `max` bytes, whatever Content-Length claims. */
export async function readJson(req: Request, max: number, parse: (text: string) => unknown = JSON.parse): Promise<Body> {
  if (Number(req.headers.get('content-length')) > max) return { ok: false, status: 413 };
  if (!req.body) return { ok: false, status: 400 };
  const reader = req.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        reader.cancel().catch(() => {});
        return { ok: false, status: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { ok: true, value: parse(text + decoder.decode()) };
  } catch {
    return { ok: false, status: 400 };
  }
}

/** The value as an object with keys, or null for arrays, null and plain values. */
export function record(v: unknown): Record<string, unknown> | null {
  return typeof v === 'object' && v !== null && !Array.isArray(v) ? v as Record<string, unknown> : null;
}

/**
 * Visitor text for search queries, prompts and cache keys: one line, no
 * control or invisible characters, no half emoji, at most `max` characters.
 * Anything that is not text or a number becomes ''.
 */
export function clean(v: unknown, max: number): string {
  if (typeof v !== 'string' && typeof v !== 'number') return '';
  const s = String(v).slice(0, max * 4).normalize('NFC')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cs}\p{Zl}\p{Zp}\ufffd]+/gu, ' ')
    .replace(/\s+/g, ' ').trim();
  return s.length <= max ? s : [...s].slice(0, max).join('').trim();
}

/** A whole number between `min` and `max`; `fallback` when it is not a number at all. */
export function whole(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

// ── Who asks, and how often ─────────────────────────────────────

/**
 * Browsers say when another website makes the request; those have no business
 * using this site's lookups. Older browsers and scripts send nothing and are
 * left to the limits.
 */
export function fromOtherSite(req: Request): boolean {
  const s = req.headers.get('sec-fetch-site');
  return s !== null && s !== 'same-origin' && s !== 'none';
}

function visitor(req: Request): string {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  // One IPv6 household owns a whole /64 and can change address at will.
  return ip.includes(':') && !ip.includes('.') ? ip.split(':').slice(0, 4).join(':') : ip;
}

const windows = new Map<string, { n: number; until: number }>();
let sweepAt = 0;

/**
 * Counts this request (or `n` things in it) against `limit` per visitor and
 * time window. Returns 0 while it is within the limit, otherwise the seconds
 * until the window ends. Kept in the memory of one server instance and never
 * written anywhere.
 */
export function tooMany(name: string, req: Request, limit: number, windowSec: number, n = 1): number {
  const now = Date.now();
  // Addresses are forgotten once they no longer count (the privacy page says so).
  if (now > sweepAt || windows.size >= 5000) {
    sweepAt = now + 10 * 60_000;
    for (const [k, v] of windows) if (v.until <= now) windows.delete(k);
    for (const k of windows.keys()) { if (windows.size < 4000) break; windows.delete(k); }
  }
  const key = `${name}|${visitor(req)}`;
  const w = windows.get(key);
  if (w && w.until > now) {
    w.n += n;
    return w.n > limit ? Math.max(1, Math.ceil((w.until - now) / 1000)) : 0;
  }
  windows.set(key, { n, until: now + windowSec * 1000 });
  return n > limit ? windowSec : 0;
}

// ── Other services ──────────────────────────────────────────────

/** Why another service gave no usable answer. */
export class UpstreamError extends Error {
  constructor(readonly kind: Failure, readonly status = 0) {
    super(`upstream ${kind}${status ? ` ${status}` : ''}`);
  }
}

interface Ask { headers?: Record<string, string>; timeoutMs?: number }

async function getJson(url: string, opts: Ask): Promise<unknown> {
  let status = 0;
  let text: string;
  try {
    // no-store: Next would otherwise keep an error page or an error body as if it were data.
    const res = await fetch(url, { headers: opts.headers, cache: 'no-store', signal: AbortSignal.timeout(opts.timeoutMs ?? 5000) });
    status = res.status;
    text = await res.text();
  } catch (e) {
    throw new UpstreamError((e as Error)?.name === 'TimeoutError' ? 'timeout' : 'down');
  }
  if (status === 429) throw new UpstreamError('busy', status);
  if (status < 200 || status > 299) throw new UpstreamError('down', status);
  try {
    return JSON.parse(text);
  } catch {
    throw new UpstreamError('bad', status);
  }
}

/**
 * GET within `timeoutMs` (including the body). Returns what `read` makes of the
 * JSON answer; null from it means that the answer is of no use. Throws an
 * UpstreamError, which is also counted for the owner on /usage.
 */
export async function fetchJson<T>(service: Service, url: string, read: (answer: unknown) => T | null, opts: Ask = {}): Promise<T> {
  try {
    const value = read(await getJson(url, opts));
    if (value === null) throw new UpstreamError('bad', 200);
    return value;
  } catch (e) {
    const err = e instanceof UpstreamError ? e : new UpstreamError('bad', 200);
    noteFailure(service, err.kind);
    throw err;
  }
}
