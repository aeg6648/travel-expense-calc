// Korean names for stored values. Server only: it pulls in the country, city
// and guide data, which the browser tracker does not need.

import { getCity } from '@/lib/destinations';
import { GUIDES } from '@/lib/guides';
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
  '/cost': '도시별 경비 목록',
  '/course': '완성 일정 목록',
  '/en/korea': '한국 여행 계산기(영어)',
  '/ja/korea': '한국 여행 계산기(일본어)',
  '/zh/korea': '한국 여행 계산기(중국어)',
  '/en/korea-trip-cost': '한국 여행 경비 목록(영어)',
  '/guides': '가이드 목록',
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
  if (root === 'season') return `${slug}월 추천`;
  if (root === 'course') {
    const m = /^(.+)-(\d+)n\d+d$/.exec(slug);
    if (m) return `${cityName(m[1])} ${nightsLabel(Number(m[2]))} 완성 일정`;
  }
  if (root === 'guides') return GUIDES.find(g => g.slug === slug)?.title.split(/[:?]/)[0] ?? path;
  if (path.startsWith('/en/korea-trip-cost/')) {
    const k = parseKoreaSlug(path.split('/')[3]);
    if (k) return `${regionName(k.origin.code)}에서 ${k.city.name.ko} ${k.days}일 경비(영어)`;
  }
  return path;
}

const GROUPS: Names = {
  '': '홈',
  app: '앱 설치 안내',
  budget: '예산별 추천',
  cost: '도시 경비',
  country: '나라 경비',
  course: '완성 일정',
  en: '한국 여행(외국인용)',
  ja: '한국 여행(외국인용)',
  zh: '한국 여행(외국인용)',
  guides: '가이드',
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
  flight: { name: '항공 등급', value: v => ({ lcc: '저비용항공', fsc: '대형항공', biz: '비즈니스' })[v] ?? v },
  hotel: { name: '숙소 등급', value: v => ['게스트하우스', '3성급', '4성급', '5성급'][Number(v)] ?? v },
  hotel_price: { name: '1박 요금' },
  food: { name: '하루 식비' },
  transport: { name: '현지교통' },
  activities: { name: '액티비티' },
  shopping: { name: '쇼핑 예산' },
  memo: { name: '코스 메모' },
  wish: { name: '원하는 점', value: v => WISHES[v] ?? v },
  pace: { name: '페이스', value: v => ({ relaxed: '여유', normal: '보통', packed: '빡빡' })[v] ?? v },
  day: { name: '날짜 범위' },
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
  deals_sim: cityName,
  blog_open: siteName,
  deals: { ok: '가격 나옴', none: '항공·숙소 없음', error: '불러오기 실패' },
  book: {
    flight: '항공권', 'flight-more': '항공권 전체 보기', stay: '숙소', 'stay-more': '숙소 전체 보기',
    tour: '투어', 'tour-more': '투어 전체 보기', klook: '클룩', hotel: '숙소(아고다)', other: '투어·숙소 검색',
  },
  plan_share: { kakao: '카카오톡', link: '링크 복사', csv: '엑셀(CSV)', sheets: '구글 시트', notion: '노션' },
  login_blocked: { kakao: '카카오톡', naver: '네이버', instagram: '인스타그램', facebook: '페이스북', line: '라인', band: '밴드', daum: '다음', other: '그 밖의 앱' },
  login_escape: { open: '누름', copy: '주소 복사' },
  trip_save: countryName,
  act_save: ACTIVITY,
  act_edit: ACTIVITY,
  explore_save: COUNT,
  pack_use: { check: '체크', add: '항목 추가', remove: '항목 삭제', reset: '초기화' },
  theme_set: { photo: '사진', color: '색', reset: '기본으로' },
  trip_share: { named: '이름 공개', anon: '익명' },
  trip_link: { copy: '복사', open: '열어 보기' },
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

export function regionName(code: string): string {
  if (!/^[A-Z]{2}$/.test(code)) return '알 수 없음';
  try { return new Intl.DisplayNames(['ko'], { type: 'region' }).of(code) ?? code; } catch { return code; }
}

const TOOLS: Names = {
  estimate_trip_cost: '도시 여행 경비 계산',
  find_destinations_by_budget: '예산으로 갈 곳 찾기',
  get_live_deals: '실시간 최저가',
  get_seasonal_recommendations: '이번 달 추천',
  get_celebrity_trips: '연예인 여행지',
  list_destinations: '도시 목록',
  create_budget_plan: '시뮬레이터 링크 만들기',
  korea_trip_cost: '한국 여행 경비',
};
export const toolName = (key: string): string => TOOLS[key] ?? key;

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
