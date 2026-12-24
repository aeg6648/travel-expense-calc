// Admission fees read on the operator's page (lib/trip-plans.ts), for the sights
// an AI course names. The model remembers old fees: it said 600 yen for Osaka
// Castle, which has been 1,200.

import { plain } from '@/lib/api/sights';
import { PLAN_CHECKED_AT, TRIP_PLANS } from '@/lib/trip-plans';

/** A sight by the start of its name in the plans, and how a course may write it (`plain` form). */
const NAMES: [plan: string, country: string, names: RegExp][] = [
  ['오사카성 천수각', 'JP', /^오사카성(천수각)?(관람|입장)?$/],
  ['쓰텐카쿠 전망대', 'JP', /^(신세카이)?(쓰|츠)텐카쿠(전망대|타워)?$/],
  ['아베노 하루카스 300', 'JP', /^(아베노)?하루카스(300)?(전망대)?$/],
  ['우메다 스카이빌딩', 'JP', /^우메다(스카이빌딩)?공중정원(전망대)?$/],
  ['기요미즈데라', 'JP', /^(기요미즈데라|청수사)$/],
  ['시부야 스카이', 'JP', /^시부야스카이(전망대)?$/],
  ['타이베이 101 전망대', 'TW', /^타이베이101(타워)?전망대$/],
  ['예류 지질공원', 'TW', /^예류(해양)?(지질)?공원$/],
  ['국립고궁박물원', 'TW', /^(국립)?고궁박물(원|관)$/],
];

export interface KnownPrice { amount: number; currency: string; checked: string }

/** What the plans say about this sight, or undefined when they do not name it. */
export function knownPrice(country: string, title: string): KnownPrice | undefined {
  const said = plain(title);
  const known = NAMES.find(([, c, names]) => c === country && names.test(said));
  if (!known) return undefined;
  const cost = TRIP_PLANS.flatMap(p => p.days.flatMap(d => d.stops)).find(s => s.title.startsWith(known[0]))?.cost;
  return cost && cost.counted !== false && !cost.text ? { amount: cost.amount, currency: cost.cur, checked: PLAN_CHECKED_AT } : undefined;
}
