// What the fare calendar can tell: pure calculations over "lowest round trip
// per departure day". No network and no data files, so the browser, the server
// and the tests share it.

import { WEEKDAY_KR, addDays, dayLabel, daysBetween, weekday } from '@/lib/days';

export interface FareDay {
  /** departure, YYYY-MM-DD */
  date: string;
  /** one adult, round trip, won */
  price: number;
  /** two-character airline code */
  airline: string;
  /** code of the credit card this fare needs, or null */
  card: string | null;
}

// ── Names ──

const AIRLINES: Record<string, string> = {
  KE: '대한항공', OZ: '아시아나항공', '7C': '제주항공', LJ: '진에어', TW: '트리니티항공', BX: '에어부산', RS: '에어서울',
  ZE: '이스타항공', RF: '에어로케이', YP: '에어프레미아', WE: '파라타항공',
  JL: '일본항공', NH: '전일본공수', MM: '피치항공', ZG: '집에어',
  CA: '중국국제항공', MU: '중국동방항공', CZ: '중국남방항공', SC: '산동항공', HO: '준야오항공', '9C': '춘추항공', NX: '에어마카오',
  CX: '캐세이퍼시픽항공', UO: '홍콩익스프레스', HX: '홍콩항공', CI: '중화항공', BR: '에바항공', JX: '스타럭스항공', IT: '타이거에어 타이완',
  SQ: '싱가포르항공', TR: '스쿠트항공', TG: '타이항공', VN: '베트남항공', VJ: '비엣젯항공', PR: '필리핀항공', '5J': '세부퍼시픽항공', Z2: '필리핀 에어아시아',
  MH: '말레이시아항공', AK: '에어아시아', D7: '에어아시아 엑스', XJ: '타이 에어아시아 엑스', OD: '바틱에어 말레이시아', GA: '가루다인도네시아항공',
  OM: 'MIAT 몽골항공', AI: '에어인디아', UA: '유나이티드항공', DL: '델타항공', AA: '아메리칸항공', AC: '에어캐나다', HA: '하와이안항공', AM: '아에로멕시코',
  QF: '콴타스항공', JQ: '젯스타항공', NZ: '에어뉴질랜드',
  AF: '에어프랑스', KL: 'KLM 네덜란드항공', LH: '루프트한자', BA: '영국항공', AY: '핀에어', LX: '스위스항공', LO: 'LOT 폴란드항공', TK: '터키항공',
  EK: '에미레이트항공', EY: '에티하드항공', QR: '카타르항공', SV: '사우디아항공', MS: '이집트항공', ET: '에티오피아항공',
};
export const airlineName = (code: string): string => AIRLINES[code] ?? code;

// Everybody else counts as a full-service airline.
const LOW_COST = new Set([
  '7C', 'LJ', 'TW', 'BX', 'RS', 'ZE', 'RF', 'YP', 'WE', 'MM', 'ZG', 'GK', 'IJ', '9C', 'UO', 'IT', 'TR', 'VJ', 'VZ', '5J', 'DG', 'Z2',
  'AK', 'D7', 'FD', 'XJ', 'QZ', 'SL', 'JT', 'JQ', '3K', '6E', 'PC', 'FZ', 'G9', 'W6', 'FR', 'U2',
]);
export const isLowCost = (code: string): boolean => LOW_COST.has(code);

const CARDS: Record<string, string> = {
  LOTTE: '롯데카드', SAMSUNG: '삼성카드', IBK: 'IBK기업은행 카드', HYUNDAI: '현대카드', KB: 'KB국민카드', SHINHAN: '신한카드',
  WOORI: '우리카드', HANA: '하나카드', BC: 'BC카드', NH: 'NH농협카드',
};
export const cardName = (code: string): string => CARDS[code] ?? '특정 카드';

// ── Small form for the cache and the network (about 2 KB instead of 27) ──

export interface FarePack {
  from: string;
  /** one number per day from `from`; 0 = no fare */
  price: number[];
  /** two characters per day */
  airline: string;
  /** one digit per day: 0 = no card, n = cards[n - 1] */
  card: string;
  cards: string[];
}

export function packFares(days: FareDay[]): FarePack | null {
  if (!days.length) return null;
  const byDate = new Map(days.map(d => [d.date, d]));
  const sorted = [...byDate.keys()].sort();
  const from = sorted[0];
  const cards = [...new Set(days.flatMap(d => (d.card ? [d.card] : [])))].slice(0, 9);
  const pack: FarePack = { from, price: [], airline: '', card: '', cards };
  for (let i = 0; i <= daysBetween(from, sorted[sorted.length - 1]); i++) {
    const d = byDate.get(addDays(from, i));
    pack.price.push(d?.price ?? 0);
    pack.airline += (d?.airline ?? '').slice(0, 2).padEnd(2, ' ');
    pack.card += d?.card ? String(cards.indexOf(d.card) + 1) : '0';
  }
  return pack;
}

/** The last day a pack covers. */
export const packEnd = (p: FarePack): string => addDays(p.from, p.price.length - 1);

export function unpackFares(p: FarePack | null | undefined): FareDay[] {
  if (!p) return [];
  return p.price.flatMap((price, i) => (price > 0 ? [{
    date: addDays(p.from, i),
    price,
    airline: p.airline.slice(i * 2, i * 2 + 2).trim(),
    card: p.cards[Number(p.card[i]) - 1] ?? null,
  }] : []));
}

// ── Statistics ──

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length === 0 ? 0 : s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface MonthStat {
  /** "2027-03" */
  month: string;
  /** days with a fare */
  days: number;
  low: FareDay;
  /** what an ordinary day of this month costs */
  median: number;
  /**
   * Low-cost airlines have not opened this month yet. What is left are the fares
   * of the big airlines, which would make the month look dear for no reason.
   */
  closed: boolean;
}

export interface WeekdayStat {
  /** 0 = Sunday */
  cheap: number;
  dear: number;
  /** how much less the cheap day costs, 12 = 12% */
  percent: number;
  /** weeks compared, and in how many of them the cheap day really was cheaper */
  weeks: number;
  held: number;
}

export interface FareStats {
  cheapest: FareDay;
  /** what an ordinary day costs, over all days that count */
  median: number;
  months: MonthStat[];
  cheapMonth: MonthStat | null;
  dearMonth: MonthStat | null;
  weekday: WeekdayStat | null;
  /** borders between the five colours */
  steps: number[];
  /** days that count (all but the closed months) */
  count: number;
}

const cheaper = (a: FareDay, b: FareDay) => (b.price < a.price ? b : a);
const lowCostShare = (days: FareDay[]) => days.filter(d => isLowCost(d.airline)).length / Math.max(1, days.length);

// A month needs this many days before it may be called the cheapest one.
const MONTH_DAYS = 10;

export function fareStats(days: FareDay[]): FareStats | null {
  if (!days.length) return null;
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  const groups = new Map<string, FareDay[]>();
  for (const d of sorted) {
    const m = d.date.slice(0, 7);
    groups.set(m, [...(groups.get(m) ?? []), d]);
  }
  // Judge "closed" against the first four months, which every airline sells.
  const usual = lowCostShare(sorted.filter(d => daysBetween(sorted[0].date, d.date) < 120));
  const keys = [...groups.keys()];
  let lastOpen = keys.length - 1;
  if (usual >= 0.3) while (lastOpen > 0 && lowCostShare(groups.get(keys[lastOpen])!) < 0.1) lastOpen--;
  const months: MonthStat[] = keys.map((month, i) => {
    const list = groups.get(month)!;
    return { month, days: list.length, low: list.reduce(cheaper), median: median(list.map(d => d.price)), closed: i > lastOpen };
  });

  const open = sorted.filter(d => d.date.slice(0, 7) <= keys[lastOpen]);
  const prices = open.map(d => d.price).sort((a, b) => a - b);
  const ranked = months.filter(m => !m.closed && m.days >= MONTH_DAYS).sort((a, b) => a.median - b.median);
  return {
    cheapest: open.reduce(cheaper),
    median: median(prices),
    months,
    cheapMonth: ranked.length > 1 ? ranked[0] : null,
    dearMonth: ranked.length > 1 ? ranked[ranked.length - 1] : null,
    weekday: weekdayStat(open),
    steps: [0.2, 0.4, 0.6, 0.8].map(q => prices[Math.floor(q * (prices.length - 1))]),
    count: open.length,
  };
}

/**
 * Whether one weekday is really cheaper than another. Days are only compared
 * inside the same week, so that a dear August does not count against Tuesdays.
 * Null unless there are at least 12 weeks, 5% between the two days and the cheap
 * day wins in 7 weeks out of 10.
 */
export function weekdayStat(days: FareDay[]): WeekdayStat | null {
  const weeks = new Map<string, number[]>();
  for (const d of days) {
    const w = weekday(d.date);
    const sunday = addDays(d.date, -w);
    const row = weeks.get(sunday) ?? [];
    row[w] = d.price;
    weeks.set(sunday, row);
  }
  const full = [...weeks.values()].filter(r => r.filter(x => x > 0).length >= 6);
  if (full.length < 12) return null;
  const level = Array.from({ length: 7 }, (_, w) =>
    median(full.filter(r => r[w] > 0).map(r => r[w] / median(r.filter(x => x > 0)))));
  const cheap = level.indexOf(Math.min(...level));
  const dear = level.indexOf(Math.max(...level));
  const both = full.filter(r => r[cheap] > 0 && r[dear] > 0);
  const held = both.filter(r => r[cheap] < r[dear]).length;
  const gap = 1 - level[cheap] / level[dear];
  if (both.length < 12 || gap < 0.05 || held / both.length < 0.7) return null;
  return { cheap, dear, percent: Math.round(gap * 100), weeks: both.length, held };
}

/** Colour of a day: 0 (cheapest fifth of all days) … 4 (dearest fifth). */
export function fareLevel(price: number, steps: number[]): number {
  if (steps[0] === steps[steps.length - 1]) return 2;
  return steps.filter(s => price > s).length;
}

/** A cheaper departure within a few days, if it is worth moving for. */
export function cheaperNear(days: FareDay[], date: string, span = 3, atLeast = 5000): FareDay | null {
  const own = days.find(d => d.date === date);
  if (!own) return null;
  const near = days.filter(d => d.date !== date && Math.abs(daysBetween(date, d.date)) <= span);
  if (!near.length) return null;
  const best = near.reduce(cheaper);
  return own.price - best.price >= atLeast ? best : null;
}

// ── Words ──

/** 256,800 → "25.7"; from a million on without decimals: "123". For the cells, in 만원. */
export function shortFare(won: number): string {
  const man = won / 10_000;
  return man >= 100 ? Math.round(man).toLocaleString('ko-KR') : String(Math.round(man * 10) / 10);
}

/** "25.7만원" */
export const manFare = (won: number): string => `${shortFare(won)}만원`;

export function monthLabel(month: string, today?: string): string {
  const year = today && month.slice(0, 4) !== today.slice(0, 4) ? `${month.slice(0, 4)}년 ` : '';
  return `${year}${Number(month.slice(5))}월`;
}

export interface FareAnswer {
  /** "3월 9일(화) 출발이 25.7만원으로 가장 싸요" */
  head: string;
  /** how that compares, the cheapest month, the weekday: only what the data shows */
  facts: string[];
}

/** The answer to "언제 가면 제일 싸?" in words, from the fares themselves. */
export function fareAnswer(s: FareStats, today: string): FareAnswer {
  const facts: string[] = [];
  const save = s.median - s.cheapest.price;
  if (save >= 5000) facts.push(`다른 날은 보통 ${manFare(s.median)}이라 ${manFare(save)} 아낄 수 있어요.`);
  if (s.cheapMonth && s.dearMonth && s.dearMonth.median > s.cheapMonth.median * 1.03) {
    facts.push(`달로 보면 ${monthLabel(s.cheapMonth.month)}이 가장 싸고(보통 ${manFare(s.cheapMonth.median)}) ${monthLabel(s.dearMonth.month)}이 가장 비싸요(${manFare(s.dearMonth.median)}).`);
  }
  if (s.weekday) {
    const { cheap, dear, percent, weeks, held } = s.weekday;
    facts.push(`${WEEKDAY_KR[cheap]}요일 출발이 ${WEEKDAY_KR[dear]}요일보다 보통 ${percent}% 싸요(${weeks}주 중 ${held}주).`);
  }
  return { head: `${dayLabel(s.cheapest.date, today)} 출발이 ${manFare(s.cheapest.price)}으로 가장 싸요`, facts };
}

export interface LongBreak { name: string; start: string; end: string; days: number }

/** Runs of three or more days off that a public holiday makes. `marks`: date → name of the holiday. */
export function longBreaks(marks: Record<string, string>): LongBreak[] {
  const off = (d: string) => d in marks || weekday(d) % 6 === 0;
  const out: LongBreak[] = [];
  for (const date of Object.keys(marks).sort()) {
    if (out.length && date <= out[out.length - 1].end) continue;
    let start = date; let end = date;
    while (off(addDays(start, -1))) start = addDays(start, -1);
    while (off(addDays(end, 1))) end = addDays(end, 1);
    out.push({ name: marks[date], start, end, days: daysBetween(start, end) + 1 });
  }
  return out.filter(b => b.days >= 3);
}

/** Weeks of a month, Sunday first; null fills the days of other months. */
export function monthGrid(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const cells: (string | null)[] = Array.from({ length: weekday(first) }, () => null);
  for (let d = first; d.slice(0, 7) === month; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}
