// Dates nature sets: cherry blossom, maple, the rainy season and typhoons.
// Normals are averages of 1991-2020; the years after them show how far a single
// year can be off. Server only.
//
// Sources (read 2026-12-24)
//   일본 기상청      벚꽃·단풍 관측, 장마(梅雨) 평년, 태풍 접근 수 평년
//   대만 중앙기상서  1911~2025년에 대만에 온 태풍
//   세계기상기구 세계기상정보서비스, 다낭시
//   토론토·밴쿠버 관광청, 팜 도미타

import { addDays } from '@/lib/days';

export interface Nature {
  /** cherry blossom: usual first and full bloom, "MM-DD"; full bloom of the last years */
  sakura?: { name: string; open: string; full: string; recent: string[] };
  /** day the observed maple has turned red */
  maple?: { usual: string; recent: string[] };
  /** rainy season (장마), usual start and end */
  rainy?: [string, string];
  /** typhoons that come near in a usual year, by month (1-12); only months with one or more are worth a line */
  typhoon?: { area: string; months: Record<number, number> };
}

const SOURCE = {
  sakura: { org: '일본 기상청', url: 'https://www.data.jma.go.jp/sakura/data/sakura004_07.html' },
  maple: { org: '일본 기상청', url: 'https://www.data.jma.go.jp/sakura/data/ruinenchi/015.csv' },
  rainy: { org: '일본 기상청', url: 'https://www.data.jma.go.jp/cpd/baiu/index.html' },
  jma: { org: '일본 기상청', url: 'https://www.data.jma.go.jp/yoho/typhoon/statistics/average/average.html' },
  cwa: { org: '대만 중앙기상서', url: 'https://www.cwa.gov.tw/V8/C/K/Encyclopedia/typhoon/typhoon-38.txt' },
  pagasa: { org: '필리핀 기상청', url: 'https://bagong.pagasa.dost.gov.ph/climate/tropical-cyclone-information' },
  danang: { org: '다낭시', url: 'https://danang.gov.vn/vi/w/dac-diem-khi-hau' },
  toronto: { org: '토론토 관광청', url: 'https://www.destinationtoronto.com/plan-your-trip/seasons/fall' },
  vancouver: { org: '밴쿠버 관광청', url: 'https://www.destinationvancouver.com/inspirations/whale-watching-season-in-vancouver' },
  furano: { org: '팜 도미타', url: 'https://www.farm-tomita.co.jp/farm/flower_guide.asp?id=4' },
} as const;

const KINKI = { area: '긴키 지방', months: { 5: 0.1, 6: 0.3, 7: 0.6, 8: 0.7, 9: 1.1, 10: 0.7 } };

export const NATURE: Record<string, Nature | undefined> = {
  tokyo: {
    sakura: { name: '벚꽃', open: '03-24', full: '03-31', recent: ['2024-04-04', '2025-03-30', '2026-03-28'] },
    maple: { usual: '11-28', recent: ['2023-11-29', '2024-12-03', '2025-11-23', '2026-11-30'] },
    rainy: ['06-07', '07-19'],
    typhoon: { area: '간토 지방', months: { 6: 0.2, 7: 0.4, 8: 0.8, 9: 1.2, 10: 0.7 } },
  },
  osaka: {
    sakura: { name: '벚꽃', open: '03-27', full: '04-04', recent: ['2024-04-06', '2025-04-04', '2026-04-03'] },
    maple: { usual: '12-01', recent: ['2023-12-05', '2024-12-10', '2025-12-04', '2026-12-09'] },
    rainy: ['06-06', '07-19'], typhoon: KINKI,
  },
  kyoto: {
    sakura: { name: '벚꽃', open: '03-26', full: '04-04', recent: ['2024-04-05', '2025-04-05', '2026-03-30'] },
    maple: { usual: '12-05', recent: ['2023-12-13', '2024-12-20', '2025-12-10', '2026-12-07'] },
    rainy: ['06-06', '07-19'], typhoon: KINKI,
  },
  fukuoka: {
    sakura: { name: '벚꽃', open: '03-22', full: '03-31', recent: ['2024-04-02', '2025-03-28', '2026-04-03'] },
    maple: { usual: '12-01', recent: ['2023-11-30', '2024-12-06', '2025-12-01', '2026-12-07'] },
    rainy: ['06-04', '07-19'],
    typhoon: { area: '규슈 북부', months: { 5: 0.1, 6: 0.3, 7: 0.8, 8: 1.1, 9: 1.1, 10: 0.4 } },
  },
  sapporo: {
    sakura: { name: '벚꽃', open: '05-01', full: '05-06', recent: ['2024-04-24', '2025-04-27', '2026-04-24'] },
    maple: { usual: '10-28', recent: ['2023-11-10', '2024-11-11', '2025-11-06', '2026-11-09'] },
    typhoon: { area: '홋카이도', months: { 6: 0.1, 7: 0.2, 8: 0.7, 9: 0.7, 10: 0.2 } },
  },
  okinawa: {
    sakura: { name: '히칸자쿠라(오키나와 벚꽃)', open: '01-16', full: '02-04', recent: ['2024-02-05', '2026-02-03'] },
    rainy: ['05-10', '06-21'],
    typhoon: { area: '오키나와', months: { 5: 0.4, 6: 0.6, 7: 1.5, 8: 2.2, 9: 1.9, 10: 1.1, 11: 0.3 } },
  },
};

/** Facts that hold for whole months (1-12). */
const MONTH_FACTS: { cities: string[]; months: number[]; kind: 'good' | 'care'; text: string; from: keyof typeof SOURCE }[] = [
  { cities: ['cebu', 'boracay', 'manila'], months: [7, 8, 9, 10], kind: 'care', text: '필리핀은 7~10월에 태풍이 가장 잦아요.', from: 'pagasa' },
  { cities: ['taipei', 'kaohsiung'], months: [7, 8, 9], kind: 'care', text: '대만은 7~9월에 태풍이 가장 많이 와요. 1911~2025년에 온 382개 가운데 301개가 이때였어요.', from: 'cwa' },
  { cities: ['danang'], months: [9, 10, 11], kind: 'care', text: '다낭은 9~11월에 홍수가 자주 나요. 10월은 비가 658mm로 1년 중 가장 많아요.', from: 'danang' },
  { cities: ['toronto'], months: [10], kind: 'good', text: '단풍은 10월 중순부터 하순까지가 절정이에요.', from: 'toronto' },
  { cities: ['vancouver'], months: [5, 6, 7, 8, 9], kind: 'good', text: '고래를 보기 좋은 철이에요(4~10월 운행, 5~9월이 절정).', from: 'vancouver' },
  { cities: ['sapporo'], months: [7], kind: 'good', text: '후라노 라벤더는 7월 상순부터 중순까지가 가장 좋아요.', from: 'furano' },
];

export interface NatureLine {
  id: string;
  /** good: a reason to go; care: something to plan around */
  kind: 'good' | 'care';
  emoji: string;
  title: string;
  text: string;
  org: string;
  url: string;
}

const md = (iso: string) => `${Number(iso.slice(-5, -3))}월 ${Number(iso.slice(-2))}일`;

/** "3월 28일~4월 4일": how far the last years were apart. */
function spread(dates: string[]): string {
  const days = dates.map(d => d.slice(5)).sort();
  return days[0] === days[days.length - 1] ? md(days[0]) : `${md(days[0])}~${md(days[days.length - 1])}`;
}

/** How the last years are introduced: "최근 3년 만개일은 ...". Okinawa has no record for one year. */
const lastYears = (dates: string[]) => `${dates.map(d => d.slice(0, 4)).join('·')}년`;

function line(n: Nature, id: 'sakura' | 'maple' | 'rainy'): NatureLine | null {
  if (id === 'sakura' && n.sakura) {
    const { name, open, full, recent } = n.sakura;
    return { id, kind: 'good', emoji: '🌸', title: `${name} 철`, text: `평년에 ${md(open)}부터 피어 ${md(full)}에 만개해요. ${lastYears(recent)} 만개일은 ${spread(recent)}이었어요.`, ...SOURCE.sakura };
  }
  if (id === 'maple' && n.maple) {
    const { usual, recent } = n.maple;
    return { id, kind: 'good', emoji: '🍁', title: '단풍 철', text: `기상청이 보는 단풍나무는 평년 ${md(usual)}에 물들어요. 최근 ${recent.length}년은 ${spread(recent)}이었어요.`, ...SOURCE.maple };
  }
  if (id === 'rainy' && n.rainy) {
    return { id, kind: 'care', emoji: '☔', title: '장마철', text: `평년 장마는 ${md(n.rainy[0])}~${md(n.rainy[1])}이에요.`, ...SOURCE.rainy };
  }
  return null;
}

const factLine = (f: (typeof MONTH_FACTS)[number]): NatureLine => ({
  id: `fact-${f.from}`, kind: f.kind, emoji: f.kind === 'good' ? '✨' : '🌀', title: f.kind === 'good' ? '이맘때 볼거리' : '이맘때 주의', text: f.text, ...SOURCE[f.from],
});

/** What the days from `from` to `to` (YYYY-MM-DD) mean in one city. `month` is the month (1-12) most of them are in. */
export function natureDuring(slug: string, from: string, to: string, month: number): NatureLine[] {
  const n = NATURE[slug];
  const out: (NatureLine | null)[] = [];
  if (n) {
    // A trip over New Year touches two years.
    for (const y of new Set([from.slice(0, 4), to.slice(0, 4)])) {
      const hit = (a: string, b: string) => a <= to && b >= from;
      if (n.sakura && hit(addDays(`${y}-${n.sakura.open}`, -3), addDays(`${y}-${n.sakura.full}`, 7))) out.push(line(n, 'sakura'));
      if (n.maple && hit(addDays(`${y}-${n.maple.usual}`, -7), addDays(`${y}-${n.maple.usual}`, 14))) out.push(line(n, 'maple'));
      if (n.rainy && hit(`${y}-${n.rainy[0]}`, `${y}-${n.rainy[1]}`)) out.push(line(n, 'rainy'));
    }
    const storms = n.typhoon?.months[month] ?? 0;
    if (n.typhoon && storms >= 1) out.push({ id: 'typhoon', kind: 'care', emoji: '🌀', title: '태풍 철', text: `${n.typhoon.area}에는 평년 ${month}월에 태풍이 ${storms}개 다가와요. 무료 취소 숙소가 안전해요.`, ...SOURCE.jma });
  }
  out.push(...MONTH_FACTS.filter(f => f.cities.includes(slug) && f.months.includes(month)).map(factLine));
  return out.filter((l): l is NatureLine => l !== null);
}

/** Everything of the year in one city, in the order of the calendar. */
export function natureOfYear(slug: string): NatureLine[] {
  const n = NATURE[slug];
  const out: (NatureLine | null)[] = [];
  if (n) {
    out.push(line(n, 'sakura'), line(n, 'rainy'));
    if (n.typhoon) {
      const all = Object.entries(n.typhoon.months).map(([m, x]) => ({ m: Number(m), x })).sort((a, b) => b.x - a.x);
      const [top, next] = [...all.slice(0, 2)].sort((a, b) => a.m - b.m);
      const sum = Math.round(all.reduce((a, b) => a + b.x, 0) * 10) / 10;
      out.push({ id: 'typhoon', kind: 'care', emoji: '🌀', title: '태풍 철', text: `${n.typhoon.area}에는 평년에 태풍이 한 해 ${sum}개쯤 다가와요. ${top.m}월(${top.x}개)과 ${next.m}월(${next.x}개)이 가장 잦아요.`, ...SOURCE.jma });
    }
    out.push(line(n, 'maple'));
  }
  out.push(...MONTH_FACTS.filter(f => f.cities.includes(slug)).map(factLine));
  return out.filter((l): l is NatureLine => l !== null);
}
