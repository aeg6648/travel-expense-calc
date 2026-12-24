// TRIP-B public AI tools (MCP at /api/mcp, plain HTTP at /api/v1/{tool}).
// Pure functions over our data + cached live lookups.
//
// A tool answers twice: `run` returns the data described by `outputSchema`,
// `say` turns it into the sentence an assistant can repeat. Fields without a
// value are left out instead of null, so the schemas stay simple. Every price
// says whether it is an estimate or a live price, and from when.

import { cityIn } from '@/lib/api/geo';
import { clean, record } from '@/lib/api/http';
import { CITIES, citiesOfCountry, getCity, type City } from '@/lib/destinations';
import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import { addDays, dayLabel, isDay, koreaToday, timeLabel, weekday, WEEKDAY_KR } from '@/lib/days';
import { estimateTrip, type TripEstimate } from '@/lib/estimate';
import { airlineName, cardName, fareAnswer, fareStats, type FareDay } from '@/lib/fare-calendar';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { groundSource, GROUND_LEVEL, STAYS_CHECKED_AT } from '@/lib/model';
import { affordable, BUDGET_AMOUNTS, BUDGET_NIGHTS, budgetPath, costSlug, STYLE_KR } from '@/lib/seo';
import { getMonthGuide, goodWeather, koreaMonth } from '@/lib/season';
import { computePlan, defaultPlan, encodePlan, simulatorHref } from '@/lib/plan';
import { ORIGINS, KCITIES, getOrigin, getKCity, estimateKorea, type KStyle } from '@/lib/korea';
import { calendarFor, flightsFor, peekCalendar, staysFor, toursFor } from '@/lib/live/deals';
import { LiveError } from '@/lib/live/limit';
import { FIRST_DAY, LAST_DAY } from '@/lib/live/params';
import { tripCheck } from '@/lib/trip-check';
import type { TravelStyle } from '@/types/travel';
import { CELEB_CHECKED_AT, CELEB_TRIPS } from '@/lib/celeb-trips';

const SITE = 'https://www.tripbudget.my';
const RUN_MS = 25_000;
const go = (u: string, s: string) => `${SITE}/go?u=${encodeURIComponent(u)}&s=${encodeURIComponent(s)}`;

type Json = Record<string, unknown>;

export interface ToolDef {
  name: string;
  title: string;
  /** For the assistant: which questions it answers. */
  description: string;
  /** The same for the visitors of /mcp. */
  ko: string;
  inputSchema: Json;
  outputSchema: Json;
  annotations: Json;
  run: (args: Json) => Promise<Json>;
  say: (out: Json) => string;
}

/** A problem the caller can do something about. Its message is passed on; any other error is not. */
export class ToolError extends Error {}
/** Nothing is wrong with the question, but it can only be answered later. */
export class ToolBusy extends ToolError {
  constructor(message: string, readonly retryAfter: number) { super(message); }
}

/** The live search gave no answer. `instead`: what the assistant can show meanwhile. */
function noAnswer(e: unknown, instead: string): ToolBusy {
  const wait = e instanceof LiveError ? e.retryAfter : 60;
  const why = e instanceof LiveError && e.kind === 'busy' ? 'the whole site may search about five times a minute' : 'it does not answer';
  return new ToolBusy(`MyRealTrip cannot be asked right now (${why}). Try again in ${wait} seconds, or show ${instead}`, wait);
}

// ── Reading arguments ───────────────────────────────────────────

const show = (v: unknown) => {
  const s = typeof v === 'string' ? `"${clean(v, 40)}"` : typeof v === 'object' ? 'an object or list' : String(v);
  return s.slice(0, 60);
};

/** Arguments as the schema wants them; numbers sent as text are fine. Throws a ToolError that names every problem. */
function readArgs(schema: Json, raw: unknown): Json {
  const props = (schema.properties ?? {}) as Record<string, Json>;
  const required = (schema.required ?? []) as string[];
  const given = raw === undefined || raw === null ? {} : record(raw);
  if (!given) throw new ToolError('The arguments must be an object, e.g. {"city": "osaka"}.');
  const out: Json = {};
  const wrong: string[] = [];
  for (const [name, s] of Object.entries(props)) {
    const v = Object.hasOwn(given, name) ? given[name] : undefined;
    if (v === undefined || v === null || v === '') {
      if (required.includes(name)) wrong.push(`${name} is required (${s.description ?? s.type})`);
      else if ('default' in s) out[name] = s.default;
      continue;
    }
    if (s.type === 'integer') {
      const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.replace(/[,_\s]|원$/g, '')) : NaN;
      const lo = Number(s.minimum ?? -Infinity), hi = Number(s.maximum ?? Infinity);
      if (!Number.isInteger(n) || n < lo || n > hi) wrong.push(`${name} must be a whole number${s.minimum !== undefined && s.maximum !== undefined ? ` from ${lo} to ${hi}` : ''}, got ${show(v)}`);
      else out[name] = n;
    } else if (s.type === 'array') {
      const parts = (Array.isArray(v) ? v : typeof v === 'string' ? v.split(',') : []).map(x => clean(x, 60)).filter(Boolean);
      const lo = Number(s.minItems ?? 0), hi = Number(s.maxItems ?? 100);
      if (parts.length < lo || parts.length > hi) wrong.push(`${name} must be a list of ${lo} to ${hi} names, got ${parts.length}`);
      else out[name] = parts;
    } else {
      if (typeof v !== 'string' && typeof v !== 'number') { wrong.push(`${name} must be text, got ${show(v)}`); continue; }
      let t = clean(v, 100);
      const options = s.enum as string[] | undefined;
      if (options) {
        const hit = options.find(o => o.toLowerCase() === t.toLowerCase());
        if (!hit) { wrong.push(`${name} must be one of ${options.join(', ')}, got ${show(v)}`); continue; }
        t = hit;
      }
      if (s.format === 'date' && !isDay(t)) { wrong.push(`${name} must be a real date as YYYY-MM-DD, got ${show(v)}`); continue; }
      out[name] = t;
    }
  }
  if (wrong.length) throw new ToolError(`${wrong.join('; ')}.`);
  return out;
}

/** Runs a tool with checked arguments and a time limit. */
export async function callTool(tool: ToolDef, raw: unknown): Promise<{ out: Json; text: string }> {
  const args = readArgs(tool.inputSchema, raw);
  let t: ReturnType<typeof setTimeout> | undefined;
  const out = await Promise.race([
    tool.run(args),
    new Promise<never>((_, fail) => { t = setTimeout(() => fail(new ToolBusy('This took too long. Please try again in a minute.', 60)), RUN_MS); }),
  ]).finally(() => clearTimeout(t));
  return { out, text: tool.say(out) };
}

/** The message of a ToolError; anything else could tell about the inside of the server. */
export function toolMessage(e: unknown): string {
  return e instanceof ToolError ? e.message : 'The tool did not work this time. Please try again in a minute.';
}

// ── Cities ──────────────────────────────────────────────────────

/** Other spellings and well-known places people name instead of the city. */
const ALIASES: Record<string, string> = {
  동경: 'tokyo', 홋카이도: 'sapporo', 북해도: 'sapporo', hokkaido: 'sapporo', 나하: 'okinawa', naha: 'okinawa',
  타이페이: 'taipei', 호찌민: 'hochiminh', 사이공: 'hochiminh', saigon: 'hochiminh', 'ho chi minh': 'hochiminh',
  냐짱: 'nhatrang', 푸꿕: 'phuquoc', 푸껫: 'phuket', 덴파사르: 'bali', denpasar: 'bali', ubud: 'bali', 우붓: 'bali',
  로스앤젤레스: 'losangeles', 엘에이: 'losangeles', 라스베가스: 'lasvegas', 샌프란: 'sanfrancisco', 뉴욕시: 'newyork', nyc: 'newyork',
  호놀룰루: 'hawaii', 오아후: 'hawaii', oahu: 'hawaii', 와이키키: 'hawaii', waikiki: 'hawaii', 베니스: 'venice',
  쿠알라: 'kualalumpur', kl: 'kualalumpur', 코타: 'kotakinabalu', 북경: 'beijing', 상해: 'shanghai', 청도: 'qingdao', 장가계: 'zhangjiajie',
};

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

function resolveCity(x: unknown): City {
  const s = clean(x, 60);
  const bare = s.replace(/\s*(여행|시내|시티|\(.*\)|city|trip)$/i, '').trim();
  const lower = bare.toLowerCase();
  const slug = lower.replace(/[^a-z]/g, '');
  const exact = CITIES.find(c => c.slug === slug || c.nameKR.toLowerCase() === lower || c.nameEn.toLowerCase() === lower || c.keyword === bare || c.iata.toLowerCase() === lower)
    ?? (Object.hasOwn(ALIASES, lower) ? getCity(ALIASES[lower]) : undefined)
    ?? cityIn(bare);
  if (exact) return exact;
  const country = COUNTRIES.find(c => c.code.toLowerCase() === lower || c.nameKR === bare || c.name.toLowerCase() === lower);
  if (country) {
    const cities = citiesOfCountry(country.code).map(c => c.slug);
    if (cities.length) throw new ToolError(`${country.name} has several cities. Pick one: ${cities.join(', ')}.`);
  }
  const near = CITIES.map(c => ({ c, d: Math.min(distance(slug || bare, slug ? c.nameEn.toLowerCase().replace(/[^a-z]/g, '') : c.nameKR), distance(bare, c.nameKR)) }))
    .filter(x => x.d <= 2).sort((a, b) => a.d - b.d).slice(0, 3).map(x => `${x.c.nameEn} (${x.c.slug})`);
  throw new ToolError(`Unknown city ${show(s)}. ${near.length ? `Did you mean ${near.join(' or ')}? ` : ''}TRIP-B covers ${CITIES.length} cities, see list_destinations.`);
}

// ── Shared pieces of schemas and answers ────────────────────────

const str = { type: 'string' };
const int = { type: 'integer' };
const num = { type: 'number' };
const url = { type: 'string', format: 'uri' };
const listOf = (items: Json) => ({ type: 'array', items });
/** An object whose `optional` fields may be missing. */
const shape = (properties: Record<string, Json>, optional: string[] = []): Json =>
  ({ type: 'object', properties, required: Object.keys(properties).filter(k => !optional.includes(k)) });

const cityProp = { type: 'string', description: 'City as slug, Korean or English name, e.g. "osaka", "오사카", "Osaka".' };
const nightsProp = { type: 'integer', minimum: 1, maximum: 14, default: 4, description: 'Nights away, 1 to 14.' };
const dateProp = (what: string) => ({ type: 'string', format: 'date', description: `Departure date as YYYY-MM-DD. ${what}` });
const styleProp = {
  type: 'string', enum: ['budget', 'standard', 'luxury'], default: 'standard',
  description: 'budget = 알뜰: cheapest flight, simple place to stay. standard = 표준: mid-priced flight, 3 to 4 star hotel. luxury = 프리미엄: dearer airline (Korean Air or Asiana where they fly direct), 5 star hotel. All fly economy class.',
};
const costParts = shape({ flight: int, accommodation: int, food: int, localTransport: int, activities: int, shopping: int });

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const man = (n: number) => (Math.abs(n) >= 10_000 ? `약 ${Math.round(n / 10_000).toLocaleString('ko-KR')}만원` : won(n));
const parts = (e: TripEstimate) => ({ flight: e.flight, accommodation: e.accommodation, food: e.food, localTransport: e.localTransport, activities: e.activities, shopping: e.shopping });
const nightsPage = (city: City, nights: number, two = false) => `${SITE}/cost/${two ? costSlug(city.slug, undefined, true) : costSlug(city.slug, Math.min(6, Math.max(2, nights)))}`;
const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
/** Said with every estimate. */
const ESTIMATE = `TRIP-B estimate in KRW, not a quote. Flights: economy fares from Seoul (ICN) looked up at MyRealTrip on ${FARES_CHECKED_AT}. Hotels: rates looked up there on ${STAYS_CHECKED_AT}, two adults share a room. `
  + `Food, transport, activities and shopping: visitor spending surveys (standard = the average visitor, budget ${GROUND_LEVEL.budget}x, luxury ${GROUND_LEVEL.luxury}x).`;
/** The same for one place, with the name of the survey. */
function estimateOf(city: City): string {
  const { org, year, from } = groundSource(city.countryCode, city);
  return `${ESTIMATE} Survey used here: ${org} (${year})${from ? ', adjusted to local prices because there is none for this country' : ''}.`;
}

/** "2027-03": the next such month in which a flight can still be booked. */
function comingMonth(month: number): string {
  const [year, now] = addDays(koreaToday(), FIRST_DAY).split('-').map(Number);
  return `${month >= now ? year : year + 1}-${String(month).padStart(2, '0')}`;
}

export const TOOLS: ToolDef[] = [
  {
    name: 'find_destinations_by_budget',
    title: 'Where can I go with this budget? · 예산으로 여행지 찾기',
    description: 'Answers "where can I go with X won?" / "100만원으로 갈 수 있는 해외여행지". Cities whose round trip from Seoul (flight, hotel, food, transport, activities, shopping) for one person fits the budget, cheapest first, with the best travel style that still fits. Pass a month for its fares and weather.',
    ko: '예산과 기간을 말하면 항공권까지 포함해 갈 수 있는 도시를 싼 순서로 알려줘요.',
    inputSchema: {
      type: 'object',
      properties: {
        budget_krw: { type: 'integer', minimum: 100_000, maximum: 100_000_000, description: 'Budget for one person in KRW, flight included. 100만원 = 1000000.' },
        nights: nightsProp,
        month: { type: 'integer', minimum: 1, maximum: 12, description: 'Departure month 1 to 12. Default: this month in Korea.' },
        limit: { type: 'integer', minimum: 1, maximum: 40, default: 15, description: 'How many cities to return.' },
      },
      required: ['budget_krw'],
    },
    outputSchema: shape({
      budget_krw: int, nights: int, month: int, found: int,
      results: listOf(shape({ city: str, slug: str, country: str, style: str, total: int, leftover: int, inSeason: { type: 'boolean', description: 'The usual weather of this city suits a trip in this month (30-year normals). Missing when nobody publishes normals for it.' }, page: url }, ['inSeason'])),
      budgetPage: url, basis: str,
    }, ['budgetPage']),
    annotations: readOnly,
    run: async a => {
      const budget = Number(a.budget_krw);
      const nights = Number(a.nights);
      const month = Number(a.month ?? koreaMonth());
      const all = affordable(budget / 10000, nights, month - 1);
      const amount = BUDGET_AMOUNTS.findLast(b => b * 10_000 <= budget);
      return {
        budget_krw: budget, nights, month, found: all.length,
        results: all.slice(0, Number(a.limit)).map(m => ({
          city: m.city.nameKR, slug: m.city.slug, country: m.country.nameKR, style: m.style,
          total: m.est.total, leftover: budget - m.est.total,
          ...(goodWeather(m.city.slug) ? { inSeason: goodWeather(m.city.slug)!.includes(month) } : {}),
          page: nightsPage(m.city, nights),
        })),
        ...(amount ? { budgetPage: `${SITE}${budgetPath(amount, BUDGET_NIGHTS.includes(nights) ? nights : null)}` } : {}),
        basis: `${ESTIMATE} One person.`,
      };
    },
    say: o => {
      const r = o.results as { city: string; country: string; total: number; style: TravelStyle }[];
      if (!r.length) return `${o.month}월에 ${man(Number(o.budget_krw))}으로 ${o.nights}박은 어려워요. 기간을 줄이거나 예산을 늘려 보세요.`;
      const top = r.slice(0, 5).map(x => `${x.city}(${x.country}) ${man(x.total)}, ${STYLE_KR[x.style]}`).join(' / ');
      return `${o.month}월에 1인 ${man(Number(o.budget_krw))}, ${o.nights}박으로 갈 수 있는 도시 ${o.found}곳. 싼 순서로: ${top}. 추정치예요.${o.budgetPage ? ` ${o.budgetPage}` : ''}`;
    },
  },
  {
    name: 'estimate_trip_cost',
    title: 'What does a trip cost? · 도시별 여행 경비',
    description: 'Answers "how much is X nights in <city>?" / "오사카 3박 4일 경비". Estimated cost of a trip from Seoul: round-trip flight, hotel, food, local transport, activities and shopping in KRW. For today\'s real prices use get_live_deals.',
    ko: '도시, 기간, 인원을 말하면 항공·숙소·식비·교통·쇼핑까지 항목별 경비를 추정해요.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        nights: nightsProp,
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1, description: 'Adults, 1 to 6.' },
        style: styleProp,
        depart_date: dateProp('Uses the fares measured for that month, dearer before holidays. Default: a usual month.'),
      },
      required: ['city'],
    },
    outputSchema: shape({
      city: str, slug: str, country: str, nights: int, travelers: int, style: str, currency: str, departDate: str,
      breakdown: costParts, total: int, perPerson: int, page: url, simulator: url, basis: str,
    }, ['departDate']),
    annotations: readOnly,
    run: async a => {
      const city = resolveCity(a.city);
      const country = getCountryByCode(city.countryCode)!;
      const nights = Number(a.nights);
      const travelers = Number(a.travelers);
      const style = a.style as TravelStyle;
      const departDate = a.depart_date as string | undefined;
      const est = estimateTrip({ country, city, nights, adults: travelers, style, departDate });
      return {
        city: city.nameKR, slug: city.slug, country: country.nameKR, nights, travelers, style, currency: 'KRW', ...(departDate ? { departDate } : {}),
        breakdown: parts(est), total: est.total, perPerson: est.perPerson,
        page: nightsPage(city, nights, travelers === 2), simulator: `${SITE}${simulatorHref(city.slug, nights, travelers, undefined, departDate)}`,
        basis: estimateOf(city),
      };
    },
    say: o => {
      const b = o.breakdown as Record<string, number>;
      return `${o.city} ${o.nights}박, ${o.travelers}명, ${STYLE_KR[o.style as TravelStyle]}: ${Number(o.travelers) > 1 ? `모두 ${man(Number(o.total))}, ` : ''}1인 ${man(Number(o.perPerson))} (항공 ${man(b.flight)}, 숙소 ${man(b.accommodation)}, 식비 ${man(b.food)}, 교통 ${man(b.localTransport)}, 관광 ${man(b.activities)}, 쇼핑 ${man(b.shopping)}). 추정치예요. ${o.page}`;
    },
  },
  {
    name: 'compare_destinations',
    title: 'Compare trip costs of cities · 도시 경비 비교',
    description: 'Answers "is Osaka or Taipei cheaper?" / "오사카 vs 후쿠오카 vs 다낭 경비 비교". The same trip (nights, travelers, style) from Seoul in 2 to 5 cities, cheapest first, with the difference to the cheapest.',
    ko: '도시 2~5곳의 경비를 같은 조건으로 나란히 비교해요.',
    inputSchema: {
      type: 'object',
      properties: {
        cities: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 5, description: 'City slugs or names, e.g. ["osaka", "후쿠오카", "Da Nang"].' },
        nights: nightsProp,
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1, description: 'Adults, 1 to 6.' },
        style: styleProp,
        month: { type: 'integer', minimum: 1, maximum: 12, description: 'Departure month 1 to 12, for its fares. Default: a usual month.' },
      },
      required: ['cities'],
    },
    outputSchema: shape({
      nights: int, travelers: int, style: str, currency: str, month: int,
      results: listOf(shape({ city: str, slug: str, country: str, perPerson: int, total: int, morePerPerson: int, breakdown: costParts, page: url })),
      basis: str,
    }, ['month']),
    annotations: readOnly,
    run: async a => {
      const cities = [...new Set((a.cities as string[]).map(resolveCity))];
      if (cities.length < 2) throw new ToolError(`These are all ${cities[0].nameEn}. Give at least two different cities.`);
      const nights = Number(a.nights), travelers = Number(a.travelers), style = a.style as TravelStyle;
      const month = a.month === undefined ? undefined : Number(a.month);
      const list = cities.map(city => {
        const country = getCountryByCode(city.countryCode)!;
        return { city, country, est: estimateTrip({ country, city, nights, adults: travelers, style, month: month === undefined ? undefined : month - 1 }) };
      }).sort((x, y) => x.est.perPerson - y.est.perPerson);
      return {
        nights, travelers, style, currency: 'KRW', ...(month ? { month } : {}),
        results: list.map(({ city, country, est }) => ({
          city: city.nameKR, slug: city.slug, country: country.nameKR, perPerson: est.perPerson, total: est.total,
          morePerPerson: est.perPerson - list[0].est.perPerson, breakdown: parts(est), page: nightsPage(city, nights, travelers === 2),
        })),
        basis: ESTIMATE,
      };
    },
    say: o => {
      const r = o.results as { city: string; perPerson: number; morePerPerson: number }[];
      return `${o.nights}박 ${STYLE_KR[o.style as TravelStyle]} 기준 1인 경비: ${r.map((x, i) => `${x.city} ${man(x.perPerson)}${i ? `(+${man(x.morePerPerson).replace('약 ', '')})` : ''}`).join(', ')}. ${r[0].city}가 가장 싸요. 추정치예요.`;
    },
  },
  {
    name: 'get_live_deals',
    title: 'Real flight and hotel prices now · 실시간 항공권·숙소 최저가',
    description: 'Answers "cheapest flight to <city> on <date>?" / "방콕 지금 제일 싼 항공권이랑 숙소". Cheapest round trips from Seoul (ICN), hotels rated 4.0 or better and tours, searched at MyRealTrip, with booking links and the time of the search. Ask for one city at a time. For the cheapest day to fly use find_cheapest_dates.',
    ko: '마이리얼트립에서 지금 예약할 수 있는 항공권·숙소·투어 가격과 예약 링크를 찾아요.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        depart_date: dateProp(`At least ${FIRST_DAY} days and at most ${LAST_DAY} days ahead. Default: three weeks from today.`),
        nights: nightsProp,
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1, description: 'Adults, 1 to 6.' },
      },
      required: ['city'],
    },
    outputSchema: shape({
      city: str, slug: str, depart: str, return: str, nights: int, travelers: int, currency: str,
      flights: listOf(shape({ airline: str, total: int, perPerson: int, direct: { type: 'boolean' }, stops: int, outbound: str, inbound: str, link: url }, ['inbound'])),
      hotels: listOf(shape({ name: str, info: str, rating: num, reviews: int, nightlyWithTax: int, link: url }, ['rating', 'reviews'])),
      tours: listOf(shape({ title: str, priceFrom: int, rating: num, link: url }, ['priceFrom', 'rating'])),
      unavailable: listOf({ type: 'string', enum: ['flights', 'hotels', 'tours'] }),
      fetchedAt: { type: 'string', format: 'date-time' }, page: url, source: str, note: str,
    }),
    annotations: { ...readOnly, idempotentHint: false, openWorldHint: true },
    run: async a => {
      const city = resolveCity(a.city);
      const nights = Number(a.nights), adults = Number(a.travelers);
      const today = koreaToday();
      const depart = (a.depart_date as string | undefined) ?? addDays(today, 21);
      if (depart < addDays(today, FIRST_DAY)) throw new ToolError(`depart_date must be ${addDays(today, FIRST_DAY)} or later. Today in Korea is ${today}.`);
      if (depart > addDays(today, LAST_DAY)) throw new ToolError(`Airlines sell flights up to ${addDays(today, LAST_DAY)}. Choose an earlier depart_date.`);
      const ret = addDays(depart, nights);
      const page = `${SITE}/cost/${city.slug}`;
      const [f, s, t] = await Promise.allSettled([
        flightsFor({ dest: city.iata, depart, ret, adults }),
        staysFor({ keyword: city.keyword, depart, ret, adults }),
        toursFor(city.keyword),
      ]);
      const unavailable = [f, s, t].flatMap((x, i) => (x.status === 'rejected' ? [['flights', 'hotels', 'tours'][i]] : []));
      if (f.status === 'rejected' && s.status === 'rejected') throw noAnswer(f.reason, page);
      const at = [f, s].flatMap(x => (x.status === 'fulfilled' ? [x.value.at] : []));
      return {
        city: city.nameKR, slug: city.slug, depart, return: ret, nights, travelers: adults, currency: 'KRW',
        flights: f.status === 'fulfilled' ? f.value.v.items.slice(0, 5).map(x => ({
          airline: x.airline, total: x.total, perPerson: x.perPerson, direct: x.isDirect, stops: x.stops,
          outbound: `${x.out.date} ${x.out.depart}→${x.out.arrive}`, ...(x.back ? { inbound: `${x.back.date} ${x.back.depart}→${x.back.arrive}` } : {}),
          link: go(x.url, 'mcp-flight'),
        })) : [],
        hotels: s.status === 'fulfilled' ? s.value.v.slice(0, 6).map(x => ({
          name: x.name, info: x.description, ...(x.rating !== null ? { rating: x.rating } : {}), ...(x.reviews !== null ? { reviews: x.reviews } : {}),
          nightlyWithTax: x.nightlyWithTax, link: go(x.url, 'mcp-stay'),
        })) : [],
        tours: t.status === 'fulfilled' ? t.value.v.slice(0, 5).map(x => ({ title: x.title, ...(x.price !== null ? { priceFrom: x.price } : {}), ...(x.rating !== null ? { rating: x.rating } : {}), link: go(x.url, 'mcp-tour') })) : [],
        unavailable,
        fetchedAt: new Date(Math.min(...at)).toISOString(),
        page, source: 'MyRealTrip via TRIP-B',
        note: 'Flight totals include taxes for all travelers. Hotel prices are per night for one room for up to two guests, tax included. Prices change all the time; the booking page decides. Some links are partner links.',
      };
    },
    say: o => {
      const f = (o.flights as { airline: string; perPerson: number; direct: boolean }[])[0];
      const h = (o.hotels as { name: string; nightlyWithTax: number; rating?: number }[])[0];
      return `${o.city} ${o.depart}~${o.return}, ${o.travelers}명. `
        + (f ? `가장 싼 항공권 1인 ${won(f.perPerson)}(${f.airline}, ${f.direct ? '직항' : '경유'}). ` : '항공권은 찾지 못했어요. ')
        + (h ? `평점 4.0 이상 가장 싼 숙소 1박 ${won(h.nightlyWithTax)}(${h.name}${h.rating ? `, ${h.rating}점` : ''}). ` : '숙소는 찾지 못했어요. ')
        + `${timeLabel(String(o.fetchedAt))} 마이리얼트립 조회 가격이에요. ${o.page}`;
    },
  },
  {
    name: 'find_cheapest_dates',
    title: 'Which day is the flight cheapest? · 항공권이 가장 싼 날짜',
    description: 'Answers "when is it cheapest to fly to Osaka?" / "다낭 3박 4일 언제 가는 게 제일 싸?". Lowest round-trip fare from Seoul (ICN) per departure day for the next six months, or for one month up to a year ahead: the cheapest days, each month, a usual day. Collected earlier: confirm with get_live_deals.',
    ko: '도시와 기간을 말하면 앞으로 여섯 달(또는 고른 달) 중 항공권이 가장 싼 출발일을 찾아줘요.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        nights: nightsProp,
        month: { type: 'integer', minimum: 1, maximum: 12, description: 'Only departures in this month (1 to 12, the next one to come). Default: the next six months.' },
      },
      required: ['city'],
    },
    outputSchema: shape({
      city: str, slug: str, nights: int, currency: str, month: str,
      from: str, to: str, usual: { type: 'integer', description: 'What an ordinary day costs: the median of all days.' },
      cheapest: listOf(shape({ depart: str, return: str, weekday: str, price: int, airline: str, card: { type: 'string', description: 'The fare needs this Korean credit card.' } }, ['card'])),
      months: listOf(shape({ month: str, lowest: int, lowestDepart: str, usual: int, lowCostOnSale: { type: 'boolean', description: 'false: low-cost airlines do not sell this month yet, so it looks dearer than it will be. Unless you ask for this very month, its days are left out of the comparison.' } })),
      facts: listOf(str),
      fetchedAt: { type: 'string', format: 'date-time' }, page: url, source: str, note: str,
    }, ['month', 'from', 'to', 'usual']),
    annotations: { ...readOnly, idempotentHint: false, openWorldHint: true },
    run: async a => {
      const city = resolveCity(a.city);
      const nights = Number(a.nights);
      const page = `${SITE}/cost/${city.slug}`;
      const today = koreaToday();
      const month = a.month === undefined ? undefined : comingMonth(Number(a.month));
      // The calendar comes in two halves, the second one starts 180 days from now.
      const half = addDays(today, 180);
      const parts = ([1, 2] as const).filter(p => (!month ? p === 1 : p === 1 ? `${month}-01` <= half : `${month}-31` >= half));
      const got = await Promise.allSettled(parts.map(p => calendarFor(city.iata, nights, p)));
      const failed = got.find(x => x.status === 'rejected');
      if (failed) throw noAnswer(failed.reason, page);
      const answers = got.flatMap(x => (x.status === 'fulfilled' ? [x.value] : []));
      // Whether low-cost airlines sell a month yet only shows next to the months before it.
      const before = parts.includes(1) ? [] : (await peekCalendar(city.iata, nights, 1))?.v ?? [];
      const byDate = new Map([...before, ...answers.flatMap(x => x.v)].map(d => [d.date, d]));
      const all = [...byDate.values()].sort((x, y) => x.date.localeCompare(y.date));
      const closed = new Set(fareStats(all)?.months.filter(m => m.closed).map(m => m.month));
      const days = all.filter(d => !month || d.date.startsWith(month));
      const stats = fareStats(days);
      const base = {
        city: city.nameKR, slug: city.slug, nights, currency: 'KRW', ...(month ? { month } : {}),
        fetchedAt: new Date(Math.min(...answers.map(x => x.at))).toISOString(), page, source: 'MyRealTrip via TRIP-B',
        note: 'Expected lowest round-trip fare of each day for one adult in economy class, direct or with a stop, from the fare calendar of MyRealTrip. Collected there earlier, not searched live; get_live_deals shows what can be booked for one day.',
      };
      if (!stats) return { ...base, cheapest: [], months: [], facts: [] };
      const best = days.filter(d => month || !closed.has(d.date.slice(0, 7))).sort((x, y) => x.price - y.price || x.date.localeCompare(y.date)).slice(0, 8);
      return {
        ...base, from: days[0].date, to: days[days.length - 1].date, usual: Math.round(stats.median),
        cheapest: best.map((d: FareDay) => ({
          depart: d.date, return: addDays(d.date, nights), weekday: WEEKDAY_KR[weekday(d.date)], price: d.price, airline: airlineName(d.airline), ...(d.card ? { card: cardName(d.card) } : {}),
        })),
        months: stats.months.map(m => ({ month: m.month, lowest: m.low.price, lowestDepart: m.low.date, usual: Math.round(m.median), lowCostOnSale: !closed.has(m.month) })),
        facts: [
          ...(month && closed.has(month) ? ['저비용항공은 아직 이 달 표를 팔지 않아서, 표를 열면 더 내려갈 수 있어요.'] : []),
          ...fareAnswer(stats, today).facts,
        ],
      };
    },
    say: o => {
      const c = o.cheapest as { depart: string; price: number; airline: string; card?: string }[];
      const when = o.month ? `${Number(String(o.month).slice(5))}월` : '앞으로 여섯 달';
      if (!c.length) return `${o.city} ${o.nights}박은 ${when} 안에 파는 항공권을 찾지 못했어요. ${o.page}`;
      const next = c.slice(1, 4).map(x => `${dayLabel(x.depart)} ${won(x.price)}`).join(', ');
      return `${o.city} ${o.nights}박은 ${when} 중 ${dayLabel(c[0].depart, koreaToday())} 출발이 1인 왕복 ${won(c[0].price)}(${c[0].airline}${c[0].card ? `, ${c[0].card} 결제 조건` : ''})으로 가장 싸요. `
        + `${next ? `다음으로 싼 날: ${next}. ` : ''}${(o.facts as string[]).join(' ')} 마이리얼트립 요금 달력을 ${timeLabel(String(o.fetchedAt))}에 조회한 예상 최저가예요. ${o.page}`;
    },
  },
  {
    name: 'check_trip_dates',
    title: 'Are these dates good for this city? · 이 날짜 괜찮을까?',
    description: 'Answers "is April 1 a good time for Kyoto?" / "2월 초 삿포로 눈축제 볼 수 있어?". For one city and its exact dates: usual weather, announced festivals, local holidays and closures, blossom, maple, rainy season or typhoons, and whether flights are dearer that day. Every line has its source. Not a forecast.',
    ko: '도시와 날짜를 말하면 평년 날씨, 축제, 현지 연휴, 벚꽃·단풍·장마, 항공권이 비싼 날인지를 출처와 함께 알려줘요.',
    inputSchema: {
      type: 'object',
      properties: { city: cityProp, depart_date: dateProp('From today up to two years ahead.'), nights: nightsProp },
      required: ['city', 'depart_date'],
    },
    outputSchema: shape({
      city: str, slug: str, country: str, depart: str, return: str, nights: int,
      notes: listOf(shape({
        kind: { type: 'string', enum: ['good', 'care', 'info'], description: 'good = a reason to go, care = plan around it, info = neither.' },
        title: str, text: str, source: str, url,
      })),
      page: url, basis: str,
    }),
    annotations: readOnly,
    run: async a => {
      const city = resolveCity(a.city);
      const depart = String(a.depart_date);
      const nights = Number(a.nights);
      const today = koreaToday(), end = addDays(today, 730);
      if (depart < today || depart > end) throw new ToolError(`depart_date must be from ${today} (today in Korea) to ${end}.`);
      return {
        city: city.nameKR, slug: city.slug, country: getCountryByCode(city.countryCode)?.nameKR ?? city.countryCode,
        depart, return: addDays(depart, nights), nights,
        notes: tripCheck(city.slug, depart, nights).map(l => ({ kind: l.kind, title: l.title, text: l.text, source: l.org, url: l.url })),
        page: `${SITE}/cost/${city.slug}`,
        basis: 'Weather: 30-year normals. Events: dates announced so far; later years may not be announced yet. No line about something means that TRIP-B knows of nothing, not that nothing is on.',
      };
    },
    say: o => {
      const n = o.notes as { kind: string; title: string; text: string; source: string }[];
      const dates = `${o.city} ${dayLabel(String(o.depart), koreaToday())}~${dayLabel(String(o.return))}`;
      if (!n.length) return `${dates}: 알려 드릴 축제, 연휴, 계절 정보가 없어요. ${o.page}`;
      const lines = (care: boolean) => n.filter(x => (x.kind === 'care') === care).slice(0, 4).map(x => `${x.title}: ${x.text}`);
      return [`${dates}.`, ...lines(false), ...(lines(true).length ? ['주의할 점:', ...lines(true)] : []), o.page].join(' ');
    },
  },
  {
    name: 'get_seasonal_recommendations',
    title: 'Where to go this month? · 이달의 여행지',
    description: 'Answers "where should I go in March?" / "이번 달 어디가 좋아?". Destinations for travelers from Korea for one month with the reason in numbers (30-year weather normals, announced festivals), places better avoided that month, and when flights get dearer.',
    ko: '달마다 가기 좋은 여행지와 피하면 좋은 곳, 항공권이 비싸지는 시기를 알려줘요.',
    inputSchema: { type: 'object', properties: { month: { type: 'integer', minimum: 1, maximum: 12, description: 'Month 1 to 12. Default: this month in Korea.' } } },
    outputSchema: shape({
      month: int, label: str, headline: str, summary: str,
      picks: listOf(shape({ city: str, slug: str, reason: str, page: url }, ['city'])),
      avoid: listOf(shape({ label: str, reason: str })),
      alert: shape({ emoji: str, title: str, body: str }),
      page: url,
    }),
    annotations: readOnly,
    run: async a => {
      const g = getMonthGuide(Number(a.month ?? koreaMonth()));
      return {
        month: g.month, label: g.label, headline: g.headline, summary: g.sub,
        picks: g.picks.map(p => ({ city: getCity(p.city)?.nameKR, slug: p.city, reason: p.reason, page: `${SITE}/cost/${p.city}` })),
        avoid: g.avoid, alert: g.alert, page: `${SITE}/season/${g.month}`,
      };
    },
    say: o => {
      const picks = (o.picks as { city?: string; slug: string; reason: string }[]).slice(0, 4).map(p => `${p.city ?? p.slug}(${p.reason})`).join(', ');
      const alert = o.alert as { title: string; body: string };
      return `${o.label} 추천: ${picks}. 참고: ${alert.title}, ${alert.body} ${o.page}`;
    },
  },
  {
    name: 'create_budget_plan',
    title: 'Budget plan link to share · 예산 시뮬레이터 링크',
    description: 'Answers "make a budget for Osaka 3 nights for two we can share" / "친구랑 같이 볼 예산 링크 만들어줘". Fills TRIP-B\'s budget simulator (economy flight, hotel, food, shopping per day) and returns its totals and a link that friends can open and change. Always show the url. Nothing is stored.',
    ko: '친구와 같이 열어 고칠 수 있는 예산 시뮬레이터 링크를 만들어요.',
    inputSchema: {
      type: 'object',
      properties: {
        city: cityProp,
        nights: nightsProp,
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 2, description: 'Adults, 1 to 6.' },
        budget_krw: { type: 'integer', minimum: 10_000, maximum: 1_000_000_000, description: 'Budget for the whole group in KRW. Default: the estimated total.' },
        depart_date: dateProp('For the fares of that month.'),
      },
      required: ['city'],
    },
    outputSchema: shape({ city: str, slug: str, nights: int, travelers: int, budget: int, total: int, perPerson: int, remaining: int, url, basis: str }),
    annotations: readOnly,
    run: async a => {
      const city = resolveCity(a.city);
      const p = defaultPlan(city.slug, {
        nights: Number(a.nights), adults: Number(a.travelers),
        budget: a.budget_krw === undefined ? undefined : Number(a.budget_krw),
        depart: a.depart_date as string | undefined,
      });
      if (!p) throw new ToolError(`No plan data for ${city.nameEn}.`);
      const t = computePlan(p);
      return {
        city: city.nameKR, slug: city.slug, nights: p.nights, travelers: p.adults, budget: p.budget, total: t.total, perPerson: t.perPerson, remaining: t.remaining,
        url: `${SITE}/plan?${encodePlan(p)}`, basis: estimateOf(city),
      };
    },
    say: o => `${o.city} ${o.nights}박, ${o.travelers}명 예산표예요. 모두 ${man(Number(o.total))}, 1인 ${man(Number(o.perPerson))}, 예산 ${man(Number(o.budget))}에서 ${Number(o.remaining) < 0 ? `${man(-Number(o.remaining))} 모자라요` : `${man(Number(o.remaining))} 남아요`}. 친구와 같이 고쳐 보세요: ${o.url}`,
  },
  {
    name: 'get_celebrity_trips',
    title: 'Trips from Korean TV shows in 2026 · 연예인·예능 여행지',
    description: 'Answers "where did <celebrity or show> travel?" / "지구마불4 어디 갔어?". Overseas places visited by Korean celebrities and travel shows in 2026, with news sources and the cost page of the city. Filter by a name of a person, show, place or country in Korean.',
    ko: '2026년 예능과 연예인이 다녀온 해외 여행지를 기사 출처와 함께 알려줘요.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'Optional: person, show, place or country in Korean, e.g. "지구마불4", "일본".' } } },
    outputSchema: shape({
      trips: listOf(shape({
        who: str, show: str, channel: str, date: str, place: str, spots: listOf(str), summary: str, costPage: url,
        sources: listOf(shape({ label: str, url, date: str })),
      }, ['costPage'])),
      checkedAt: str, page: url,
    }),
    annotations: readOnly,
    run: async a => {
      const all = [...CELEB_TRIPS].sort((x, y) => y.aired.localeCompare(x.aired));
      const q = clean(a.query, 40).toLowerCase().replace(/\s+/g, '');
      const hit = q ? all.filter(t => [t.who, t.show, t.channel, t.place, getCountryByCode(t.countryCode)?.nameKR ?? '', ...t.spots].join('|').toLowerCase().replace(/\s+/g, '').includes(q)) : all;
      return {
        trips: hit.map(t => ({
          who: t.who, show: t.show, channel: t.channel, date: t.aired, place: t.place, spots: t.spots, summary: t.note,
          ...(t.citySlug ? { costPage: `${SITE}/cost/${t.citySlug}` } : {}), sources: t.sources,
        })),
        checkedAt: CELEB_CHECKED_AT, page: `${SITE}/trending`,
      };
    },
    say: o => {
      const t = o.trips as { who: string; show: string; place: string; date: string }[];
      if (!t.length) return `맞는 여행지를 찾지 못했어요. 전체 목록: ${o.page}`;
      return `${t.slice(0, 5).map(x => `${x.show}(${x.who}): ${x.place}, ${x.date}`).join(' / ')}${t.length > 5 ? ` 외 ${t.length - 5}곳` : ''}. ${o.checkedAt}에 확인한 기사 기준이에요. ${o.page}`;
    },
  },
  {
    name: 'korea_trip_cost',
    title: 'Trip to Korea for visitors · 외국인의 한국 여행 경비',
    description: 'Answers "how much is a trip to Seoul from Japan?" / "韓国旅行 いくら". Estimated cost of a trip TO Korea (Seoul, Busan or Jeju) from another country: flight, hotel, food, transport, activities, eSIM and the K-ETA fee if needed, in KRW, with a calculator page in the visitor\'s language and currency.',
    ko: '다른 나라에서 한국(서울·부산·제주)으로 오는 여행 경비를 추정해요.',
    inputSchema: {
      type: 'object',
      properties: {
        origin: { type: 'string', description: `Country the visitor comes from: ${ORIGINS.map(o => `${o.code} (${o.name.en})`).join(', ')}.` },
        city: { type: 'string', enum: KCITIES.map(c => c.slug), default: 'seoul', description: 'City in Korea.' },
        nights: nightsProp,
        travelers: { type: 'integer', minimum: 1, maximum: 6, default: 1, description: 'Adults, 1 to 6.' },
        style: { ...styleProp, description: 'budget: cheap places to stay and eat. standard: 3 to 4 star hotel. luxury: 5 star hotel, dearer food and flight.' },
      },
      required: ['origin'],
    },
    outputSchema: shape({
      origin: str, city: str, currency: str, style: str, nights: int, travelers: int,
      flight: int, hotel: int, food: int, transport: int, activities: int, shopping: int, extras: int, total: int, perPerson: int, rooms: int, days: int,
      entry: str, calculator: url, basis: str,
    }),
    annotations: readOnly,
    run: async a => {
      const asked = clean(a.origin, 40);
      const origin = getOrigin(asked) ?? ORIGINS.find(o => Object.values(o.name).some(n => n.toLowerCase() === asked.toLowerCase()));
      if (!origin) throw new ToolError(`Unsupported origin ${show(asked)}. Use one of ${ORIGINS.map(o => `${o.code} (${o.name.en})`).join(', ')}.`);
      const city = getKCity(String(a.city)) ?? KCITIES[0];
      const style = a.style as KStyle;
      const nights = Number(a.nights), travelers = Number(a.travelers);
      const e = estimateKorea({ origin, city, nights, travelers, style });
      const lang = origin.code === 'JP' ? 'ja' : ['CN', 'TW', 'HK'].includes(origin.code) ? 'zh' : 'en';
      return {
        origin: origin.name.en, city: city.name.en, currency: 'KRW', style, nights, travelers, ...e,
        entry: origin.entry === 'keta-exempt' ? 'K-ETA temporarily not required until 2027-12-31' : origin.entry === 'keta' ? 'K-ETA required (KRW 10,000, included in extras)' : 'Check the visa requirements',
        calculator: `${SITE}/${lang}/korea`,
        basis: 'TRIP-B estimate in KRW. Extras: eSIM and K-ETA. Not a quote.',
      };
    },
    say: o => `${o.city} from ${o.origin}, ${o.nights} nights, ${o.travelers} traveler(s), ${o.style}: about KRW ${Number(o.total).toLocaleString('en-US')} in total, KRW ${Number(o.perPerson).toLocaleString('en-US')} each (flight ${Number(o.flight).toLocaleString('en-US')}, hotel ${Number(o.hotel).toLocaleString('en-US')}, food ${Number(o.food).toLocaleString('en-US')}). ${o.entry}. An estimate. ${o.calculator}`,
  },
  {
    name: 'list_destinations',
    title: 'Cities TRIP-B covers · 다루는 도시 목록',
    description: 'Every overseas city TRIP-B has costs for (slug, Korean and English name, country, airport). The other tools accept any of these names, so this is only needed to look up what is covered. Optional country filter.',
    ko: '트립비가 다루는 해외 도시와 공항 코드를 보여줘요.',
    inputSchema: { type: 'object', properties: { country: { type: 'string', description: 'Optional country, e.g. "JP", "Japan" or "일본".' } } },
    outputSchema: shape({ count: int, cities: listOf(shape({ slug: str, nameKR: str, nameEn: str, country: str, countryKR: str, airport: str, page: url })) }),
    annotations: readOnly,
    run: async a => {
      const want = clean(a.country, 40).toLowerCase();
      const country = want ? COUNTRIES.find(c => c.code.toLowerCase() === want || c.nameKR === want || c.name.toLowerCase() === want) : undefined;
      if (want && !country) throw new ToolError(`TRIP-B has no cities in ${show(want)}. Countries: ${[...new Set(CITIES.map(c => c.countryCode))].map(code => getCountryByCode(code)?.name).filter(Boolean).join(', ')}.`);
      const cities = CITIES.filter(c => !country || c.countryCode === country.code);
      return {
        count: cities.length,
        cities: cities.map(c => ({ slug: c.slug, nameKR: c.nameKR, nameEn: c.nameEn, country: c.countryCode, countryKR: getCountryByCode(c.countryCode)?.nameKR ?? c.countryCode, airport: c.iata, page: `${SITE}/cost/${c.slug}` })),
      };
    },
    say: o => `트립비가 다루는 도시 ${o.count}곳: ${(o.cities as { nameKR: string }[]).map(c => c.nameKR).join(', ')}.`,
  },
];