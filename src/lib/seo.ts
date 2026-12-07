// Programmatic SEO: slug grammar + page data for
//   /cost/[slug]    — "{도시} 여행 경비" (city overview), "{도시} {N}박 {N+1}일 여행 경비"
//                     and "{도시} 2인 여행 예산"
//   /budget/[slug]  — "{N}만원으로 갈 수 있는 해외여행" (+ 기간별)
//   /season/[month] — "{M}월 해외여행 추천"

import { CITIES, getCity, type City } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { estimateTrip, type TripEstimate } from '@/lib/estimate';
import type { Country, TravelStyle } from '@/types/travel';

export const SITE = 'https://www.tripbudget.my';
export const NIGHT_VARIANTS = [2, 3, 4, 5, 6];
export const BUDGET_AMOUNTS = [30, 50, 70, 100, 150, 200, 250, 300, 400, 500]; // 만원
export const BUDGET_NIGHTS = [3, 4, 5, 7];
export const STYLES: TravelStyle[] = ['budget', 'standard', 'luxury'];
export const STYLE_KR: Record<TravelStyle, string> = { budget: '알뜰', standard: '표준', luxury: '프리미엄' };

// ── /cost ──

// The bare city slug (/cost/osaka) is the overview page. It exists so that
// searches without a trip length ("오사카 여행 경비") have one page to land on
// instead of five near-identical length pages competing with each other.
export type CostSlug =
  | { kind: 'city'; city: City }
  | { kind: 'nights'; city: City; nights: number }
  | { kind: 'couple'; city: City };

export function costSlug(city: string, nights?: number, couple = false): string {
  if (couple) return `${city}-2people`;
  return `${city}-${nights}n${(nights ?? 0) + 1}d`;
}

export function parseCostSlug(slug: string): CostSlug | null {
  if (/^[a-z]+$/.test(slug)) {
    const city = getCity(slug);
    return city ? { kind: 'city', city } : null;
  }
  const couple = slug.match(/^([a-z]+)-2people$/);
  if (couple) {
    const city = getCity(couple[1]);
    return city ? { kind: 'couple', city } : null;
  }
  const m = slug.match(/^([a-z]+)-(\d+)n(\d+)d$/);
  if (!m) return null;
  const city = getCity(m[1]);
  const n = Number(m[2]);
  if (!city || Number(m[3]) !== n + 1 || !NIGHT_VARIANTS.includes(n)) return null;
  return { kind: 'nights', city, nights: n };
}

export function allCostSlugs(): string[] {
  const out: string[] = [];
  for (const c of CITIES) {
    out.push(c.slug);
    for (const n of NIGHT_VARIANTS) out.push(costSlug(c.slug, n));
    out.push(costSlug(c.slug, undefined, true));
  }
  return out;
}

export function countryFor(city: City): Country {
  return getCountryByCode(city.countryCode)!;
}

export function estimatesFor(city: City, nights: number, adults: number, month?: number): Record<TravelStyle, TripEstimate> {
  const country = countryFor(city);
  return {
    budget: estimateTrip({ country, city, nights, adults, style: 'budget', month }),
    standard: estimateTrip({ country, city, nights, adults, style: 'standard', month }),
    luxury: estimateTrip({ country, city, nights, adults, style: 'luxury', month }),
  };
}

// ── /budget ──

export interface BudgetSlug { amount: number; nights: number | null }

export function budgetSlug(amount: number, nights?: number | null): string {
  return nights ? `${amount}-${nights}n${nights + 1}d` : String(amount);
}

export function parseBudgetSlug(slug: string): BudgetSlug | null {
  const m = slug.match(/^(\d+)(?:-(\d+)n(\d+)d)?$/);
  if (!m) return null;
  const amount = Number(m[1]);
  if (!BUDGET_AMOUNTS.includes(amount)) return null;
  if (!m[2]) return { amount, nights: null };
  const n = Number(m[2]);
  if (Number(m[3]) !== n + 1 || !BUDGET_NIGHTS.includes(n)) return null;
  return { amount, nights: n };
}

export function allBudgetSlugs(): string[] {
  const out: string[] = [];
  for (const a of BUDGET_AMOUNTS) {
    out.push(budgetSlug(a));
    for (const n of BUDGET_NIGHTS) out.push(budgetSlug(a, n));
  }
  return out;
}

export interface BudgetMatch { city: City; country: Country; style: TravelStyle; est: TripEstimate }

/** Cities affordable for one person with `amount`만원 for `nights`. Best style that still fits. */
export function affordable(amountManwon: number, nights: number, month?: number): BudgetMatch[] {
  const budget = amountManwon * 10000;
  const out: BudgetMatch[] = [];
  for (const city of CITIES) {
    const country = countryFor(city);
    let pick: BudgetMatch | null = null;
    for (const style of STYLES) {
      const est = estimateTrip({ country, city, nights, adults: 1, style, month });
      if (est.total <= budget) pick = { city, country, style, est };
    }
    if (pick) out.push(pick);
  }
  return out.sort((a, b) => a.est.total - b.est.total);
}

export const MONTH_KR = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

export function nightsLabel(n: number) {
  return `${n}박 ${n + 1}일`;
}
