'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { TripCheckResponse } from '@/app/api/trip-check/route';
import { CheckLines, TONE } from '@/components/plan/TripCheck';
import { useToday } from '@/components/trip/Countdown';
import { cardCls } from '@/components/trip/ui';
import { simulatorHref } from '@/lib/plan';
import type { CheckLine } from '@/lib/trip-check';
import { knownCities } from '@/lib/trips/cities';
import { phaseOf, tripDayCount } from '@/lib/trips/dates';
import type { Trip } from '@/lib/trips/types';

const MAX_CITIES = 4;
/** Something to plan around comes before a reason to be glad. */
const RANK = { care: 0, good: 1, info: 2 } as const;

async function linesFor(city: string, depart: string, nights: string, signal: AbortSignal): Promise<CheckLine[]> {
  try {
    const res = await fetch(`/api/trip-check?${new URLSearchParams({ city, depart, nights })}`, { signal });
    const body = await res.json() as Partial<TripCheckResponse>;
    return Array.isArray(body.lines) ? body.lines : [];
  } catch {
    return []; // the itinerary is complete without it
  }
}

/** Lines for each city. A holiday of the whole country is told once. */
function useChecks(cities: string[], depart: string, nights: number): CheckLine[][] {
  const want = depart && cities.length > 0 ? [cities.join(','), depart, nights].join('|') : '';
  const [got, setGot] = useState<{ key: string; lines: CheckLine[][] } | null>(null);
  useEffect(() => {
    if (!want) return;
    const stop = new AbortController();
    const [slugs, day, count] = want.split('|');
    void Promise.all(slugs.split(',').map(city => linesFor(city, day, count, stop.signal))).then(all => {
      if (stop.signal.aborted) return;
      const told = new Set<string>();
      setGot({
        key: want,
        lines: all.map(lines => lines.filter(l => {
          const same = `${l.id}|${l.title}|${l.text}`;
          return !told.has(same) && told.add(same);
        })),
      });
    });
    return () => stop.abort();
  }, [want]);
  return got?.key === want ? got.lines : [];
}

/**
 * What the days of a trip that lies ahead mean in its cities: usual weather,
 * festivals, holidays when things are closed. Folded to its headlines, because
 * the plan of the days is what people come here for.
 */
export default function TripDates({ trip }: { trip: Trip }) {
  const ahead = phaseOf(trip, useToday())?.kind === 'before';
  const cities = knownCities(trip).slice(0, MAX_CITIES);
  const nights = Math.max(1, tripDayCount(trip) - 1);
  const lines = useChecks(cities.map(c => c.slug), ahead ? trip.startDate : '', nights);
  const all = lines.flat();
  if (all.length === 0) return null;

  const headlines = lines
    .flatMap((list, i) => list.map(l => ({ ...l, key: `${i}|${l.id}`, title: cities.length > 1 && l.id === 'weather' ? `${cities[i].nameKR} ${l.title}` : l.title })))
    .sort((a, b) => RANK[a.kind] - RANK[b.kind])
    .filter((l, i, sorted) => sorted.findIndex(x => x.title === l.title) === i);
  return (
    <details className={`group ${cardCls} break-keep`}>
      <summary data-u="trip_check" className="cursor-pointer list-none rounded-2xl p-4 [&::-webkit-details-marker]:hidden">
        <span className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-100">🗓️ 이 날짜 {cities.map(c => c.nameKR).join('·')}, 알아 둘 것 {all.length}가지</h3>
          <span aria-hidden className="shrink-0 text-slate-300 transition-transform group-open:rotate-180">▾</span>
        </span>
        <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs group-open:hidden">
          {headlines.map(l => <span key={l.key} className={TONE[l.kind]}><span aria-hidden>{l.emoji} </span>{l.title}</span>)}
        </span>
      </summary>
      <div className="space-y-4 px-4 pb-4">
        {cities.map((c, i) => lines[i]?.length > 0 && (
          <div key={c.slug} className="space-y-2">
            {cities.length > 1 && <h4 className="text-xs font-semibold text-slate-200">{c.nameKR}</h4>}
            <CheckLines lines={lines[i]} />
          </div>
        ))}
        <p className="text-xs">
          <Link href={simulatorHref(cities[0].slug, nights, undefined, undefined, trip.startDate)} className="inline-flex min-h-9 items-center text-indigo-300 underline underline-offset-2 hover:text-indigo-200">이 날짜 항공·숙소 예산 보기 →</Link>
        </p>
      </div>
    </details>
  );
}