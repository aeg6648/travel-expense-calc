'use client';

import CountryGrid from '@/components/CountryGrid';
import { TripFields } from '@/components/home/Fields';
import type { HomeState } from '@/lib/home/state';
import type { Change } from '@/lib/home/useHomeState';

interface Props {
  state: HomeState;
  change: (patch: Change) => void;
  onOpen: (country: string, city?: string) => void;
  today: string;
  /** Exchange rates per US dollar. */
  rates: Record<string, number>;
}

/** "국가로 찾기": conditions above the list of countries. */
export default function CountryTab({ state, change, onOpen, today, rates }: Props) {
  const { nights, people, style, depart, region, mood } = state;
  return (
    <div className="space-y-5">
      <div className="bg-slate-800 rounded-2xl p-4 sm:p-5 border border-slate-700/60">
        <TripFields state={state} change={change} event="country_set" today={today} />
      </div>
      <CountryGrid
        onSelect={onOpen}
        conditions={{ nights, people, style, depart, rates }}
        region={region} onRegion={r => change({ region: r })}
        mood={mood} onClearMood={() => change({ mood: null })}
      />
    </div>
  );
}