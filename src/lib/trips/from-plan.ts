// Turns one of the site's finished itineraries (/course) into a trip the
// visitor can edit.

import { getCity } from '@/lib/destinations';
import { newId } from '@/lib/trips/clean';
import { lengthLabel } from '@/lib/trips/dates';
import { addActivities } from '@/lib/trips/order';
import type { ActivityType, DayPart, NewActivity, Trip } from '@/lib/trips/types';
import { PLAN_CHECKED_AT, TRIP_PLANS, formatLocal, type PlanCost, type PlanStop, type TripPlan } from '@/lib/trip-plans';

const PARTS: Record<string, DayPart> = { 아침: 'morning', 오전: 'morning', 점심: 'lunch', 오후: 'afternoon', 저녁: 'evening', 밤: 'night' };

const checkedOn = () => {
  const [y, m, d] = PLAN_CHECKED_AT.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
};

function typeOf(stop: PlanStop): ActivityType {
  if (/→|이동|1일권|48시간권|서브웨이 티켓|이지카드/.test(stop.title)) return 'transport';
  if (/점심|아침$|야시장/.test(stop.title)) return 'food';
  return 'activity';
}

function priceNote(cost: PlanCost | undefined): string {
  if (!cost) return '';
  if (cost.amount === 0) return '입장 무료';
  if (cost.counted === false) return `요금: ${cost.text ?? formatLocal(cost.amount, cost.cur)} (비용 합계에는 넣지 않았어요)`;
  return cost.text ? `요금: ${cost.text}` : '';
}

function activityOf(stop: PlanStop, day: number, cur: string): NewActivity {
  const type = typeOf(stop);
  const cost = stop.cost;
  const notes = [
    // The course page has a cost table above the stops; the planner does not.
    stop.body.replace(/[^.]*위 경비 표[^.]*\./g, '').trim(),
    priceNote(cost),
    stop.hours ? `운영: ${stop.hours}` : '',
    stop.caution ? `주의: ${stop.caution}` : '',
    stop.src ? `출처: ${stop.src.label}${stop.src.official ? '' : ' (비공식)'}, ${checkedOn()} 확인` : '',
  ].filter(Boolean).join('\n');
  const exact = /^\d{2}:\d{2}$/.test(stop.time);
  return {
    day,
    time: exact ? stop.time : '',
    ...(!exact && PARTS[stop.time] ? { part: PARTS[stop.time] } : {}),
    title: stop.title,
    location: type === 'transport' ? '' : stop.title.replace(/\s*\([^)]*\)/g, '').replace(/ (?:점심|아침|산책|쇼핑|일몰|야경|불·물 쇼)$/, '').trim(),
    // Prices the plan leaves out of its own total stay out here too.
    cost: cost && cost.counted !== false ? cost.amount : 0,
    currency: cost?.cur ?? cur,
    type,
    notes,
    ...(stop.src ? { link: stop.src.url } : {}),
  };
}

export function tripFromPlan(plan: TripPlan): Trip {
  const city = getCity(plan.citySlug);
  const cityName = city?.nameKR ?? '';
  const name = `${cityName} ${lengthLabel(plan.nights + 1)}`.trim();
  const now = new Date().toISOString();
  return {
    id: newId(),
    name,
    countryCode: city?.countryCode ?? '',
    ...(cityName ? { cities: [cityName] } : {}),
    startDate: '',
    endDate: '',
    nights: plan.nights,
    budget: 0,
    currency: plan.cur,
    notes: [
      `트립비 완성 일정 '${name}'에서 가져왔어요. 교통비와 입장료는 1인 기준이고 ${checkedOn()}에 확인한 금액이에요.`,
      `숙소는 ${plan.base}에 잡는 것을 기준으로 짰어요.`,
      ...plan.notices.map(n => `· ${n}`),
    ].join('\n'),
    activities: addActivities([], plan.days.flatMap((day, i) => day.stops.map(stop => activityOf(stop, i + 1, plan.cur)))),
    createdAt: now,
    from: `plan:${plan.slug}`,
  };
}

export interface Spot {
  city: string;
  /** Without a day or time: those depend on the trip it goes into. */
  activity: NewActivity;
  hours?: string;
}

/** Sights and markets of the finished plans in one country, each once. */
export function spotsIn(countryCode: string): Spot[] {
  const seen = new Set<string>();
  return TRIP_PLANS.flatMap(plan => {
    const city = getCity(plan.citySlug);
    if (city?.countryCode !== countryCode) return [];
    return plan.days.flatMap(day => day.stops).flatMap((stop): Spot[] => {
      const activity = activityOf(stop, 1, plan.cur);
      // A stop without a source is a pause in that plan, not a place to go to.
      if (activity.type === 'transport' || !activity.location || !stop.src || seen.has(activity.location)) return [];
      seen.add(activity.location);
      return [{ city: city.nameKR, activity: { ...activity, time: '', part: undefined, city: city.nameKR }, hours: stop.hours }];
    });
  });
}
