// Small helpers for Korean sentences that are put together from data.

/** True when the word ends in a consonant sound (받침). Letters are read as 엘, 엠, 엔, 알. */
function closed(word: string): boolean {
  const last = word.replace(/[^가-힣A-Za-z0-9]+$/, '').slice(-1);
  const code = last.charCodeAt(0) - 0xac00;
  if (code >= 0 && code < 11172) return code % 28 !== 0;
  return /[LMNR013678]/i.test(last);
}

/** 후쿠오카가, 방콕이 */
export const iga = (word: string) => word + (closed(word) ? '이' : '가');
/** 후쿠오카는, 방콕은 */
export const eunneun = (word: string) => word + (closed(word) ? '은' : '는');
/** 후쿠오카와, 방콕과 */
export const gwawa = (word: string) => word + (closed(word) ? '과' : '와');
/** 숙소예요, 항공권이에요 */
export const ieyo = (word: string) => word + (closed(word) ? '이에요' : '예요');

/** "2026-12-06" to "2026년 12월 6일" */
export function koDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

/** "2026-12-06" to "2026년 12월" */
export function koMonth(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  return `${y}년 ${m}월`;
}

/**
 * Month indexes (0-11) in words, neighbours joined: "3~5월", "8월·10~4월".
 * December and January count as neighbours.
 */
export function monthsText(months: number[]): string {
  const set = new Set(months);
  if (set.size === 0) return '';
  if (set.size === 12) return '1년 내내';
  const runs: string[] = [];
  for (let i = 0; i < 12; i++) {
    if (!set.has(i) || set.has((i + 11) % 12)) continue;
    let end = i;
    while (set.has((end + 1) % 12)) end = (end + 1) % 12;
    runs.push(end === i ? `${i + 1}월` : `${i + 1}~${end + 1}월`);
  }
  return runs.join('·');
}
