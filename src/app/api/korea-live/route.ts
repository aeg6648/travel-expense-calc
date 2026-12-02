import { NextResponse } from 'next/server';
import { getKCity, getOrigin } from '@/lib/korea';
import { searchFlights, searchStays } from '@/lib/live/mrt';
import type { KoreaLiveResponse } from '@/lib/live/types';
import { cached } from '@/lib/live/cache';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|yeti/i;
const H = 3600 * 1000;
const iso = (d: Date) => d.toISOString().slice(0, 10);


async function rates(): Promise<Record<string, number> | null> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 3600 } });
    if (!r.ok) return null;
    return (await r.json()).rates ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  if (BOT.test(req.headers.get('user-agent') ?? '')) return NextResponse.json({ ok: false }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const origin = getOrigin(sp.get('origin'));
  const city = getKCity(sp.get('city'));
  if (!origin || !city) return NextResponse.json({ ok: false, error: 'bad params' }, { status: 400 });
  const nights = Math.min(14, Math.max(1, Number(sp.get('nights')) || 4));
  const adults = Math.min(6, Math.max(1, Number(sp.get('adults')) || 1));
  const now = new Date(Date.now() + 9 * H);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let depart = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('depart') ?? '') ? new Date(sp.get('depart') + 'T00:00:00Z') : new Date(today.getTime() + 21 * 86400000);
  if (depart.getTime() < today.getTime() + 2 * 86400000) depart = new Date(today.getTime() + 2 * 86400000);
  const departS = iso(depart);
  const retS = iso(new Date(depart.getTime() + nights * 86400000));

  const flightsFor = (dest: string) => cached(['kf', origin.airport, dest, departS, retS, adults].join(':'), 2 * H, 72 * 3600,
    () => searchFlights({ origin: origin.airport, dest, depart: departS, ret: retS, adults, max: 5 }));

  const [fR, sR, rates_] = await Promise.allSettled([
    (async () => {
      const first = await flightsFor(city.airport);
      if (first.v.items.length || city.airport === 'ICN') return { ...first, airport: city.airport };
      const viaIcn = await flightsFor('ICN');
      return { ...viaIcn, airport: 'ICN' };
    })(),
    cached(['ks', city.keyword, departS, retS, Math.min(adults, 4)].join(':'), 3 * H, 72 * 3600,
      () => searchStays({ keyword: city.keyword, checkIn: departS, checkOut: retS, adults: Math.min(adults, 4), domestic: true, size: 40 })),
    rates(),
  ]);

  const ats = [fR, sR].filter(x => x.status === 'fulfilled').map(x => (x as PromiseFulfilledResult<{ at: number }>).value.at);
  const body: KoreaLiveResponse = {
    ok: true,
    fetchedAt: new Date(ats.length ? Math.min(...ats) : Date.now()).toISOString(),
    depart: departS,
    ret: retS,
    flightAirport: fR.status === 'fulfilled' ? fR.value.airport : city.airport,
    flights: fR.status === 'fulfilled' ? fR.value.v.items : [],
    stays: sR.status === 'fulfilled' ? sR.value.v.slice(0, 6) : [],
    rates: rates_.status === 'fulfilled' ? rates_.value : null,
  };
  return NextResponse.json(body, {
    headers: { 'Cache-Control': body.flights.length || body.stays.length ? 'public, s-maxage=900, stale-while-revalidate=1800' : 'no-store' },
  });
}
