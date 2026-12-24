'use client';

// Picking destinations for /compare: a toggle on the cards and a bar with what
// was picked. Works with city slugs; a country stands for its main city.

import { getCity } from '@/lib/destinations';
import { MAX_COMPARE, type HomeState } from '@/lib/home/state';

export interface ComparePick {
  picked: string[];
  toggle: (slug: string) => void;
}

export function CompareToggle({ slug, compare, className = '' }: { slug: string; compare: ComparePick; className?: string }) {
  const on = compare.picked.includes(slug);
  const full = !on && compare.picked.length >= MAX_COMPARE;
  const name = getCity(slug)?.nameKR ?? '';
  return (
    <button
      type="button"
      data-u={on ? undefined : 'compare_pick'} data-v={slug}
      aria-pressed={on}
      aria-label={`${name} 비교에 담기`}
      disabled={full}
      title={full ? `${MAX_COMPARE}곳까지 비교할 수 있어요` : undefined}
      onClick={() => compare.toggle(slug)}
      className={`inline-flex items-center rounded-lg border px-2.5 h-9 text-xs transition-colors ${
        on
          ? 'bg-white text-slate-900 border-white font-semibold'
          : 'bg-slate-700/60 border-slate-600 text-slate-200 hover:bg-slate-600 disabled:opacity-50 disabled:hover:bg-slate-700/60'
      } ${className}`}
    >
      {on ? '✓ 비교' : full ? `비교 ${MAX_COMPARE}곳 다 찼어요` : '+ 비교'}
    </button>
  );
}

export function CompareBar({ compare, state }: { compare: ComparePick; state: Pick<HomeState, 'nights' | 'people'> }) {
  const { picked, toggle } = compare;
  if (picked.length === 0) return null;
  const ready = picked.length >= 2;
  // A plain link: the comparison is a page of its own and is read fresh.
  const href = `/compare?c=${picked.join(',')}&n=${state.nights}&p=${state.people}`;
  return (
    <section
      data-bottom-bar
      aria-label="비교할 여행지"
      className="fixed z-40 inset-x-0 bottom-0 border-t border-slate-700 bg-slate-900/95 backdrop-blur px-4 pt-3 shadow-2xl shadow-black/60"
      style={{ paddingBottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      <div className="max-w-3xl mx-auto flex items-center gap-2">
        <ul className="flex-1 min-w-0 flex gap-1.5 overflow-x-auto scrollbar-none">
          {picked.map(slug => {
            const name = getCity(slug)?.nameKR ?? slug;
            return (
              <li key={slug} className="shrink-0">
                <button type="button" onClick={() => toggle(slug)} aria-label={`${name} 비교에서 빼기`} className="h-9 px-3 rounded-full bg-slate-700 text-xs font-medium text-slate-100 hover:bg-slate-600">
                  {name} <span aria-hidden className="ml-1 text-slate-400">✕</span>
                </button>
              </li>
            );
          })}
        </ul>
        {ready ? (
          <a href={href} data-u="compare_start" data-v={picked.length} className="shrink-0 h-10 px-4 inline-flex items-center rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-bold text-white">
            {picked.length}곳 비교하기
          </a>
        ) : (
          <p className="shrink-0 text-xs text-slate-300">1곳 더 골라 주세요</p>
        )}
      </div>
    </section>
  );
}