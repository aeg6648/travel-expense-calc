// Travel cost guides. All figures are calculated here from the same data as the
// /cost pages, so a guide never disagrees with them:
// - fares: MyRealTrip, looked up on FARES_CHECKED_AT (lib/fares.ts)
// - totals: "트립비 추정", one person (lib/model.ts)
// - weather: 30-year normals (lib/climate.ts); blossom and maple: lib/nature.ts
// No survey results, review counts or other numbers without a source.
//
// Texts may contain links written as [label](/path).

import { compareHref } from '@/lib/compare';
import { CITIES, citiesOfCountry, getCity, type City } from '@/lib/destinations';
import { manwon } from '@/lib/estimate';
import { monthWeather } from '@/lib/climate';
import { FARES_CHECKED_AT, ZONE_KR, averageLevel, fareKind, routeFares } from '@/lib/fares';
import { HOLIDAY_TRIPS, WEEKDAY_KR, dayLabel, weekdayOf, zoneDays, zoneRange, type HolidayTrip } from '@/lib/holiday-trips';
import { iga, koDate, monthsText } from '@/lib/ko';
import { BASE_RATES_AT, wonPer } from '@/lib/model';
import { fareMonths, fareSentence } from '@/lib/month-facts';
import { TITLE_YEAR, costSlug, countryFor, estimatesFor } from '@/lib/seo';

export interface Guide {
  slug: string;
  title: string;
  /** For breadcrumbs, where the full title is too long. */
  short: string;
  description: string;
  keywords: string[];
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  hero: { emoji: string; tagline: string };
  tableOfContents: { id: string; title: string }[];
  sections: GuideSection[];
  relatedCountries?: string[];
  faq?: { q: string; a: string }[];
}

export type GuideSection =
  | { type: 'paragraph'; id?: string; heading?: string; body: string }
  | { type: 'list'; id?: string; heading?: string; items: string[]; ordered?: boolean }
  | { type: 'table'; id?: string; heading?: string; columns: string[]; rows: string[][]; note?: string }
  | { type: 'callout'; id?: string; tone: 'info' | 'warn' | 'tip'; title: string; body: string };

// ── Fares by month ──

const cityOf = (slug: string) => getCity(slug)!;
const monthsOf = (slug: string) => fareMonths(countryFor(cityOf(slug)), cityOf(slug));
/** Lowest and highest month of a route, "26만원 (3~6월)". */
const fareCell = (slug: string, which: 'cheapest' | 'priciest') => {
  const f = monthsOf(slug);
  const list = f[which];
  const prices = list.map(i => f.fares[i] ?? 0);
  return list.length ? `${manwon(which === 'cheapest' ? Math.min(...prices) : Math.max(...prices))} (${monthsText(list)})` : '아직 몰라요';
};
const fareTable = (id: string, cities: string[]): GuideSection => ({
  type: 'table', id,
  heading: '왕복 항공권, 싼 달과 비싼 달',
  columns: ['도시', '가장 싼 달', '가장 비싼 달', '기준'],
  rows: cities.map(slug => [`[${cityOf(slug).nameKR}](/cost/${slug})`, fareCell(slug, 'cheapest'), fareCell(slug, 'priciest'), `${routeFares(cityOf(slug).iata)?.nights ?? ''}박 ${fareKind(cityOf(slug).iata, 'budget').replace('가장 싼 ', '')}`]),
  note: `인천 출발 성인 1명, 세금·유류할증료 포함. 마이리얼트립에서 ${koDate(FARES_CHECKED_AT)}에 조회한 날짜별 최저가 가운데 연휴를 뺀 보통 날의 중간값이에요. 11월 이후는 아직 파는 표가 적어서 뺐어요.`,
});

// ── Fares around holidays ──

const holiday = (slug: string) => HOLIDAY_TRIPS.find(h => h.slug === slug)!;
/** "2월 6일(토) 1.6배" on the dearest departure day, and the cheapest one. */
const holidayCell = (h: HolidayTrip, zone: 'jp' | 'cn' | 'sea', which: 'high' | 'low') => {
  const r = zoneRange(zoneDays(h)[zone]);
  return r ? `${dayLabel(r[which].date)} ${r[which].factor.toFixed(1)}배` : '-';
};
/** The same for a narrow table cell: "2/6 토 1.6배". */
const holidayShort = (h: HolidayTrip, zone: 'jp' | 'cn' | 'sea', which: 'high' | 'low') => {
  const r = zoneRange(zoneDays(h)[zone]);
  return r ? `${Number(r[which].date.slice(5, 7))}/${Number(r[which].date.slice(8))} ${WEEKDAY_KR[weekdayOf(r[which].date)]} ${r[which].factor.toFixed(1)}배` : '-';
};
const summer = (zone: 'jp' | 'sea' | 'far') => `${averageLevel(zone, '2027-07-24', '2027-08-11').toFixed(1)}배`;

// ── Figures from the model: one person, 3 nights ──

interface Cost { city: City; budget: number; standard: number; flight: number }
const costOf = (city: City): Cost => {
  const e = estimatesFor(city, 3, 1);
  return { city, budget: e.budget.total, standard: e.standard.total, flight: e.budget.flight };
};
const byCost = (cities: City[]) => cities.map(costOf).sort((a, b) => a.budget - b.budget || a.standard - b.standard);
const cityLink = (c: City) => `[${c.nameKR}](/cost/${costSlug(c.slug, 3)})`;
const named = (c: Cost) => `${c.city.nameKR} ${manwon(c.budget)}`;
/** Cities with the same total as the first one, "다낭·하노이·나트랑". */
const cheapestNames = (list: Cost[]) => list.filter(c => c.budget === list[0].budget).map(c => c.city.nameKR).join('·');

const first = byCost(['danang', 'hanoi', 'nhatrang', 'cebu', 'manila', 'fukuoka', 'bangkok', 'taipei', 'osaka', 'tokyo'].map(s => getCity(s)!));
const firstJapan = first.find(c => c.city.countryCode === 'JP')!;
const flightShare = first.map(c => Math.round((c.flight / c.budget) * 100));
const range = (low: number, high: number) => `${manwon(low).replace('만원', '')}~${manwon(high)}`;
const firstRange = range(first[0].budget, first[first.length - 1].budget);

const japan = byCost(citiesOfCountry('JP'));
const inJapan = (slug: string) => japan.find(c => c.city.slug === slug)!;
const wetDays = (slug: string, month: number) => monthWeather(slug, month - 1)?.wet ?? 0;
const yen = wonPer('JPY');
const yen100 = Math.round(yen * 100);

const southeast = byCost(CITIES.filter(c => countryFor(c).region === '동남아'));
const rankOf = (c: Cost) => southeast.filter(x => x.budget < c.budget).length + 1;

const UPDATED = '2026-12-24';

export const GUIDES: Guide[] = [
  {
    slug: '20s-first-overseas-travel-budget',
    title: `20대 첫 해외여행 예산, 얼마면 될까? 3박 4일 도시별 경비 ${TITLE_YEAR}`,
    short: '첫 해외여행 예산',
    description: `첫 해외여행 3박 4일, 왕복 항공권까지 1인 ${firstRange}(알뜰 기준). 가까운 도시 ${first.length}곳의 총경비와 항공권이 싼 달, 돈이 갈리는 지점을 정리했어요.`,
    keywords: ['20대 첫 해외여행', '해외여행 예산', '대학생 해외여행 경비', '첫 해외여행 국가 추천', '해외여행 최저 경비', '3박4일 해외여행 경비'],
    publishedAt: '2026-04-20',
    updatedAt: UPDATED,
    readingMinutes: 5,
    hero: { emoji: '🎒', tagline: `가까운 도시 ${first.length}곳의 3박 4일 총경비와 항공권 싼 달` },
    tableOfContents: [
      { id: 'answer', title: `결론: 3박 4일 ${manwon(first[0].budget)}부터` },
      { id: 'ranking', title: '도시별 3박 4일 총경비' },
      { id: 'live', title: '항공권 싼 달과 비싼 달' },
      { id: 'tips', title: '실제로 돈이 갈리는 지점' },
    ],
    sections: [
      {
        type: 'callout',
        id: 'answer',
        tone: 'tip',
        title: `결론: 1인 3박 4일 ${firstRange}`,
        body: `왕복 항공권을 포함한 알뜰 여행 기준이에요. 가까운 도시 ${first.length}곳 중 ${iga(cheapestNames(first))} 약 ${manwon(first[0].budget)}으로 가장 적게 들고, 일본에서는 ${iga(firstJapan.city.nameKR)} 약 ${manwon(firstJapan.budget)}으로 가장 저렴해요. 항공권은 연휴를 뺀 보통 날의 중간값으로 계산했으니 출발일을 잘 고르면 더 내려가요.`,
      },
      {
        type: 'table',
        id: 'ranking',
        heading: '도시별 1인 3박 4일 총경비 (트립비 추정)',
        columns: ['도시', '알뜰', '표준'],
        rows: first.map(c => [cityLink(c.city), manwon(c.budget), manwon(c.standard)]),
        note: '왕복 항공권·숙소·식비·현지 교통·입장권·쇼핑 포함. 도시 이름을 누르면 항목별 경비와 오늘 최저가가 나와요.',
      },
      fareTable('live', ['osaka', 'fukuoka', 'bangkok', 'tokyo', 'danang']),
      {
        type: 'list',
        id: 'tips',
        heading: '실제로 돈이 갈리는 지점',
        items: [
          `알뜰 여행에서는 항공권이 총경비의 ${Math.min(...flightShare)}~${Math.max(...flightShare)}%를 차지해요. 도시보다 출발일을 먼저 정하세요.`,
          `연휴 앞 출발은 피하세요. 2027년 설 연휴 일본행은 ${holidayCell(holiday('seollal'), 'jp', 'high')}까지 오르고, 같은 연휴라도 ${holidayCell(holiday('seollal'), 'jp', 'low')}예요(보통 날과 견준 값). 나머지 연휴는 [2027 연휴별 항공권](/holiday)에 있어요.`,
          '숙소는 무료 취소가 되는 곳으로 먼저 잡고, 나중에 한 번 더 비교해 보세요.',
          '친구와 같이 가면 [예산 시뮬레이터](/plan)에서 항공 등급과 식비를 맞춰 보고 링크로 공유하세요.',
          `어디로 갈지 고민이면 [도시 비교](${compareHref({ cities: first.filter(c => ['danang', 'fukuoka', 'bangkok'].includes(c.city.slug)).map(c => c.city.slug) })})에서 2~3곳을 나란히 놓고 보세요.`,
        ],
      },
    ],
    relatedCountries: ['VN', 'PH', 'JP', 'TH', 'TW'],
    faq: [
      { q: '첫 해외여행 3박 4일, 최소 얼마 있어야 하나요?', a: `트립비 추정으로 1인 알뜰 여행이면 왕복 항공권까지 ${named(first[0])}, ${named(firstJapan)}, ${named(first.find(c => c.city.slug === 'bangkok')!)} 정도부터예요. 항공권을 싸게 잡으면 더 내려가요.` },
      { q: '첫 해외여행으로 가까운 도시 항공권은 얼마인가요?', a: `가장 싼 달 기준으로 오사카 ${fareCell('osaka', 'cheapest')}, 후쿠오카 ${fareCell('fukuoka', 'cheapest')}, 도쿄 ${fareCell('tokyo', 'cheapest')}이에요. 인천 출발 1인 왕복 직항이고 ${koDate(FARES_CHECKED_AT)}에 조회한 요금이에요.` },
    ],
  },
  {
    slug: 'japan-travel-cost-2026',
    title: `일본 여행 경비 ${TITLE_YEAR}: 100엔 ${yen100}원, 도쿄·오사카·후쿠오카 3박 4일 비용`,
    short: '일본 여행 경비',
    description: `일본 도시 ${japan.length}곳의 1인 3박 4일 경비. 알뜰 기준 후쿠오카 ${manwon(inJapan('fukuoka').budget)}, 오사카 ${manwon(inJapan('osaka').budget)}, 도쿄 ${manwon(inJapan('tokyo').budget)}(왕복 항공 포함). 환율, 항공권 싼 달, 벚꽃과 단풍 날짜까지 정리했어요.`,
    keywords: ['일본 여행 경비 2027', '일본 여행 비용', '도쿄 여행 경비', '오사카 여행 비용', '후쿠오카 여행 경비', '엔화 환율 여행'],
    publishedAt: '2026-04-20',
    updatedAt: UPDATED,
    readingMinutes: 5,
    hero: { emoji: '🗼', tagline: `100엔 ${yen100}원으로 계산한 일본 3박 4일` },
    tableOfContents: [
      { id: 'cities', title: '도시별 3박 4일 경비' },
      { id: 'fx', title: `환율: 100엔은 약 ${yen100}원` },
      { id: 'flights', title: '항공권 싼 달과 비싼 달' },
      { id: 'season', title: '언제 가면 좋을까' },
    ],
    sections: [
      {
        type: 'table',
        id: 'cities',
        heading: '일본 도시별 1인 3박 4일 총경비 (트립비 추정)',
        columns: ['도시', '알뜰', '표준'],
        rows: japan.map(c => [cityLink(c.city), manwon(c.budget), manwon(c.standard)]),
        note: '왕복 항공권 포함. 도시 이름을 누르면 항목별 경비와 오늘 최저가가 나와요.',
      },
      {
        type: 'paragraph',
        id: 'fx',
        heading: `환율: 100엔은 약 ${yen100}원`,
        body: `${koDate(BASE_RATES_AT)} 기준이에요. 1만엔짜리 숙소가 약 ${manwon(yen * 10_000)}이라는 뜻이에요. 11월 16일에는 약 836원, 12월 5일에는 약 820원이었어요. 식비·교통비·쇼핑처럼 현지에서 쓰는 돈은 환율을 그대로 따라가요.`,
      },
      fareTable('flights', ['fukuoka', 'osaka', 'tokyo', 'sapporo', 'okinawa']),
      {
        type: 'list',
        id: 'season',
        heading: '언제 가면 좋을까',
        items: [
          `오사카 항공권은 ${fareSentence(monthsOf('osaka')) ?? ''}`,
          `설 연휴 앞 ${holidayCell(holiday('seollal'), 'jp', 'high')}, 5월 연휴 ${holidayCell(holiday('may'), 'jp', 'high')}처럼 연휴 출발이 가장 비싸요. 날짜별로는 [연휴별 항공권](/holiday)에서 볼 수 있어요.`,
          '일본 골든위크(2027년 4월 29일~5월 5일)와 오봉(8월 13~16일)에는 현지 사람들도 움직여서 기차와 숙소가 일찍 차요.',
          '도쿄·오사카 장마는 평년 6월 6~7일부터 7월 19일까지예요. 홋카이도는 장마 발표가 없는 지역이에요.',
          '벚꽃 만개는 평년 후쿠오카·도쿄 3월 31일, 오사카·교토 4월 4일이고, 단풍은 도쿄 11월 28일, 교토 12월 5일이에요(일본 기상청).',
        ],
      },
      {
        type: 'callout',
        tone: 'info',
        title: '더 자세히 보기',
        body: `[일본 여행 경비 총정리](/country/jp)에 기간별 경비와 달마다 다른 항공권 시세가 있어요. [도쿄·오사카·후쿠오카 비교](${compareHref({ cities: ['tokyo', 'osaka', 'fukuoka'] })})에서는 세 도시를 나란히 볼 수 있어요. 일정이 필요하면 [시간표까지 짠 완성 일정](/course)을 보세요.`,
      },
    ],
    relatedCountries: ['JP'],
    faq: [
      { q: '일본 여행 경비는 3박 4일에 얼마나 드나요?', a: `트립비 추정으로 1인 알뜰 여행이면 왕복 항공권까지 ${['fukuoka', 'osaka', 'tokyo'].map(s => named(inJapan(s))).join(', ')} 정도예요. 표준으로 다니면 ${range(inJapan('fukuoka').standard, inJapan('tokyo').standard)}이에요.` },
      { q: '일본 왕복 항공권은 얼마인가요?', a: `가장 싼 달 기준으로 후쿠오카 ${fareCell('fukuoka', 'cheapest')}, 오사카 ${fareCell('osaka', 'cheapest')}, 도쿄 ${fareCell('tokyo', 'cheapest')}이에요. 인천 출발 1인 직항, 세금 포함이고 ${koDate(FARES_CHECKED_AT)}에 조회했어요.` },
    ],
  },
  {
    slug: 'southeast-asia-budget-ranking',
    title: `동남아 여행 경비 순위 ${TITLE_YEAR}: 3박 4일 가장 싼 도시 ${southeast.length}곳 비교`,
    short: '동남아 경비 순위',
    description: `동남아 ${southeast.length}개 도시의 1인 3박 4일 경비를 싼 순서로 비교했어요. 알뜰 기준 ${southeast.slice(0, 2).map(named).join(', ')}부터(왕복 항공 포함). 비가 적은 달과 항공권 싼 달까지.`,
    keywords: ['동남아 가성비', '동남아 여행 경비 비교', '다낭 vs 방콕', '세부 여행 비용', '베트남 여행 경비', '동남아 건기 우기'],
    publishedAt: '2026-04-20',
    updatedAt: UPDATED,
    readingMinutes: 5,
    hero: { emoji: '🌴', tagline: '같은 돈이면 어디가 제일 오래 놀 수 있을까' },
    tableOfContents: [
      { id: 'ranking', title: '3박 4일 경비 순위' },
      { id: 'weather', title: '비가 적은 달 먼저 보기' },
      { id: 'live', title: '항공권 싼 달과 비싼 달' },
    ],
    sections: [
      {
        type: 'table',
        id: 'ranking',
        heading: '동남아 1인 3박 4일 경비 순위 (트립비 추정)',
        columns: ['순위', '도시', '알뜰', '표준'],
        rows: southeast.map(c => [`${rankOf(c)}위`, cityLink(c.city), manwon(c.budget), manwon(c.standard)]),
        note: '알뜰 기준 순서, 왕복 항공권 포함. 항공권은 보통 날의 중간값이라 출발하는 달에 따라 순위가 바뀔 수 있어요.',
      },
      {
        type: 'list',
        id: 'weather',
        heading: '비가 적은 달 먼저 보기',
        items: [
          `방콕·치앙마이: 11월부터 2월까지 비 오는 날이 한 달에 ${Math.min(...[11, 12, 1, 2].flatMap(m => [wetDays('bangkok', m), wetDays('chiangmai', m)]))}~${Math.max(...[11, 12, 1, 2].flatMap(m => [wetDays('bangkok', m), wetDays('chiangmai', m)]))}일이에요. 9월에는 방콕이 ${wetDays('bangkok', 9)}일이에요.`,
          `다낭: 2~4월이 한 달 ${wetDays('danang', 3)}일로 가장 적고, 10~12월은 ${wetDays('danang', 11)}일이에요. 9~11월에는 홍수도 잦아요.`,
          `호치민: 12~3월이 한 달 ${wetDays('hochiminh', 2)}~${wetDays('hochiminh', 12)}일이에요. 7월에는 ${wetDays('hochiminh', 7)}일이에요.`,
          `세부: 3~4월이 ${wetDays('cebu', 4)}~${wetDays('cebu', 3)}일로 가장 적어요. 12월은 건기로 알려져 있지만 평년 ${wetDays('cebu', 12)}일이에요.`,
          `발리: 7~8월이 ${wetDays('bali', 7)}일로 가장 적고, 1월에는 ${wetDays('bali', 1)}일이에요.`,
          '날수는 1991~2020년 평년값이에요(세계기상기구). 도시마다 1년 표는 도시별 경비 페이지에 있어요.',
        ],
      },
      fareTable('live', ['danang', 'bangkok', 'cebu', 'bali', 'singapore']),
      {
        type: 'callout',
        tone: 'tip',
        title: '예산이 정해져 있다면',
        body: '[70만원으로 갈 수 있는 곳](/budget/70)이나 [100만원으로 갈 수 있는 곳](/budget/100)을 먼저 보고, [예산 시뮬레이터](/plan)에서 숙소 등급과 식비를 조정해 보세요.',
      },
    ],
    relatedCountries: ['VN', 'PH', 'TH', 'MY', 'ID'],
    faq: [
      { q: '동남아에서 가장 싸게 갈 수 있는 곳은 어디인가요?', a: `트립비 추정 1인 3박 4일 알뜰 기준으로 ${iga(southeast[0].city.nameKR)} 약 ${manwon(southeast[0].budget)}으로 가장 적게 들어요. 그다음은 ${southeast.slice(1, 4).map(named).join(', ')} 순서예요(왕복 항공 포함).` },
      { q: '11~12월에 다낭 가도 되나요?', a: `비를 각오해야 해요. 다낭은 11월과 12월 모두 비 오는 날이 평년 ${wetDays('danang', 11)}일이에요. 같은 때 방콕은 ${wetDays('bangkok', 11)}일과 ${wetDays('bangkok', 12)}일, 호치민은 ${wetDays('hochiminh', 11)}일과 ${wetDays('hochiminh', 12)}일이에요.` },
    ],
  },
  {
    slug: 'peak-season-travel-cost',
    title: '2027 연휴·성수기 달력: 항공권 비싼 날 피하는 법 (설 2/6~9, 추석 9/14~16)',
    short: '2027 연휴 달력',
    description: '우주항공청 2027년 월력요항 기준 3일 이상 연휴 10개와 대체공휴일 7일. 설 연휴 2월 6~9일, 추석 연휴 9월 14~16일. 출발일마다 항공권이 보통 날의 몇 배인지 조회한 요금으로 정리했어요.',
    keywords: ['2027 연휴', '2027 설 연휴', '2027 추석', '성수기 항공권', '연휴 해외여행', '대체공휴일 2027'],
    publishedAt: '2026-04-20',
    updatedAt: UPDATED,
    readingMinutes: 4,
    hero: { emoji: '📈', tagline: '2027년에 항공권이 비싸지는 날을 먼저 지워 두세요' },
    tableOfContents: [
      { id: 'holidays', title: '2027 연휴 달력' },
      { id: 'peak', title: '연휴 출발일별 항공권' },
      { id: 'summer', title: '여름 휴가철은 얼마나 오르나' },
      { id: 'how', title: '피하는 법' },
    ],
    sections: [
      {
        type: 'table',
        id: 'holidays',
        heading: '2027년 3일 이상 연휴',
        columns: ['연휴', '날짜', '일수'],
        rows: [
          ['신정', '1월 1~3일', '3일'],
          ['설', '2월 6~9일 (9일 대체공휴일)', '4일'],
          ['삼일절', '2월 27일~3월 1일', '3일'],
          ['노동절', '5월 1~3일 (3일 대체공휴일)', '3일'],
          ['제헌절', '7월 17~19일 (19일 대체공휴일)', '3일'],
          ['광복절', '8월 14~16일 (16일 대체공휴일)', '3일'],
          ['추석', '9월 14~16일', '3일'],
          ['개천절', '10월 2~4일 (4일 대체공휴일)', '3일'],
          ['한글날', '10월 9~11일 (11일 대체공휴일)', '3일'],
          ['성탄절', '12월 25~27일 (27일 대체공휴일)', '3일'],
        ],
        note: '출처: 우주항공청 2027년 월력요항(2026년 6월 29일 발표). 주말과 이어지는 날을 합쳐 세었어요.',
      },
      {
        type: 'table',
        id: 'peak',
        heading: '연휴 출발일별 항공권, 보통 날의 몇 배?',
        columns: ['연휴', '일본, 가장 비싼 날', '일본, 가장 싼 날', '동남아, 가장 비싼 날'],
        rows: HOLIDAY_TRIPS.map(h => [`[${h.name}](/holiday/${h.slug})`, holidayShort(h, 'jp', 'high'), holidayShort(h, 'jp', 'low'), holidayShort(h, 'sea', 'high')]),
        note: `마이리얼트립에서 ${koDate(FARES_CHECKED_AT)}에 조회한 인천 출발 왕복 최저가를 같은 달 보통 날과 견준 노선별 중간값이에요. 연휴 이름을 누르면 도시별 요금이 나와요.`,
      },
      {
        type: 'paragraph',
        id: 'summer',
        heading: '여름 휴가철은 얼마나 오르나',
        body: `7월 24일부터 8월 11일까지 출발하는 항공권은 1년 중 보통 날과 견주면 평균 일본 ${summer('jp')}, 동남아 ${summer('sea')}, ${ZONE_KR.far} ${summer('far')}예요. 설·추석·5월 연휴보다 오르는 폭이 작아요.`,
      },
      {
        type: 'list',
        id: 'how',
        heading: '피하는 법',
        ordered: true,
        items: [
          '같은 연휴라도 출발일에 따라 배수가 크게 달라요. 위 표에서 가장 싼 날을 먼저 보고 연차를 맞추세요.',
          '연차 며칠이면 며칠을 쉬는지는 [2027 연휴·연차 달력](/holiday)에 있어요.',
          '[예산 시뮬레이터](/plan)의 요금 달력에서 날짜를 누르면 그날 항공권 최저가로 총경비가 바뀌어요.',
        ],
      },
    ],
    relatedCountries: ['JP', 'VN', 'TH'],
    faq: [
      { q: '2027년 설 연휴는 언제인가요?', a: '2월 6일(토)~9일(화) 4일이에요. 설날인 2월 7일이 일요일이라 9일이 대체공휴일이에요.' },
      { q: '2027년 추석 연휴는 언제인가요?', a: '9월 14일(화)~16일(목) 3일이에요. 대체공휴일은 없어요.' },
    ],
  },
];

export function getGuideBySlug(slug: string): Guide | undefined {
  return GUIDES.find(g => g.slug === slug);
}
