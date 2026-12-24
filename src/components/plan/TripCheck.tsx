'use client';

import { useEffect, useState } from 'react';
import type { TripCheckResponse } from '@/app/api/trip-check/route';
import type { CheckLine } from '@/lib/trip-check';

interface Props {
  city: string;
  cityName: string;
  depart: string | undefined;
  nights: number;
}

export const TONE = { good: 'text-emerald-200', care: 'text-amber-200', info: 'text-slate-100' } as const;

export function CheckLines({ lines }: { lines: CheckLine[] }) {
  return (
    <ul className="space-y-3">
      {lines.map(l => (
        <li key={l.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-1 text-xs leading-relaxed">
          <span aria-hidden>{l.emoji}</span>
          <div>
            <p className={`font-semibold ${TONE[l.kind]}`}>{l.title}</p>
            <p className="text-slate-300">
              {l.text} <a href={l.url} target="_blank" rel="noopener" data-u="out" data-v="trip-check" className="whitespace-nowrap text-slate-400 underline hover:text-slate-200">{l.org}</a>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * "이 날짜에 알아 둘 것": usual weather, festivals, local holidays and blossom on
 * the days of the trip. Nothing is shown until a departure day is chosen.
 */
export default function TripCheck({ city, cityName, depart, nights }: Props) {
  const want = depart ? `${city}|${depart}|${nights}` : '';
  const [got, setGot] = useState<{ key: string; lines: CheckLine[] } | null>(null);

  useEffect(() => {
    if (!want) return;
    const stop = new AbortController();
    // The date field and the steppers change several times in a row.
    const id = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/trip-check?${new URLSearchParams({ city, depart: depart!, nights: String(nights) })}`, { signal: stop.signal });
        const body = (await res.json()) as TripCheckResponse;
        setGot({ key: want, lines: body.ok ? body.lines : [] });
      } catch { /* without it the page is still complete */ }
    }, 300);
    return () => { window.clearTimeout(id); stop.abort(); };
  }, [want, city, depart, nights]);

  if (!depart || !got || got.lines.length === 0) return null;
  const old = got.key !== want;
  return (
    <section aria-label="이 날짜에 알아 둘 것" aria-busy={old} className={`rounded-2xl border border-slate-700/60 bg-slate-800 p-4 sm:p-5 ${old ? 'opacity-60' : ''}`}>
      <h2 className="text-sm font-semibold text-slate-100">🗓️ 이 날짜 {cityName}, 알아 둘 것</h2>
      <div className="mt-3"><CheckLines lines={got.lines} /></div>
    </section>
  );
}
