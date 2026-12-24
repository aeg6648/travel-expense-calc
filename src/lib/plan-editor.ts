// The state behind the simulator: the plan, where its flight price comes from,
// and what "되돌리기" goes back to. Pure functions; the screens are in
// components/PlanWorkspace.tsx and BudgetSimulator.tsx.

import { dayLabel, timeLabel } from '@/lib/days';
import { isLowCost, type FareDay } from '@/lib/fare-calendar';
import type { LiveDealsResponse, LiveFlight, LiveStay } from '@/lib/live/types';
import {
  baseFor, defaultPlan, encodePlan, fareOf, hasUsualRoom, nearestTier, nightlyFor, stayTier, styleOf, tiersOf, withStyle, withUsualRoom,
  type ClassFares, type PlanState,
} from '@/lib/plan';
import { classFares } from '@/lib/plan-hints';
import type { TravelStyle } from '@/types/travel';

export interface Draft {
  plan: PlanState;
  /**
   *   auto  the flight price follows the date and the class: it comes from the
   *         fare calendar where that has the day, from our estimate otherwise
   *   kept  an exact price: from a shared link, a flight the visitor took over
   *         or a number they typed
   */
  fare: 'auto' | 'kept';
  /** where a kept price comes from */
  fareNote?: string;
  /** a kept price was given up because the trip changed */
  fareDropped?: boolean;
  /**
   *   auto  the usual rate of the hotel class; it follows the dates, because rooms
   *         cost more in some months and on weekends
   *   kept  an amount the visitor typed, took over or got with a link. It stays.
   */
  hotel: 'auto' | 'kept';
  /** where a hotel price comes from that the visitor took over */
  hotelNote?: string;
}

/** A plan from an address or a fresh one. `kept`: it came with a flight price. */
export const draftOf = (plan: PlanState, kept: boolean): Draft => ({ plan, fare: kept ? 'kept' : 'auto', hotel: hasUsualRoom(plan) ? 'auto' : 'kept' });

/** The plan with the room rate it has right now. */
const roomed = (d: Draft): PlanState => (d.hotel === 'auto' ? withUsualRoom(d.plan) : d.plan);

// ── Real prices for the trip on screen ──

export interface Found {
  /** the calendar has fares for this city, though maybe not for this day */
  calendar: boolean;
  /** the calendar's fare of the departure day, and the trip length it is for */
  day: FareDay | null;
  dayNights: number;
  dayAt: string | null;
  /** cheapest full-service flight of a live search for exactly this trip, per person */
  full: number | null;
  /** cheapest flight of that search */
  lowest: number | null;
  /** lowest price per room and night in each hotel class */
  tiers: (number | null)[] | null;
  searchAt: string | null;
}

interface CalendarNews { city: string; nights: number; at: string | null; fares: FareDay[] }

export function foundFor(p: PlanState, calendar: CalendarNews | null, live: LiveDealsResponse | null): Found {
  // The calendar of the former trip length stands in until the new one is there.
  const news = calendar?.city === p.city ? calendar : null;
  const same = live && live.city.slug === p.city && live.depart === p.depart && live.nights === p.nights && live.adults === p.adults ? live : null;
  const first = same?.flights[0];
  return {
    calendar: Boolean(news?.fares.length),
    day: news?.fares.find(f => f.date === p.depart) ?? null,
    dayNights: news?.nights ?? p.nights,
    dayAt: news?.at ?? null,
    full: same?.fullService?.perPerson ?? (first && !isLowCost(first.airlineCode) ? first.perPerson : null),
    lowest: first?.perPerson ?? null,
    tiers: same?.stayTiers ?? null,
    searchAt: same?.fetchedAt ?? null,
  };
}

export interface FareSource {
  kind: 'estimate' | 'calendar' | 'kept';
  at: string | null;
}

/**
 * The plan with the prices it has right now, where the flight price comes from,
 * and the price of each class. The live search is left out on purpose: it runs
 * when the visitor scrolls down to it, and the total must not change under their
 * hands. Its prices are offered with a button instead.
 */
export function priced(d: Draft, found: Found): { plan: PlanState; source: FareSource; fares: ClassFares } {
  const plan = roomed(d);
  const fares = classFares(plan, { lcc: found.day?.price });
  const c = plan.flightClass;
  const fare = fares[c];
  // Without another price (business class on many routes) the one of the plan stays, too.
  if (d.fare === 'kept' || fare === null) return { plan, source: { kind: 'kept', at: null }, fares: { ...fares, [c]: fareOf(plan) } };
  const source: FareSource = c === 'lcc' && found.day ? { kind: 'calendar', at: found.dayAt } : { kind: 'estimate', at: null };
  return { plan: { ...plan, flightBase: baseFor(fare, c) }, source, fares };
}

// ── Changes ──

/** A fare belongs to its date, trip length and class. Once one of them changes, look the price up again. */
export const freeFare = (d: Draft): Draft => ({
  ...d, fare: 'auto', fareNote: undefined, fareDropped: d.fare === 'kept' || d.fareDropped || undefined,
});

/** A day chosen in the fare calendar: it shows the lowest fares, so that is what the visitor wants to pay. */
export const leaveOn = (d: Draft, day: string): Draft => ({ ...freeFare(d), plan: { ...d.plan, depart: day, flightClass: 'lcc' } });

/** Another plan in place of the one on screen. The flight price stays only if the trip is still the same. */
export function withPlan(d: Draft, next: PlanState): Draft {
  const now = roomed(d);
  const other = next.depart !== now.depart || next.nights !== now.nights || next.flightClass !== now.flightClass;
  const out = { ...(other ? freeFare(d) : d), plan: next };
  if (next.hotelTier === now.hotelTier && next.hotelNightly === now.hotelNightly) return out;
  return { ...out, hotel: hasUsualRoom(next) ? 'auto' : 'kept', hotelNote: undefined };
}

export const inStyle = (d: Draft, style: TravelStyle): Draft => ({ plan: withStyle(d.plan, style), fare: 'auto', hotel: 'auto' });

export const inHotelClass = (d: Draft, hotelTier: number): Draft => ({ ...d, hotel: 'auto', hotelNote: undefined, plan: withUsualRoom({ ...d.plan, hotelTier }) });

/** A room rate of the visitor's own. With `note` it is a real price of the class the plan is in. */
export function typedRoom(d: Draft, rate: number, note?: string): Draft {
  const hotelNightly = nightlyFor(rate, d.plan.adults);
  const hotelTier = note ? d.plan.hotelTier : nearestTier(tiersOf(d.plan.city, d.plan), hotelNightly);
  return { ...d, hotel: 'kept', hotelNote: note, plan: { ...d.plan, hotelNightly, hotelTier } };
}

export const typedFare = (d: Draft, perPerson: number): Draft => ({
  ...d, fare: 'kept', fareNote: '직접 넣은 금액이에요.', fareDropped: undefined, plan: { ...d.plan, flightBase: baseFor(perPerson, d.plan.flightClass) },
});

/** The same trip to another city: who, when, how long and the style stay, the notes were about the old place. */
export function moveTo(d: Draft, city: string): Draft {
  const { nights, adults, budget, depart } = d.plan;
  const plan = defaultPlan(city, { nights, adults, budget, depart, style: styleOf(roomed(d)) ?? undefined });
  return plan ? { plan, fare: 'auto', hotel: 'auto' } : d;
}

export interface Pick { flight?: LiveFlight; stay?: LiveStay; from: LiveDealsResponse }

/** Calculates with prices of the live search. The trip takes over their date: a fare without its day means nothing. */
export function takeOver(d: Draft, { flight, stay, from }: Pick): Draft {
  const moved = d.plan.depart !== from.depart;
  const out: Draft = { ...(moved ? freeFare(d) : d), plan: { ...d.plan, depart: from.depart } };
  if (flight) {
    out.plan.flightClass = isLowCost(flight.airlineCode) || flight === from.flights[0] ? 'lcc' : 'fsc';
    out.plan.flightBase = baseFor(flight.perPerson, out.plan.flightClass);
    out.fare = 'kept';
    out.fareDropped = undefined;
    out.fareNote = `${flight.airline} ${dayLabel(from.depart)} ${flight.out.depart} 출발, ${timeLabel(from.blocks.flights.at ?? from.fetchedAt)} 조회`;
  }
  if (stay) {
    out.plan.hotelNightly = nightlyFor(stay.nightlyWithTax, d.plan.adults);
    out.plan.hotelTier = stayTier(stay.description) ?? d.plan.hotelTier;
    out.hotel = 'kept';
    out.hotelNote = `${stay.name}, ${dayLabel(from.depart)} 체크인, ${timeLabel(from.blocks.stays.at ?? from.fetchedAt)} 조회`;
  }
  return out;
}

// ── Undo ──

export interface Editor {
  draft: Draft;
  past: Draft[];
  future: Draft[];
  last: { tag: string; at: number } | null;
}

export type Edit =
  /** `tag`: what is being changed. A slider being dragged is one step, not fifty. */
  | { do: 'change'; tag: string; at: number; to: (d: Draft) => Draft }
  | { do: 'undo' }
  | { do: 'redo' };

const STEPS = 50;
const SAME_STEP_MS = 1500;

export const startEditor = (draft: Draft): Editor => ({ draft, past: [], future: [], last: null });

/** What a visitor decided. Prices that follow the trip are left out: the stored ones may be of an earlier date. */
const decided = (d: Draft) => [d.fare, d.fareNote, d.hotel, d.hotelNote, encodePlan({ ...roomed(d), ...(d.fare === 'auto' ? { flightBase: 0 } : {}) })].join('|');
const same = (a: Draft, b: Draft) => decided(a) === decided(b);

export function edit(e: Editor, x: Edit): Editor {
  if (x.do === 'undo') {
    const draft = e.past[e.past.length - 1];
    return draft ? { draft, past: e.past.slice(0, -1), future: [e.draft, ...e.future], last: null } : e;
  }
  if (x.do === 'redo') {
    const [draft, ...future] = e.future;
    return draft ? { draft, past: [...e.past, e.draft], future, last: null } : e;
  }
  const draft = x.to(e.draft);
  if (same(draft, e.draft)) return e;
  const goesOn = e.last?.tag === x.tag && x.at - e.last.at < SAME_STEP_MS;
  return {
    draft,
    past: goesOn ? e.past : [...e.past, e.draft].slice(-STEPS),
    future: [],
    last: { tag: x.tag, at: x.at },
  };
}
