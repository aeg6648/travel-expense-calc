'use client';

import { useSyncExternalStore } from 'react';
import { localToday, phaseLabel, phaseOf } from '@/lib/trips/dates';
import type { Trip } from '@/lib/trips/types';

const never = () => () => {};

/** Today's date where the visitor is; '' until the page runs in the browser. */
export const useToday = () => useSyncExternalStore(never, () => localToday(), () => '');

const COLORS = { before: 'bg-indigo-600', during: 'bg-emerald-700', after: 'bg-slate-600' };

/** "D-21", "여행 중 · Day 2/4" or "다녀온 지 3일". */
export default function Countdown({ trip, className = '' }: { trip: Pick<Trip, 'startDate' | 'endDate' | 'nights'>; className?: string }) {
  const phase = phaseOf(trip, useToday());
  if (!phase) return null;
  return (
    <span className={`inline-block text-[11px] font-bold px-2.5 py-1 rounded-full text-white shadow-md shadow-black/30 ${COLORS[phase.kind]} ${className}`}>
      {phaseLabel(phase)}
    </span>
  );
}
