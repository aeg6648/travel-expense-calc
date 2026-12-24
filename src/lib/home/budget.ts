// "예산으로 찾기": which places a budget reaches.

import { citiesOfCountry, type City } from '@/lib/destinations';
import { inMan, partyCost, type PartyCost, type TripConditions } from '@/lib/home/cost';
import type { SortBy } from '@/lib/home/state';
import { getMonthGuide } from '@/lib/season';
import { COUNTRIES, REGIONS } from '@/lib/travel-data';
import type { Country } from '@/types/travel';

export interface Option {
  country: Country;
  /** Set when the country as a whole is too expensive but this city is not. */
  city?: City;
  /** Other cities of that country that fit as well. */
  also: City[];
  cost: PartyCost;
}

export interface BudgetResult {
  fits: Option[];
  /** Everything above the budget, cheapest first. */
  over: Option[];
}

export const optionName = (o: Pick<Option, 'country' | 'city'>) => o.city?.nameKR ?? o.country.nameKR;

/**
 * `money` is the budget of the whole party in 만원.
 *
 * A country counts with its average cost. When that is above the budget its
 * cities are tried: Guam is a third of the average trip to the US, and leaving
 * it out would be the wrong answer for most budgets.
 */
export function findByBudget(money: number, conditions: TripConditions): BudgetResult {
  const fits: Option[] = [];
  const over: Option[] = [];
  const inside = ({ cost }: { cost: PartyCost }) => inMan(cost.total) <= money;
  for (const country of COUNTRIES) {
    const cost = partyCost(country, conditions);
    if (inside({ cost })) {
      fits.push({ country, cost, also: [] });
      continue;
    }
    const cities = citiesOfCountry(country.code)
      .map(city => ({ city, cost: partyCost(country, conditions, city) }))
      .sort((a, b) => a.cost.total - b.cost.total);
    const cheap = cities.filter(inside);
    if (cheap.length > 0) {
      const best = cheap.find(c => c.city.popular) ?? cheap[0];
      fits.push({ country, city: best.city, cost: best.cost, also: cheap.filter(c => c !== best).map(c => c.city) });
    } else if (cities[0] && cities[0].cost.total < cost.total) {
      over.push({ country, city: cities[0].city, cost: cities[0].cost, also: [] });
    } else {
      over.push({ country, cost, also: [] });
    }
  }
  const byPrice = (a: Option, b: Option) => a.cost.total - b.cost.total;
  return { fits: fits.sort(byPrice), over: over.sort(byPrice) };
}

/** The list arrives sorted by price, which also decides ties here. */
export function sortOptions(list: Option[], by: SortBy, month: number): Option[] {
  if (by === 'price') return list;
  const inSeason = getMonthGuide(month).inSeason;
  const rank = by === 'season'
    ? (o: Option) => (inSeason.includes(o.country.code) ? 0 : 1)
    : (o: Option) => REGIONS.findIndex(r => r === o.country.region);
  return [...list].sort((a, b) => rank(a) - rank(b));
}

/** 만원 left of the budget for a place; below zero when that much is missing. */
export const leftOver = (option: Option, money: number) => money - inMan(option.cost.total);

/** Typed 1500000 for "150만원"? The field counts in 만원, so that is 15 billion. */
export function meantWon(money: number): number | null {
  if (money < 100_000) return null;
  return Math.round(money / 10_000);
}
