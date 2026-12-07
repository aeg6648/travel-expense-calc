// TRIP-B public MCP tools. Pure functions over our data + cached live lookups.

import { CITIES, getCity, type City } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { estimateTrip } from '@/lib/estimate';
import { affordable, costSlug } from '@/lib/seo';
import { getMonthGuide, koreaMonth } from '@/lib/season';
import { defaultPlan, computePlan, encodePlan } from '@/lib/plan';
import { ORIGINS, KCITIES, getOrigin, getKCity, estimateKorea, type KStyle } from '@/lib/korea';
import { searchFlights, searchStays, searchTours } from '@/lib/live/mrt';
import { cached } from '@/lib/live/cache';
import type { TravelStyle } from '@/types/travel';
import { CELEB_TRIPS } from '@/lib/celeb-trips';

const SITE = 'https://www.tripbudget.my';
const H = 3600 * 1000;
const go = (u: string, s: string) => `${SITE}/go?u=${encodeURIComponent(u)}&s=${encodeURIComponent(s)}`;

type Json = Record<string, unknown>;
export interface ToolDef {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  annotations?: Json;
  run: (args: Json) => Promise<Json>;
}

function resolveCity(x: unknown): City {
  const s = String(x ?? '').trim();
  const lower = s.toLowerCase();
  const c = getCity(lower)
    ?? CITIES.find(c => c.nameKR === s || c.nameEn.toLowerCase() === lower || c.keyword === s)
    ?? CITIES.find(c => s.includes(c.nameKR) || lower.includes(c.nameEn.toLowerCase()));
  if (!c) throw new Error(`Unknown city "${s}". Call list_destinations for supported cities.`);
  return c;
}
const style = (x: unknown): TravelStyle => (x === 'budget' || x === 'luxury' ? x : 'standard');
const int = (x: unknown, lo: number, hi: number, d: number) => {
  const n = Math.round(Number(x));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const dateOr = (x: unknown, daysAhead: number) => {
  const s = String(x ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s) && new Date(s).getTime() > Date.now() + 86400000) return s;
  return new Date(Date.now() + daysAhead * 86400000).toISOString().slice(0, 10);
};
const addDays = (d: string, n: number) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 86400000).toISOString().slice(0, 10);

const cityProp = { type: 'string', description: 'City slug, Korean or English name, e.g. "bangkok", "방콕", "Osaka".' };

export const TOOLS: ToolDef[] = [
  {
    name: 'get_celebrity_trips',
    title: 'Celebrity / TV-show trips (2026)',
    description: 'Overseas places Korean celebrities and travel shows visited in 2026 (지구마불4, 디스이즈 현무로드, 상남자의 여행법 등), each with news sources and a link to the trip cost page.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    run: async () => ({
      trips: [...CELEB_TRIPS].sort((a, b) => b.aired.localeCompare(a.aired)).map(t => ({
        who: t.who, show: t.show, channel: t.channel, date: t.aired, place: t.place, spots: t.spots, summary: t.note,
        costPage: t.citySlug ? `${SITE}/cost/${t.citySlug}-4n5d` : null, sources: t.sources,
      })),
      page: `${SITE}/trending`,
    }),
  },
  {
    name: 'list_destinations',
    title: 'List destinations',
    description: 'List every overseas city TRIP-B covers (slug, Korean/English name, country, airport).',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true },
    run: async () => ({
      cities: CITIES.map(c => ({ slug: c.slug, nameKR: c.nameKR, nameEn: c.nameEn, country: c.countryCode, airport: c.iata })),
    }),
  },
  {
    name: 'estimate_trip_cost',
    title: 'Estimate trip cost',
    description: 'Estimate a trip from Korea (ICN): flight, hotel, food, transport, activities and shopping in KRW for a city, nights, travelers and style. Returns a breakdown and a link to the detailed page.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        nights: { type: 'integer', minimum: 1, maximum: 14, default: 4 },
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1 },
        style: { type: 'string', enum: ['budget', 'standard', 'luxury'], default: 'standard' },
        depart_date: { type: 'string', description: 'YYYY-MM-DD (optional, applies seasonal/holiday flight pricing)' },
      },
      required: ['city'],
    },
    annotations: { readOnlyHint: true },
    run: async a => {
      const city = resolveCity(a.city);
      const country = getCountryByCode(city.countryCode)!;
      const nights = int(a.nights, 1, 14, 4);
      const travelers = int(a.travelers, 1, 6, 1);
      const est = estimateTrip({ country, city, nights, adults: travelers, style: style(a.style), departDate: typeof a.depart_date === 'string' ? a.depart_date : undefined });
      const n = Math.min(6, Math.max(2, nights));
      return {
        city: city.nameKR, country: country.nameKR, nights, travelers, style: style(a.style), currency: 'KRW',
        breakdown: { flight: est.flight, accommodation: est.accommodation, food: est.food, localTransport: est.localTransport, activities: est.activities, shopping: est.shopping },
        total: est.total, perPerson: est.perPerson,
        note: 'Estimate. Use get_live_deals for today\'s real flight and hotel prices.',
        page: `${SITE}/cost/${travelers === 2 ? costSlug(city.slug, undefined, true) : costSlug(city.slug, n)}`,
      };
    },
  },
  {
    name: 'find_destinations_by_budget',
    title: 'Find destinations by budget',
    description: 'Given a per-person budget in KRW (flights from Korea included) and nights, list cities that fit, cheapest first, with the best travel style that still fits.',
    inputSchema: {
      type: 'object',
      properties: {
        budget_krw: { type: 'integer', description: 'Per-person budget in KRW, e.g. 1000000' },
        nights: { type: 'integer', minimum: 1, maximum: 14, default: 4 },
        month: { type: 'integer', minimum: 1, maximum: 12, description: 'Departure month (defaults to this month)' },
        limit: { type: 'integer', minimum: 1, maximum: 40, default: 15 },
      },
      required: ['budget_krw'],
    },
    annotations: { readOnlyHint: true },
    run: async a => {
      const budget = Math.max(0, Number(a.budget_krw) || 0);
      const nights = int(a.nights, 1, 14, 4);
      const month = int(a.month, 1, 12, koreaMonth());
      const guide = getMonthGuide(month);
      const list = affordable(budget / 10000, nights, month - 1).slice(0, int(a.limit, 1, 40, 15));
      return {
        budget_krw: budget, nights, month,
        results: list.map(m => ({
          city: m.city.nameKR, slug: m.city.slug, country: m.country.nameKR, style: m.style,
          total: m.est.total, leftover: budget - m.est.total, inSeason: guide.inSeason.includes(m.country.code),
        })),
      };
    },
  },
  {
    name: 'get_live_deals',
    title: 'Live flight & hotel prices',
    description: 'Today\'s cheapest round-trip flights from Incheon (ICN), cheapest hotels rated 4.0+ and popular tours for a city, from MyRealTrip. Prices in KRW; booking links included. Results are cached for up to 2–3 hours.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        depart_date: { type: 'string', description: 'YYYY-MM-DD, default 3 weeks from today' },
        nights: { type: 'integer', minimum: 1, maximum: 14, default: 4 },
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1 },
      },
      required: ['city'],
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
    run: async a => {
      const city = resolveCity(a.city);
      const nights = int(a.nights, 1, 14, 4);
      const adults = int(a.travelers, 1, 6, 1);
      const depart = dateOr(a.depart_date, 21);
      const ret = addDays(depart, nights);
      const [f, s, t] = await Promise.allSettled([
        cached(['f', city.iata, depart, ret, adults].join(':'), 2 * H, 72 * 3600, () => searchFlights({ dest: city.iata, depart, ret, adults, max: 5 })),
        cached(['s', city.keyword, depart, ret, Math.min(adults, 4), 0].join(':'), 3 * H, 72 * 3600, () => searchStays({ keyword: city.keyword, checkIn: depart, checkOut: ret, adults: Math.min(adults, 4) })),
        cached(['t', city.keyword].join(':'), 24 * H, 7 * 86400, () => searchTours(city.keyword, 6)),
      ]);
      return {
        city: city.nameKR, depart, return: ret, travelers: adults, currency: 'KRW',
        flights: f.status === 'fulfilled' ? f.value.v.items.map(x => ({
          airline: x.airline, total: x.total, perPerson: x.perPerson, direct: x.isDirect, stops: x.stops,
          outbound: `${x.out.date} ${x.out.depart}→${x.out.arrive}`, inbound: x.back ? `${x.back.date} ${x.back.depart}→${x.back.arrive}` : null,
          link: go(x.url, 'mcp-flight'),
        })) : [],
        hotels: s.status === 'fulfilled' ? s.value.v.slice(0, 6).map(x => ({
          name: x.name, info: x.description, rating: x.rating, reviews: x.reviews, nightlyWithTax: x.nightlyWithTax, link: go(x.url, 'mcp-stay'),
        })) : [],
        tours: t.status === 'fulfilled' ? t.value.v.slice(0, 5).map(x => ({ title: x.title, priceFrom: x.price, rating: x.rating, link: go(x.url, 'mcp-tour') })) : [],
        fetchedAt: new Date(Math.min(...[f, s].filter(x => x.status === 'fulfilled').map(x => (x as PromiseFulfilledResult<{ at: number }>).value.at), Date.now())).toISOString(),
        note: 'Prices change in real time; confirm on the booking page. Flight totals include taxes for all travelers.',
        source: 'MyRealTrip via TRIP-B',
      };
    },
  },
  {
    name: 'get_seasonal_recommendations',
    title: 'Where to go this month',
    description: 'Month-specific destination picks for travelers from Korea, places to avoid and a timing alert (e.g. peak-season or holiday pricing).',
    inputSchema: { type: 'object', properties: { month: { type: 'integer', minimum: 1, maximum: 12 } } },
    annotations: { readOnlyHint: true },
    run: async a => {
      const g = getMonthGuide(int(a.month, 1, 12, koreaMonth()));
      return {
        month: g.month, label: g.label, headline: g.headline, summary: g.sub,
        picks: g.picks.map(p => ({ city: getCity(p.city)?.nameKR, slug: p.city, reason: p.reason, page: `${SITE}/cost/${p.city}-4n5d` })),
        avoid: g.avoid, alert: g.alert, page: `${SITE}/season/${g.month}`,
      };
    },
  },
  {
    name: 'create_budget_plan',
    title: 'Create a shareable budget plan',
    description: 'Create a TRIP-B budget simulator link (flight class, hotel, daily food, per-day shopping) that travel companions can open and adjust. Returns totals and the share URL.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        nights: { type: 'integer', minimum: 1, maximum: 14, default: 4 },
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 2 },
        budget_krw: { type: 'integer', description: 'Total budget for the whole group in KRW (optional)' },
        depart_date: { type: 'string' },
      },
      required: ['city'],
    },
    annotations: { readOnlyHint: true },
    run: async a => {
      const city = resolveCity(a.city);
      const p = defaultPlan(city.slug, {
        nights: int(a.nights, 1, 14, 4), adults: int(a.travelers, 1, 6, 2),
        budget: Number(a.budget_krw) > 0 ? Math.round(Number(a.budget_krw)) : undefined,
        depart: typeof a.depart_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(a.depart_date) ? a.depart_date : undefined,
      })!;
      const t = computePlan(p);
      return { city: city.nameKR, nights: p.nights, travelers: p.adults, budget: p.budget, total: t.total, perPerson: t.perPerson, remaining: t.remaining, url: `${SITE}/plan?${encodePlan(p)}` };
    },
  },
  {
    name: 'korea_trip_cost',
    title: 'Korea trip cost for foreign visitors',
    description: 'Estimate a trip TO Korea (Seoul, Busan or Jeju) from another country, including the inbound flight, hotel, food, transport and entry (K-ETA) cost. Values in KRW plus a link to the calculator in the visitor\'s currency.',
    inputSchema: {
      type: 'object',
      properties: {
        origin: { type: 'string', description: `Country code or slug: ${ORIGINS.map(o => o.code).join(', ')}` },
        city: { type: 'string', enum: KCITIES.map(c => c.slug), default: 'seoul' },
        nights: { type: 'integer', minimum: 1, maximum: 14, default: 4 },
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1 },
        style: { type: 'string', enum: ['budget', 'standard', 'luxury'], default: 'standard' },
      },
      required: ['origin'],
    },
    annotations: { readOnlyHint: true },
    run: async a => {
      const origin = getOrigin(String(a.origin ?? ''));
      if (!origin) throw new Error(`Unsupported origin. Use one of ${ORIGINS.map(o => o.code).join(', ')}`);
      const city = getKCity(String(a.city ?? 'seoul')) ?? KCITIES[0];
      const st = (a.style === 'budget' || a.style === 'luxury' ? a.style : 'standard') as KStyle;
      const e = estimateKorea({ origin, city, nights: int(a.nights, 1, 14, 4), travelers: int(a.travelers, 1, 6, 1), style: st });
      return {
        origin: origin.name.en, city: city.name.en, currency: 'KRW', style: st, ...e,
        entry: origin.entry === 'keta-exempt' ? 'K-ETA temporarily not required until 2027-12-31' : origin.entry === 'keta' ? 'K-ETA required (KRW 10,000)' : 'Check visa requirements',
        calculator: `${SITE}/en/korea`,
      };
    },
  },
];
