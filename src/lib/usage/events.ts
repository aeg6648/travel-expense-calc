// Usage tracking: the list of everything that may be recorded.
//
// How it works
//   1. UsageTracker (root layout) listens for clicks and field changes on the
//      whole page. An element opts in with data-u="<event name>" and, when the
//      choice matters, data-v="<value>".
//   2. Things that are not clicks (live fares arrived, a trip was saved) are
//      noted with track() from '@/lib/usage/client'.
//   3. POST /api/usage checks every event against this list and keeps it in
//      Redis for 90 days. A name that is not listed here is thrown away.
//   4. /usage shows the numbers to the site owner.
//
// Rule: a value is always something the site offered (a country code, a
// button, a price range). Text that a visitor typed is never recorded.
// The privacy page describes all of this; keep the two in step.

export type AreaId =
  | 'country' | 'budget' | 'live' | 'plan' | 'trip' | 'ai'
  | 'login' | 'home' | 'share' | 'app' | 'korea' | 'nav';

export const AREAS: Record<AreaId, string> = {
  country: '국가로 찾기',
  budget: '예산으로 찾기',
  live: '실시간 최저가·예약',
  plan: '예산 시뮬레이터',
  trip: '내 여행 일정',
  ai: 'AI 코스 추천',
  login: '로그인',
  home: '홈 추천·안내',
  share: '공유·복사',
  app: '앱 설치·문의',
  korea: '한국 여행 계산기(외국인용)',
  nav: '링크·읽을거리',
};

export interface EventDef {
  area: AreaId;
  label: string;
  /**
   * 'result': the site answered something; not counted as the visitor using a
   * feature. 'page': page views and the time spent on them.
   */
  kind?: 'result' | 'page';
}

const defs = {
  // Pages
  pv: { area: 'nav', label: '페이지 열기', kind: 'page' },
  leave: { area: 'nav', label: '머문 시간', kind: 'page' },

  // 국가로 찾기
  country_tab: { area: 'country', label: '국가 탭 누르기' },
  mood: { area: 'country', label: '무드 버튼' },
  country_search: { area: 'country', label: '나라 검색' },
  region: { area: 'country', label: '지역 거르기' },
  country_set: { area: 'country', label: '여행 조건 바꾸기' },
  country_open: { area: 'country', label: '나라 열기' },
  city_pick: { area: 'country', label: '도시 고르기' },
  chart_base: { area: 'country', label: '가격 추이 그래프 누르기' },
  spot_open: { area: 'country', label: '장소 지도로 열기' },
  blog_open: { area: 'country', label: '블로그 글 열기' },
  blog_more: { area: 'country', label: '블로그 글 더 보기' },

  // 예산으로 찾기
  budget_tab: { area: 'budget', label: '예산 탭 누르기' },
  budget_set: { area: 'budget', label: '예산·조건 바꾸기' },
  budget_found: { area: 'budget', label: '예산 안 나라 수', kind: 'result' },
  budget_open: { area: 'budget', label: '결과에서 나라 열기' },
  budget_detail: { area: 'budget', label: '비용 내역 펼치기' },
  budget_live: { area: 'budget', label: '카드에서 실시간 최저가 누르기' },
  budget_sim: { area: 'budget', label: '카드에서 시뮬레이터 누르기' },
  live_city: { area: 'budget', label: '최저가 도시 바꾸기' },

  // 실시간 최저가
  deals: { area: 'live', label: '실시간 최저가 표시', kind: 'result' },
  book: { area: 'live', label: '예약 사이트로 이동' },
  deals_sim: { area: 'live', label: '이 가격으로 시뮬레이션' },

  // 예산 시뮬레이터
  plan_set: { area: 'plan', label: '시뮬레이터 값 바꾸기' },
  plan_share: { area: 'plan', label: '시뮬레이터 공유·내보내기' },

  // 로그인
  login_click: { area: 'login', label: '구글 로그인 누르기' },
  login_ok: { area: 'login', label: '로그인 완료', kind: 'result' },
  login_blocked: { area: 'login', label: '앱 안 브라우저라 로그인 막힘', kind: 'result' },
  login_escape: { area: 'login', label: '기본 브라우저로 열기' },
  logout: { area: 'login', label: '로그아웃' },

  // 내 여행 일정
  trip_tab: { area: 'trip', label: '일정 탭 누르기' },
  trip_new: { area: 'trip', label: '새 여행 누르기' },
  trip_save: { area: 'trip', label: '여행 저장' },
  trip_open: { area: 'trip', label: '여행 열기' },
  trip_delete: { area: 'trip', label: '여행 삭제' },
  act_form: { area: 'trip', label: '활동 추가 열기' },
  act_save: { area: 'trip', label: '활동 저장' },
  act_edit: { area: 'trip', label: '활동 수정' },
  act_delete: { area: 'trip', label: '활동 삭제' },
  act_move: { area: 'trip', label: '활동 순서 바꾸기' },
  route_opt: { area: 'trip', label: '동선 최적화' },
  map_open: { area: 'trip', label: '지도 열기' },
  dir_open: { area: 'trip', label: '길찾기 열기' },
  explore_open: { area: 'trip', label: '장소 탐색 열기' },
  explore_save: { area: 'trip', label: '장소 탐색에서 담기' },
  pack_open: { area: 'trip', label: '짐 체크리스트 열기' },
  pack_use: { area: 'trip', label: '짐 체크리스트 쓰기' },
  theme_open: { area: 'trip', label: '배경 바꾸기 열기' },
  theme_set: { area: 'trip', label: '배경 바꾸기' },
  trip_share: { area: 'trip', label: '일정 공유 링크 만들기' },
  trip_share_fail: { area: 'trip', label: '일정 공유 실패', kind: 'result' },
  trip_link: { area: 'trip', label: '일정 공유 링크 쓰기' },

  // AI 코스
  ai_open: { area: 'ai', label: 'AI 코스 열기' },
  ai_set: { area: 'ai', label: 'AI 코스 조건 고르기' },
  ai_ask: { area: 'ai', label: 'AI 코스 요청' },
  ai_result: { area: 'ai', label: 'AI 코스 결과', kind: 'result' },
  ai_save: { area: 'ai', label: 'AI 코스 일정에 담기' },

  // 홈
  season_strip: { area: 'home', label: '지금 떠나기 좋은 곳' },
  side_panel: { area: 'home', label: '왼쪽 추천 패널(PC)' },
  tab_info: { area: 'home', label: '탭 설명(i) 보기' },
  notice: { area: 'home', label: '공지사항 열기' },

  // 공유
  share: { area: 'share', label: '친구에게 공유' },
  shared_open: { area: 'share', label: '공유 링크로 들어옴', kind: 'result' },
  copy: { area: 'share', label: '복사 버튼' },

  // 앱
  install: { area: 'app', label: '앱 설치' },
  install_shown: { area: 'app', label: '앱 설치 안내 보임', kind: 'result' },
  install_close: { area: 'app', label: '앱 설치 안내 닫음', kind: 'result' },
  mcp_install: { area: 'app', label: 'AI 도구에 설치' },
  contact: { area: 'app', label: '문의하기' },

  // 한국 여행 계산기
  korea_set: { area: 'korea', label: '한국 계산기 값 바꾸기' },

  // 링크
  menu: { area: 'nav', label: '위쪽 메뉴' },
  footer: { area: 'nav', label: '아래쪽 링크 모음' },
  link: { area: 'nav', label: '본문 링크' },
  out: { area: 'nav', label: '외부 링크(출처 등)' },
  faq: { area: 'nav', label: '자주 묻는 질문 펼치기' },

  js_error: { area: 'nav', label: '화면 오류', kind: 'result' },
} satisfies Record<string, EventDef>;

export type EventName = keyof typeof defs;
export const EVENTS: Record<EventName, EventDef> = defs;

export function isEventName(name: unknown): name is EventName {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(EVENTS, name);
}

/** One group of events as it is stored. Short keys because there are many. */
export interface Batch {
  /** Random id of this visit. It lives in the tab and is never reused. */
  s: string;
  /** Position of this batch inside the visit. */
  q: number;
  /** When the server received it, in seconds. */
  t: number;
  /** How many visits this browser has made (1 = first). A count, not an id. */
  v: number;
  /** m = phone, t = tablet, d = computer. */
  d: 'm' | 't' | 'd';
  /** Kind of site the visit came from, see SOURCES in values.ts. */
  r: string;
  /** In-app browser (KakaoTalk, Naver ...), or ''. */
  a: string;
  /** Signed in / opened as an installed app / the visitor moved or touched. */
  l: 0 | 1;
  w: 0 | 1;
  h: 0 | 1;
  /** Country, two letters. */
  c: string;
  /** 1 on devices where the owner opened /usage. */
  o: 0 | 1;
  /** [event, value, seconds before the batch was sent]. */
  e: [name: string, value: string, age: number][];
}
