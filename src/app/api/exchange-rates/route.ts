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
    // Fallback rates (open.er-api snapshot, 2026-11-30)
    const fallbackRates: Record<string, number> = {
      KRW: 1334, JPY: 159.5, THB: 33.9, VND: 25829,
      TWD: 32.96, SGD: 1.291, PHP: 63.8, IDR: 18342,
      HKD: 7.83, EUR: 0.914, TRY: 50.8, AUD: 1.505,
      GBP: 0.763, CAD: 1.425, CNY: 6.66, MYR: 4.12,
      INR: 93.2, CHF: 0.837, NZD: 1.83, AED: 3.6725,
      USD: 1,
    };
    return NextResponse.json({ rates: fallbackRates, cached: false, fallback: true });
  }
}
