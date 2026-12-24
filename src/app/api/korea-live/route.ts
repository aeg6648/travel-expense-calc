import { NextResponse } from 'next/server';
import { getKCity, getOrigin } from '@/lib/korea';
import { addDays, koreaToday } from '@/lib/days';
import { cacheHeaders, flightsFor, settle, skipped, staysFor } from '@/lib/live/deals';
import { departure, isRobot, whole } from '@/lib/live/params';
import type { KoreaLiveResponse, LiveErrorResponse } from '@/lib/live/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const refuse = (error: LiveErrorResponse['error'], status: number) =>
  NextResponse.json<LiveErrorResponse>({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });

async function rates(): Promise<Record<string, number> | null> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) });
    if (!r.ok) return null;
    return (await r.json()).rates ?? null;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  if (isRobot(req)) return refuse('robot', 403);
  const sp = new URL(req.url).searchParams;
  const origin = getOrigin(sp.get('origin'));
  const city = getKCity(sp.get('city'));
  if (!origin) return refuse('unknown_origin', 400);
  if (!city) return refuse('unknown_city', 400);
  const when = departure(sp.get('depart'), koreaToday());
  if (!when) return refuse('bad_date', 400);

  const nights = whole(sp.get('nights'), 1, 14, 4);
  const adults = whole(sp.get('adults'), 1, 6, 1);
  const depart = when.date;
  const ret = addDays(depart, nights);
  const trip = { depart, ret, adults };

  let flightAirport = city.airport;
  const flights = async () => {
    const noneFound = (v: { items: unknown[] }) => v.items.length === 0;
    const direct = await settle(flightsFor({ ...trip, origin: origin.airport, dest: city.airport }), noneFound);
    // No flights to a smaller airport: show the ones to Seoul. Not when the lookup merely failed.
    if (direct.block.state !== 'none' || city.airport === 'ICN') return direct;
    const viaSeoul = await settle(flightsFor({ ...trip, origin: origin.airport, dest: 'ICN' }), noneFound);
    if (viaSeoul.block.state === 'ok') flightAirport = 'ICN';
    return viaSeoul;
  };
  const early = { v: null, block: skipped('early') };
  const [f, s, r] = await Promise.all([
    when.early ? early : flights(),
    when.early ? early : settle(staysFor({ ...trip, keyword: city.keyword, domestic: true }), v => v.length === 0),
    rates(),
  ]);

  const times = [f.block.at, s.block.at].filter((x): x is string => x !== null).sort();
  const body: KoreaLiveResponse = {
    // Not one of the two could be asked: the page says so and goes on with estimates.
    ok: [f, s].some(x => x.block.state !== 'busy' && x.block.state !== 'down'),
    fetchedAt: times[0] ?? new Date().toISOString(),
    depart,
    ret,
    flightAirport,
    flights: f.v?.items.slice(0, 5) ?? [],
    stays: s.v?.slice(0, 6) ?? [],
    blocks: { flights: f.block, stays: s.block },
    rates: r,
  };
  return NextResponse.json(body, { headers: cacheHeaders([f.block, s.block]) });
}
