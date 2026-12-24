import { NextResponse } from 'next/server';
import { getCity } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { estimateTrip } from '@/lib/estimate';
import { CLIMATE_SOURCE, climateOf, monthWeather, weatherText } from '@/lib/climate';
import { addDays, koreaToday } from '@/lib/days';
import { hasPartnerKey, type LiveStay } from '@/lib/live/mrt';
import { cacheHeaders, flightsFor, peekCalendar, settle, skipped, staysFor, toursFor } from '@/lib/live/deals';
import { departure, isRobot, whole, won } from '@/lib/live/params';
import { baseFor, defaultPlan, nightlyFor, planPath, stayTier } from '@/lib/plan';
import { fareStats, isLowCost } from '@/lib/fare-calendar';
import { agodaSearchUrl, klookSearchUrl, mrtFlightSearchUrl, mrtStaySearchUrl, mrtTourSearchUrl } from '@/lib/affiliate';
import type { TravelStyle } from '@/types/travel';
import type { LiveDealsResponse, LiveErrorResponse } from '@/lib/live/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const refuse = (error: LiveErrorResponse['error'], status: number) =>
  NextResponse.json<LiveErrorResponse>({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } });

function weatherOf(slug: string, depart: string): LiveDealsResponse['weather'] {
  const climate = climateOf(slug);
  const month = monthWeather(slug, Number(depart.slice(5, 7)) - 1);
  if (!climate || !month) return null;
  const source = CLIMATE_SOURCE[climate.src];
  return { month: month.month, text: weatherText(month), source: `${source.name}${climate.years && ` ${climate.years}`}`, sourceUrl: source.url };
}

/** The hotel a plan should start from: the cheapest that guests rate well. */
const pickStay = (stays: LiveStay[]) => stays.find(s => s.rating === null || s.rating >= 4.2) ?? stays[0];

export async function GET(req: Request) {
  if (isRobot(req)) return refuse('robot', 403);
  const sp = new URL(req.url).searchParams;
  const city = getCity(sp.get('city'));
  const country = city && getCountryByCode(city.countryCode);
  if (!city || !country) return refuse('unknown_city', 400);
  const today = koreaToday();
  const when = departure(sp.get('depart'), today);
  if (!when) return refuse('bad_date', 400);

  const nights = whole(sp.get('nights'), 1, 14, country.defaultDuration);
  const adults = whole(sp.get('adults'), 1, 6, 1);
  const rooms = Math.ceil(adults / 2);
  const styleRaw = sp.get('style');
  const style: TravelStyle = styleRaw === 'budget' || styleRaw === 'luxury' ? styleRaw : 'standard';
  const budget = won(sp.get('budget'));
  const depart = when.date;
  const ret = addDays(depart, nights);

  const est = estimateTrip({ country, city, nights, adults, style, departDate: depart });
  const local = {
    food: est.food,
    localTransport: est.localTransport,
    activities: est.activities,
    shopping: est.shopping,
    total: est.food + est.localTransport + est.activities + est.shopping,
  };
  // What is left for a room and night after the flight and daily costs. It only
  // steers which hotels are looked up, nothing is hidden because of it.
  const cap = budget ? Math.max(20_000, Math.round((budget - est.flight - local.total) / nights / rooms)) : undefined;

  const trip = { depart, ret, adults };
  const [f, s, t, calendar] = await Promise.all([
    when.early ? { v: null, block: skipped('early') } : settle(flightsFor({ ...trip, dest: city.iata }), v => v.items.length === 0),
    when.early ? { v: null, block: skipped('early') } : settle(staysFor({ ...trip, keyword: city.keyword, cap }), v => v.length === 0),
    settle(toursFor(city.keyword), v => v.length === 0),
    peekCalendar(city.iata, nights),
  ]);

  const flights = f.v?.items ?? [];
  const stays = s.v ?? [];
  const cheapestFlight = flights[0]?.total ?? null;
  const cheapestStay = stays[0] ? stays[0].nightlyWithTax * nights * rooms : null;
  const total = cheapestFlight !== null && cheapestStay !== null ? cheapestFlight + cheapestStay + local.total : null;
  const times = [f.block.at, s.block.at].filter((x): x is string => x !== null).sort();
  const full = f.v?.full ?? null;

  const plan = defaultPlan(city.slug, { nights, adults, budget: budget ?? 0, depart, style });
  const stay = pickStay(stays);
  if (plan && flights[0]) {
    plan.flightClass = 'lcc';
    plan.flightBase = baseFor(flights[0].perPerson, 'lcc');
  }
  if (plan && stay) {
    plan.hotelNightly = nightlyFor(stay.nightlyWithTax, adults);
    plan.hotelTier = stayTier(stay.description) ?? plan.hotelTier;
  }

  const blocks = { flights: f.block, stays: s.block, tours: t.block };
  const data: LiveDealsResponse = {
    ok: true,
    fetchedAt: times[0] ?? new Date().toISOString(),
    city: { slug: city.slug, nameKR: city.nameKR, iata: city.iata, countryCode: country.code, countryKR: country.nameKR },
    depart, ret, moved: when.moved, nights, adults, rooms, style, budget,
    flights,
    flightCandidates: f.v?.candidates ?? 0,
    fullService: full && flights[0] && isLowCost(flights[0].airlineCode) ? full : null,
    stays: stays.slice(0, 8),
    stayTiers: [0, 1, 2, 3].map(tier => stays.find(x => stayTier(x.description) === tier)?.nightlyWithTax ?? null),
    tours: t.v ?? [],
    blocks,
    cheapestDay: (calendar && fareStats(calendar.v)?.cheapest) ?? null,
    weather: weatherOf(city.slug, depart),
    local,
    fit: {
      flight: cheapestFlight,
      stay: cheapestStay,
      total,
      remaining: budget !== null && total !== null ? budget - total : null,
    },
    links: {
      flights: mrtFlightSearchUrl({ dest: city.iata, depart, ret, adults }),
      stays: mrtStaySearchUrl(city.keyword, depart, ret, Math.min(adults, 2)),
      tours: mrtTourSearchUrl(city.keyword),
      klook: klookSearchUrl(city.nameKR),
      agoda: agodaSearchUrl(city.nameEn, depart, ret, adults),
    },
    simHref: plan && (flights[0] || stay) ? planPath(plan) : null,
    partner: hasPartnerKey(),
  };
  // Tabs opened before 24 December 2026 read `calendar` and show nothing but an
  // error page without it. Can go in February 2027.
  return NextResponse.json({ ...data, calendar: [] }, { headers: cacheHeaders([f.block, s.block, t.block]) });
}
