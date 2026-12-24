import Link from 'next/link';
import { eventDates, eventPlace, type TripEvent } from '@/lib/events';
import type { NatureLine } from '@/lib/nature';

interface Props {
  events: TripEvent[];
  nature?: NatureLine[];
  /** name the cities, for lists about more than one */
  places?: boolean;
}

const MARK = { fest: '🎉', season: '🎟️', crowd: '👥', closed: '⛔' } as const;

/** Festivals, local holidays and nature dates, each with the page the date was read on. */
export default function TripDates({ events, nature = [], places = false }: Props) {
  const row = 'grid grid-cols-[1.75rem_minmax(0,1fr)] gap-1 px-4 py-3';
  const source = (org: string, url: string) => <a href={url} target="_blank" rel="noopener" className="text-xs text-slate-400 underline hover:text-slate-200">{org}</a>;
  return (
    <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-700 bg-slate-800/40 text-sm break-keep">
      {events.map(e => (
        <li key={e.id} className={row}>
          <span aria-hidden>{MARK[e.kind]}</span>
          <div>
            <p className="font-semibold text-slate-100">
              {e.name} <span className={`font-normal ${e.start ? 'text-indigo-300' : 'text-slate-400'}`}>{eventDates(e)}</span>
            </p>
            <p className="mt-0.5 leading-relaxed text-slate-300">
              {places && <Link href={`/cost/${e.cities[0]}`} prefetch={false} className="text-indigo-300 underline hover:text-indigo-200">{eventPlace(e)}</Link>}{places && ' · '}{e.tip} {source(e.org, e.url)}
            </p>
          </div>
        </li>
      ))}
      {nature.map(l => (
        <li key={l.id} className={row}>
          <span aria-hidden>{l.emoji}</span>
          <div>
            <p className="font-semibold text-slate-100">{l.title}</p>
            <p className="mt-0.5 leading-relaxed text-slate-300">{l.text} {source(l.org, l.url)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
