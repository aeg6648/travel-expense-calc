// Server-only MyRealTrip client.
//
// Price data: MyRealTrip's public MCP endpoint (no key needed) — real-time
// international flight search, fare calendar, stays and tours.
// Monetisation: when MYREALTRIP_API_KEY (marketing-partner Open API key) is
// set, outbound links are converted to the partner's MyLink so bookings are
// attributed. Without a key the site still shows live prices.
//
// These functions always ask MyRealTrip. Pages and routes go through
// lib/live/deals.ts, which keeps the answers.

import { isDay } from '@/lib/days';
import { isLowCost, type FareDay } from '@/lib/fare-calendar';
import { LiveError, callFailed, callWorked, pauseCalls, takeSlot } from '@/lib/live/limit';

const MCP_URL = process.env.MYREALTRIP_MCP_URL || 'https://mcp-servers.myrealtrip.com/mcp';
const PARTNER_API = 'https://partner-ext-api.myrealtrip.com';

type Json = Record<string, unknown>;

async function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await p(ctrl.signal);
  } finally {
    clearTimeout(t);
  }
}

function parseRpcBody(text: string): Json {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) return JSON.parse(trimmed);
  // SSE framing: "event: message\ndata: {...}"
  const data = trimmed
    .split('\n')
    .filter(l => l.startsWith('data:'))
    .map(l => l.slice(5))
    .join('');
  return JSON.parse(data);
}

interface ToolResult {
  structured?: Json;
  text?: string;
}

const RETRY_AFTER = 20;

/** Seconds to wait, from the header or from {"retryAfter": 60} in the answer. */
function retryAfterOf(res: Response, raw: string): number {
  const n = Number(res.headers.get('retry-after') ?? /retry_?after\D{0,4}(\d+)/i.exec(raw)?.[1]);
  return n > 0 ? n : 60;
}

/**
 * One call to MyRealTrip. Every failure is a LiveError, so callers can tell
 * "nothing found" from "could not ask". `keepFree`: see takeSlot().
 */
export async function callTool(name: string, args: Json, timeoutMs = 15000, keepFree = 0): Promise<ToolResult> {
  await takeSlot(keepFree);
  try {
    const out = await withTimeout(async signal => {
      const res = await fetch(MCP_URL, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json, text/event-stream',
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now(),
          method: 'tools/call',
          params: { name, arguments: args },
        }),
        signal,
        cache: 'no-store',
      });
      const raw = await res.text();
      if (res.status === 429 || raw.includes('RATE_LIMITED')) {
        throw new LiveError('busy', await pauseCalls(retryAfterOf(res, raw)), 'rate limited by the service');
      }
      if (!res.ok) throw new Error(`http ${res.status}`);
      const result = parseRpcBody(raw).result as Json | undefined;
      if (!result) throw new Error('no result');
      const content = (result.content as { type: string; text?: string }[] | undefined) ?? [];
      const text = content.find(c => c.type === 'text')?.text;
      return { structured: result.structuredContent as Json | undefined, text, failed: result.isError === true };
    }, timeoutMs);
    callWorked();
    // The service works but could not answer this question.
    if (out.failed) throw new LiveError('down', RETRY_AFTER, `${name}: ${out.text?.slice(0, 200) ?? 'tool error'}`);
    return { structured: out.structured, text: out.text };
  } catch (e) {
    if (e instanceof LiveError) throw e;
    callFailed();
    throw new LiveError('down', RETRY_AFTER, `${name}: ${(e as Error).message}`);
  }
}

// ── Widget parsing (searchTnas / searchStays return a ListView widget) ──

interface WidgetNode {
  type?: string;
  value?: string;
  weight?: string;
  src?: string;
  label?: string;
  children?: WidgetNode[];
  onClickAction?: { payload?: { target?: { url?: string } } };
}

interface WidgetItem {
  url?: string;
  image?: string;
  title?: string;
  rating?: number;
  reviews?: number;
  priceText?: string;
  badges: string[];
}

function walk(n: WidgetNode, item: WidgetItem) {
  if (!n || typeof n !== 'object') return;
  const url = n.onClickAction?.payload?.target?.url;
  if (url && !item.url) item.url = url;
  if (n.type === 'Image' && n.src && !item.image) item.image = n.src;
  if (n.type === 'Badge' && n.label) item.badges.push(n.label);
  if (n.type === 'Text' && typeof n.value === 'string') {
    const v = n.value;
    const rating = v.match(/⭐\s*([\d.]+)\s*\(([\d,]+)\)/);
    if (rating) {
      item.rating = Number(rating[1]);
      item.reviews = Number(rating[2].replace(/,/g, ''));
    } else if (/[\d,]+원/.test(v) && !item.priceText) {
      item.priceText = v;
    } else if (n.weight === 'bold' && !item.title) {
      item.title = v;
    }
  }
  for (const c of n.children ?? []) walk(c, item);
}

function parseWidgetList(text?: string): WidgetItem[] {
  if (!text) return [];
  try {
    const j = JSON.parse(text) as { widget?: WidgetNode };
    return (j.widget?.children ?? []).map(child => {
      const it: WidgetItem = { badges: [] };
      walk(child, it);
      return it;
    });
  } catch {
    return [];
  }
}

const toNumber = (s?: string | null): number | null => {
  if (!s) return null;
  const m = s.replace(/,/g, '').match(/(\d+)/);
  return m ? Number(m[1]) : null;
};

// ── Flights ──

export interface LiveFlight {
  airline: string;
  airlineCode: string;
  logo?: string;
  total: number;        // all passengers, KRW incl. taxes
  perPerson: number;
  stops: number;
  isDirect: boolean;
  out: { depart: string; arrive: string; date: string; arriveDate: string; minutes: number };
  back?: { depart: string; arrive: string; date: string; arriveDate: string; minutes: number };
  url: string;          // non-expiring search URL
}

interface RawLeg {
  departDate: string; departTime: string; arriveDate: string; arriveTime: string;
  durationMinutes: number; stops: number; isDirect: boolean;
}
interface RawFlight {
  airline: { code: string; name: string; logoUrl?: string };
  price: { total: number };
  travelInfo: { stops: number; isDirect: boolean };
  legs: RawLeg[];
  searchUrl?: string;
  reservationUrl?: string;
}

export interface FlightList {
  /** cheapest first */
  items: LiveFlight[];
  candidates: number;
  /** cheapest flight of a full-service airline, for travellers who want bags and meals included */
  full?: LiveFlight | null;
}

export async function searchFlights(opts: {
  dest: string; depart: string; ret: string; adults: number; max?: number; origin?: string;
}): Promise<FlightList> {
  const { dest, depart, ret, adults, max = 6, origin = 'ICN' } = opts;
  const r = await callTool('searchInternationalFlights', {
    tripType: 'ROUND_TRIP',
    origin,
    destination: dest,
    departDate: depart,
    returnDate: ret,
    passengers: { adults, children: 0, infants: 0 },
    cabinClass: 'ECONOMY',
    maxResults: Math.min(Math.max(max * 3, 10), 30),
  }, 20000);
  const res = (r.structured?.result ?? {}) as { items?: RawFlight[]; summary?: { totalCandidates?: number } };
  const raw = (res.items ?? []).filter(f => f.price?.total > 0 && f.legs?.[0] && f.airline?.code);
  const seen = new Set<string>();
  const items: LiveFlight[] = [];
  for (const f of [...raw].sort((a, b) => a.price.total - b.price.total)) {
    const o = f.legs[0];
    const b = f.legs[1];
    const key = `${f.airline.code}-${o.departTime}-${b?.departTime}-${f.price.total}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({
      airline: f.airline.name,
      airlineCode: f.airline.code,
      logo: f.airline.logoUrl,
      total: f.price.total,
      perPerson: Math.round(f.price.total / Math.max(1, adults)),
      stops: f.travelInfo.stops,
      isDirect: f.travelInfo.isDirect,
      out: { depart: o.departTime, arrive: o.arriveTime, date: o.departDate, arriveDate: o.arriveDate, minutes: o.durationMinutes },
      back: b ? { depart: b.departTime, arrive: b.arriveTime, date: b.departDate, arriveDate: b.arriveDate, minutes: b.durationMinutes } : undefined,
      url: f.searchUrl || f.reservationUrl || '',
    });
  }
  return {
    items: items.slice(0, max),
    candidates: res.summary?.totalCandidates ?? raw.length,
    full: items.find(f => !isLowCost(f.airlineCode)) ?? null,
  };
}

interface RawFare { departureDate: string; totalPrice: number; airline?: string; cardCode?: string | null }

/**
 * The lowest round trip of every departure day for 180 days from `from`, in one
 * call. These are fares the service collected earlier, not a live search.
 * `transfer: 1` asks for direct and connecting flights together; the answer does
 * not tell them apart, so nothing may be called "direct" here.
 */
export async function fareCalendar(opts: { dest: string; from: string; nights: number }): Promise<FareDay[]> {
  const r = await callTool('flightsFareCalendar', {
    from: 'ICN',
    to: opts.dest,
    departureDate: opts.from,
    airlines: ['*'],
    period: opts.nights + 1, // counts both the day of departure and of return
    international: true,
    transfer: 1,
    maxResults: 180,
  }, 12000);
  const res = (r.structured?.result ?? {}) as { items?: RawFare[] };
  return (res.items ?? [])
    .filter(f => isDay(f.departureDate) && f.totalPrice > 0)
    .map(f => ({ date: f.departureDate, price: Math.round(f.totalPrice), airline: f.airline ?? '', card: f.cardCode || null }));
}

// ── Stays ──

export interface LiveStay {
  gid: number;
  name: string;
  description: string;
  nightly: number;          // one room, before tax
  nightlyWithTax: number;   // one room; the same as `nightly` when the service gives no price with tax
  rating: number | null;
  reviews: number | null;
  image?: string;
  tags: string[];
  url: string;
}

interface RawStay {
  gid: number; name: string; description?: string; price?: string; additionalPrice?: string;
  rating?: number; reviewCount?: string; tags?: string[]; thumbnailUrl?: string;
}

/** Cheapest first. Places without a price are left out: they are sold out or cannot be booked for these days. */
export async function searchStays(opts: {
  keyword: string; checkIn: string; checkOut: string; adults: number; maxNightly?: number; size?: number; domestic?: boolean;
}, keepFree = 0): Promise<LiveStay[]> {
  const args: Json = {
    keyword: opts.keyword,
    checkIn: opts.checkIn,
    checkOut: opts.checkOut,
    adultCount: opts.adults,
    isDomestic: Boolean(opts.domestic),
    size: opts.size ?? 40,
    minReviewRating: 4.0,
  };
  if (opts.maxNightly && opts.maxNightly > 0) args.maxPrice = Math.round(opts.maxNightly);
  const r = await callTool('searchStays', args, 15000, keepFree);
  const raw = ((r.structured as { stays?: RawStay[] } | undefined)?.stays ?? []).filter(s => s?.gid && s.name);
  const links = new Map<string, string>();
  for (const w of parseWidgetList(r.text)) {
    const m = w.url?.match(/products\/(\d+)/);
    if (m && w.url) links.set(m[1], w.url);
  }
  const list: LiveStay[] = raw
    .map(s => {
      const nightly = toNumber(s.price) ?? 0;
      const withTax = toNumber(s.additionalPrice?.replace(/^[^\d]*/, '')) ?? nightly;
      return {
        gid: s.gid,
        name: s.name.trim(),
        description: s.description ?? '',
        nightly,
        nightlyWithTax: withTax || nightly,
        rating: typeof s.rating === 'number' ? s.rating : null,
        reviews: toNumber(s.reviewCount),
        image: s.thumbnailUrl,
        tags: s.tags ?? [],
        url: links.get(String(s.gid))
          ?? `https://accommodation.myrealtrip.com/union/products/${s.gid}?checkIn=${opts.checkIn}&checkOut=${opts.checkOut}`,
      };
    })
    .filter(s => s.nightly > 0)
    .sort((a, b) => a.nightlyWithTax - b.nightlyWithTax);
  // Drop listings with too few reviews to trust (keep them only if nothing else is left).
  const trusted = list.filter(s => (s.reviews ?? 0) >= 20 && (s.rating ?? 0) >= 4);
  return trusted.length >= 3 ? trusted : list;
}

// ── Tours & activities ──

export interface LiveTour {
  title: string;
  price: number | null;
  rating: number | null;
  reviews: number | null;
  image?: string;
  url: string;
  badges: string[];
}

export async function searchTours(keyword: string, max = 6, keepFree = 0): Promise<LiveTour[]> {
  const r = await callTool('searchTnas', { query: keyword, perPage: 20, sort: 'selling_count_desc' }, 10000, keepFree);
  return parseWidgetList(r.text)
    .filter(w => w.url && w.title)
    .slice(0, max)
    .map(w => ({
      title: w.title!,
      price: toNumber(w.priceText),
      rating: w.rating ?? null,
      reviews: w.reviews ?? null,
      image: w.image,
      url: w.url!,
      badges: w.badges,
    }));
}

// ── MyLink (affiliate) ──

const mylinkCache = new Map<string, { url: string; at: number }>();
const MYLINKS_MAX = 500;

export function hasPartnerKey(): boolean {
  return Boolean(process.env.MYREALTRIP_API_KEY);
}

/** Converts a myrealtrip.com URL into the partner's MyLink. Falls back to the input. */
export async function toMyLink(targetUrl: string): Promise<string> {
  const key = process.env.MYREALTRIP_API_KEY;
  if (!key) return targetUrl;
  const hit = mylinkCache.get(targetUrl);
  if (hit && Date.now() - hit.at < 24 * 3600 * 1000) return hit.url;
  try {
    const out = await withTimeout(async signal => {
      const res = await fetch(`${PARTNER_API}/v1/mylink`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ targetUrl }),
        signal,
        cache: 'no-store',
        redirect: 'manual',
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`mylink ${res.status}`);
      const m = text.match(/https?:\/\/myrealt\.rip\/[A-Za-z0-9_\-/]+/);
      if (!m) throw new Error('mylink: no url in response');
      return m[0];
    }, 5000);
    mylinkCache.set(targetUrl, { url: out, at: Date.now() });
    if (mylinkCache.size > MYLINKS_MAX) mylinkCache.delete(mylinkCache.keys().next().value as string);
    return out;
  } catch (e) {
    console.warn('[mylink] fallback', (e as Error).message);
    return targetUrl;
  }
}
