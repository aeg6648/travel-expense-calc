'use client';

import Link from 'next/link';
import { getMonthGuide } from '@/lib/season';
import { getCity } from '@/lib/destinations';

// "이번 달 추천" strip — copy and destinations follow the current month (KST).
export default function SeasonStrip() {
  const g = getMonthGuide();
  return (
    <div data-u="season_strip" className="bg-gradient-to-r from-slate-900 via-indigo-950/40 to-slate-900 border-b border-slate-800/60">
      <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col lg:flex-row lg:items-center gap-3">
        <div className="shrink-0 lg:w-[320px]">
          <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-300">{g.label} · 지금 떠나기 좋은 곳</p>
          <p className="text-sm font-bold text-slate-100 leading-snug">{g.headline}</p>
        </div>
        <div className="flex gap-2 overflow-x-auto scrollbar-none pb-1">
          {g.picks.map(p => {
            const c = getCity(p.city);
            if (!c) return null;
            return (
              <Link
                key={p.city}
                href={`/cost/${c.slug}-4n5d`}
                className="shrink-0 px-3 py-2 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-indigo-500/60 transition-colors"
              >
                <p className="text-xs font-semibold text-slate-100">{p.emoji} {c.nameKR}</p>
                <p className="text-[10px] text-slate-400 whitespace-nowrap">{p.reason}</p>
              </Link>
            );
          })}
          <Link href={`/season/${g.month}`} className="shrink-0 px-3 py-2 rounded-xl border border-dashed border-slate-600 text-xs text-slate-300 hover:text-white flex items-center">
            {g.month}월 추천 전체 →
          </Link>
        </div>
        {g.avoid[0] && (
          <p className="text-[11px] text-amber-300/90 lg:ml-auto lg:max-w-[220px] shrink-0">⚠️ 피할 것: {g.avoid[0].label} ({g.avoid[0].reason})</p>
        )}
      </div>
    </div>
  );
}
