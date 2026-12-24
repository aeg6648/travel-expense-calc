// Turns stored batches into the numbers shown on /usage. Nothing here reads
// the clock or the network, so it can be run on made-up visits.

import { AREAS, EVENTS, isEventName, type AreaId, type Batch, type EventName } from '@/lib/usage/events';
import { appName, deviceName, failureName, pageGroup, pageName, regionName, serviceName, siteName, toolName, valueName } from '@/lib/usage/labels';
import type { Loaded, Storage } from '@/lib/usage/store';
import { koreaDay } from '@/lib/usage/values';

// ── Visits: batches put back together ──

interface Step { name: EventName; value: string; at: number; page: string }
interface Stay { page: string; seconds: number; depth: number }

export interface Visit {
  start: number; // seconds since 1970
  active: number; // seconds with the page in view
  nth: number; // 1 = first visit of this browser
  device: Batch['d'];
  source: string;
  app: string;
  country: string;
  signedIn: boolean;
  installed: boolean;
  touched: boolean; // moved the mouse, touched the screen or typed
  owner: boolean;
  steps: Step[];
  stays: Stay[]; // pages in the order they were seen
}

function toVisit(batches: Batch[]): Visit {
  batches.sort((a, b) => a.q - b.q || a.t - b.t);
  const steps: Step[] = [];
  const stays: Stay[] = [];
  let clock = 0;
  for (const batch of batches) {
    for (const [name, value, age] of batch.e) {
      if (!isEventName(name)) continue; // recorded by an older version of the list
      clock = Math.max(clock, batch.t - age);
      const stay = stays[stays.length - 1];
      if (name === 'leave') {
        const [seconds, depth] = value.split(':').map(Number);
        if (stay) {
          stay.seconds = Math.max(stay.seconds, seconds);
          stay.depth = Math.max(stay.depth, depth);
        }
        continue;
      }
      if (name === 'pv') stays.push({ page: value, seconds: 0, depth: 0 });
      steps.push({ name, value, at: clock, page: name === 'pv' ? value : stay?.page ?? '' });
    }
  }
  const [first] = batches;
  return {
    start: steps[0]?.at ?? first.t,
    active: stays.reduce((sum, s) => sum + s.seconds, 0),
    nth: first.v,
    device: first.d,
    source: first.r,
    app: first.a,
    country: first.c,
    signedIn: batches.some(b => b.l === 1),
    installed: batches.some(b => b.w === 1),
    // Google's sign-in button is a frame: a tap on it is not seen as movement.
    touched: batches.some(b => b.h === 1) || steps.some(s => s.name === 'login_click'),
    owner: batches.some(b => b.o === 1),
    steps,
    stays,
  };
}

export interface Filter { koreaOnly: boolean; withOwner: boolean }
export interface Hidden { untouched: number; owner: number; abroad: number }

/** The visits that count, oldest first, and how many were left out and why. */
export function pickVisits(batches: Batch[], filter: Filter): { visits: Visit[]; hidden: Hidden } {
  const byId = new Map<string, Batch[]>();
  for (const batch of batches) {
    const group = byId.get(batch.s);
    if (group) group.push(batch);
    else byId.set(batch.s, [batch]);
  }
  const hidden: Hidden = { untouched: 0, owner: 0, abroad: 0 };
  const visits = [...byId.values()].map(toVisit).filter(v => {
    if (!v.touched) { hidden.untouched += 1; return false; }
    if (v.owner && !filter.withOwner) { hidden.owner += 1; return false; }
    if (v.country !== 'KR' && filter.koreaOnly) { hidden.abroad += 1; return false; }
    return true;
  });
  return { visits: visits.sort((a, b) => a.start - b.start), hidden };
}

// ── Paths through the site ──
// Each step counts the visits that also passed every step before it.

type Test = (v: Visit) => boolean;
const did = (...names: EventName[]): Test => v => v.steps.some(s => names.includes(s.name));
const got = (name: EventName, ...values: string[]): Test => v => v.steps.some(s => s.name === name && values.includes(s.value));
const saw = (page: string): Test => v => v.stays.some(s => s.page === page);
const signedIn: Test = v => v.signedIn || did('login_ok')(v);
const INFO_PAGE = /^\/(cost|country|budget|season|holiday|guides|course|trending)(\/|$)/;

const PATHS: { title: string; steps: [label: string, test: Test][] }[] = [
  {
    title: '검색 등으로 정보 페이지에 들어온 사람',
    steps: [
      ['정보 페이지로 들어옴', v => INFO_PAGE.test(v.stays[0]?.page ?? '')],
      ['링크나 기능을 하나라도 누름', v => v.steps.some(s => EVENTS[s.name].kind === undefined)],
      ['예약 사이트로 이동', did('book')],
    ],
  },
  {
    title: '실시간 최저가',
    steps: [
      ['가격이 화면에 뜸', got('deals', 'ok')],
      ['예약 사이트로 이동', did('book')],
    ],
  },
  {
    title: '예산으로 찾기',
    steps: [
      ['예산 탭 누름', did('budget_tab')],
      ['결과에서 나라·최저가·시뮬레이터 누름', did('budget_open', 'budget_live', 'budget_sim', 'budget_detail', 'live_city')],
      ['예약 사이트로 이동', did('book')],
    ],
  },
  {
    title: '국가로 찾기',
    steps: [
      ['국가 탭이나 무드 버튼 누름', did('country_tab', 'mood')],
      ['나라 열기', did('country_open')],
      ['상세 화면에서 도시·블로그·장소·그래프 누름', did('city_pick', 'blog_open', 'blog_more', 'spot_open', 'chart_base')],
    ],
  },
  {
    title: '예산 시뮬레이터',
    steps: [
      ['시뮬레이터 페이지 엶', saw('/plan')],
      ['값 바꾸기', did('plan_set')],
      ['공유하거나 내보내기', did('plan_share')],
    ],
  },
  {
    title: '내 여행 일정',
    steps: [
      ['홈에 들어옴', saw('/')],
      ['로그인 버튼 누름(또는 이미 로그인)', v => signedIn(v) || did('login_click')(v)],
      ['로그인된 상태', signedIn],
      ['여행 저장하거나 열기', did('trip_save', 'trip_open')],
      ['활동 담기', did('act_save', 'explore_save', 'ai_save')],
      ['일정 공유', did('trip_share')],
    ],
  },
  {
    title: 'AI 코스 추천',
    steps: [
      ['AI 코스 열기', did('ai_open')],
      ['추천 요청', did('ai_ask')],
      ['코스를 받음', got('ai_result', 'ok', 'basic')],
      ['내 일정에 담기', did('ai_save')],
    ],
  },
  {
    title: '앱 설치',
    steps: [
      ['설치 안내가 보임', did('install_shown')],
      ['설치나 방법 보기 누름', did('install')],
      ['설치 동의', got('install', 'accepted', 'installed')],
    ],
  },
];

// Things that went wrong or led nowhere. `kinds`: its values say more than the label.
const TROUBLE: [label: string, name: EventName, test: Test, kinds?: true][] = [
  ['앱 안 브라우저로 들어와 로그인할 수 없음', 'login_blocked', did('login_blocked'), true],
  ['실시간 최저가를 불러오지 못함', 'deals', got('deals', 'error')],
  ['실시간 최저가에 항공도 숙소도 없음', 'deals', got('deals', 'none')],
  ['나라 검색 결과 없음', 'country_search', got('country_search', 'none')],
  ['예산 안에 들어오는 나라 없음', 'budget_found', got('budget_found', '0')],
  ['AI 코스를 받지 못함', 'ai_result', got('ai_result', 'error')],
  ['AI 대신 기본 코스를 보여 줌', 'ai_result', got('ai_result', 'basic')],
  ['일정 공유 실패', 'trip_share_fail', did('trip_share_fail')],
  ['화면 오류', 'js_error', did('js_error'), true],
];

// ── Counting ──

export interface Row { label: string; visits: number; count: number }

/** Counts uses, and visits with at least one use. Add one visit at a time. */
class Counter {
  private rows = new Map<string, { visits: number; count: number; last: Visit }>();

  add(key: string, visit: Visit): void {
    const row = this.rows.get(key);
    if (!row) {
      this.rows.set(key, { visits: 1, count: 1, last: visit });
      return;
    }
    row.count += 1;
    if (row.last !== visit) {
      row.visits += 1;
      row.last = visit;
    }
  }

  get(key: string): { visits: number; count: number } {
    return this.rows.get(key) ?? { visits: 0, count: 0 };
  }

  list(name: (key: string) => string, top = Infinity): Row[] {
    return [...this.rows]
      .map(([key, { visits, count }]) => ({ label: name(key), visits, count }))
      .sort((a, b) => b.visits - a.visits || b.count - a.count)
      .slice(0, top);
  }
}

const asIs = (key: string) => key;
const share = (visits: Visit[], test: Test) => visits.filter(test).length;

function median(numbers: number[]): number {
  if (numbers.length === 0) return 0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return Math.round(sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2);
}

function tally(visits: Visit[], key: (v: Visit) => string): Row[] {
  const counter = new Counter();
  for (const v of visits) counter.add(key(v), v);
  return counter.list(asIs);
}

/** A feature of the site was used, not just a link followed. */
const usedFeature: Test = v => v.steps.some(s => EVENTS[s.name].kind === undefined && EVENTS[s.name].area !== 'nav');
/** Depth stays 0 when the "leaving" message never arrived, so time is unknown. */
const isTimed = (stay: Stay) => stay.depth > 0;
const leftAtOnce: Test = v => v.stays.length === 1 && isTimed(v.stays[0]) && v.active < 10 && !v.steps.some(s => EVENTS[s.name].kind === undefined);
const usualTime = (visits: Visit[]) => median(visits.filter(v => v.stays.some(isTimed)).map(v => v.active));

// ── The report ──

export interface Feature extends Row {
  /** What the site answered, not something the visitor did. */
  result: boolean;
  /** What they chose. */
  values: Row[];
  /** Kind of page they were on. */
  where: Row[];
}

export interface Trouble extends Row {
  /** Pages where it happened, most affected first. */
  where: Row[];
  /** Kinds of it (type of script error, in-app browser), if they are recorded. */
  kinds: Row[];
}

export interface Report {
  days: string[];
  totals: { visits: number; used: number; booked: number; again: number; signedIn: number; leftAtOnce: number; seconds: number };
  hidden: Hidden;
  daily: { day: string; visits: number; used: number }[];
  areas: { id: AreaId; label: string; visits: number; features: Feature[] }[];
  unused: { area: string; features: string[] }[];
  paths: { title: string; steps: { label: string; visits: number }[] }[];
  trouble: Trouble[];
  /** Outside services that gave no usable answer. `last` is a day. */
  services: { label: string; why: string; count: number; last: string }[];
  sources: { label: string; visits: number; used: number; booked: number; seconds: number }[];
  devices: Row[];
  browsers: Row[];
  regions: Row[];
  pages: { label: string; path: string; views: number; landed: number; seconds: number; depth: number }[];
  tools: { label: string; via: string; count: number }[];
  recent: {
    start: number; active: number; nth: number; owner: boolean;
    tags: string[];
    steps: { after: number; page: boolean; text: string; times: number }[];
  }[];
  dropped: number;
  storage: Storage | null;
}

function pageStats(visits: Visit[]): Report['pages'] {
  const pages = new Map<string, { views: number; landed: number; seconds: number[]; depth: number[] }>();
  for (const v of visits) {
    v.stays.forEach((stay, i) => {
      const page = pages.get(stay.page) ?? { views: 0, landed: 0, seconds: [], depth: [] };
      pages.set(stay.page, page);
      page.views += 1;
      if (i === 0) page.landed += 1;
      if (isTimed(stay)) { page.seconds.push(stay.seconds); page.depth.push(stay.depth); }
    });
  }
  return [...pages]
    .map(([path, p]) => ({ label: pageName(path), path, views: p.views, landed: p.landed, seconds: median(p.seconds), depth: median(p.depth) }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 25);
}

function describe(step: Step): string {
  if (step.name === 'pv') return pageName(step.value);
  const choice = valueName(step.name, step.value);
  return choice ? `${EVENTS[step.name].label}: ${choice}` : EVENTS[step.name].label;
}

function timeline(v: Visit): Report['recent'][number]['steps'] {
  const lines: Report['recent'][number]['steps'] = [];
  for (const step of v.steps) {
    const text = describe(step);
    const last = lines[lines.length - 1];
    if (last?.text === text) { last.times += 1; continue; }
    lines.push({ after: step.at - v.start, page: step.name === 'pv', text, times: 1 });
  }
  return lines;
}

function outages(failed: Loaded['failed']): Report['services'] {
  const rows = new Map<string, Report['services'][number]>();
  for (const { day, service, why, count } of failed) {
    const row = rows.get(`${service}:${why}`) ?? { label: serviceName(service), why: failureName(why), count: 0, last: day };
    row.count += count;
    if (day > row.last) row.last = day;
    rows.set(`${service}:${why}`, row);
  }
  return [...rows.values()].sort((a, b) => b.count - a.count);
}

export function buildReport(loaded: Loaded, filter: Filter): Report {
  const { visits, hidden } = pickVisits(loaded.batches, filter);

  const areas = new Counter();
  const uses = new Counter();
  const values = new Map<EventName, Counter>();
  const where = new Map<EventName, Counter>();
  const of = (map: Map<EventName, Counter>, name: EventName) => {
    let counter = map.get(name);
    if (!counter) map.set(name, counter = new Counter());
    return counter;
  };
  for (const v of visits) {
    for (const { name, value, page } of v.steps) {
      const { area, kind } = EVENTS[name];
      if (kind === 'page') continue;
      if (kind !== 'result') areas.add(area, v);
      uses.add(name, v);
      of(where, name).add(pageGroup(page), v);
      const choice = valueName(name, value);
      if (choice) of(values, name).add(choice, v);
    }
  }

  const names = Object.keys(EVENTS) as EventName[];
  const areaIds = Object.keys(AREAS) as AreaId[];

  return {
    days: loaded.days,
    totals: {
      visits: visits.length,
      used: share(visits, usedFeature),
      booked: share(visits, did('book')),
      again: share(visits, v => v.nth > 1),
      signedIn: share(visits, signedIn),
      leftAtOnce: share(visits, leftAtOnce),
      seconds: usualTime(visits),
    },
    hidden,
    daily: loaded.days.map(day => {
      const those = visits.filter(v => koreaDay(v.start * 1000) === day);
      return { day, visits: those.length, used: share(those, usedFeature) };
    }),
    areas: areaIds
      .map(id => ({
        id,
        label: AREAS[id],
        visits: areas.get(id).visits,
        features: names
          .filter(name => EVENTS[name].area === id && uses.get(name).count > 0)
          .map(name => ({
            label: EVENTS[name].label,
            ...uses.get(name),
            result: EVENTS[name].kind === 'result',
            values: values.get(name)?.list(asIs, 8) ?? [],
            where: where.get(name)?.list(asIs, 5) ?? [],
          }))
          .sort((a, b) => Number(a.result) - Number(b.result) || b.visits - a.visits || b.count - a.count),
      }))
      .filter(a => a.features.length > 0)
      .sort((a, b) => b.visits - a.visits),
    unused: areaIds
      .map(id => ({
        area: AREAS[id],
        features: names.filter(n => EVENTS[n].area === id && EVENTS[n].kind === undefined && uses.get(n).count === 0).map(n => EVENTS[n].label),
      }))
      .filter(a => a.features.length > 0),
    paths: PATHS.map(({ title, steps }) => {
      let left = visits;
      return { title, steps: steps.map(([label, test]) => ({ label, visits: (left = left.filter(test)).length })) };
    }),
    trouble: TROUBLE
      .map(([label, name, test, byKind]) => {
        const hit = visits.filter(test);
        const where = new Counter();
        const kinds = new Counter();
        let count = 0;
        for (const v of hit) {
          for (const s of v.steps) {
            // Only the steps that make this test true on their own.
            if (s.name !== name || !test({ ...v, steps: [s] })) continue;
            count += 1;
            where.add(s.page ? pageName(s.page) : '알 수 없음', v);
            if (byKind) kinds.add(valueName(name, s.value) || '알 수 없음', v);
          }
        }
        return { label, visits: hit.length, count, where: where.list(asIs, 4), kinds: kinds.list(asIs, 4) };
      })
      .filter(row => row.visits > 0)
      .sort((a, b) => b.visits - a.visits),
    services: outages(loaded.failed),
    sources: tally(visits, v => v.source).map(({ label: key, visits: n }) => {
      const those = visits.filter(v => v.source === key);
      return { label: siteName(key), visits: n, used: share(those, usedFeature), booked: share(those, did('book')), seconds: usualTime(those) };
    }),
    devices: tally(visits, v => (v.installed ? `${deviceName(v.device)}(설치한 앱)` : deviceName(v.device))),
    browsers: tally(visits, v => appName(v.app)),
    regions: tally(visits, v => regionName(v.country)).slice(0, 10),
    pages: pageStats(visits),
    tools: Object.entries(loaded.tools)
      .map(([key, count]) => {
        const [via, tool] = key.split(':');
        return { label: toolName(tool), via: via === 'mcp' ? 'MCP' : 'API', count };
      })
      .sort((a, b) => b.count - a.count),
    recent: visits.slice(-50).reverse().map(v => ({
      start: v.start,
      active: v.active,
      nth: v.nth,
      owner: v.owner,
      tags: [
        deviceName(v.device),
        siteName(v.source),
        ...(v.app ? [appName(v.app)] : []),
        ...(v.country === 'KR' ? [] : [regionName(v.country)]),
        ...(v.signedIn ? ['로그인함'] : []),
        ...(v.installed ? ['설치한 앱'] : []),
      ],
      steps: timeline(v),
    })),
    dropped: loaded.dropped,
    storage: loaded.storage,
  };
}

// ── Spreadsheet ──

const HEADER = ['날짜', '시각', '방문', '이 브라우저의 몇 번째 방문', '기기', '브라우저', '유입', '나라', '로그인', '페이지', '구분', '한 일', '고른 것', '이벤트 이름', '저장된 값'];

function cell(value: string | number): string {
  const text = String(value);
  // A leading = + - @ would be run as a formula by spreadsheet programs.
  const safe = typeof value === 'string' && /^[=+\-@]/.test(text) ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** One line per event, for Excel or Google Sheets. */
export function toCsv(loaded: Loaded, filter: Filter): string {
  const lines = pickVisits(loaded.batches, filter).visits.flatMap((v, i) => v.steps.map(step => {
    const at = new Date((step.at + 9 * 3_600) * 1000).toISOString();
    const { area, label } = EVENTS[step.name];
    return [
      at.slice(0, 10), at.slice(11, 19), i + 1, v.nth, deviceName(v.device), appName(v.app), siteName(v.source),
      regionName(v.country), v.signedIn ? '예' : '아니요', pageName(step.page), AREAS[area], label,
      valueName(step.name, step.value), step.name, step.value,
    ];
  }));
  return `\uFEFF${[HEADER, ...lines].map(line => line.map(cell).join(',')).join('\r\n')}\r\n`;
}
