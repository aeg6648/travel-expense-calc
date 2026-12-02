// Server-only MyRealTrip client.
//
// Price data: MyRealTrip's public MCP endpoint (no key needed) — real-time
// international flight search, fare calendar, stays and tours.
// Monetisation: when MYREALTRIP_API_KEY (marketing-partner Open API key) is
// set, outbound links are converted to the partner's MyLink so bookings are
// attributed. Without a key the site still shows live prices.

import { blockUpstream, upstreamBlocked } from '@/lib/live/cache';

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

export async function callTool(name: string, args: Json, timeoutMs = 15000): Promise<ToolResult> {
  if (upstreamBlocked()) throw new Error('upstream rate limited');
  return withTimeout(async signal => {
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
      blockUpstream(65_000);
      throw new Error('upstream rate limited');
    }
    if (!res.ok) throw new Error(`mcp ${name} http ${res.status}`);
    const body = parseRpcBody(raw);
    const result = body.result as Json | undefined;
    if (!result) throw new Error(`mcp ${name} no result`);
    const content = (result.content as { type: string; text?: string }[] | undefined) ?? [];
    return {
      structured: result.structuredContent as Json | undefined,
      text: content.find(c => c.type === 'text')?.text,
    };
  }, timeoutMs);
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

export async function searchFlights(opts: {
  dest: string; depart: string; ret: string; adults: number; max?: number; origin?: string;
}): Promise<{ items: LiveFlight[]; candidates: number }> {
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
  const raw = res.items ?? [];
  const seen = new Set<string>();
  const items: LiveFlight[] = [];
  for (const f of [...raw].sort((a, b) => a.price.total - b.price.total)) {
    const o = f.legs[0];
    const b = f.legs[1];
    const key = `${f.airline.code}-${o?.departTime}-${b?.departTime}-${f.price.total}`;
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
    if (items.length >= max) break;
  }
  return { items, candidates: res.summary?.totalCandidates ?? raw.length };
}

export interface CalendarFare { departureDate: string; returnDate: string; airline: string; totalPrice: number }

export async function fareCalendar(opts: { dest: string; from: string; period: number; max?: number }): Promise<CalendarFare[]> {
  const r = await callTool('flightsFareCalendar', {
    from: 'ICN',
    to: opts.dest,
    departureDate: opts.from,
    airlines: ['*'],
    period: opts.period,
    international: true,
    maxResults: opts.max ?? 5,
  }, 8000);
  const res = (r.structured?.result ?? {}) as { items?: CalendarFare[] };
  return res.items ?? [];
}

// ── Stays ──

export interface LiveStay {
  gid: number;
  name: string;
  description: string;
  nightly: number;          // before tax
  nightlyWithTax: number;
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

export async function searchStays(opts: {
  keyword: string; checkIn: string; checkOut: string; adults: number; maxNightly?: number; size?: number; domestic?: boolean;
}): Promise<LiveStay[]> {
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
  const r = await callTool('searchStays', args, 15000);
  const raw = ((r.structured as { stays?: RawStay[] } | undefined)?.stays) ?? [];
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

export async function searchTours(keyword: string, max = 6): Promise<LiveTour[]> {
  const r = await callTool('searchTnas', { query: keyword, perPage: 20, sort: 'selling_count_desc' }, 10000);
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
    return out;
  } catch (e) {
    console.warn('[mylink] fallback', (e as Error).message);
    return targetUrl;
  }
}

// ── Weather (Open-Meteo, free, no key) ──

export interface LiveWeather {
  current?: { temp: number; code: number };
  daily: { date: string; max: number; min: number; rain: number | null; code: number }[];
}

export async function getWeather(lat: number, lon: number): Promise<LiveWeather | null> {
  try {
    return await withTimeout(async signal => {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}`
        + '&current=temperature_2m,weather_code'
        + '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code'
        + '&timezone=auto&forecast_days=7';
      const res = await fetch(url, { signal, next: { revalidate: 3600 } });
      if (!res.ok) return null;
      const j = await res.json() as {
        current?: { temperature_2m: number; weather_code: number };
        daily?: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max?: (number | null)[]; weather_code: number[] };
      };
      const d = j.daily;
      return {
        current: j.current ? { temp: j.current.temperature_2m, code: j.current.weather_code } : undefined,
        daily: d ? d.time.map((t, i) => ({
          date: t,
          max: d.temperature_2m_max[i],
          min: d.temperature_2m_min[i],
          rain: d.precipitation_probability_max?.[i] ?? null,
          code: d.weather_code[i],
        })) : [],
      };
    }, 5000);
  } catch {
    return null;
  }
}
