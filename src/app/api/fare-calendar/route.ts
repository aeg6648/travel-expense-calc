import { NextResponse } from 'next/server';
import { getCity } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { addDays } from '@/lib/days';
import { packFares, type FareDay } from '@/lib/fare-calendar';
import { holidayName } from '@/lib/holidays';
import { cacheHeaders, calendarFor, peekCalendar, settle, skipped } from '@/lib/live/deals';
import { isRobot, whole } from '@/lib/live/params';
import type { FareCalendarResponse, LiveErrorResponse } from '@/lib/live/types';

// The lowest round-trip fare of every departure day.
//   /api/fare-calendar?city=osaka&nights=3          the next 180 days
//   /api/fare-calendar?city=osaka&nights=3&part=2   the 180 days after that
// One upstream call per city, trip length and part every twelve hours.

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Holidays between the first and the last fare and a month around them. */
function marksFor(days: FareDay[]): Record<string, string> {
  const marks: Record<string, string> = {};
  if (!days.length) return marks;
  for (let d = addDays(days[0].date, -31); d <= addDays(days[days.length - 1].date, 31); d = addDays(d, 1)) {
    const name = holidayName(d);
    if (name) marks[d] = name;
  }
  return marks;
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const city = getCity(sp.get('city'));
  const country = city && getCountryByCode(city.countryCode);
  if (!city || !country) {
    return NextResponse.json<LiveErrorResponse>({ ok: false, error: 'unknown_city' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
  }
  const nights = whole(sp.get('nights'), 1, 14, country.defaultDuration);
  const part = sp.get('part') === '2' ? 2 : 1;

  const isEmpty = (v: FareDay[]) => v.length === 0;
  let got;
  if (isRobot(req)) {
    const hit = await peekCalendar(city.iata, nights, part);
    got = hit ? await settle(Promise.resolve(hit), isEmpty) : { v: null, block: skipped('down') };
  } else {
    got = await settle(calendarFor(city.iata, nights, part), isEmpty);
  }

  const days = got.v ?? [];
  const body: FareCalendarResponse = {
    ok: true,
    city: { slug: city.slug, nameKR: city.nameKR, iata: city.iata },
    nights,
    part,
    fares: packFares(days),
    marks: marksFor(days),
    ...got.block,
  };
  return NextResponse.json(body, { headers: cacheHeaders([got.block], 3600) });
}
