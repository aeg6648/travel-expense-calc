// What a traveller could change, with the exact effect on the total. Amounts
// come from computing the changed plan. A cheaper date is only offered when both
// dates have a fare in the calendar: comparing an estimate with a real fare
// would promise a saving that may not exist.

import { dayLabel, daysBetween } from '@/lib/days';
import { manFare, type FareDay } from '@/lib/fare-calendar';
import {
  FLIGHT_CLASSES, HOTEL_TIERS, MAX_NIGHTS, baseFor, computePlan, fareOf, flightEstimates, resizeDays, roomRate, tiersOf, withShopping,
  type ClassFares, type FlightClass, type PlanState,
} from '@/lib/plan';

export interface Hint {
  id: 'near-date' | 'date' | 'first-date' | 'class' | 'hotel' | 'nights' | 'food' | 'shopping' | 'fit';
  title: string;
  detail: string;
  /** won saved; negative when it costs more */
  save: number;
  next: PlanState;
}

export interface HintContext {
  /** fares of the calendar for this trip length, months that are not open yet left out */
  fares: FareDay[];
  /** price per person of each class on the date of the plan */
  classFares: ClassFares;
  today: string;
  /**
   * The plan as it will be priced once the hint is applied: another trip length
   * has another fare, another date other room rates. The amounts in the hints
   * are computed from this.
   */
  settle?: (next: PlanState) => PlanState;
}

/** "3성급으로", "게하로" */
const to = (word: string) => {
  const last = (word.charCodeAt(word.length - 1) - 0xac00) % 28;
  return `${word}${last === 0 || last === 8 ? '로' : '으로'}`;
};

const cheapestOf = (days: FareDay[]) => days.reduce((a, b) => (b.price < a.price ? b : a));
/** The plan leaving on another day at the fare of that day. */
export const onDay = (p: PlanState, d: FareDay): PlanState => ({ ...p, depart: d.date, flightClass: 'lcc', flightBase: baseFor(d.price, 'lcc') });

function dateHints(p: PlanState, { fares, today, settle = x => x }: HintContext): Hint[] {
  if (!fares.length || p.flightClass !== 'lcc') return [];
  if (!p.depart) {
    const best = cheapestOf(fares);
    return [{
      id: 'first-date', title: `출발일을 ${dayLabel(best.date, today)}로 정하기`,
      detail: `앞으로 조회되는 날 중 항공권이 가장 싸요(1인 ${manFare(best.price)}).`, save: 0, next: onDay(p, best),
    }];
  }
  const own = fares.find(f => f.date === p.depart);
  if (!own || Math.abs(own.price - fareOf(p)) > 100) return [];
  // Rooms have other rates on other days, so the lowest fare is not always the cheapest trip.
  const before = computePlan(p).total;
  const trip = (d: FareDay) => {
    const next = onDay(p, d);
    const then = settle(next);
    return { d, next, room: roomRate(then), save: before - computePlan(then).total };
  };
  const months = new Map<string, FareDay>();
  for (const f of fares) {
    const low = months.get(f.date.slice(0, 7));
    if (!low || f.price < low.price) months.set(f.date.slice(0, 7), f);
  }
  const best = [...months.values()].map(trip).reduce((a, b) => (b.save > a.save ? b : a));
  const near = fares.filter(f => f.date !== own.date && Math.abs(daysBetween(own.date, f.date)) <= 7);
  const week = near.length ? trip(cheapestOf(near)) : null;
  // The best day of all, unless the week around already comes close to it.
  const picks = [
    ...(week ? [{ id: 'near-date' as const, ...week }] : []),
    ...(!week || best.save - week.save > own.price * 0.05 * p.adults ? [{ id: 'date' as const, ...best }] : []),
  ];
  const now = roomRate(p);
  return picks.filter(x => x.save >= 5000).map(({ id, d, next, room, save }) => ({
    id, save, next,
    title: `출발일을 ${dayLabel(d.date, today)}로 바꾸기`,
    detail: `요금 달력에서 1인 ${manFare(own.price)} → ${manFare(d.price)}${Math.abs(room - now) >= 1000 ? `, 숙소는 1박 ${manFare(now)} → ${manFare(room)}` : ''}이에요.`,
  }));
}

/**
 * The same trip in the classes below (`step` -1) or above (1), nearest first.
 * On some routes neighbours cost the same: the first one that makes a difference
 * is worth a hint, not simply the next one.
 */
const otherFlights = (p: PlanState, fares: ClassFares, step: 1 | -1) => {
  const at = FLIGHT_CLASSES.findIndex(c => c.id === p.flightClass);
  const rest = step > 0 ? FLIGHT_CLASSES.slice(at + 1) : FLIGHT_CLASSES.slice(0, at).reverse();
  return rest.flatMap(({ id, label }) => {
    const fare = fares[id];
    return fare === null ? [] : [{
      title: `항공을 ${to(label)} 바꾸기`, detail: `1인 ${manFare(fareOf(p))} → ${manFare(fare)}이에요.`,
      next: { ...p, flightClass: id, flightBase: baseFor(fare, id) },
    }];
  });
};
const otherHotels = (p: PlanState, step: 1 | -1) => {
  const rates = tiersOf(p.city, p);
  const all = HOTEL_TIERS.map(({ label }, i) => {
    const next: PlanState = { ...p, hotelTier: i, hotelNightly: rates[i] };
    return { title: `숙소를 ${to(label)} 바꾸기`, detail: `1실 1박 ${manFare(roomRate(p))} → ${manFare(roomRate(next))} 기준이에요.`, next };
  });
  return step > 0 ? all.slice(p.hotelTier + 1) : all.slice(0, p.hotelTier).reverse();
};

/** Ways to spend less, largest saving first. */
export function savingHints(p: PlanState, ctx: HintContext): Hint[] {
  const before = computePlan(p).total;
  const out = dateHints(p, ctx);
  const settle = ctx.settle ?? (x => x);
  const add = (id: Hint['id'], title: string, detail: string, next: PlanState) => {
    const save = before - computePlan(settle(next)).total;
    if (save >= 5000) out.push({ id, title, detail, save, next });
    return save >= 5000;
  };

  otherFlights(p, ctx.classFares, -1).some(x => add('class', x.title, x.detail, x.next));
  otherHotels(p, -1).some(x => add('hotel', x.title, x.detail, x.next));
  if (p.nights > 1) add('nights', `${p.nights - 1}박 ${p.nights}일로 하루 줄이기`, '숙소 1박과 하루 식비·교통비가 빠져요.', resizeDays(p, p.nights - 1));
  if (p.foodPerDay >= 20_000) {
    const food = Math.floor((p.foodPerDay * 0.8) / 1000) * 1000;
    add('food', `하루 식비를 ${manFare(food)}으로 줄이기`, `지금은 1인 하루 ${manFare(p.foodPerDay)}이에요.`, { ...p, foodPerDay: food });
  }
  const shopping = p.shopping.reduce((a, b) => a + b, 0);
  if (shopping >= 50_000) {
    const half = Math.round(shopping / 2 / 1000) * 1000;
    add('shopping', '쇼핑을 절반으로 줄이기', `${manFare(shopping)} → ${manFare(half)}이에요.`, withShopping(p, half));
  }
  return out.sort((a, b) => b.save - a.save);
}

/** What still fits into the money that is left, dearest first. */
export function spendingHints(p: PlanState, ctx: HintContext): Hint[] {
  const t = computePlan(p);
  if (!p.budget || t.remaining <= 0) return [];
  const out: Hint[] = [];
  const settle = ctx.settle ?? (x => x);
  const add = (id: Hint['id'], title: string, detail: string, next: PlanState) => {
    const cost = computePlan(settle(next)).total - t.total;
    const fits = cost >= 5000 && cost <= t.remaining;
    if (fits) out.push({ id, title, detail, save: -cost, next });
    return fits;
  };
  otherFlights(p, ctx.classFares, 1).some(x => add('class', x.title, x.detail, x.next));
  otherHotels(p, 1).some(x => add('hotel', x.title, x.detail, x.next));
  if (p.nights < MAX_NIGHTS) add('nights', `${p.nights + 1}박 ${p.nights + 2}일로 하루 더 있기`, '숙소 1박과 하루 식비·교통비를 더한 금액이에요.', resizeDays(p, p.nights + 1));
  return out.sort((a, b) => a.save - b.save);
}

/** Price per person of every class: looked-up fares where there are any, estimates otherwise. */
export function classFares(p: Pick<PlanState, 'city' | 'depart'>, found: Partial<Record<FlightClass, number | null>>): ClassFares {
  const est = flightEstimates(p.city, p.depart);
  const lcc = found.lcc ?? est.lcc;
  // An estimate must not claim that a better class is cheaper than the lowest fare just found.
  const mid = found.mid ?? Math.max(est.mid, lcc);
  const fsc = found.fsc ?? Math.max(est.fsc, mid);
  return { lcc, mid, fsc, biz: found.biz ?? (est.biz === null ? null : Math.max(est.biz, fsc)) };
}
