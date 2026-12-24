// Side-by-side comparison of cities: the /compare tool and the fixed pages
// /compare/{a}-vs-{b}. All amounts are the estimates of the /cost pages.

import { CITIES, citiesOfCountry, getCity, type City } from '@/lib/destinations';
import { manwon, roughWon, type TripEstimate } from '@/lib/estimate';
import { cityAvoidNotes, fareMonths, goodMonths, noteText } from '@/lib/month-facts';
import { gwawa, iga, ieyo, eunneun } from '@/lib/ko';
import { countryFor, estimatesFor } from '@/lib/seo';
import type { Country, TravelStyle } from '@/types/travel';

export const MAX_CITIES = 3;
/** Same limits as the budget simulator (lib/plan.ts). */
export const MAX_NIGHTS = 14;
export const MAX_PEOPLE = 6;

export interface CompareQuery {
  /** Two or three city slugs. */
  cities: string[];
  nights: number;
  people: number;
}

/** Cities people weigh against each other. Each pair has its own page. */
export const COMPARE_PAIRS: { a: string; b: string; nights: number }[] = [
  { a: 'tokyo', b: 'osaka', nights: 3 },
  { a: 'osaka', b: 'fukuoka', nights: 3 },
  { a: 'tokyo', b: 'fukuoka', nights: 3 },
  { a: 'taipei', b: 'fukuoka', nights: 3 },
  { a: 'hongkong', b: 'taipei', nights: 3 },
  { a: 'danang', b: 'nhatrang', nights: 3 },
  { a: 'nhatrang', b: 'phuquoc', nights: 3 },
  { a: 'bangkok', b: 'danang', nights: 3 },
  { a: 'cebu', b: 'boracay', nights: 3 },
  { a: 'guam', b: 'saipan', nights: 3 },
  { a: 'bali', b: 'phuket', nights: 4 },
  { a: 'hawaii', b: 'bali', nights: 5 },
  { a: 'paris', b: 'london', nights: 6 },
  { a: 'paris', b: 'rome', nights: 6 },
  { a: 'barcelona', b: 'rome', nights: 6 },
];

export type ComparePair = (typeof COMPARE_PAIRS)[number];

export const pairSlug = (p: { a: string; b: string }) => `${p.a}-vs-${p.b}`;
export const findPair = (slug: string) => COMPARE_PAIRS.find(p => pairSlug(p) === slug);
export const pairsOf = (city: string) => COMPARE_PAIRS.filter(p => p.a === city || p.b === city);
export const pairName = (p: { a: string; b: string }) => `${getCity(p.a)?.nameKR} vs ${getCity(p.b)?.nameKR}`;

const DEFAULT_CITIES = ['osaka', 'fukuoka', 'taipei'];

export function compareHref(q: { cities: string[]; nights?: number; people?: number }): string {
  return `/compare?c=${q.cities.join(',')}&n=${q.nights ?? 3}&p=${q.people ?? 1}`;
}

function whole(v: string | null, fallback: number, max: number): number {
  const n = Number(v);
  return v !== null && v.trim() !== '' && Number.isFinite(n) ? Math.min(max, Math.max(1, Math.round(n))) : fallback;
}

/** A city to put next to one that came alone: a known pair, else a neighbour. */
function rivalOf(slug: string): string {
  const pair = pairsOf(slug)[0];
  if (pair) return pair.a === slug ? pair.b : pair.a;
  const city = getCity(slug);
  return citiesOfCountry(city?.countryCode ?? '').find(c => c.slug !== slug)?.slug
    ?? CITIES.find(c => c.popular && c.slug !== slug && countryFor(c).region === (city && countryFor(city).region))?.slug
    ?? DEFAULT_CITIES[0];
}

/** Reads ?c=osaka,fukuoka&n=3&p=1. Anything unusable is replaced; `dropped` says a city was. */
export function parseCompare(params: { get(key: string): string | null }): CompareQuery & { dropped: boolean } {
  const asked = (params.get('c') ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const known = [...new Set(asked.filter(s => getCity(s)))].slice(0, MAX_CITIES);
  const cities = known.length === 0 ? DEFAULT_CITIES : known.length === 1 ? [known[0], rivalOf(known[0])] : known;
  return {
    cities,
    nights: whole(params.get('n'), 3, MAX_NIGHTS),
    people: whole(params.get('p'), 1, MAX_PEOPLE),
    dropped: asked.some(s => !getCity(s)),
  };
}

export interface ComparedCity {
  city: City;
  country: Country;
  est: Record<TravelStyle, TripEstimate>;
  /** One person, standard style. */
  flight: number;
  stayPerNight: number;
  foodPerDay: number;
  transportPerDay: number;
  cheapMonths: number[];
  goodMonths: number[];
  /** This month: a warning, a recommendation, or neither. */
  now: { kind: 'avoid' | 'good' | 'plain'; reason?: string };
}

/** `month` is an index 0-11. */
export function compareCities(q: CompareQuery, month: number): ComparedCity[] {
  return q.cities.flatMap(slug => {
    const city = getCity(slug);
    if (!city) return [];
    const country = countryFor(city);
    const est = estimatesFor(city, q.nights, q.people);
    const s = est.standard;
    const good = goodMonths(city);
    const warning = cityAvoidNotes(city, country).find(n => n.month === month);
    return [{
      city, country, est,
      flight: s.flight / q.people,
      stayPerNight: s.accommodation / q.people / q.nights,
      foodPerDay: s.food / q.people / (q.nights + 1),
      transportPerDay: s.localTransport / q.people / (q.nights + 1),
      cheapMonths: fareMonths(country, city).cheapest,
      goodMonths: good,
      now: warning ? { kind: 'avoid' as const, reason: noteText(warning) } : { kind: good.includes(month) ? 'good' as const : 'plain' as const },
    }];
  });
}

const PARTS: [keyof Pick<TripEstimate, 'flight' | 'accommodation' | 'food' | 'localTransport' | 'activities' | 'shopping'>, string][] = [
  ['flight', '항공권'], ['accommodation', '숙소'], ['food', '식비'],
  ['localTransport', '현지 교통'], ['activities', '투어·입장권'], ['shopping', '쇼핑'],
];

/** Differences below this are noise in an estimate. */
const SAME = 10_000;

/** Where the difference between two standard trips comes from, per person. */
export function difference(cheap: ComparedCity, dear: ComparedCity, people: number) {
  const parts = PARTS.map(([key, label]) => ({ label, amount: Math.round((dear.est.standard[key] - cheap.est.standard[key]) / people) }));
  const more = parts.filter(p => p.amount > 0).sort((x, y) => y.amount - x.amount);
  const sum = more.reduce((n, p) => n + p.amount, 0);
  const main = more.length > 0 && more[0].amount >= sum * 0.6 ? more.slice(0, 1) : more.slice(0, 2);
  const share = sum > 0 ? main.reduce((n, p) => n + p.amount, 0) / sum : 0;
  // A part where the dearer city is the cheaper one.
  const against = parts.filter(p => p.amount <= -SAME).sort((x, y) => x.amount - y.amount)[0];
  return { main, share, against };
}

function because(cheap: ComparedCity, dear: ComparedCity, people: number): string {
  const { main, share, against } = difference(cheap, dear, people);
  if (main.length === 0) return '';
  const names = main.length === 2 ? `${gwawa(main[0].label)} ${main[1].label}` : main[0].label;
  const reason = share >= 0.6 ? `차이는 대부분 ${ieyo(names)}.` : `차이는 ${names}에서 가장 커요.`;
  return against ? `${reason} 대신 ${eunneun(against.label)} ${iga(dear.city.nameKR)} ${manwon(-against.amount)} 싸요.` : reason;
}

/** One or two plain sentences: which city is cheapest for one person, and why. */
export function verdict(rows: ComparedCity[], people: number): string {
  const sorted = [...rows].sort((x, y) => x.est.standard.total - y.est.standard.total);
  const per = (r: ComparedCity) => r.est.standard.total / people;
  const [first, second, third] = sorted;
  if (!second) return '';
  const gap = per(second) - per(first);
  const [a, b] = [first.city.nameKR, second.city.nameKR];
  if (!third) {
    if (gap < 1) return `${gwawa(a)} ${b}의 1인 경비는 트립비 추정으로 같아요. 출발일의 실제 항공권 가격으로 정하세요.`;
    if (gap < SAME) return `${gwawa(a)} ${b}의 1인 경비는 거의 같아요. 차이는 ${gap < 1_000 ? '1천원도 안 돼요' : `약 ${roughWon(gap)}이에요`}.`;
    return `${iga(a)} ${b}보다 1인 ${manwon(gap)} 저렴해요. ${because(first, second, people)}`;
  }
  const c = third.city.nameKR;
  const far = per(third) - per(first);
  if (far < SAME) return '세 도시의 1인 경비는 거의 같아요. 출발일의 실제 항공권 가격으로 정하세요.';
  const lead = gap < SAME
    ? `${gwawa(a)} ${iga(b)} 비슷하게 가장 저렴해요. ${c}보다 1인 ${manwon(far)} 적게 들어요.`
    : `셋 중 ${iga(a)} 가장 저렴해요. 1인 기준으로 ${b}보다 ${manwon(gap)}, ${c}보다 ${manwon(far)} 적게 들어요.`;
  return `${lead} ${gwawa(c)}의 ${because(first, third, people)}`;
}
