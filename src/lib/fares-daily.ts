// Lowest fare of every single departure day, per route. Server only: about
// 60 KB that no browser needs. See fares.ts for the source.

import data from '@/data/fares-daily.json';

interface DailyData {
  checkedAt: string;
  /** first day in every string */
  from: string;
  /** days: three base-36 digits per day in 1,000 won, "---" when nothing was on sale */
  routes: Record<string, { nights: number; direct: boolean; days: string } | undefined>;
}
const DAILY = data as unknown as DailyData;
const DAY = 86_400_000;
const FIRST = Date.parse(`${DAILY.from}T00:00:00Z`);

/** Lowest round trip leaving on this day, in won. */
export function fareOn(iata: string, date: string): number | null {
  const s = DAILY.routes[iata]?.days;
  const i = Math.round((Date.parse(`${date}T00:00:00Z`) - FIRST) / DAY);
  if (!s || !(i >= 0)) return null;
  const v = s.slice(i * 3, i * 3 + 3);
  return v.length === 3 && v !== '---' ? parseInt(v, 36) * 1000 : null;
}
