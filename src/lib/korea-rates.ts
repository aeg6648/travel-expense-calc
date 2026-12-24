// Exchange rates for the Korea pages, read on the server and kept for a day.

import { FALLBACK_RATES, FALLBACK_RATES_DATE, pickRates } from '@/lib/korea';

export interface KoreaRates {
  rates: Record<string, number>;
  /** Day the rates are from, YYYY-MM-DD. */
  date: string;
}

export async function koreaRates(): Promise<KoreaRates> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 86400 }, signal: AbortSignal.timeout(8000) });
    const j = r.ok ? await r.json() : null;
    // Half an answer is worse than the snapshot: every currency has to be there.
    if (j && Object.keys(FALLBACK_RATES).every(c => j.rates?.[c] > 0)) {
      const at = j.time_last_update_unix ? new Date(j.time_last_update_unix * 1000) : new Date();
      return { rates: pickRates(j.rates), date: at.toISOString().slice(0, 10) };
    }
  } catch { /* use the snapshot */ }
  return { rates: FALLBACK_RATES, date: FALLBACK_RATES_DATE };
}
