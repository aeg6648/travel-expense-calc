// Budget plan model shared by the simulator, the /plan page, OG images and
// exports. The whole plan lives in the URL so a KakaoTalk link reproduces it.

import { getCountryByCode } from '@/lib/travel-data';
import { getCity, type City } from '@/lib/destinations';
import type { Country } from '@/types/travel';

export type FlightClass = 'lcc' | 'fsc' | 'biz';

export const FLIGHT_CLASSES: { id: FlightClass; label: string; factor: number; hint: string }[] = [
  { id: 'lcc', label: '저비용항공(LCC)', factor: 0.8, hint: '수하물 별도, 좌석 좁음' },
  { id: 'fsc', label: '대형항공(FSC)', factor: 1.2, hint: '수하물·기내식 포함' },
  { id: 'biz', label: '비즈니스', factor: 3.5, hint: '라운지·풀플랫 좌석' },
];

export const HOTEL_TIERS = [
  { label: '호스텔·게하', short: '게하' },
  { label: '3성급', short: '3성' },
  { label: '4성급', short: '4성' },
  { label: '5성급', short: '5성' },
];

export interface PlanState {
  city: string;
  nights: number;
  adults: number;
  budget: number;          // KRW, whole party
  depart?: string;         // YYYY-MM-DD
  flightClass: FlightClass;
  flightBase: number;      // per person, "average economy" round trip
  hotelTier: number;       // 0..3
  hotelNightly: number;    // per room per night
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
  remaining: number;
}

const r1000 = (n: number) => Math.max(0, Math.round(n / 1000) * 1000);

export function hotelTierPrices(country: Country, city?: City): number[] {
  const ci = city?.costIndex ?? 1;
  const d = country.defaultDuration;
  const b = (country.costs.budget.breakdown.accommodation / d) * ci;
  const s = (country.costs.standard.breakdown.accommodation / d) * ci;
  const l = (country.costs.luxury.breakdown.accommodation / d) * ci;
  return [b * 0.6, b * 1.4, s * 1.3, l].map(r1000);
}

export function flightBaseFor(country: Country, city?: City, month?: number): number {
  const m = typeof month === 'number' ? country.flight.monthlyMultipliers[month] ?? 1 : 1;
  // Calibrated so that the LCC option (factor 0.8) equals the budget-style fare.
  return r1000((country.costs.budget.breakdown.flight * m * (city?.flightIndex ?? 1)) / 0.8);
}

export function defaultPlan(citySlug: string, opts: Partial<Pick<PlanState, 'nights' | 'adults' | 'budget' | 'depart'>> = {}): PlanState | null {
  const city = getCity(citySlug);
  if (!city) return null;
  const country = getCountryByCode(city.countryCode);
  if (!country) return null;
  const nights = clamp(opts.nights ?? country.defaultDuration, 1, 14);
  const adults = clamp(opts.adults ?? 1, 1, 6);
  const days = nights + 1;
  const d = country.defaultDuration;
  const ci = city.costIndex;
  const st = country.costs.standard.breakdown;
  const month = opts.depart ? new Date(opts.depart).getMonth() : undefined;
  const tiers = hotelTierPrices(country, city);
  const shopPerDay = r1000((st.shopping / (d + 1)) * adults);
  const plan: PlanState = {
    city: city.slug,
    nights,
    adults,
    budget: opts.budget ?? 0,
    depart: opts.depart,
    flightClass: 'lcc',
    flightBase: flightBaseFor(country, city, month),
    hotelTier: 2,
    hotelNightly: tiers[2],
    foodPerDay: r1000((st.food / (d + 1)) * ci),
    transportPerDay: r1000((st.localTransport / (d + 1)) * ci),
    activities: r1000(((st.activities * nights) / d) * ci),
    shopping: Array.from({ length: days }, () => shopPerDay),
    memos: Array.from({ length: days }, () => ''),
  };
  if (!plan.budget) plan.budget = Math.round(computePlan(plan).total / 100000) * 100000;
  return plan;
}

export function computePlan(p: PlanState): PlanTotals {
  const days = p.nights + 1;
  const rooms = Math.ceil(p.adults / 2);
  const factor = FLIGHT_CLASSES.find(c => c.id === p.flightClass)?.factor ?? 1;
  const roomPremium = p.adults >= 2 ? 1.15 : 1;
  const flight = Math.round(p.flightBase * factor) * p.adults;
  const hotel = Math.round(p.hotelNightly * roomPremium) * rooms * p.nights;
  const food = p.foodPerDay * days * p.adults;
  const transport = p.transportPerDay * days * p.adults;
  const activities = p.activities * p.adults;
  const shopping = p.shopping.slice(0, days).reduce((a, b) => a + b, 0);
  const total = flight + hotel + food + transport + activities + shopping;
  return {
    days, rooms, flight, hotel, food, transport, activities, shopping, total,
    perPerson: Math.round(total / p.adults),
    remaining: p.budget - total,
  };
}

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

// ── URL encoding ──

export function encodePlan(p: PlanState): string {
  const q = new URLSearchParams();
  q.set('c', p.city);
  q.set('n', String(p.nights));
  q.set('a', String(p.adults));
  q.set('b', String(p.budget));
  if (p.depart) q.set('d', p.depart);
  q.set('fc', p.flightClass);
  q.set('fb', String(p.flightBase));
  q.set('ht', String(p.hotelTier));
  q.set('hn', String(p.hotelNightly));
  q.set('fd', String(p.foodPerDay));
  q.set('td', String(p.transportPerDay));
  q.set('ac', String(p.activities));
  q.set('sh', p.shopping.join('.'));
  const memos = p.memos.map(m => m.replace(/\|/g, '/').slice(0, 60));
  if (memos.some(Boolean)) q.set('m', memos.join('|'));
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

function num(v: string | undefined, lo: number, hi: number): number | undefined {
  if (v === undefined || v === '') return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return clamp(Math.round(n), lo, hi);
}

export function decodePlan(src: ParamSource): PlanState | null {
  const g = getter(src);
  const city = g('c') ?? g('city');
  if (!city) return null;
  const depart = g('d');
  const base = defaultPlan(city, {
    nights: num(g('n'), 1, 14),
    adults: num(g('a'), 1, 6),
    budget: num(g('b'), 0, 100_000_000),
    depart: depart && /^\d{4}-\d{2}-\d{2}$/.test(depart) ? depart : undefined,
  });
  if (!base) return null;
  const fc = g('fc');
  const days = base.nights + 1;
  const sh = g('sh')?.split('.').map(x => num(x, 0, 10_000_000) ?? 0);
  const memos = g('m')?.split('|').map(m => m.slice(0, 60));
  return {
    ...base,
    flightClass: fc === 'fsc' || fc === 'biz' || fc === 'lcc' ? fc : base.flightClass,
    flightBase: num(g('fb'), 10_000, 20_000_000) ?? base.flightBase,
    hotelTier: num(g('ht'), 0, 3) ?? base.hotelTier,
    hotelNightly: num(g('hn'), 0, 5_000_000) ?? base.hotelNightly,
    foodPerDay: num(g('fd'), 0, 1_000_000) ?? base.foodPerDay,
    transportPerDay: num(g('td'), 0, 1_000_000) ?? base.transportPerDay,
    activities: num(g('ac'), 0, 20_000_000) ?? base.activities,
    shopping: sh ? Array.from({ length: days }, (_, i) => sh[i] ?? 0) : base.shopping,
    memos: memos ? Array.from({ length: days }, (_, i) => memos[i] ?? '') : base.memos,
  };
}

export function planPath(p: PlanState): string {
  return `/plan?${encodePlan(p)}`;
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

export function planRows(p: PlanState): string[][] {
  const t = computePlan(p);
  const city = getCity(p.city);
  const fc = FLIGHT_CLASSES.find(c => c.id === p.flightClass)?.label ?? '';
  const rows: string[][] = [
    ['항목', '내용', '금액(원)'],
    ['여행지', `${city?.nameKR ?? p.city} ${p.nights}박 ${p.nights + 1}일 · ${p.adults}명`, ''],
    ['출발일', p.depart ?? '미정', ''],
    ['항공', `${fc} 왕복 × ${p.adults}명`, String(t.flight)],
    ['숙소', `${HOTEL_TIERS[p.hotelTier]?.label ?? ''} ${t.rooms}실 × ${p.nights}박`, String(t.hotel)],
    ['식비', `1인 1일 ${p.foodPerDay.toLocaleString('ko-KR')}원`, String(t.food)],
    ['현지교통', `1인 1일 ${p.transportPerDay.toLocaleString('ko-KR')}원`, String(t.transport)],
    ['액티비티', `1인 ${p.activities.toLocaleString('ko-KR')}원`, String(t.activities)],
    ['쇼핑', '일자별 합계', String(t.shopping)],
    ['총액', `1인 ${t.perPerson.toLocaleString('ko-KR')}원`, String(t.total)],
    ['예산', '', String(p.budget)],
    ['남는 돈', '', String(t.remaining)],
    [],
    ['일차', '코스 메모', '쇼핑 예산(원)'],
  ];
  for (let i = 0; i < t.days; i++) rows.push([`Day ${i + 1}`, p.memos[i] ?? '', String(p.shopping[i] ?? 0)]);
  return rows;
}

export function planCsv(p: PlanState): string {
  const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  return '\uFEFF' + planRows(p).map(r => r.map(esc).join(',')).join('\r\n');
}

export function planTsv(p: PlanState): string {
  return planRows(p).map(r => r.map(c => c.replace(/\t|\n/g, ' ')).join('\t')).join('\n');
}

export function planMarkdown(p: PlanState, url: string): string {
  const t = computePlan(p);
  const city = getCity(p.city);
  const fmt = (n: number) => `${n.toLocaleString('ko-KR')}원`;
  const lines = [
    `# ${city?.nameKR ?? p.city} ${p.nights}박 ${p.nights + 1}일 여행 예산 (${p.adults}명)`,
    '',
    `- 출발일: ${p.depart ?? '미정'}`,
    `- 총액: **${fmt(t.total)}** (1인 ${fmt(t.perPerson)}) / 예산 ${fmt(p.budget)} → ${t.remaining >= 0 ? `${fmt(t.remaining)} 남음` : `${fmt(-t.remaining)} 초과`}`,
    `- 트립비에서 열기: ${url}`,
    '',
    '| 항목 | 금액 |',
    '| --- | ---: |',
    `| 항공 | ${fmt(t.flight)} |`,
    `| 숙소 | ${fmt(t.hotel)} |`,
    `| 식비 | ${fmt(t.food)} |`,
    `| 현지교통 | ${fmt(t.transport)} |`,
    `| 액티비티 | ${fmt(t.activities)} |`,
    `| 쇼핑 | ${fmt(t.shopping)} |`,
    `| **합계** | **${fmt(t.total)}** |`,
    '',
    '## 일정',
    '',
    '| 일차 | 코스 | 쇼핑 예산 | 체크 |',
    '| --- | --- | ---: | :---: |',
  ];
  for (let i = 0; i < t.days; i++) lines.push(`| Day ${i + 1} | ${(p.memos[i] ?? '').replace(/\|/g, '/')} | ${fmt(p.shopping[i] ?? 0)} | ☐ |`);
  return lines.join('\n');
}
