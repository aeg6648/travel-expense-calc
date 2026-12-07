import { NextResponse } from 'next/server';

let cache: { rates: Record<string, number>; timestamp: number } | null = null;
const CACHE_TTL = 3600000; // 1 hour

export async function GET() {
  if (cache && Date.now() - cache.timestamp < CACHE_TTL) {
    return NextResponse.json({ rates: cache.rates, cached: true });
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/USD', {
      next: { revalidate: 3600 },
    });
    if (!res.ok) throw new Error('API error');
    const data = await res.json();

    cache = { rates: data.rates, timestamp: Date.now() };
    return NextResponse.json({ rates: data.rates, cached: false });
  } catch {
    // Fallback rates (open.er-api snapshot, 2026-12-07)
    const fallbackRates: Record<string, number> = {
      KRW: 1318, JPY: 160.7, THB: 34, VND: 26063,
      TWD: 33.03, SGD: 1.296, PHP: 64.1, IDR: 18407,
      HKD: 7.83, EUR: 0.924, TRY: 51, AUD: 1.519,
      GBP: 0.77, CAD: 1.423, CNY: 6.67, MYR: 4.19,
      INR: 93.2, CHF: 0.853, NZD: 1.86, AED: 3.6725,
      USD: 1,
    };
    return NextResponse.json({ rates: fallbackRates, cached: false, fallback: true });
  }
}
