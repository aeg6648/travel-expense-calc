// Calendar days as YYYY-MM-DD strings. Everything here is plain day arithmetic,
// so a visitor in Hawaii, one in Seoul and the server all get the same answer.
// Small enough for the browser.

const DAY = 86_400_000;
export const WEEKDAY_KR = ['일', '월', '화', '수', '목', '금', '토'];

const at = (date: string) => Date.parse(`${date}T00:00:00Z`);
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

/** False for "2027-13-45" and also for "2027-02-30", which Date would turn into March 2. */
export function isDay(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = at(s);
  return !Number.isNaN(t) && iso(t) === s;
}

export function addDays(date: string, n: number): string {
  return iso(at(date) + n * DAY);
}

/** Days from a to b, negative when b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((at(b) - at(a)) / DAY);
}

/** 0 = Sunday. */
export function weekday(date: string): number {
  return new Date(at(date)).getUTCDay();
}

/** Today in Korea, wherever the clock is. */
export function koreaToday(now = Date.now()): string {
  return iso(now + 9 * 3_600_000);
}

/** "3월 9일(화)"; with the year when it is not the year of `today`. */
export function dayLabel(date: string, today?: string): string {
  const year = today && date.slice(0, 4) !== today.slice(0, 4) ? `${date.slice(0, 4)}년 ` : '';
  return `${year}${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일(${WEEKDAY_KR[weekday(date)]})`;
}

/** "12월 24일 09:10", Korean time. Written by hand because browsers and Node format dates differently. */
export function timeLabel(when: string | number): string {
  const d = new Date(new Date(when).getTime() + 9 * 3_600_000);
  if (Number.isNaN(d.getTime())) return '';
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일 ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}
