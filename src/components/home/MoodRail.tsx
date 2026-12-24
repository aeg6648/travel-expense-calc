'use client';

import { useId } from 'react';
import { VIBES, type VibeId } from '@/lib/vibes';

/** "무드로 찾기": a filter of the country list that can be used from every tab. */
export default function MoodRail({ active, onPick }: { active: VibeId | null; onPick: (mood: VibeId) => void }) {
  const id = useId();
  return (
    <div className="bg-slate-900 border-b border-slate-800/60">
      <div role="group" aria-labelledby={id} className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span id={id} className="shrink-0 text-xs font-bold text-slate-300 mr-1">무드로 찾기</span>
        {VIBES.map(v => {
          const on = active === v.id;
          return (
            <button
              key={v.id}
              type="button"
              data-u={on ? undefined : 'mood'} data-v={v.id}
              aria-pressed={on}
              onClick={() => onPick(v.id)}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 h-9 rounded-full text-xs font-semibold border transition-colors ${
                on
                  ? 'bg-white text-slate-900 border-white'
                  : `bg-gradient-to-br ${v.gradient.from} ${v.gradient.to} text-white border-white/20 hover:border-white/40`
              }`}
            >
              <span className="text-sm leading-none" aria-hidden>{v.emoji}</span>
              {v.label}
              {on && <span aria-hidden className="text-[10px] opacity-60">✕</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}