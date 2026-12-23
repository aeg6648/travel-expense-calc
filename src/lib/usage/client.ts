// Browser side of usage tracking. See events.ts for how the parts fit.
//
// Nothing here identifies a person: the visit id is random and is gone when
// the tab closes, and the only thing kept for later is a visit count.

import type { EventName } from '@/lib/usage/events';
import { bookKind, fillValue, inAppBrowser, pathLabel, siteOf, sourceOf } from '@/lib/usage/values';

const SEND_TO = '/api/usage';
const OFF_KEY = 'tripb_usage_off';
const VISIT_KEY = 'tripb_visit'; // sessionStorage: this tab only
const COUNT_KEY = 'tripb_visits'; // localStorage: { n, last }

const NEW_VISIT_AFTER = 30 * 60_000;
const IDLE_AFTER = 30_000; // longer pauses are not counted as time spent
const FIRST_SEND = 5_000;
const NEXT_SEND = 15_000;
const MAX_QUEUE = 60;
const MAX_PER_VISIT = 500;

interface Item { n: EventName; v: string; at: number }
interface Visit { id: string; q: number; n: number; r: string; last: number; total: number }

let state: 'waiting' | 'on' | 'off' = 'waiting';
let queue: Item[] = [];
let visit: Visit | null = null;
let timer: number | undefined;
let moved = false;
let errors = 0;
const once = new Set<string>();

// The page being looked at.
let page = '';
let firstPage = true;
let activeMs = 0;
let lastActive = 0;
let deepest = 0;
let measuredAt = 0;
let lastLeave = '';

// ── Storage that may be unavailable (private mode, blocked cookies) ──

function read<T>(store: () => Storage, key: string): T | null {
  try {
    const raw = store().getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}
function write(store: () => Storage, key: string, value: unknown): void {
  try { store().setItem(key, JSON.stringify(value)); } catch { /* counts as a new visit next time */ }
}
const tab = () => window.sessionStorage;
const browser = () => window.localStorage;

// ── Opting out ──

export function isOptedOut(): boolean {
  return read<number>(browser, OFF_KEY) === 1;
}

/** Used by the switch on the privacy page. */
export function setOptedOut(off: boolean): void {
  if (off) {
    write(browser, OFF_KEY, 1);
    state = 'off';
    queue = [];
    try { browser().removeItem(COUNT_KEY); tab().removeItem(VISIT_KEY); } catch { /* nothing stored */ }
  } else {
    try { browser().removeItem(OFF_KEY); } catch { /* nothing stored */ }
  }
}

function inEurope(): boolean {
  // EU and UK rules ask for consent before anything is stored for statistics.
  // Instead of a consent banner, visits from there are simply not recorded.
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return /^(Europe|Arctic)\/|^Atlantic\/(Azores|Canary|Madeira|Reykjavik|Faroe)$|^Asia\/(Nicosia|Famagusta)$/.test(zone);
  } catch {
    return false;
  }
}

/** False where nothing is recorded whatever the switch says. */
export function isRecordable(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !nav.webdriver && nav.doNotTrack !== '1' && nav.globalPrivacyControl !== true && !inEurope();
}

// ── Recording ──

/** Notes that something happened. `value` must never be text a visitor typed. */
export function track(name: EventName, value: string | number = ''): void {
  if (state === 'off' || typeof window === 'undefined' || queue.length >= MAX_QUEUE) return;
  queue.push({ n: name, v: String(value), at: Date.now() });
  if (state === 'on') sendIn(NEXT_SEND);
}

/** Like track(), but at most once per page load for the same name and value. */
export function trackOnce(name: EventName, value: string | number = ''): void {
  const key = `${name} ${value}`;
  if (once.has(key)) return;
  once.add(key);
  track(name, value);
}

/**
 * For a request that failed. Browsers also cut off the requests of a page that
 * is being left, so this counts only if the visitor is still here to see it.
 */
export function trackFailure(name: EventName, value = ''): void {
  window.setTimeout(() => track(name, value), 2_000);
}

function openVisit(): Visit {
  const now = Date.now();
  const saved = read<Visit>(tab, VISIT_KEY);
  if (saved && now - saved.last < NEW_VISIT_AFTER) return saved;

  const count = read<{ n: number; last: number }>(browser, COUNT_KEY) ?? { n: 0, last: 0 };
  const sameVisit = count.n > 0 && now - count.last < NEW_VISIT_AFTER; // another tab
  const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('');
  return {
    id,
    q: 0,
    n: sameVisit ? count.n : count.n + 1,
    r: sourceOf(document.referrer, window.location.search, window.location.hostname),
    last: now,
    total: 0,
  };
}

function saveVisit(): void {
  if (!visit) return;
  visit.last = Date.now();
  write(tab, VISIT_KEY, visit);
  write(browser, COUNT_KEY, { n: visit.n, last: visit.last });
}

function device(): 'm' | 't' | 'd' {
  if (!window.matchMedia('(pointer: coarse)').matches) return 'd';
  return Math.min(window.screen.width, window.screen.height) < 600 ? 'm' : 't';
}

function signedIn(): boolean {
  try { return browser().getItem('trip-b-user') !== null; } catch { return false; }
}

function sendIn(ms: number): void {
  if (timer !== undefined) return;
  timer = window.setTimeout(send, ms);
}

function send(): void {
  window.clearTimeout(timer);
  timer = undefined;
  if (state !== 'on' || !visit || queue.length === 0) return;
  const items = queue;
  queue = [];
  if (visit.total + items.length > MAX_PER_VISIT) return; // a runaway page must not fill the store

  const now = Date.now();
  const body = JSON.stringify({
    s: visit.id,
    q: visit.q,
    v: visit.n,
    d: device(),
    r: visit.r,
    a: inAppBrowser(navigator.userAgent),
    l: signedIn() ? 1 : 0,
    w: window.matchMedia('(display-mode: standalone)').matches ? 1 : 0,
    h: moved ? 1 : 0,
    e: items.map(i => [i.n, i.v, Math.round((now - i.at) / 1000)]),
  });
  visit.q += 1;
  visit.total += items.length;
  saveVisit();

  let handedOver = false;
  try { handedOver = navigator.sendBeacon(SEND_TO, body); } catch { /* use fetch */ }
  if (!handedOver) void fetch(SEND_TO, { method: 'POST', body, keepalive: true }).catch(() => {});
}

// ── Time and scroll depth ──

function measure(): void {
  const height = document.documentElement.scrollHeight;
  if (height > 0) deepest = Math.max(deepest, Math.min(1, (window.scrollY + window.innerHeight) / height));
  measuredAt = Date.now();
}

function countTime(): void {
  const now = Date.now();
  activeMs += Math.min(now - lastActive, IDLE_AFTER);
  lastActive = now;
}

function closePage(): void {
  if (!page) return;
  countTime();
  measure();
  // Totals so far for this page. Sent again only when they have grown.
  const spent = `${Math.round(activeMs / 1000)}:${Math.round(deepest * 10) * 10}`;
  if (spent === lastLeave) return;
  lastLeave = spent;
  track('leave', spent);
}

function resetPage(): void {
  activeMs = 0;
  deepest = 0;
  lastLeave = '';
  lastActive = Date.now();
}

/** Called by UsageTracker for the first page and on every page change. */
export function pageView(pathname: string): void {
  if (state === 'off') return;
  if (state === 'on') closePage();
  page = pathLabel(pathname);
  resetPage();
  if (state === 'on') notePage();
}

function notePage(): void {
  const isLanding = firstPage && visit?.total === 0;
  if (firstPage) {
    // Parts of the page may already have noted something while loading.
    queue.unshift({ n: 'pv', v: page, at: Math.min(Date.now(), queue[0]?.at ?? Infinity) });
    firstPage = false;
  } else {
    track('pv', page);
  }
  if (!isLanding || visit?.r === 'self') return;
  // A plan or trip address with content in it only exists because someone shared it.
  if (page === '/trip') track('shared_open', 'trip');
  if (page === '/plan' && new URLSearchParams(window.location.search).has('c')) track('shared_open', 'plan');
}

// ── Listeners ──

const CLICKABLE = 'a[href],button,summary,[role="button"]';

function linkOf(el: HTMLElement): URL | null {
  if (!(el instanceof HTMLAnchorElement)) return null;
  try { return new URL(el.href); } catch { return null; }
}

function onClick(e: MouseEvent): void {
  if (!e.isTrusted || !(e.target instanceof Element)) return;
  const hit = e.target.closest<HTMLElement>(CLICKABLE);
  if (!hit) return;

  if (hit.tagName === 'SUMMARY') {
    if (!(hit.parentElement as HTMLDetailsElement | null)?.open) track('faq', hit.dataset.v ?? '');
    return;
  }

  const link = linkOf(hit);
  const ownSite = link?.origin === window.location.origin;
  if (link && ownSite && link.pathname === '/go') {
    track('book', bookKind(link.searchParams.get('s')));
    return;
  }

  const named = hit.closest<HTMLElement>('[data-u]');
  if (named) {
    const target = link ? (ownSite ? pathLabel(link.pathname) : siteOf(link.hostname)) : '';
    track(named.dataset.u as EventName, hit.dataset.v ?? named.dataset.v ?? target);
  } else if (link?.protocol === 'mailto:') {
    track('contact');
  } else if (link && !ownSite) {
    track('out', siteOf(link.hostname));
  } else if (link && link.pathname !== window.location.pathname) {
    track('link', pathLabel(link.pathname));
  }
}

function onChange(e: Event): void {
  const field = e.target as (HTMLInputElement | HTMLSelectElement) | null;
  const name = field?.dataset?.u as EventName | undefined;
  if (!field || !name) return;
  const value = fillValue(field.dataset.v ?? '{value}', field.value);
  // Arrow keys on a slider fire once per step: keep only where it ended.
  const last = queue[queue.length - 1];
  if (last?.n === name && last.v.split(':')[0] === value.split(':')[0] && Date.now() - last.at < 3_000) {
    last.v = value;
    last.at = Date.now();
    return;
  }
  track(name, value);
}

function onActivity(): void {
  moved = true;
  if (document.visibilityState === 'visible') countTime();
}

function onScroll(): void {
  if (Date.now() - measuredAt > 250) measure();
}

function onHide(): void {
  closePage();
  send();
}

function onVisibility(): void {
  if (document.visibilityState === 'hidden') onHide();
  else lastActive = Date.now();
}

function onShow(e: PageTransitionEvent): void {
  if (!e.persisted) return;
  // The back button brought this page back from memory. Other pages may have
  // sent events since, so take over the visit as it is now.
  visit = openVisit();
  resetPage();
  track('pv', page);
}

function onError(e: ErrorEvent): void {
  // Only our own scripts; browser extensions also report errors here.
  if (errors >= 3 || !e.filename?.startsWith(window.location.origin)) return;
  errors += 1;
  const kind = e.error instanceof Error ? e.error.name : 'Error';
  track('js_error', kind.replace(/[^A-Za-z]/g, '').slice(0, 30));
}

const ACTIVITY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

function listen(): () => void {
  const quiet = { capture: true, passive: true } as const;
  document.addEventListener('click', onClick, true);
  document.addEventListener('change', onChange, true);
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('pagehide', onHide);
  window.addEventListener('pageshow', onShow);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('error', onError);
  ACTIVITY.forEach(type => window.addEventListener(type, onActivity, quiet));
  return () => {
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('change', onChange, true);
    document.removeEventListener('visibilitychange', onVisibility);
    window.removeEventListener('pagehide', onHide);
    window.removeEventListener('pageshow', onShow);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('error', onError);
    ACTIVITY.forEach(type => window.removeEventListener(type, onActivity, quiet));
  };
}

/** Starts recording on this page load. Returns a function that stops it. */
export function startUsage(): () => void {
  if (!isRecordable() || isOptedOut()) {
    state = 'off';
    queue = [];
    return () => {};
  }
  const begin = () => {
    visit = openVisit();
    state = 'on';
    if (page) { lastActive = Date.now(); notePage(); }
    sendIn(FIRST_SEND);
    const unlisten = listen();
    return () => { unlisten(); closePage(); send(); page = ''; };
  };
  // Browsers may load a page in the background before anyone opens it.
  const doc = document as Document & { prerendering?: boolean };
  if (!doc.prerendering) return begin();
  let stop = () => {};
  const onOpen = () => { stop = begin(); };
  document.addEventListener('prerenderingchange', onOpen, { once: true });
  return () => { document.removeEventListener('prerenderingchange', onOpen); stop(); };
}
