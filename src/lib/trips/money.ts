// Amounts of money inside a trip: which currencies can be picked, how an amount
// is written, and adding up costs in different currencies.

import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';

/** Units per US dollar, used until today's rates have loaded. */
const STARTING_RATES: Record<string, number> = {
  USD: 1, KRW: 1450, JPY: 151, EUR: 0.92, GBP: 0.79, CNY: 7.25,
  HKD: 7.83, TWD: 32, SGD: 1.35, THB: 35, VND: 25400, PHP: 57,
  IDR: 16000, MYR: 4.7, INR: 84, AUD: 1.55, NZD: 1.63, CAD: 1.36,
  CHF: 0.9, TRY: 34, AED: 3.67, SAR: 3.75, EGP: 48, MAD: 10,
  MXN: 17, BRL: 5, CZK: 23, PLN: 3.9, SEK: 10.5, NOK: 10.7,
  DKK: 6.9, MNT: 3500, NPR: 133,
};

const NAMES: Record<string, string> = {
  KRW: '원', JPY: '엔', USD: '미국 달러', EUR: '유로', GBP: '파운드', CNY: '위안',
  HKD: '홍콩 달러', TWD: '대만 달러', SGD: '싱가포르 달러', THB: '바트', VND: '동',
  PHP: '필리핀 페소', IDR: '루피아', MYR: '링깃', INR: '인도 루피', AUD: '호주 달러',
  NZD: '뉴질랜드 달러', CAD: '캐나다 달러', CHF: '스위스 프랑', TRY: '리라',
  AED: '디르함', EGP: '이집트 파운드', MAD: '모로코 디르함', MXN: '멕시코 페소',
  CZK: '코루나', MNT: '투그릭', NPR: '네팔 루피',
};

const SIGNS: Record<string, string> = {
  JPY: '¥', USD: '$', EUR: '€', GBP: '£', CNY: 'CN¥', HKD: 'HK$', TWD: 'NT$',
  SGD: 'S$', THB: '฿', VND: '₫', PHP: '₱', IDR: 'Rp ', MYR: 'RM ', INR: '₹',
  AUD: 'A$', NZD: 'NZ$', CAD: 'C$', TRY: '₺', KRW: '₩',
};

const COMMON = ['KRW', 'JPY', 'USD', 'EUR'];

/** Every currency of every destination, plus any the trip already uses. */
export function currencyChoices(used: (string | undefined)[] = []): string[] {
  const all = new Set([...COMMON, ...COUNTRIES.map(c => c.currency)]);
  for (const cur of used) if (cur) all.add(cur);
  return [...all];
}

export const currencyOption = (cur: string) => (NAMES[cur] ? `${cur} ${NAMES[cur]}` : cur);

export const currencyOf = (countryCode: string) => getCountryByCode(countryCode)?.currency ?? 'KRW';

/** Won amounts are typed in 만원, every other currency in whole units. */
export const inputScale = (cur: string) => (cur === 'KRW' ? 10_000 : 1);

/** Text typed into an amount field, as an amount. Never negative. */
export function parseAmount(text: string, cur: string): number {
  const n = Number(text.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(n)) return 0;
  // 1.1만원 is 11000.000000000002 in floating point.
  return Math.min(1e12, Math.round(n * inputScale(cur) * 100) / 100);
}

export function amountText(amount: number, cur: string): string {
  return amount > 0 ? String(Math.round((amount / inputScale(cur)) * 1e6) / 1e6) : '';
}

/** "12.5만원", "¥1,200", "$12.5" */
export function money(amount: number, cur: string): string {
  if (cur === 'KRW') {
    if (Math.abs(amount) < 10_000) return `${Math.round(amount).toLocaleString('ko-KR')}원`;
    const man = amount / 10_000;
    const digits = Math.abs(man) >= 100 || Math.abs(man - Math.round(man)) < 0.05 ? 0 : 1;
    return `${man.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}만원`;
  }
  // Cents matter for a coffee, not for a hotel.
  const digits = Math.abs(amount) < 1_000 && !Number.isInteger(amount) ? 2 : 0;
  const n = amount.toLocaleString('ko-KR', { maximumFractionDigits: digits });
  return SIGNS[cur] ? `${SIGNS[cur]}${n}` : `${n} ${cur}`;
}

export type Rates = Record<string, number> | undefined;

/** Null when there is no rate for one of the two currencies. */
export function convert(amount: number, from: string, to: string, rates: Rates): number | null {
  if (from === to || amount === 0) return amount;
  const a = rates?.[from] ?? STARTING_RATES[from];
  const b = rates?.[to] ?? STARTING_RATES[to];
  if (!(a > 0) || !(b > 0)) return null;
  return (amount / a) * b;
}

export interface Sum {
  total: number;
  /** Currencies that could not be converted; their costs are not in the total. */
  missing: string[];
}

export function sumIn(items: { cost: number; currency: string }[], to: string, rates: Rates): Sum {
  let total = 0;
  const missing = new Set<string>();
  for (const { cost, currency } of items) {
    const value = convert(cost || 0, currency, to, rates);
    if (value === null) missing.add(currency);
    else total += value;
  }
  return { total: Math.round(total * 100) / 100, missing: [...missing] };
}

// ── Quick amounts under the input ──

const BUDGET_CHIPS: Record<string, number[]> = {
  KRW: [50, 100, 150, 200, 300, 500],
  JPY: [30000, 50000, 100000, 200000, 300000, 500000],
  USD: [300, 500, 1000, 1500, 2000, 3000],
  VND: [5e6, 1e7, 2e7, 3e7, 5e7],
  IDR: [5e6, 1e7, 2e7, 3e7, 5e7],
  TWD: [5000, 10000, 20000, 30000, 50000],
  THB: [10000, 20000, 30000, 50000, 80000],
  CNY: [2000, 5000, 8000, 10000, 20000],
  HKD: [2000, 5000, 8000, 10000, 20000],
};
const COST_CHIPS: Record<string, number[]> = {
  KRW: [1, 3, 5, 10, 20, 50],
  JPY: [500, 1000, 3000, 5000, 10000, 30000],
  VND: [50000, 100000, 200000, 500000, 1000000],
  IDR: [50000, 100000, 200000, 500000, 1000000],
  THB: [50, 100, 200, 500, 1000, 2000],
  TWD: [100, 200, 500, 1000, 3000],
};

// Currencies without a list of their own get amounts of about the same worth.
function likeDollars(cur: string, dollars: number[]): number[] {
  const rate = STARTING_RATES[cur] ?? 1;
  const nice = (n: number) => {
    const p = 10 ** Math.floor(Math.log10(n));
    return Math.round((n / p) * 2) / 2 * p;
  };
  return [...new Set(dollars.map(d => nice(d * rate)))];
}

export const budgetChips = (cur: string) => BUDGET_CHIPS[cur] ?? likeDollars(cur, [300, 500, 1000, 1500, 2000, 3000]);
export const costChips = (cur: string) => COST_CHIPS[cur] ?? likeDollars(cur, [5, 10, 20, 50, 100]);

export function chipLabel(amount: number, cur: string): string {
  if (cur === 'KRW') return `${amount}만원`;
  if (amount >= 10_000) return `${(amount / 10_000).toLocaleString('ko-KR')}만${NAMES[cur] && !NAMES[cur].includes(' ') ? NAMES[cur] : ` ${cur}`}`;
  return money(amount, cur);
}
