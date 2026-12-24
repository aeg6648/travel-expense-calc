// Exchange rates, quoted as units per US dollar (open.er-api.com, updated once
// a day). The rest of the site divides by these numbers, so nothing that is
// not a usable rate may leave this file.

import { fetchJson, record } from './http';
import { keep, recall } from './store';

export interface Rates {
  rates: Record<string, number>;
  /** Day the source published them, YYYY-MM-DD. */
  date: string;
  /** live = asked within the hour, stored = the source is down and this is the last good answer, builtin = nothing better. */
  from: 'live' | 'stored' | 'builtin';
}

// open.er-api.com snapshot, used when the source has never answered and for
// single currencies it leaves out.
const BUILTIN: Rates = {
  date: '2026-12-07',
  from: 'builtin',
  rates: {
    USD: 1, KRW: 1318, JPY: 160.7, THB: 34, VND: 26063, TWD: 33.03, SGD: 1.296, PHP: 64.1, IDR: 18407,
    HKD: 7.83, EUR: 0.924, TRY: 51, AUD: 1.519, GBP: 0.77, CAD: 1.423, CNY: 6.67, MYR: 4.19,
    INR: 93.2, CHF: 0.853, NZD: 1.86, AED: 3.6725,
  },
};

const FRESH_MS = 3600_000;
const RETRY_MS = 60_000;
const KEEP_DAYS = 30;

/**
 * The rates of an answer, or null when it cannot be trusted: an error message
 * with status 200, another base currency, or no believable won rate (every
 * price on the site goes through the won).
 */
export function usableRates(answer: unknown): { rates: Record<string, number>; date: string } | null {
  const a = record(answer);
  const src = record(a?.rates);
  if (!a || !src || (a.result !== undefined && a.result !== 'success')) return null;
  const rates: Record<string, number> = {};
  for (const [code, v] of Object.entries(src)) {
    if (/^[A-Z]{3}$/.test(code) && typeof v === 'number' && Number.isFinite(v) && v > 0) rates[code] = v;
  }
  if (src.USD !== undefined && rates.USD !== 1) return null;
  if (!(rates.KRW >= 500 && rates.KRW <= 5000)) return null;
  const at = Number(a.time_last_update_unix) * 1000;
  const day = at > Date.parse('2026-01-01') && at < Date.now() + 86400_000 ? at : Date.now();
  return { rates: { ...BUILTIN.rates, ...rates }, date: new Date(day).toISOString().slice(0, 10) };
}

interface Stored { rates: Record<string, number>; date: string; at: number }

let current: Stored | undefined;
let retryAt = 0;
let pending: Promise<void> | null = null;

async function refresh() {
  try {
    const good = await fetchJson('rates', 'https://open.er-api.com/v6/latest/USD', usableRates, { timeoutMs: 4000 });
    current = { ...good, at: Date.now() };
    await keep('rates', current, KEEP_DAYS * 86400);
  } catch (e) {
    retryAt = Date.now() + RETRY_MS;
    console.warn('[rates]', (e as Error).message);
  }
}

export async function usdRates(): Promise<Rates> {
  current ??= await recall<Stored>('rates');
  const fresh = () => current !== undefined && Date.now() - current.at < FRESH_MS;
  if (!fresh() && Date.now() >= retryAt) {
    pending ??= refresh().finally(() => { pending = null; });
    await pending;
  }
  if (!current) return BUILTIN;
  return { rates: current.rates, date: current.date, from: fresh() ? 'live' : 'stored' };
}
