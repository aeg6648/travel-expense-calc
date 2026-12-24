// Cities of a country as the home page offers them, and finding a place by name.

import { citiesOfCountry, type City } from '@/lib/destinations';
import { COUNTRIES } from '@/lib/travel-data';
import type { Country } from '@/types/travel';

// Names in a country's city list that mean a city we already have prices for.
const SAME_PLACE: Record<string, string> = { 라스베가스: 'lasvegas', 홋카이도: 'sapporo' };

/** Listed cities without prices of their own (보홀, 호이안 ...). */
export function otherPlaces(country: Country): string[] {
  const priced = new Set(citiesOfCountry(country.code).map(c => c.nameKR));
  return (country.cities ?? []).filter(name => !priced.has(name) && !(name in SAME_PLACE));
}

// Other ways Koreans write these names.
const ALSO: Record<string, string[]> = {
  tokyo: ['동경'],
  sapporo: ['홋카이도', '북해도'],
  taipei: ['타이페이'],
  singapore: ['싱가폴'],
  hochiminh: ['호찌민', '사이공'],
  phuquoc: ['푸쿠옥', '푸꿕'],
  nhatrang: ['냐짱'],
  phuket: ['푸껫'],
  shanghai: ['상해'],
  beijing: ['북경'],
  qingdao: ['청도'],
  kotakinabalu: ['코타'],
  kualalumpur: ['쿠알라'],
  losangeles: ['엘에이'],
  lasvegas: ['라스베가스', '베가스'],
  hawaii: ['호놀룰루', '오아후'],
  barcelona: ['바르샤'],
  venice: ['베니스'],
};
const ALSO_COUNTRY: Record<string, string[]> = { TR: ['튀르키예'], AE: ['uae'], GB: ['잉글랜드'], NL: ['홀란드'] };

export interface PlaceHit {
  country: Country;
  /** Set when the words named a city rather than the country. */
  city?: City;
  /** Same, for a city without prices of its own. */
  other?: string;
}

const plain = (s: string) => s.toLowerCase().normalize('NFC').replace(/[\s·()]/g, '');

/** Countries that fit the typed words; every word has to match. */
export function findPlaces(query: string): PlaceHit[] {
  const words = query.split(/\s+/).map(plain).filter(Boolean);
  const whole = plain(query);
  const hits: { hit: PlaceHit; rank: number }[] = [];
  for (const country of COUNTRIES) {
    const names = [country.nameKR, country.name, ...(ALSO_COUNTRY[country.code] ?? [])].map(plain);
    const topics = [country.region, ...country.tags].map(plain);
    const left = words.filter(w => ![...names, ...topics].some(text => text.includes(w)));
    const rank = names.includes(whole) ? 0 : names.some(n => n.startsWith(whole)) ? 1 : 3;
    if (left.length === 0) {
      hits.push({ hit: { country }, rank });
      continue;
    }
    const fits = (texts: string[]) => left.every(w => texts.some(text => text.includes(w)));
    const city = citiesOfCountry(country.code).find(c => fits([c.nameKR, c.nameEn, c.keyword, ...(ALSO[c.slug] ?? [])].map(plain)));
    const other = city ? undefined : otherPlaces(country).find(name => fits([plain(name)]));
    if (city || other) hits.push({ hit: { country, city, other }, rank: 2 });
  }
  return hits.sort((a, b) => a.rank - b.rank).map(h => h.hit);
}
