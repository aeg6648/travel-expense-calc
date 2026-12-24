// Korean names for stored values. Server only: it pulls in the country, city
// and guide data, which the browser tracker does not need.

import { findPair, pairName } from '@/lib/compare';
import { getCity } from '@/lib/destinations';
import { GUIDES } from '@/lib/guides';
import { HOLIDAY_TRIPS } from '@/lib/holiday-trips';
import { getKCity, parseKoreaSlug } from '@/lib/korea';
import { nightsLabel, parseBudgetSlug, parseCostSlug } from '@/lib/seo';
import { getCountryByCode } from '@/lib/travel-data';
import { VIBES } from '@/lib/vibes';
import { REGION_KEYS } from '@/lib/usage/values';
import type { EventName } from '@/lib/usage/events';

type Names = Record<string, string>;

const countryName = (code: string) => getCountryByCode(code.toUpperCase())?.nameKR ?? code;
const cityName = (slug: string) => getCity(slug)?.nameKR ?? getKCity(slug)?.name.ko ?? slug;

// ── Pages ──

const PAGES: Names = {
  '/': '홈',
  '/app': '앱 설치 안내',
  '/compare': '도시 비교',
  '/cost': '도시별 경비 목록',
  '/course': '완성 일정 목록',
  '/en/korea': '한국 여행 계산기(영어)',
  '/ja/korea': '한국 여행 계산기(일본어)',
  '/zh/korea': '한국 여행 계산기(중국어)',
  '/en/korea-trip-cost': '한국 여행 경비 목록(영어)',
  '/guides': '가이드 목록',
  '/holiday': '연휴별 항공권 모음',
  '/mcp': 'AI 연결 안내',
  '/other': '없는 주소',
  '/plan': '예산 시뮬레이터',
  '/privacy': '개인정보처리방침',
  '/trending': '연예인 여행지',
  '/trip': '공유된 일정',
};

export function pageName(path: string): string {
  if (PAGES[path]) return PAGES[path];
  const [, root, slug = ''] = path.split('/');
  if (root === 'cost') {
    const c = parseCostSlug(slug);
    if (c?.kind === 'city') return `${c.city.nameKR} 여행 경비`;
    if (c?.kind === 'nights') return `${c.city.nameKR} ${nightsLabel(c.nights)} 경비`;
    if (c?.kind === 'couple') return `${c.city.nameKR} 2인 예산`;
  }
  if (root === 'country') return `${countryName(slug)} 여행 경비`;
  if (root === 'budget') {
    const b = parseBudgetSlug(slug);
    if (b) return `${b.amount}만원 해외여행${b.nights ? ` ${nightsLabel(b.nights)}` : ''}`;
  }
  if (root === 'holiday') return HOLIDAY_TRIPS.find(h => h.slug === slug)?.name ?? path;
  if (root === 'season') return `${slug}월 추천`;
  if (root === 'compare') {
    const pair = findPair(slug);
    if (pair) return `${pairName(pair)} 비교`;
  }
  if (root === 'course') {
    const m = /^(.+)-(\d+)n\d+d$/.exec(slug);
    if (m) return `${cityName(m[1])} ${nightsLabel(Number(m[2]))} 완성 일정`;
  }
  if (root === 'guides') return GUIDES.find(g => g.slug === slug)?.title.split(/[:?]/)[0] ?? path;
  if (path.split('/')[2] === 'korea-trip-cost') {
    const k = parseKoreaSlug(path.split('/')[3] ?? '');
    if (k) return `${regionName(k.origin.code)}에서 ${k.city.name.ko} ${k.days}일 경비(${({ en: '영어', ja: '일본어', zh: '중국어' } as Names)[root] ?? root})`;
  }
  return path;
}

const GROUPS: Names = {
  '': '홈',
  app: '앱 설치 안내',
  budget: '예산별 추천',
  compare: '도시 비교',
  cost: '도시 경비',
  country: '나라 경비',
  course: '완성 일정',
  en: '한국 여행(외국인용)',
  ja: '한국 여행(외국인용)',
  zh: '한국 여행(외국인용)',
  guides: '가이드',
  holiday: '연휴별 항공권',
  mcp: 'AI 연결 안내',
  plan: '예산 시뮬레이터',
  privacy: '개인정보처리방침',
  season: '월별 추천',
  trending: '연예인 여행지',
  trip: '공유된 일정',
};

export function pageGroup(path: string): string {
  if (path === '') return '알 수 없음';
  return GROUPS[path.split('/')[1]] ?? '없는 주소';
}

// ── Values ──

const STYLE: Names = { budget: '알뜰', standard: '표준', luxury: '프리미엄' };
const DEPART: Names = { past: '지난 날짜', '2w': '2주 안', '1m': '한 달 안', '3m': '석 달 안', '6m': '여섯 달 안', later: '여섯 달 뒤', unknown: '날짜 모름' };
const MONEY: Names = { '0': '0원', '~50': '50만원 이하', '~100': '51~100만원', '~150': '101~150만원', '~200': '151~200만원', '~300': '201~300만원', '~500': '301~500만원', '500+': '500만원 초과' };
const COUNT: Names = { '0': '0곳', '1-5': '1~5곳', '6-15': '6~15곳', '16+': '16곳 이상' };
const REGIONS: Names = Object.fromEntries(Object.entries(REGION_KEYS).map(([name, key]) => [key, name]));
const MOODS: Names = Object.fromEntries(VIBES.map(v => [v.id, v.label]));
const TAB_FROM: Names = { top: '위쪽 탭', card: '아래 카드', menu: '프로필 메뉴' };
const ACTIVITY: Names = { flight: '항공', food: '음식', activity: '활동', accommodation: '숙소', transport: '이동', other: '기타' };
const WISHES: Names = {
  food: '맛집', photo: '사진', night: '야경', shopping: '쇼핑', cafe: '카페·휴식',
  history: '역사·문화', couple: '커플', kids: '아이와', easy: '적게 걷기', rain: '비 오면 실내',
};

// Fields inside "...바꾸기" events, stored as "field:value".
const FIELDS: Record<string, { name: string; value?: (v: string) => string }> = {
  style: { name: '스타일', value: v => STYLE[v] ?? v },
  nights: { name: '기간', value: v => `${v}박` },
  depart: { name: '출발일', value: v => DEPART[v] ?? v },
  money: { name: '예산', value: v => MONEY[v] ?? v },
  adults: { name: '인원', value: v => `${v}명` },
  city: { name: '도시', value: cityName },
  origin: { name: '출발지', value: regionName },
  flight: { name: '항공 등급', value: v => ({ lcc: '최저가 항공', mid: '중간 가격', fsc: '대형 항공사', biz: '비즈니스석' })[v] ?? v },
  fare: { name: '항공 요금 직접 입력' },
  hotel: { name: '숙소 등급', value: v => ['저렴한 숙소', '3~4성급', '4성급', '5성급'][Number(v)] ?? v },
  hotel_price: { name: '1박 요금' },
  food: { name: '하루 식비' },
  transport: { name: '현지교통' },
  activities: { name: '액티비티' },
  shopping: { name: '쇼핑 예산' },
  memo: { name: '코스 메모' },
  days: { name: '일자별로 나누기' },
  total: { name: '총액 움직이기' },
  lock: { name: '항목 고정', value: v => ({ hotel: '숙소', food: '식비', transport: '현지교통', activities: '액티비티', shopping: '쇼핑' })[v] ?? v },
  view: { name: '금액 보기', value: v => ({ all: '전체', each: '1인당' })[v] ?? v },
  wish: { name: '원하는 점', value: v => WISHES[v] ?? v },
  pace: { name: '페이스', value: v => ({ relaxed: '여유', normal: '보통', packed: '빡빡' })[v] ?? v },
  day: { name: '날짜 범위' },
  sort: { name: '정렬', value: v => ({ price: '가격순', season: '제철 먼저', region: '지역별' })[v] ?? v },
  basis: { name: '금액 기준', value: v => ({ all: '전체', each: '1인당' })[v] ?? v },
  fix: { name: '예산 안 맞을 때', value: v => ({ money: '예산 늘리기', style: '알뜰로 바꾸기', nights: '기간 줄이기', unit: '원을 만원으로' })[v] ?? v },
};

const VALUES: Partial<Record<EventName, Names | ((v: string) => string)>> = {
  country_tab: TAB_FROM,
  budget_tab: TAB_FROM,
  trip_tab: TAB_FROM,
  mood: MOODS,
  country_search: v => ({ none: '결과 없음', many: '여러 곳 나옴' })[v] ?? countryName(v),
  region: REGIONS,
  country_open: countryName,
  city_pick: { all: '전체 도시' },
  spot_open: { blog: '블로그 언급 장소', map: '구글 지도 장소' },
  budget_found: COUNT,
  budget_open: countryName,
  budget_detail: countryName,
  budget_live: countryName,
  budget_sim: countryName,
  live_city: cityName,
  compare_open: { cost: '도시 경비', plan: '시뮬레이터', tool: '조건 바꿔 비교' },
  budget_more: { near: '조금 더 있으면 갈 수 있는 곳', all: '전체 펼치기' },
  compare_pick: cityName,
  compare_start: v => `${v}곳`,
  deals_sim: cityName,
  blog_open: siteName,
  deals: { ok: '가격 나옴', none: '항공·숙소 없음', error: '불러오기 실패' },
  fares: { ok: '요금 나옴', none: '요금 없는 노선', error: '불러오기 실패' },
  fare_day: v => (v === 'near' ? '며칠 옮기면 더 싼 날' : DEPART[v] ?? v),
  plan_use: { both: '항공권·숙소', flight: '항공권', stay: '숙소' },
  plan_hint: {
    'near-date': '가까운 싼 날짜', date: '가장 싼 날짜', 'first-date': '출발일 정하기', class: '항공 등급', hotel: '숙소 등급',
    nights: '기간', food: '식비', shopping: '쇼핑', fit: '예산에 맞추기',
  },
  plan_undo: { undo: '되돌리기', redo: '다시 실행', reset: '처음으로' },
  book: {
    flight: '항공권', 'flight-more': '항공권 전체 보기', stay: '숙소', 'stay-more': '숙소 전체 보기',
    tour: '투어', 'tour-more': '투어 전체 보기', klook: '클룩', hotel: '숙소(아고다)', other: '투어·숙소 검색',
  },
  plan_share: { kakao: '카카오톡', link: '링크 복사', text: '글로 복사', csv: '엑셀(CSV)', sheets: '구글 시트', notion: '노션' },
  login_blocked: { kakao: '카카오톡', naver: '네이버', instagram: '인스타그램', facebook: '페이스북', line: '라인', band: '밴드', daum: '다음', other: '그 밖의 앱' },
  login_escape: { open: '누름', copy: '주소 복사' },
  trip_save: countryName,
  act_save: ACTIVITY,
  act_edit: ACTIVITY,
  explore_save: COUNT,
  pack_use: { check: '체크', add: '항목 추가', remove: '항목 삭제', reset: '초기화' },
  theme_set: { photo: '사진', color: '색', reset: '기본으로' },
  trip_share: { named: '이름 공개', anon: '익명' },
  trip_link: { copy: '복사', open: '열어 보기', send: '공유 창으로 보냄' },
  trip_plans: { empty: '첫 화면', list: '여행 목록' },
  trip_take: { plan: '완성 일정', shared: '공유받은 일정' },
  trip_update: { named: '이름 공개', anon: '익명' },
  trip_export: { ics: '캘린더', csv: '엑셀(CSV)', text: '텍스트 복사', print: '인쇄·PDF', backup: '백업 파일' },
  trip_undo: { trip: '여행 삭제', act: '활동 삭제', route: '동선 최적화', ai: 'AI 코스 담기', explore: '장소 담기', pack: '짐 목록', move: '계정으로 옮기기' },
  trip_moved: COUNT,
  trip_unsaved: { full: '저장 공간 부족', blocked: '저장이 막힘' },
  act_find: { form: '활동 입력 화면', pick: '입력하다 고름', map: '지도에서 한꺼번에' },
  act_found: { ok: '찾음', none: '못 찾음' },
  ai_open: { button: '버튼', empty: '빈 일정 안내' },
  ai_ask: { text: '원하는 점을 넣음', empty: '그냥 요청' },
  ai_result: { ok: 'AI가 만듦', basic: '기본 코스로 대신함', error: '실패' },
  ai_save: COUNT,
  side_panel: { celeb: '연예인 여행지', season: '이번 달 추천', course: '추천 코스', tip: '여행 팁' },
  tab_info: { country: '국가로 찾기', budget: '예산으로 찾기' },
  share: { open: '버튼 누름', sent: '공유 창으로 보냄', kakao: '카카오', x: 'X', facebook: '페이스북', copy: '링크 복사' },
  shared_open: { plan: '시뮬레이터', trip: '여행 일정' },
  install: { prompt_shown: '설치 창 띄움', accepted: '설치 동의', dismissed: '설치 거절', installed: '설치됨', how: '방법 보기' },
  mcp_install: { cursor: 'Cursor', vscode: 'VS Code' },
  season_strip: pageName,
  menu: pageName,
  footer: pageName,
  link: pageName,
  place_find: pageName,
  missing: v => (v === 'other' ? '그 밖의 주소' : pageGroup(`/${v}`)),
  pv: pageName,
  out: v => (v === 'google' ? '구글(지도 포함)' : siteName(v)),
  faq: v => (v ? `${v}번째` : ''),
};

const SITES: Names = {
  chatgpt: 'ChatGPT', gemini: 'Gemini', perplexity: 'Perplexity', claude: 'Claude', copilot: 'Copilot',
  google: '구글 검색', naver: '네이버 검색', naver_blog: '네이버 블로그', naver_cafe: '네이버 카페', daum: '다음', bing: '빙',
  kakao: '카카오톡', instagram: '인스타그램', facebook: '페이스북', threads: '스레드', x: 'X(트위터)',
  youtube: '유튜브', reddit: '레딧', github: '깃허브', tistory: '티스토리', mail: '메일',
  self: '트립비 안에서 새 탭', direct: '주소 입력·앱·알 수 없음', other: '그 밖의 사이트',
};
export function siteName(key: string): string { return SITES[key] ?? key; }

export const appName = (key: string): string =>
  ({ kakao: '카카오톡 안', naver: '네이버 앱 안', instagram: '인스타그램 안', facebook: '페이스북 안', line: '라인 안', band: '밴드 안', daum: '다음 앱 안' })[key] ?? '일반 브라우저';

export const deviceName = (key: string): string => ({ m: '휴대폰', t: '태블릿', d: 'PC' })[key] ?? key;

const REGION_NAMES = new Intl.DisplayNames(['ko'], { type: 'region' });
export function regionName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '알 수 없음';
  try { return REGION_NAMES.of(code) ?? code; } catch { return code; }
}

const TOOLS: Names = {
  estimate_trip_cost: '도시 여행 경비 계산',
  find_destinations_by_budget: '예산으로 갈 곳 찾기',
  compare_destinations: '도시 경비 비교',
  get_live_deals: '실시간 최저가',
  find_cheapest_dates: '항공권이 가장 싼 날짜',
  check_trip_dates: '날짜 확인',
  get_seasonal_recommendations: '이번 달 추천',
  get_celebrity_trips: '연예인 여행지',
  list_destinations: '도시 목록',
  create_budget_plan: '시뮬레이터 링크 만들기',
  korea_trip_cost: '한국 여행 경비',
};
export const toolName = (key: string): string => TOOLS[key] ?? key;

const SERVICES: Names = {
  gemini: 'AI 코스(Gemini)',
  'vercel-gateway': 'AI 코스(Vercel)',
  photon: '장소 찾기(Photon)',
  nominatim: '장소 찾기(Nominatim)',
  rates: '환율(open.er-api.com)',
  naver: '블로그 글(네이버)',
  google: '길찾기(구글)',
  mrt: '실시간 최저가(마이리얼트립)',
};
export const serviceName = (key: string): string => SERVICES[key] ?? key;

const FAILURES: Names = { timeout: '제때 답이 없음', busy: '쓸 수 있는 횟수를 넘음', down: '연결 안 됨이나 오류', bad: '쓸 수 없는 답' };
export const failureName = (key: string): string => FAILURES[key] ?? key;

/** What a visitor picked, in words. '' when the value adds nothing. */
export function valueName(event: EventName, value: string): string {
  if (value === '') return '';
  if (event.endsWith('_set') && event !== 'theme_set') {
    const [field, choice] = value.split(':');
    const known = FIELDS[field];
    if (!known) return value;
    return choice && known.value ? `${known.name} ${known.value(choice)}` : known.name;
  }
  const names = VALUES[event];
  if (typeof names === 'function') return names(value);
  return names?.[value] ?? value;
}
