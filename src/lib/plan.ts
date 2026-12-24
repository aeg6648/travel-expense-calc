// Budget plan model shared by the simulator, the /plan page, OG images and
// exports. The whole plan lives in the URL so a KakaoTalk link reproduces it.

import { getCountryByCode } from '@/lib/travel-data';
import { CITIES, getCity, type City } from '@/lib/destinations';
import { estimateTrip } from '@/lib/estimate';
import { businessFare, fareKind, routeFares } from '@/lib/fares';
import { HOTEL_OF_STYLE, SOLO_ROOM, roomClasses, roomsByMonth } from '@/lib/model';
import { addDays, dayLabel, isDay } from '@/lib/days';
import type { Country, TravelStyle } from '@/types/travel';

export type FlightClass = 'lcc' | 'mid' | 'fsc' | 'biz';

/**
 * Three price levels in economy class, and business class. `factor` turns the
 * stored base fare into the price (see PlanState.flightBase); it says nothing
 * about real fares. `style`: the class is estimated with the flight cost of this
 * travel style, so the simulator and the /cost pages show the same numbers.
 */
export const FLIGHT_CLASSES: { id: FlightClass; label: string; short: string; factor: number; style: TravelStyle | null }[] = [
  { id: 'lcc', label: '최저가 항공', short: '최저가', factor: 0.8, style: 'budget' },
  { id: 'mid', label: '중간 가격 항공', short: '중간 가격', factor: 1, style: 'standard' },
  { id: 'fsc', label: '대형 항공사', short: '대형 항공사', factor: 1.2, style: 'luxury' },
  { id: 'biz', label: '비즈니스석', short: '비즈니스석', factor: 3.5, style: null },
];
/** What a class stands for on the route of this city: "가장 싼 직항". */
export function flightHint(citySlug: string, c: FlightClass): string {
  const style = FLIGHT_CLASSES.find(x => x.id === c)?.style;
  const { iata } = placeOf(citySlug).city;
  return style ? fareKind(iata, style) : routeFares(iata)?.own ? '대한항공·아시아나 직항' : '항공사 중간 가격';
}

/** The hotel classes of lib/model.ts, cheapest first. */
export const HOTEL_TIERS = [
  { label: '저렴한 숙소', short: '저렴한 곳' },
  { label: '3~4성급', short: '3~4성' },
  { label: '4성급', short: '4성' },
  { label: '5성급', short: '5성' },
];

export const STYLES: TravelStyle[] = ['budget', 'standard', 'luxury'];

export interface PlanState {
  city: string;
  nights: number;
  adults: number;
  budget: number;          // KRW, whole party; 0 = not set
  depart?: string;         // YYYY-MM-DD
  flightClass: FlightClass;
  /** per person; fare = flightBase × factor of the class. Old links store it this way, so it stays. */
  flightBase: number;
  hotelTier: number;       // 0..3
  hotelNightly: number;    // per room per night for one guest, see roomRate()
  foodPerDay: number;      // per person
  transportPerDay: number; // per person
  activities: number;      // per person, whole trip
  shopping: number[];      // per day, whole party
  memos: string[];         // per day course note
}

export interface PlanTotals {
  days: number;
  rooms: number;
  flight: number;
  hotel: number;
  food: number;
  transport: number;
  activities: number;
  shopping: number;
  total: number;
  perPerson: number;
  /** 0 when no budget is set */
  remaining: number;
}

export const MAX_BUDGET = 100_000_000;
export const MAX_NIGHTS = 14;
export const MAX_ADULTS = 6;

const r1000 = (n: number) => Math.max(0, Math.round(n / 1000) * 1000);
const cents = (n: number) => Math.round(n * 100) / 100;

// ── Fares and room rates ──

const factorOf = (c: FlightClass) => FLIGHT_CLASSES.find(x => x.id === c)?.factor ?? 1;
/** Round trip for one person as the plan counts it. */
export const fareOf = (p: Pick<PlanState, 'flightBase' | 'flightClass'>): number => Math.round(p.flightBase * factorOf(p.flightClass));
/** The base that gives exactly this fare. Two decimals, or the fare would come out a few won off. */
export const baseFor = (fare: number, c: FlightClass): number => cents(fare / factorOf(c));

/** Two guests pay a little more for the room than one; measured, see lib/model.ts. */
const roomPremium = (adults: number) => (adults >= 2 ? 1 / SOLO_ROOM : 1);
/** One room for one night at the plan's party size. */
export const roomRate = (p: Pick<PlanState, 'hotelNightly' | 'adults'>): number => Math.round(p.hotelNightly * roomPremium(p.adults));
export const nightlyFor = (rate: number, adults: number): number => cents(rate / roomPremium(adults));

/** When somebody sleeps there. Without a date rates are those of the middle of the year. */
type Stay = Pick<PlanState, 'nights'> & { depart?: string };

/**
 * Price of a night in each hotel class: the average of the nights of this stay.
 * The travel styles stay in these classes, so choosing a style and choosing its
 * hotel class always show the same amount.
 */
export const hotelTierPrices = (country: Country, city: City | undefined, stay: Stay): number[] =>
  roomClasses(country.code, city, { date: stay.depart, nights: stay.nights }).map(r1000);

/** The hotel class whose price is closest. */
export function nearestTier(tiers: number[], nightly: number): number {
  const off = tiers.map(t => Math.abs(Math.log(Math.max(1000, nightly) / Math.max(1000, t))));
  return off.indexOf(Math.min(...off));
}

/** Which of the four classes a listing belongs to, from "3.5성급 · 호텔 · 도톤보리". null when it does not say. */
export function stayTier(description: string): number | null {
  const star = /(\d(?:\.\d)?)성급/.exec(description);
  if (star) {
    const s = Number(star[1]);
    return s >= 4.5 ? 3 : s >= 4 ? 2 : s >= 3 ? 1 : 0;
  }
  return /호스텔|게스트|민박|캡슐/.test(description) ? 0 : null;
}

/** Round trip per person in each class. Business class is null on routes where nobody has looked it up. */
export type ClassFares = Record<Exclude<FlightClass, 'biz'>, number> & { biz: number | null };

/** Estimated fares, following the departure date when there is one. */
export function flightEstimates(citySlug: string, depart?: string): ClassFares {
  const { city, country } = placeOf(citySlug);
  const fare = (style: TravelStyle) => estimateTrip({ country, city, nights: country.defaultDuration, style, departDate: depart }).flight;
  const fsc = fare('luxury');
  const biz = businessFare(city.iata, { date: depart });
  return { lcc: fare('budget'), mid: fare('standard'), fsc, biz: biz === null ? null : Math.max(fsc, Math.round(biz)) };
}

function placeOf(slug: string): { city: City; country: Country } {
  const city = getCity(slug) ?? CITIES[0];
  return { city, country: getCountryByCode(city.countryCode)! };
}
export const tiersOf = (citySlug: string, stay: Stay): number[] => {
  const { city, country } = placeOf(citySlug);
  return hotelTierPrices(country, city, stay);
};

/** The plan with the usual rate of its hotel class on its dates. */
export const withUsualRoom = (p: PlanState): PlanState => ({ ...p, hotelNightly: tiersOf(p.city, p)[p.hotelTier] });
export const hasUsualRoom = (p: PlanState): boolean => roomRate(withUsualRoom(p)) === roomRate(p);

/**
 * Rooms in the months of this stay against the middle of the year (1.32 = 32%
 * dearer). Null without a date, and where some months were never looked up.
 */
export function roomSeason(citySlug: string, { depart, nights }: Stay): { months: number[]; level: number } | null {
  const { city, country } = placeOf(citySlug);
  const year = depart ? roomsByMonth(city, 'standard') : null;
  if (!depart || !year?.complete) return null;
  const usual = roomClasses(country.code, city)[HOTEL_OF_STYLE.standard] / SOLO_ROOM;
  const months = Array.from({ length: nights }, (_, i) => Number(addDays(depart, i).slice(5, 7)) - 1);
  return { months: [...new Set(months)], level: months.reduce((sum, m) => sum + year.rates[m], 0) / nights / usual };
}

// ── Making a plan ──

type Basics = Pick<PlanState, 'nights' | 'adults' | 'depart'>;

/** The spending of one travel style; adds up to what /cost shows for it. */
function styleCosts(city: City, country: Country, style: TravelStyle, { nights, adults, depart }: Basics) {
  const est = estimateTrip({ country, city, nights, adults, style, departDate: depart });
  const days = nights + 1;
  const flightClass = FLIGHT_CLASSES.find(c => c.style === style)!.id;
  const hotelTier = HOTEL_OF_STYLE[style];
  return {
    flightClass,
    flightBase: baseFor(est.flight / adults, flightClass),
    hotelTier,
    hotelNightly: hotelTierPrices(country, city, { depart, nights })[hotelTier],
    foodPerDay: r1000(est.food / adults / days),
    transportPerDay: r1000(est.localTransport / adults / days),
    activities: r1000(est.activities / adults),
    shopping: Array.from({ length: days }, () => r1000(est.shopping / days)),
  };
}

/** The best style that stays inside the budget; "budget" when none does. */
function styleFor(city: City, country: Country, budget: number, basics: Basics): TravelStyle {
  const total = (style: TravelStyle) => estimateTrip({ country, city, style, nights: basics.nights, adults: basics.adults, departDate: basics.depart }).total;
  // 3% more: budgets that come from our own pages are rounded.
  return [...STYLES].reverse().find(s => total(s) <= budget * 1.03) ?? 'budget';
}

export function defaultPlan(
  citySlug: string,
  opts: Partial<Pick<PlanState, 'nights' | 'adults' | 'budget' | 'depart'>> & { style?: TravelStyle } = {},
): PlanState | null {
  const city = getCity(citySlug);
  const country = city && getCountryByCode(city.countryCode);
  if (!city || !country) return null;
  const nights = clamp(opts.nights ?? country.defaultDuration, 1, MAX_NIGHTS);
  const adults = clamp(opts.adults ?? 1, 1, MAX_ADULTS);
  const depart = isDay(opts.depart) ? opts.depart : undefined;
  const budget = clamp(Math.round(opts.budget ?? 0), 0, MAX_BUDGET);
  const basics = { nights, adults, depart };
  const style = opts.style ?? (budget ? styleFor(city, country, budget, basics) : 'standard');
  return {
    city: city.slug, nights, adults, budget, depart,
    ...styleCosts(city, country, style, basics),
    memos: Array.from({ length: nights + 1 }, () => ''),
  };
}

/** The same trip in another style. Who, when, the budget and the notes stay. */
export function withStyle(p: PlanState, style: TravelStyle): PlanState {
  const { city, country } = placeOf(p.city);
  return { ...p, ...styleCosts(city, country, style, p) };
}

/** The style this plan still matches, or null once something was changed. The flight does not count: its fare follows the date. */
export function styleOf(p: PlanState): TravelStyle | null {
  const costs = (x: PlanState) => [x.flightClass, roomRate(x), x.foodPerDay, x.transportPerDay, x.activities, x.shopping.join()].join('|');
  return STYLES.find(s => costs(withStyle(p, s)) === costs(p)) ?? null;
}

export function computePlan(p: PlanState): PlanTotals {
  const days = p.nights + 1;
  const rooms = Math.ceil(p.adults / 2);
  const flight = fareOf(p) * p.adults;
  const hotel = roomRate(p) * rooms * p.nights;
  const food = p.foodPerDay * days * p.adults;
  const transport = p.transportPerDay * days * p.adults;
  const activities = p.activities * p.adults;
  const shopping = p.shopping.slice(0, days).reduce((a, b) => a + b, 0);
  const total = flight + hotel + food + transport + activities + shopping;
  return {
    days, rooms, flight, hotel, food, transport, activities, shopping, total,
    perPerson: Math.round(total / p.adults),
    remaining: p.budget > 0 ? p.budget - total : 0,
  };
}

// ── Changing a plan ──

/** Keeps per-day arrays in sync with the number of nights. */
export function resizeDays(p: PlanState, nights: number): PlanState {
  const days = nights + 1;
  const fillShop = p.shopping[p.shopping.length - 1] ?? 0;
  return {
    ...p,
    nights,
    activities: p.nights > 0 ? r1000((p.activities * nights) / p.nights) : p.activities,
    shopping: Array.from({ length: days }, (_, i) => p.shopping[i] ?? fillShop),
    memos: Array.from({ length: days }, (_, i) => p.memos[i] ?? ''),
  };
}

export function withAdults(p: PlanState, adults: number): PlanState {
  return { ...p, adults, shopping: p.shopping.map(v => r1000((v / p.adults) * adults)) };
}

/** Sets the shopping money of the whole trip and keeps how it is spread over the days. */
export function withShopping(p: PlanState, total: number): PlanState {
  const now = p.shopping.reduce((a, b) => a + b, 0);
  const share = p.shopping.map(v => (now > 0 ? v / now : 1 / p.shopping.length));
  const shopping = share.map(s => r1000(total * s));
  // Rounding must not make the days add up to something else than what was asked for.
  shopping[shopping.length - 1] = Math.max(0, shopping[shopping.length - 1] + total - shopping.reduce((a, b) => a + b, 0));
  return { ...p, shopping };
}

export type Part = 'hotel' | 'food' | 'transport' | 'activities' | 'shopping';
/** What a traveller can spend more or less on. The flight is missing: its price is what it is. */
export const PARTS: Part[] = ['hotel', 'food', 'transport', 'activities', 'shopping'];

function scaled(p: PlanState, parts: Part[], f: number): PlanState {
  // Never below lo, unless the traveller already chose less than that.
  const to = (n: number, lo = 0) => Math.max(Math.min(n, lo), Math.floor((n * f) / 1000) * 1000);
  const out = { ...p };
  if (parts.includes('hotel')) {
    out.hotelNightly = to(p.hotelNightly, 10_000);
    out.hotelTier = nearestTier(tiersOf(p.city, p), out.hotelNightly);
  }
  if (parts.includes('food')) out.foodPerDay = to(p.foodPerDay, 5_000);
  if (parts.includes('transport')) out.transportPerDay = to(p.transportPerDay);
  if (parts.includes('activities')) out.activities = to(p.activities);
  if (parts.includes('shopping')) out.shopping = p.shopping.map(v => to(v));
  return out;
}

const MOST = 3;
/** The smallest and largest total that moving everything but the locked parts can reach. */
export function totalRange(p: PlanState, locked: Part[]): [number, number] {
  const free = PARTS.filter(x => !locked.includes(x));
  return [computePlan(scaled(p, free, 0)).total, computePlan(scaled(p, free, MOST)).total];
}

/**
 * Moves the total to `target` (never above it) by changing all parts that are
 * not locked in the same proportion. Null when even the smallest amounts are too much.
 */
export function fitTotal(p: PlanState, target: number, locked: Part[]): PlanState | null {
  const free = PARTS.filter(x => !locked.includes(x));
  const total = (f: number) => computePlan(scaled(p, free, f)).total;
  if (!free.length || total(0) > target) return null;
  let lo = 0; let hi = MOST;
  if (total(hi) <= target) return scaled(p, free, hi);
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (total(mid) <= target) lo = mid; else hi = mid;
  }
  return scaled(p, free, lo);
}

// ── URL encoding ──

/**
 * Links hold the room rate as it is on the screen (`hr`). Older ones have the
 * rate for one guest instead (`hn`), and two guests paid 15% more than that.
 */
const OLD_PREMIUM = 1.15;

/** `memos: false` for the preview image, which does not show them. */
export function encodePlan(p: PlanState, { memos: withMemos = true } = {}): string {
  const q = new URLSearchParams();
  q.set('c', p.city);
  q.set('n', String(p.nights));
  q.set('a', String(p.adults));
  q.set('b', String(p.budget));
  if (p.depart) q.set('d', p.depart);
  q.set('fc', p.flightClass);
  q.set('fb', String(p.flightBase));
  q.set('ht', String(p.hotelTier));
  q.set('hr', String(roomRate(p)));
  q.set('fd', String(p.foodPerDay));
  q.set('td', String(p.transportPerDay));
  q.set('ac', String(p.activities));
  q.set('sh', p.shopping.join('.'));
  const memos = p.memos.map(m => m.replace(/\|/g, '/').slice(0, 60));
  if (withMemos && memos.some(Boolean)) q.set('m', memos.join('|'));
  return q.toString();
}

type ParamSource = URLSearchParams | Record<string, string | string[] | undefined>;

function getter(src: ParamSource) {
  if (src instanceof URLSearchParams) return (k: string) => src.get(k) ?? undefined;
  return (k: string) => {
    const v = src[k];
    return Array.isArray(v) ? v[0] : v;
  };
}

function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

function num(v: string | undefined, lo: number, hi: number, round: (n: number) => number = Math.round): number | undefined {
  if (v === undefined || v.trim() === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return clamp(round(n), lo, hi);
}

/** Slug, Korean or English name: people type addresses by hand. */
export function findCity(v: string | undefined): City | undefined {
  const s = v?.trim().toLowerCase();
  if (!s) return undefined;
  return getCity(s) ?? CITIES.find(c => c.nameKR.toLowerCase() === s || c.nameEn.toLowerCase() === s);
}

export function decodePlan(src: ParamSource): PlanState | null {
  const g = getter(src);
  const city = findCity(g('c') ?? g('city'));
  if (!city) return null;
  const base = defaultPlan(city.slug, {
    nights: num(g('n'), 1, MAX_NIGHTS),
    adults: num(g('a'), 1, MAX_ADULTS),
    budget: num(g('b'), 0, MAX_BUDGET),
    depart: isDay(g('d')) ? g('d') : undefined,
  });
  if (!base) return null;
  const days = base.nights + 1;
  const asked = FLIGHT_CLASSES.find(c => c.id === g('fc'))?.id ?? base.flightClass;
  const savedBase = num(g('fb'), 10_000, 20_000_000, cents);
  // A class or star rating without its price: use the price that goes with it.
  const usual = asked === base.flightClass ? fareOf(base) : flightEstimates(base.city, base.depart)[asked];
  const flightClass = savedBase === undefined && usual === null ? base.flightClass : asked;
  const hotelTier = num(g('ht'), 0, 3) ?? base.hotelTier;
  const oldRate = num(g('hn'), 0, 5_000_000, cents);
  const rate = num(g('hr'), 0, 6_000_000) ?? (oldRate === undefined ? undefined : Math.round(oldRate * (base.adults >= 2 ? OLD_PREMIUM : 1)));
  const sh = g('sh')?.split('.').map(x => num(x, 0, 10_000_000));
  const memos = g('m')?.split('|').map(m => m.slice(0, 60));
  return {
    ...base,
    flightClass,
    flightBase: savedBase ?? (flightClass === base.flightClass || usual === null ? base.flightBase : baseFor(usual, flightClass)),
    hotelTier,
    hotelNightly: rate !== undefined ? nightlyFor(rate, base.adults) : hotelTier === base.hotelTier ? base.hotelNightly : tiersOf(base.city, base)[hotelTier],
    foodPerDay: num(g('fd'), 0, 1_000_000) ?? base.foodPerDay,
    transportPerDay: num(g('td'), 0, 1_000_000) ?? base.transportPerDay,
    activities: num(g('ac'), 0, 20_000_000) ?? base.activities,
    shopping: sh?.some(x => x !== undefined) ? Array.from({ length: days }, (_, i) => sh[i] ?? 0) : base.shopping,
    memos: memos ? Array.from({ length: days }, (_, i) => memos[i] ?? '') : base.memos,
  };
}

export function planPath(p: PlanState, opts?: { memos?: boolean }): string {
  return `/plan?${encodePlan(p, opts)}`;
}

/** Quick link into the simulator from anywhere that knows city/nights/budget. */
export function simulatorHref(city: string, nights?: number, adults?: number, budget?: number, depart?: string): string {
  const q = new URLSearchParams({ c: city });
  if (nights) q.set('n', String(nights));
  if (adults) q.set('a', String(adults));
  if (budget) q.set('b', String(budget));
  if (depart) q.set('d', depart);
  return `/plan?${q.toString()}`;
}

// ── Exports ──

const won = (n: number) => `${n.toLocaleString('ko-KR')}원`;
const manwon = (n: number) => `${Math.round(n / 10_000).toLocaleString('ko-KR')}만원`;

/** "오사카 3박 4일 · 2명" */
export function planName(p: PlanState): string {
  return `${getCity(p.city)?.nameKR ?? p.city} ${p.nights}박 ${p.nights + 1}일 · ${p.adults}명`;
}

/** "12만원 남음", "3만원 초과", or '' without a budget. */
export function budgetNote(p: PlanState): string {
  if (!p.budget) return '';
  const { remaining } = computePlan(p);
  return remaining >= 0 ? `${manwon(remaining)} 남음` : `${manwon(-remaining)} 초과`;
}

export function planRows(p: PlanState): string[][] {
  const t = computePlan(p);
  const fc = FLIGHT_CLASSES.find(c => c.id === p.flightClass)?.label ?? '';
  const rows: string[][] = [
    ['항목', '내용', '금액(원)'],
    ['여행지', planName(p), ''],
    ['출발일', p.depart ?? '미정', ''],
    ['항공', `${fc} 왕복 1인 ${won(fareOf(p))} × ${p.adults}명`, String(t.flight)],
    ['숙소', `${HOTEL_TIERS[p.hotelTier]?.label ?? ''} 1실 1박 ${won(roomRate(p))} × ${t.rooms}실 × ${p.nights}박`, String(t.hotel)],
    ['식비', `1인 1일 ${won(p.foodPerDay)} × ${p.adults}명 × ${t.days}일`, String(t.food)],
    ['현지교통', `1인 1일 ${won(p.transportPerDay)} × ${p.adults}명 × ${t.days}일`, String(t.transport)],
    ['투어·입장권', `1인 ${won(p.activities)} × ${p.adults}명`, String(t.activities)],
    ['쇼핑', '일자별 합계', String(t.shopping)],
    ['총액', `1인 ${won(t.perPerson)}`, String(t.total)],
    ...(p.budget ? [['예산', '', String(p.budget)], ['남는 돈', '', String(t.remaining)]] : []),
    [],
    ['일차', '코스 메모', '쇼핑 예산(원)'],
  ];
  for (let i = 0; i < t.days; i++) rows.push([`Day ${i + 1}`, p.memos[i] ?? '', String(p.shopping[i] ?? 0)]);
  return rows;
}

/**
 * Excel and Sheets run a cell that starts with = + - or @ as a formula, and the
 * notes in a shared plan come from somebody else. An apostrophe makes it text.
 */
const plainCell = (s: string) => (/^\s*[=+\-@]/.test(s) && !/^-?\d+$/.test(s) ? `'${s}` : s);

export function planCsv(p: PlanState): string {
  const esc = (s: string) => (/[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return '\uFEFF' + planRows(p).map(r => r.map(c => esc(plainCell(c))).join(',')).join('\r\n');
}

export function planTsv(p: PlanState): string {
  return planRows(p).map(r => r.map(c => plainCell(c.replace(/[\t\r\n]+/g, ' '))).join('\t')).join('\n');
}

/** For a chat message. */
export function planText(p: PlanState, url: string): string {
  const t = computePlan(p);
  const when = p.depart ? `${dayLabel(p.depart)} 출발` : '출발일 미정';
  return [
    `${planName(p)} 여행 예산`,
    `${when} · 총 ${won(t.total)} (1인 ${won(t.perPerson)})${p.budget ? ` · 예산 ${manwon(p.budget)} 중 ${budgetNote(p)}` : ''}`,
    '',
    `항공 ${won(t.flight)}`,
    `숙소 ${won(t.hotel)}`,
    `식비 ${won(t.food)}`,
    `현지교통 ${won(t.transport)}`,
    `투어·입장권 ${won(t.activities)}`,
    `쇼핑 ${won(t.shopping)}`,
    ...(p.memos.some(Boolean) ? ['', ...p.memos.flatMap((m, i) => (m ? [`Day ${i + 1} ${m}`] : []))] : []),
    '',
    url,
  ].join('\n');
}

export function planMarkdown(p: PlanState, url: string): string {
  const t = computePlan(p);
  const cell = (s: string) => s.replace(/\|/g, '/').replace(/[\r\n]+/g, ' ');
  const lines = [
    `# ${planName(p)} 여행 예산`,
    '',
    `- 출발일: ${p.depart ?? '미정'}`,
    `- 총액: **${won(t.total)}** (1인 ${won(t.perPerson)})${p.budget ? ` / 예산 ${won(p.budget)} → ${t.remaining >= 0 ? `${won(t.remaining)} 남음` : `${won(-t.remaining)} 초과`}` : ''}`,
    `- 트립비에서 열기: ${url}`,
    '',
    '| 항목 | 금액 |',
    '| --- | ---: |',
    `| 항공 | ${won(t.flight)} |`,
    `| 숙소 | ${won(t.hotel)} |`,
    `| 식비 | ${won(t.food)} |`,
    `| 현지교통 | ${won(t.transport)} |`,
    `| 투어·입장권 | ${won(t.activities)} |`,
    `| 쇼핑 | ${won(t.shopping)} |`,
    `| **합계** | **${won(t.total)}** |`,
    '',
    '## 일정',
    '',
    '| 일차 | 코스 | 쇼핑 예산 | 체크 |',
    '| --- | --- | ---: | :---: |',
  ];
  for (let i = 0; i < t.days; i++) lines.push(`| Day ${i + 1} | ${cell(p.memos[i] ?? '')} | ${won(p.shopping[i] ?? 0)} | ☐ |`);
  return lines.join('\n');
}
