// What each month is good for. Everything said here can be checked:
//   weather   30-year normals (src/data/climate.json), whole degrees and days
//   events    dates announced by the organiser or the government (src/data/events.json)
//   blossom, maple, rainy season, typhoons   see lib/nature.ts
//   fares     measured per departure day (lib/fares.ts), filled in by the code below
// scripts/data/check-season.mjs compares the numbers in these texts with the
// data; run it after a change here or a new weather file.

import GOOD from '@/data/good-months.json';
import { CITIES, mainCities } from '@/lib/destinations';
import { averageLevel, dayFareFactor, seasonLevel, type FareZone } from '@/lib/fares';
import { ieyo } from '@/lib/ko';

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonPick {
  city: string;     // City.slug
  emoji: string;
  reason: string;
}

export interface MonthGuide {
  month: number;         // 1-12
  season: SeasonKey;
  label: string;         // "11월 · 늦가을"
  headline: string;      // hero line
  sub: string;
  picks: SeasonPick[];
  avoid: { label: string; reason: string }[];
  alert: { emoji: string; title: string; body: string };
  /** country codes whose cities mostly have good weather this month (for badges/sorting) */
  inSeason: string[];
}

// ── Weather ──

const GOOD_MONTHS = GOOD as Record<string, number[] | undefined>;

/** Months (1-12) in which the usual weather of a city suits a trip best; null when no normals are published for it. */
export function goodWeather(slug: string): number[] | null {
  return GOOD_MONTHS[slug] ?? null;
}

/** At least half the cities of a country (without the islands of the US) have one of their best months. */
export function goodInMost(code: string, month: number): boolean {
  const all = mainCities(code).filter(c => goodWeather(c.slug));
  return all.length > 0 && all.filter(c => goodWeather(c.slug)!.includes(month)).length * 2 >= all.length;
}

const COUNTRY_CODES = [...new Set(CITIES.map(c => c.countryCode))];

// ── Fares, in words ──

/** "보통 날의 1.4배", "보통 날의 1.4~1.6배"; "보통 날 수준" when no day is 10% dearer. */
function times(zone: FareZone, ...dates: string[]): string {
  const f = dates.map(d => Math.round(dayFareFactor(d, zone) * 10) / 10);
  const [low, high] = [Math.min(...f), Math.max(...f)];
  if (high <= 1.1) return '보통 날 수준';
  return low === high ? `보통 날의 ${high.toFixed(1)}배` : `보통 날의 ${low.toFixed(1)}~${high.toFixed(1)}배`;
}

/** A month against the middle of the year, in percent: -11, 13. */
function against(zone: FareZone, month: number): number {
  return Math.round((seasonLevel(zone, month - 1) - 1) * 100);
}

const level = (zone: FareZone, from: string, to: string) => `${averageLevel(zone, from, to).toFixed(1)}배`;

const GUIDES: Omit<MonthGuide, 'inSeason'>[] = [
  {
    month: 1, season: 'winter', label: '1월 · 한겨울',
    headline: '한겨울엔 따뜻한 남쪽, 아니면 아예 눈 속으로',
    sub: '방콕과 치앙마이는 비 오는 날이 한 달에 하루 이틀이고, 삿포로는 낮에도 0° 안팎이에요.',
    picks: [
      { city: 'bangkok', emoji: '🌤️', reason: '비 오는 날 2일, 낮 33°' },
      { city: 'chiangmai', emoji: '🏞️', reason: '비 오는 날 1일, 밤 16°' },
      { city: 'hongkong', emoji: '🏙️', reason: '비 오는 날 3일, 낮 19°' },
      { city: 'sapporo', emoji: '❄️', reason: '눈 구경하기 좋은 때, 눈·비 오는 날 18일' },
      { city: 'sydney', emoji: '☀️', reason: '남반구 한여름, 낮 27°' },
    ],
    avoid: [
      { label: '발리', reason: '우기라 비 오는 날이 27일' },
      { label: '다낭', reason: '아직 비 오는 날이 14일' },
    ],
    alert: {
      emoji: '🧧', title: '설 연휴 항공권',
      body: `2027년 설 연휴는 2월 6~9일이에요. 5일(금)과 6일(토) 출발은 일본이 ${times('jp', '2027-02-05', '2027-02-06')}, 동남아가 ${ieyo(times('sea', '2027-02-05', '2027-02-06'))}. 하루 이틀 앞뒤로 옮기면 차이가 커요.`,
    },
  },
  {
    month: 2, season: 'winter', label: '2월 · 늦겨울',
    headline: '남쪽은 비가 가장 적은 달, 북쪽은 눈축제',
    sub: '푸켓은 비 오는 날이 2일로 1년 중 가장 적고, 삿포로 눈축제는 2027년 2월 4~11일이에요.',
    picks: [
      { city: 'sapporo', emoji: '⛄', reason: '눈축제 2월 4~11일(2027년)' },
      { city: 'phuket', emoji: '🏖️', reason: '비 오는 날 2일, 낮 34°' },
      { city: 'danang', emoji: '🌊', reason: '비 오는 날 7일, 낮 26°' },
      { city: 'kotakinabalu', emoji: '🌅', reason: '비 오는 날 7일, 낮 31°' },
      { city: 'auckland', emoji: '🥝', reason: '남반구 여름 끝, 낮 24°' },
    ],
    avoid: [
      { label: '발리', reason: '아직 우기라 비 오는 날이 22일' },
      { label: '대만·베트남·홍콩 설 연휴', reason: '2027년에는 2월 4~10일 무렵 현지도 길게 쉬어요' },
    ],
    alert: {
      emoji: '🗓️', title: '삼일절 사흘 연휴',
      body: `2027년 3월 1일이 월요일이라 2월 27일부터 사흘을 쉬어요. 26일(금) 출발은 일본이 ${times('jp', '2027-02-26')}, 동남아는 ${ieyo(times('sea', '2027-02-26'))}.`,
    },
  },
  {
    month: 3, season: 'spring', label: '3월 · 초봄',
    headline: '벚꽃은 3월 말부터, 그 전엔 비 적은 남쪽',
    sub: '벚꽃은 평년에 후쿠오카가 3월 22일, 도쿄가 24일에 피기 시작해 둘 다 31일에 만개해요.',
    picks: [
      { city: 'fukuoka', emoji: '🌸', reason: '벚꽃 만개 3월 31일(평년)' },
      { city: 'tokyo', emoji: '🌸', reason: '벚꽃 만개 3월 31일(평년)' },
      { city: 'cebu', emoji: '🏝️', reason: '비 오는 날 7일, 낮 31°' },
      { city: 'kaohsiung', emoji: '🌴', reason: '비 오는 날 4일, 낮 27°' },
      { city: 'dubai', emoji: '🏜️', reason: '비 오는 날 4일, 낮 28°' },
    ],
    avoid: [
      { label: '하노이', reason: '비 오는 날이 18일로 1년 중 가장 많은 편' },
      { label: '발리 녜피(2027년 3월 8일)', reason: '공항이 24시간 닫아요' },
    ],
    alert: {
      emoji: '🌸', title: '벚꽃은 해마다 며칠씩 달라요',
      body: '도쿄 만개일은 평년 3월 31일인데 최근 3년은 4월 4일, 3월 30일, 3월 28일이었어요(일본 기상청). 날짜를 하루에 맞추지 말고 앞뒤로 여유를 두세요.',
    },
  },
  {
    month: 4, season: 'spring', label: '4월 · 봄',
    headline: '교토 벚꽃 만개, 네덜란드 튤립, 태국 물축제',
    sub: '교토와 오사카 벚꽃은 평년 4월 4일에 만개하고, 송끄란은 4월 13~15일이에요.',
    picks: [
      { city: 'kyoto', emoji: '🌸', reason: '벚꽃 만개 4월 4일(평년)' },
      { city: 'shanghai', emoji: '🏙️', reason: '비 오는 날 8일, 낮 20°' },
      { city: 'bangkok', emoji: '💦', reason: '송끄란 4월 13~15일' },
      { city: 'amsterdam', emoji: '🌷', reason: '쾨켄호프 5월 9일까지(2027년)' },
      { city: 'athens', emoji: '🏛️', reason: '비 오는 날 8일, 낮 20°' },
    ],
    avoid: [
      { label: '방콕·치앙마이 한낮', reason: '낮 36~37°로 1년 중 가장 더워요' },
      { label: '4월 30일(금) 출발', reason: `5월 연휴 앞이라 일본 항공권이 ${times('jp', '2027-04-30')}` },
    ],
    alert: {
      emoji: '🗓️', title: '5월 연휴 항공권',
      body: `노동절이 토요일이라 5월 3일이 대체공휴일이에요. 4월 30일(금)~5월 2일(일) 출발은 일본이 ${times('jp', '2027-04-30', '2027-05-01', '2027-05-02')}, 동남아가 ${ieyo(times('sea', '2027-04-30', '2027-05-01', '2027-05-02'))}.`,
    },
  },
  {
    month: 5, season: 'spring', label: '5월 · 늦봄',
    headline: '유럽은 낮 20° 안팎, 일본은 장마 오기 전',
    sub: '로마는 낮 23°에 비 오는 날이 5일이에요. 오사카 장마는 평년 6월 6일에 시작해서 5월은 그 전이에요.',
    picks: [
      { city: 'rome', emoji: '🍝', reason: '비 오는 날 5일, 낮 23°' },
      { city: 'barcelona', emoji: '🌞', reason: '비 오는 날 5일, 낮 22°' },
      { city: 'prague', emoji: '🏰', reason: '비 오는 날 9일, 낮 20°' },
      { city: 'osaka', emoji: '🌿', reason: '장마 전, 낮 25°' },
      { city: 'qingdao', emoji: '🍺', reason: '비 오는 날 5일, 낮 21°' },
    ],
    avoid: [
      { label: '5월 1~2일 출발', reason: `연휴라 일본 항공권이 ${times('jp', '2027-05-01', '2027-05-02')}` },
      { label: '일본 골든위크(4월 29일~5월 5일)', reason: '5월 1~5일은 현지도 5일 연휴' },
    ],
    alert: {
      emoji: '🪷', title: '부처님오신날 징검다리',
      body: `2027년 5월 13일이 목요일이라 14일 하루를 쉬면 나흘이에요. 13일 출발은 일본이 ${times('jp', '2027-05-13')}, 동남아는 ${ieyo(times('sea', '2027-05-13'))}.`,
    },
  },
  {
    month: 6, season: 'summer', label: '6월 · 초여름',
    headline: '장마는 피해서, 북쪽이나 건기의 발리로',
    sub: '도쿄·오사카 장마는 평년 6월 6~7일에 시작해 7월 19일에 끝나요. 홋카이도는 장마 발표가 없는 지역이에요.',
    picks: [
      { city: 'sapporo', emoji: '💜', reason: '장마 없음, 낮 22°' },
      { city: 'bali', emoji: '🏄', reason: '비 오는 날 6일, 낮 31°' },
      { city: 'istanbul', emoji: '🕌', reason: '비 오는 날 5일, 낮 26°' },
      { city: 'losangeles', emoji: '🌴', reason: '비 오는 날 1일, 낮 26°' },
      { city: 'london', emoji: '🌳', reason: '비 오는 날 9일, 낮 21°' },
    ],
    avoid: [
      { label: '도쿄·오사카·후쿠오카', reason: '장마(평년 6월 4~7일부터 7월 19일까지)' },
      { label: '오키나와', reason: '장마(평년 5월 10일~6월 21일)' },
      { label: '홍콩·타이베이', reason: '비 오는 날이 16일' },
    ],
    alert: {
      emoji: '💸', title: '항공권이 싼 달',
      body: `지금 파는 요금으로는 일본과 동남아 모두 6월 출발이 가장 싸요. 보통 달보다 일본은 ${-against('jp', 6)}%, 동남아는 ${-against('sea', 6)}% 낮아요.`,
    },
  },
  {
    month: 7, season: 'summer', label: '7월 · 한여름',
    headline: '시원한 북쪽, 아니면 건기의 발리',
    sub: '삿포로는 낮 25°로 도쿄보다 5° 낮고, 발리는 비 오는 날이 4일이에요.',
    picks: [
      { city: 'sapporo', emoji: '🌻', reason: '낮 25°, 후라노 라벤더 철' },
      { city: 'bali', emoji: '🌅', reason: '비 오는 날 4일, 낮 30°' },
      { city: 'ulaanbaatar', emoji: '🐎', reason: '나담 축제 7월 11~13일' },
      { city: 'vancouver', emoji: '🐋', reason: '낮 22°, 고래 보는 철' },
      { city: 'interlaken', emoji: '🚠', reason: '낮 24°, 산악 케이블카 운행' },
    ],
    avoid: [
      { label: '홍콩·타이베이', reason: '낮 32~35°에 비 오는 날이 12~16일' },
      { label: '두바이', reason: '낮 41°' },
      { label: '7월 16일(금) 출발', reason: `제헌절 연휴 앞이라 일본 항공권이 ${times('jp', '2027-07-16')}` },
    ],
    alert: {
      emoji: '🔥', title: '여름 휴가철 항공권',
      body: `7월 24일~8월 11일 출발은 1년 중 보통 날과 견주면 평균 일본 ${level('jp', '2027-07-24', '2027-08-11')}, 동남아 ${level('sea', '2027-07-24', '2027-08-11')}, 장거리 ${level('far', '2027-07-24', '2027-08-11')}예요. 연휴보다는 오르는 폭이 작아요.`,
    },
  },
  {
    month: 8, season: 'summer', label: '8월 · 늦여름',
    headline: '태풍 길은 피하고, 시원하거나 건조한 곳으로',
    sub: '오키나와는 8월에 태풍이 가장 잦아요(평년 2.2개). 삿포로는 낮 26°, 발리는 비 오는 날이 4일이에요.',
    picks: [
      { city: 'sapporo', emoji: '🌾', reason: '낮 26°, 도쿄보다 5° 낮음' },
      { city: 'bali', emoji: '🏝️', reason: '비 오는 날 4일, 낮 30°' },
      { city: 'queenstown', emoji: '🎿', reason: '스키장 10월 초까지' },
      { city: 'sanfrancisco', emoji: '🌉', reason: '비 오는 날 1일, 낮 20°' },
      { city: 'nice', emoji: '⛱️', reason: '비 오는 날 2일, 낮 28°' },
    ],
    avoid: [
      { label: '오키나와', reason: '태풍이 1년 중 가장 잦은 달(평년 2.2개)' },
      { label: '타이베이·가오슝', reason: '대만에 태풍이 가장 많이 온 달' },
      { label: '8월 12~14일 출발', reason: `광복절 연휴 앞이라 일본 항공권이 ${times('jp', '2027-08-12', '2027-08-13', '2027-08-14')}` },
    ],
    alert: {
      emoji: '🌀', title: '태풍 철',
      body: '평년에 태풍이 다가오는 횟수는 오키나와가 8월 2.2개·9월 1.9개, 규슈 북부가 8월과 9월 1.1개씩이에요(일본 기상청). 필리핀은 7~10월이 태풍 절정이에요(필리핀 기상청). 무료 취소 숙소로 잡아 두면 옮기기 쉬워요.',
    },
  },
  {
    month: 9, season: 'autumn', label: '9월 · 초가을',
    headline: '더위 꺾이는 남유럽과 베이징, 추석은 미리',
    sub: '로마는 낮 26°에 비 오는 날 5일, 베이징은 낮 27°에 5일이에요.',
    picks: [
      { city: 'rome', emoji: '🍝', reason: '비 오는 날 5일, 낮 26°' },
      { city: 'athens', emoji: '🏛️', reason: '비 오는 날 3일, 낮 29°' },
      { city: 'beijing', emoji: '🏯', reason: '비 오는 날 5일, 낮 27°' },
      { city: 'munich', emoji: '🍺', reason: '옥토버페스트 9월 18일 시작' },
      { city: 'bali', emoji: '🌴', reason: '비 오는 날 8일, 낮 31°' },
    ],
    avoid: [
      { label: '9월 11~15일 출발', reason: `추석 앞뒤라 일본 항공권이 ${times('jp', '2027-09-11', '2027-09-12', '2027-09-13', '2027-09-14', '2027-09-15')}` },
      { label: '오키나와', reason: '태풍 철(9월 평년 1.9개)' },
    ],
    alert: {
      emoji: '🌕', title: '추석 연휴 항공권',
      body: `2027년 추석은 9월 14~16일(화~목)이에요. 11~15일 출발은 일본이 ${times('jp', '2027-09-11', '2027-09-12', '2027-09-13', '2027-09-14', '2027-09-15')}, 동남아가 ${ieyo(times('sea', '2027-09-11', '2027-09-12', '2027-09-13', '2027-09-14', '2027-09-15'))}. 17일(금)에는 일본이 ${times('jp', '2027-09-17')}로 내려가요.`,
    },
  },
  {
    month: 10, season: 'autumn', label: '10월 · 가을',
    headline: '덥지도 춥지도 않은 달, 가까운 일본과 중국부터',
    sub: '후쿠오카는 낮 24°에 비 오는 날 7일, 상하이는 낮 23°에 5일이에요.',
    picks: [
      { city: 'fukuoka', emoji: '🍜', reason: '비 오는 날 7일, 낮 24°' },
      { city: 'hongkong', emoji: '🏙️', reason: '비 오는 날 5일, 낮 28°' },
      { city: 'shanghai', emoji: '🥟', reason: '비 오는 날 5일, 낮 23°' },
      { city: 'toronto', emoji: '🍁', reason: '단풍 절정 10월 중·하순' },
      { city: 'osaka', emoji: '🐙', reason: '비 오는 날 8일, 낮 24°' },
    ],
    avoid: [
      { label: '다낭', reason: '비가 가장 많은 달(658mm), 9~11월은 홍수가 잦아요' },
      { label: '10월 1~2일, 7~9일 출발', reason: `연휴 앞이라 일본 항공권이 ${times('jp', '2027-10-01', '2027-10-02', '2027-10-07', '2027-10-08', '2027-10-09')}` },
      { label: '중국 국경절(10월 1~7일)', reason: '중국 전역이 7일 연속 쉬어요' },
    ],
    alert: {
      emoji: '🗓️', title: '10월 연휴 두 번',
      body: `개천절과 한글날이 모두 주말이라 4일과 11일 월요일이 대체공휴일이에요. 금요일인 1일과 8일 출발은 일본이 ${times('jp', '2027-10-01', '2027-10-08')}, 동남아는 ${ieyo(times('sea', '2027-10-01', '2027-10-08'))}.`,
    },
  },
  {
    month: 11, season: 'autumn', label: '11월 · 늦가을',
    headline: '도쿄 단풍, 아니면 비가 그친 태국 북부',
    sub: '도쿄 단풍은 평년 11월 28일, 교토는 12월 5일이에요. 치앙마이는 비 오는 날이 3일로 줄어요.',
    picks: [
      { city: 'tokyo', emoji: '🍁', reason: '단풍 11월 28일(평년)' },
      { city: 'osaka', emoji: '🍂', reason: '비 오는 날 6일, 낮 18°' },
      { city: 'hongkong', emoji: '🌤️', reason: '비 오는 날 3일, 낮 25°' },
      { city: 'chiangmai', emoji: '🏮', reason: '비 오는 날 3일, 밤 20°' },
      { city: 'dubai', emoji: '🏜️', reason: '비 거의 없음, 낮 31°' },
    ],
    avoid: [
      { label: '다낭·나트랑', reason: '비 오는 날이 18~21일' },
      { label: '발리', reason: '비 오는 날이 16일로 우기 시작' },
    ],
    alert: {
      emoji: '🍁', title: '교토 단풍은 12월 초',
      body: '일본 기상청이 관측하는 교토 단풍나무는 평년 12월 5일에 물들고, 최근 4년은 12월 7~20일이었어요. 11월에 간다면 11월 23일~12월 3일이었던 도쿄가 더 맞아요.',
    },
  },
  {
    month: 12, season: 'winter', label: '12월 · 초겨울',
    headline: '비가 그친 방콕, 초순까지 단풍인 교토',
    sub: '방콕은 비 오는 날이 하루뿐이고, 교토 단풍은 평년 12월 5일에 물들어요.',
    picks: [
      { city: 'bangkok', emoji: '☀️', reason: '비 오는 날 1일, 낮 32°' },
      { city: 'kaohsiung', emoji: '🌴', reason: '비 오는 날 3일, 낮 25°' },
      { city: 'kyoto', emoji: '🍁', reason: '단풍 12월 5일(평년)' },
      { city: 'prague', emoji: '🎄', reason: '크리스마스 마켓' },
      { city: 'sydney', emoji: '🎆', reason: '낮 27°, 새해 불꽃놀이' },
    ],
    avoid: [
      { label: '발리', reason: '우기라 비 오는 날이 22일' },
      { label: '다낭', reason: '비 오는 날이 21일' },
      { label: '세부', reason: '비 오는 날이 14일' },
    ],
    alert: {
      emoji: '🎄', title: '2027년 성탄절은 사흘 연휴',
      body: '2027년 12월 25일이 토요일이라 27일 월요일이 대체공휴일이에요. 토요일부터 월요일까지 사흘을 쉬어요.',
    },
  },
];

export const MONTH_GUIDES: MonthGuide[] = GUIDES.map(g => ({ ...g, inSeason: COUNTRY_CODES.filter(code => goodInMost(code, g.month)) }));

/** Current month (1-12) in Korea, regardless of server/client timezone. */
export function koreaMonth(d: Date = new Date()): number {
  const kst = new Date(d.getTime() + 9 * 3600 * 1000);
  return kst.getUTCMonth() + 1;
}

export function getMonthGuide(month?: number): MonthGuide {
  const m = month ?? koreaMonth();
  return MONTH_GUIDES[(m - 1 + 12) % 12];
}
