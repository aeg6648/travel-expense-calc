import { NextResponse } from 'next/server';
import { isDay, koreaToday } from '@/lib/days';
import { getCity } from '@/lib/destinations';
import { whole } from '@/lib/live/params';
import { tripCheck, type CheckLine } from '@/lib/trip-check';

// What the days of a trip mean in one city: usual weather, festivals, local
// holidays, blossom, rainy season.
//   /api/trip-check?city=kyoto&depart=2027-04-01&nights=3
// Everything is in the build, so an answer costs nothing and can be stored for a day.

export interface TripCheckResponse {
  ok: boolean;
  lines: CheckLine[];
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const city = getCity(sp.get('city'));
  const depart = sp.get('depart');
  if (!city || !isDay(depart) || depart < koreaToday()) {
    return NextResponse.json<TripCheckResponse>({ ok: false, lines: [] }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const lines = tripCheck(city.slug, depart, whole(sp.get('nights'), 1, 30, 3));
  return NextResponse.json<TripCheckResponse>({ ok: true, lines }, { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800' } });
}
