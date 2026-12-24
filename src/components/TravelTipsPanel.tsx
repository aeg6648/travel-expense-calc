'use client';

import { useState } from 'react';
import { TRAVEL_TIPS } from '@/lib/travel-tips';

/** One tip at a time, starting at a different one on each visit. */
export default function TravelTipsPanel() {
  const [at, setAt] = useState(() => Math.floor(Math.random() * TRAVEL_TIPS.length));
  const tip = TRAVEL_TIPS[at % TRAVEL_TIPS.length];

  return (
    <section data-u="side_panel" data-v="tip" aria-label="여행 팁" className="relative overflow-hidden rounded-2xl p-4 border border-slate-700/60 bg-gradient-to-br from-slate-800 via-indigo-950/40 to-slate-800 shadow-lg">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-bold text-indigo-300">💡 여행 팁 · {tip.category}</span>
        <button type="button" onClick={() => setAt(v => v + 1)} className="h-8 px-2.5 rounded-lg bg-slate-700/60 hover:bg-indigo-600/80 text-slate-200 hover:text-white text-xs transition-colors">
          다음 팁 ›
        </button>
      </div>
      <div className="flex items-start gap-3">
        <span aria-hidden className="text-3xl leading-none shrink-0">{tip.emoji}</span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-100 leading-tight">{tip.title}</p>
          <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">{tip.body}</p>
        </div>
      </div>
    </section>
  );
}