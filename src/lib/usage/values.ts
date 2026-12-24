// Small pure helpers that turn what happened into a value that is safe to
// keep. Used by the browser tracker and again by the server when it checks
// what it received.

const PAGE_ROOTS = [
  'app', 'budget', 'compare', 'cost', 'country', 'course', 'en', 'guides', 'holiday', 'ja', 'mcp',
  'plan', 'privacy', 'season', 'trending', 'zh',
];

/** YYYY-MM-DD in Korea. */
export function koreaDay(at = Date.now()): string {
  return new Date(at + 9 * 3_600_000).toISOString().slice(0, 10);
}

/** Page address without its query. Shared trips lose their id. */
export function pathLabel(pathname: string): string {
  const path = pathname.toLowerCase().replace(/\/+$/, '');
  if (path === '') return '/';
  const root = path.split('/')[1];
  if (root === 'trip') return '/trip';
  if (!PAGE_ROOTS.includes(root) || path.length > 80 || !/^(?:\/[a-z0-9-]+){1,3}$/.test(path)) return '/other';
  return path;
}

/** A budget in 만원, as a range. */
export function moneyBand(man: number): string {
  if (!(man > 0)) return '0';
  for (const top of [50, 100, 150, 200, 300, 500]) if (man <= top) return `~${top}`;
  return '500+';
}

/** How far away a departure date (YYYY-MM-DD) is. */
export function departBand(date: string, now = Date.now()): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'unknown';
  const days = (Date.parse(date) - now) / 86_400_000;
  if (Number.isNaN(days)) return 'unknown';
  if (days < -1) return 'past';
  if (days <= 14) return '2w';
  if (days <= 31) return '1m';
  if (days <= 92) return '3m';
  if (days <= 183) return '6m';
  return 'later';
}

export function countBand(n: number): string {
  if (n <= 0) return '0';
  if (n <= 5) return '1-5';
  if (n <= 15) return '6-15';
  return '16+';
}

/** Fills the data-v template of a form field, e.g. "nights:{value}". */
export function fillValue(template: string, raw: string): string {
  return template
    .replace('{value}', raw)
    .replace('{man}', moneyBand(Number(raw)))
    .replace('{when}', departBand(raw));
}

// Sites a visit can come from. Only the name on the left is kept, so an
// unusual address (a company mail server, a private forum) becomes "other".
const SOURCES: [name: string, pattern: RegExp][] = [
  ['chatgpt', /chatgpt|openai/],
  ['gemini', /gemini\.google|^gemini$/],
  ['perplexity', /perplexity/],
  ['claude', /claude|anthropic/],
  ['copilot', /copilot/],
  ['mail', /(^|\.)mail\.|android\.gm$/],
  ['youtube', /youtube|youtu\.be/],
  ['google', /google/],
  ['naver_blog', /blog\.naver/],
  ['naver_cafe', /cafe\.naver/],
  ['naver', /naver|com\.nhn\./],
  ['daum', /daum/],
  ['bing', /(^|\.)bing\.com$|^bing$/],
  ['kakao', /kakao/],
  ['instagram', /instagram/],
  ['facebook', /facebook|(^|\.)fb\.(com|me)$/],
  ['threads', /threads/],
  ['x', /^t\.co$|(^|\.)x\.com$|twitter/],
  ['reddit', /reddit/],
  ['github', /github/],
  ['tistory', /tistory/],
];

export const SOURCE_NAMES = [...SOURCES.map(([name]) => name), 'self', 'direct', 'other'];

/** Name for a site address, or "other". */
export function siteOf(host: string): string {
  const h = host.toLowerCase();
  return SOURCES.find(([, pattern]) => pattern.test(h))?.[0] ?? 'other';
}

/** Where a visit came from: the referring site, or utm_source when set. */
export function sourceOf(referrer: string, search: string, ownHost: string): string {
  let host = '';
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { /* no referrer */ }
  if (host !== '' && host === ownHost) return 'self';
  const utm = (new URLSearchParams(search).get('utm_source') ?? '').toLowerCase();
  const name = [host, utm].filter(Boolean).map(siteOf).find(n => n !== 'other');
  if (name) return name;
  return host || utm ? 'other' : 'direct';
}

export const APP_NAMES = ['kakao', 'naver', 'instagram', 'facebook', 'line', 'band', 'daum'];

/** In-app browser from the user agent. Google sign-in is blocked in these. */
export function inAppBrowser(ua: string): string {
  if (/kakaotalk/i.test(ua)) return 'kakao';
  if (/naver\(inapp/i.test(ua)) return 'naver';
  if (/instagram/i.test(ua)) return 'instagram';
  if (/fb_iab|fbav|fban/i.test(ua)) return 'facebook';
  if (/\bline\//i.test(ua)) return 'line';
  if (/\bband\//i.test(ua)) return 'band';
  if (/daumapps|daumdevice/i.test(ua)) return 'daum';
  return '';
}

/** What a booking link leads to, from the placement in /go?s=... */
export function bookKind(placement: string | null): string {
  return /-(flight-more|flight|stay-more|stay|tour-more|tour|klook|hotel)$/.exec(placement ?? '')?.[1] ?? 'other';
}

/** Region filter names as they are stored. */
export const REGION_KEYS: Record<string, string> = {
  '전체': 'all',
  '아시아': 'asia',
  '동남아': 'southeast',
  '유럽': 'europe',
  '유럽/중동': 'mideast',
  '미주': 'america',
  '오세아니아': 'oceania',
};
