// What the month tables say about one country or city: when the fares on sale
// are low, when lib/season.ts recommends going, and what it warns about.
// Everything here is read from those two sources; nothing is added.
// Months are indexes 0-11, as in lib/estimate.ts.

import { MONTH_GUIDES, goodInMost, goodWeather } from '@/lib/season';
import { citiesOfCountry, getCity, type City } from '@/lib/destinations';
import { estimateTrip, flightMonths, manwon } from '@/lib/estimate';
import { eunneun, ieyo, monthsText } from '@/lib/ko';
import type { Country, TravelStyle } from '@/types/travel';

/** Fares this close to the lowest (or highest) month count as the same. */
const SAME_FARE = 0.03;
/** The same for whole trips. Only the flight and the room change with the month, so the months lie closer together. */
const SAME_TRIP = 0.015;

export interface FareMonths {
  cheapest: number[];
  priciest: number[];
  /** Months in which too few fares are on sale to tell. */
  unknown: number[];
  /** Fare of each month for one adult. */
  fares: (number | null)[];
}

/** Months with the lowest and the highest fares on sale. Both empty when fares are known for a few months only. */
export function fareMonths(country: Country, city?: City, style: TravelStyle = 'budget'): FareMonths {
  const fares = flightMonths(country, city, style);
  const known = fares.filter((f): f is number => f !== null);
  const unknown = fares.flatMap((f, i) => (f === null ? [i] : []));
  if (known.length < 6) return { cheapest: [], priciest: [], unknown, fares };
  const low = Math.min(...known) * (1 + SAME_FARE);
  const high = Math.max(...known) * (1 - SAME_FARE);
  return {
    cheapest: fares.flatMap((f, i) => (f !== null && f <= low ? [i] : [])),
    priciest: fares.flatMap((f, i) => (f !== null && f >= high ? [i] : [])),
    unknown, fares,
  };
}

/** "3~6월이 왕복 약 29만원으로 가장 싸고, 1월이 약 36만원으로 가장 비싸요." Null when too few fares are on sale. */
export function fareSentence({ cheapest, priciest, unknown, fares }: FareMonths): string | null {
  if (cheapest.length === 0) return null;
  const known = fares.filter((f): f is number => f !== null);
  const [low, high] = [Math.min(...known), Math.max(...known)];
  if (high <= low * (1 + 2 * SAME_FARE)) return `달마다 큰 차이가 없어요. 왕복 약 ${manwon(low)}~${manwon(high)}${ieyo('원').slice(1)}.`;
  const later = unknown.length > 0 ? ` ${monthsText(unknown)}은 아직 파는 항공편이 적어서 뺐어요.` : '';
  return `지금 파는 요금으로는 ${monthsText(cheapest)}이 왕복 약 ${manwon(low)}으로 가장 싸고, ${monthsText(priciest)}이 약 ${manwon(high)}으로 가장 비싸요.${later}`;
}

export interface TripMonths {
  nights: number;
  /** One person, flight and room included, in each month. */
  totals: number[];
  cheapest: number[];
  priciest: number[];
  /** Months for which no flights are on sale yet: worked out with a usual fare. */
  unknown: number[];
}

/** What the whole trip costs in each month. Months without fares are worked out with a usual fare and win no prize. */
export function tripMonths(country: Country, city: City, nights: number, style: TravelStyle = 'budget'): TripMonths {
  const totals = Array.from({ length: 12 }, (_, month) => estimateTrip({ country, city, nights, style, month }).total);
  const fares = flightMonths(country, city, style);
  const unknown = fares.flatMap((f, i) => (f === null ? [i] : []));
  const known = totals.filter((_, i) => fares[i] !== null);
  if (known.length < 6) return { nights, totals, cheapest: [], priciest: [], unknown };
  const low = Math.min(...known) * (1 + SAME_TRIP);
  const high = Math.max(...known) * (1 - SAME_TRIP);
  const where = (ok: (t: number) => boolean) => totals.flatMap((t, i) => (fares[i] !== null && ok(t) ? [i] : []));
  return { nights, totals, cheapest: where(t => t <= low), priciest: where(t => t >= high), unknown };
}

/** Out of `months`, the ones in which the whole trip costs least. Empty when no flights are on sale for any of them. */
export function lowestOf({ totals, unknown }: TripMonths, months: number[]): number[] {
  const known = months.filter(i => !unknown.includes(i));
  const low = Math.min(...known.map(i => totals[i])) * (1 + SAME_TRIP);
  return known.filter(i => totals[i] <= low);
}

/** "숙소까지 더하면 6월이 1인 3박 4일 약 84만원으로 가장 적게 들고, 8월이 약 98만원으로 가장 많이 들어요." */
export function tripSentence({ nights, totals, cheapest, priciest }: TripMonths): string | null {
  if (cheapest.length === 0) return null;
  const at = (months: number[], pick: (...n: number[]) => number) => manwon(pick(...months.map(i => totals[i])));
  const low = at(cheapest, Math.min), high = at(priciest, Math.max);
  const trip = `1인 ${nights}박 ${nights + 1}일 알뜰 여행이`;
  if (Math.max(...priciest.map(i => totals[i])) <= Math.min(...cheapest.map(i => totals[i])) * (1 + 2 * SAME_TRIP)) return `숙소까지 더한 ${trip} ${low}~${high}이라 달마다 큰 차이가 없어요.`;
  return `숙소와 현지 비용까지 더하면 ${trip} ${monthsText(cheapest)}에 약 ${low}으로 가장 적게 들고, ${monthsText(priciest)}에 약 ${high}으로 가장 많이 들어요.`;
}

/** Months (0-11) whose usual weather suits this city best. Empty when no weather normals are published for it. */
export function goodMonths(city: City): number[] {
  return (goodWeather(city.slug) ?? []).map(m => m - 1);
}

/** Months good for at least half the cities of a country, and those good for a few cities only. */
export function countryMonths(code: string): { good: number[]; partly: { month: number; cities: City[] }[] } {
  const rows = Array.from({ length: 12 }, (_, month) => ({ month, cities: citiesOfCountry(code).filter(c => goodMonths(c).includes(month)) }));
  return {
    good: rows.filter(r => goodInMost(code, r.month + 1)).map(r => r.month),
    partly: rows.filter(r => r.cities.length > 0 && !goodInMost(code, r.month + 1)),
  };
}

/** The months that are good for a few cities only, city by city: "오키나와는 12~3월, 삿포로는 6~9월". */
export function partlyText(partly: { month: number; cities: City[] }[]): string {
  const cities = [...new Set(partly.flatMap(p => p.cities))];
  const byMonths = new Map<string, string[]>();
  for (const c of cities) {
    const months = monthsText(partly.filter(p => p.cities.includes(c)).map(p => p.month));
    byMonths.set(months, [...(byMonths.get(months) ?? []), c.nameKR]);
  }
  return [...byMonths].map(([months, names]) => `${eunneun(names.join('·'))} ${months}`).join(', ');
}

/** Out of `months`, the ones with the lowest fares on sale. Empty when none is known. */
export function cheapestOf({ fares }: FareMonths, months: number[]): number[] {
  const known = months.flatMap(i => fares[i] ?? []);
  const low = Math.min(...known) * (1 + SAME_FARE);
  return months.filter(i => { const f = fares[i]; return f !== null && f <= low; });
}

export interface MonthNote { month: number; name: string; reason: string }

/** The note for someone who already knows the place: an event keeps its name, a list of places goes. */
export const noteText = (n: MonthNote) => (/골든위크|벚꽃|연휴|국경절|녜피/.test(n.name) ? `${n.name}, ${n.reason}` : n.reason);

/** Why a month is recommended, for the cities of one country. */
export function pickNotes(code: string): MonthNote[] {
  return MONTH_GUIDES.flatMap((g, month) => g.picks.flatMap(p => {
    const city = getCity(p.city);
    return city?.countryCode === code ? [{ month, name: city.nameKR, reason: p.reason }] : [];
  }));
}

/** Warnings whose title names one of `names` (country or city). */
export function avoidNotes(names: string[]): MonthNote[] {
  return MONTH_GUIDES.flatMap((g, month) => g.avoid
    .filter(a => names.some(n => a.label.includes(n)))
    .map(a => ({ month, name: a.label, reason: a.reason })));
}

/** Warnings for one city, including those about its whole country. */
export function cityAvoidNotes(city: City, country: Country): MonthNote[] {
  // "일본 본섬" leaves out the islands in the north and the south.
  const island = city.slug === 'sapporo' || city.slug === 'okinawa';
  return avoidNotes([city.nameKR, country.nameKR]).filter(n => !(island && n.name.includes('본섬')));
}
