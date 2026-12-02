import { NextResponse } from 'next/server';
import { getCity } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { estimateTrip } from '@/lib/estimate';
import {
  searchFlights, fareCalendar, searchStays, searchTours, getWeather, hasPartnerKey,
} from '@/lib/live/mrt';
import { mrtFlightSearchUrl, mrtStaySearchUrl, mrtTourSearchUrl, klookSearchUrl, agodaSearchUrl } from '@/lib/affiliate';
import type { TravelStyle } from '@/types/travel';
import type { LiveDealsResponse } from '@/lib/live/types';
import { cached } from '@/lib/live/cache';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const memo = new Map<string, { at: number; data: LiveDealsResponse }>();
const TTL = 15 * 60 * 1000;

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function kstToday(): Date {
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

const BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|kakaotalk-scrap|yeti/i;
const H = 3600 * 1000;

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  if (BOT.test(req.headers.get('user-agent') ?? '')) {
    return NextResponse.json({ ok: false, error: 'bots are not served live prices' }, { status: 403 });
  }
  const city = getCity(sp.get('city'));
  if (!city) return NextResponse.json({ ok: false, error: 'unknown city' }, { status: 400 });
  const country = getCountryByCode(city.countryCode);
  if (!country) return NextResponse.json({ ok: false, error: 'unknown country' }, { status: 400 });

  const nights = Math.min(14, Math.max(1, Number(sp.get('nights')) || country.defaultDuration));
  const adults = Math.min(6, Math.max(1, Number(sp.get('adults')) || 1));
  const styleRaw = sp.get('style');
  const style: TravelStyle = styleRaw === 'budget' || styleRaw === 'luxury' ? styleRaw : 'standard';
  const budget = Number(sp.get('budget')) > 0 ? Math.round(Number(sp.get('budget'))) : null;

  const today = kstToday();
  const minDepart = new Date(today.getTime() + 2 * 86400000);
  let depart = sp.get('depart') && /^\d{4}-\d{2}-\d{2}$/.test(sp.get('depart')!) ? new Date(sp.get('depart') + 'T00:00:00Z') : new Date(today.getTime() + 21 * 86400000);
  if (depart < minDepart) depart = minDepart;
  const ret = new Date(depart.getTime() + nights * 86400000);
  const departS = iso(depart);
  const retS = iso(ret);

  const key = [city.slug, departS, nights, adults, style, budget ?? 0].join('|');
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < TTL) {
    return NextResponse.json(hit.data, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800', 'X-Cache': 'memo' } });
  }

  const est = estimateTrip({ country, city, nights, adults, style, departDate: departS });
  const local = {
    food: est.food,
    localTransport: est.localTransport,
    activities: est.activities,
    shopping: est.shopping,
    total: est.food + est.localTransport + est.activities + est.shopping,
  };
  const rooms = Math.ceil(adults / 2);
  // Nightly cap that keeps the trip inside the budget (using the estimated
  // flight until the live fare arrives). Only steers results, never hides all.
  const nightlyCap = budget
    ? Math.max(40000, Math.round((budget - est.flight - local.total) / nights / rooms))
    : undefined;

  const fKey = ['f', city.iata, departS, retS, adults].join(':');
  const sKey = ['s', city.keyword, departS, retS, Math.min(adults, 4), nightlyCap ?? 0].join(':');
  const [flightsR, calR, staysR, toursR, weatherR] = await Promise.allSettled([
    cached(fKey, 2 * H, 72 * 3600, () => searchFlights({ dest: city.iata, depart: departS, ret: retS, adults, max: 6 })),
    cached(['c', city.iata, nights + 1, iso(today).slice(0, 7)].join(':'), 24 * H, 7 * 86400,
      () => fareCalendar({ dest: city.iata, from: iso(new Date(today.getTime() + 7 * 86400000)), period: nights + 1, max: 5 })),
    cached(sKey, 3 * H, 72 * 3600, async () => {
      const first = await searchStays({ keyword: city.keyword, checkIn: departS, checkOut: retS, adults: Math.min(adults, 4), maxNightly: nightlyCap });
      if (first.length >= 3 || !nightlyCap) return first;
      return searchStays({ keyword: city.keyword, checkIn: departS, checkOut: retS, adults: Math.min(adults, 4) });
    }),
    cached(['t', city.keyword].join(':'), 24 * H, 7 * 86400, () => searchTours(city.keyword, 6)),
    getWeather(city.lat, city.lon),
  ]);

  const flights = flightsR.status === 'fulfilled' ? flightsR.value.v.items : [];
  const stays = staysR.status === 'fulfilled' ? staysR.value.v.slice(0, 8) : [];
  const ats = [flightsR, staysR].filter(x => x.status === 'fulfilled').map(x => (x as PromiseFulfilledResult<{ at: number }>).value.at);
  const fetchedAt = new Date(ats.length ? Math.min(...ats) : Date.now()).toISOString();
  const cheapestFlight = flights[0]?.total ?? null;
  const cheapestStay = stays[0] ? stays[0].nightlyWithTax * nights * rooms : null;
  const total = cheapestFlight !== null && cheapestStay !== null ? cheapestFlight + cheapestStay + local.total : null;

  const data: LiveDealsResponse = {
    ok: true,
    fetchedAt,
    city: { slug: city.slug, nameKR: city.nameKR, iata: city.iata, countryCode: country.code, countryKR: country.nameKR },
    depart: departS,
    ret: retS,
    nights,
    adults,
    style,
    budget,
    flights,
    flightCandidates: flightsR.status === 'fulfilled' ? flightsR.value.v.candidates : 0,
    flightError: flightsR.status === 'rejected' ? String((flightsR.reason as Error)?.message ?? flightsR.reason) : undefined,
    calendar: calR.status === 'fulfilled' ? calR.value.v : [],
    stays,
    stayError: staysR.status === 'rejected' ? String((staysR.reason as Error)?.message ?? staysR.reason) : undefined,
    tours: toursR.status === 'fulfilled' ? toursR.value.v : [],
    weather: weatherR.status === 'fulfilled' ? weatherR.value : null,
    local,
    fit: {
      flight: cheapestFlight,
      stay: cheapestStay,
      total,
      remaining: budget !== null && total !== null ? budget - total : null,
    },
    links: {
      flights: mrtFlightSearchUrl({ dest: city.iata, depart: departS, ret: retS, adults }),
      stays: mrtStaySearchUrl(city.keyword, departS, retS, Math.min(adults, 4)),
      tours: mrtTourSearchUrl(city.keyword),
      klook: klookSearchUrl(city.nameKR),
      agoda: agodaSearchUrl(city.nameEn, departS, retS, adults),
    },
    partner: hasPartnerKey(),
  };

  if (flights.length || stays.length) {
    memo.set(key, { at: Date.now(), data });
    if (memo.size > 300) memo.delete(memo.keys().next().value as string);
  }

  return NextResponse.json(data, {
    headers: { 'Cache-Control': flights.length || stays.length ? 'public, s-maxage=900, stale-while-revalidate=1800' : 'no-store' },
  });
}
