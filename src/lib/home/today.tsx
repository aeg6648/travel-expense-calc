'use client';

// The home page is prerendered: "today" on the server is the day of the last
// build. The HTML carries that day (TodayStamp), the browser's first render
// reads it back so that both agree, and the real day follows right after.

import { useSyncExternalStore } from 'react';
import { koreaDay } from '@/lib/usage/values';

const STAMP = 'home-today';

function stampedDay(): string {
  if (typeof document === 'undefined') return koreaDay();
  return document.getElementById(STAMP)?.dataset.day ?? koreaDay();
}

function onReturn(changed: () => void): () => void {
  // A tab that stayed open overnight.
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
}

/** Today in Korea, YYYY-MM-DD. */
export function useToday(): string {
  return useSyncExternalStore(onReturn, () => koreaDay(), stampedDay);
}

export function TodayStamp({ day }: { day: string }) {
  return <span id={STAMP} data-day={day} hidden />;
}

const never = () => () => {};

/** True on the server and in the browser's first render of server HTML. */
export function useIsFirstRender(): boolean {
  return useSyncExternalStore(never, () => false, () => true);
}
