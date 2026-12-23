'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { getMonthGuide } from '@/lib/season';
import { getCity } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import { getCountryPhoto } from '@/lib/country-photos';
import { estimateTrip } from '@/lib/estimate';
import { TRAVEL_ADVISORIES, type TravelAdvisory } from '@/lib/advisories';

// Sidebar: this month's picks (date-driven) + one advisory.
export default function SeasonPanel() {
  const g = getMonthGuide();
  const picks = useMemo(() => g.picks
    .map(p => {
      const city = getCity(p.city);
      const country = city ? getCountryByCode(city.countryCode) : undefined;
      if (!city || !country) return null;
      const est = estimateTrip({ country, city, nights: 4, adults: 1, style: 'budget', month: g.month - 1 });
      return { ...p, city, country, est };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null), [g]);
  const [idx, setIdx] = useState(0);
  const cur = picks[idx % Math.max(1, picks.length)];

  const advisory: TravelAdvisory = useMemo(() => {
    const seasonal: TravelAdvisory = { id: `season-${g.month}`, kind: 'alert', emoji: g.alert.emoji, title: g.alert.title, body: g.alert.body };
    const pool = [seasonal, seasonal, ...TRAVEL_ADVISORIES];
    return pool[Math.floor(Math.random() * pool.length)];
  }, [g]);

  if (!cur) return null;
  const photo = getCountryPhoto(cur.country.code);

  return (
    <aside data-u="side_panel" data-v="season" className="space-y-4">
      <div className="relative rounded-2xl overflow-hidden border border-slate-700/60 bg-slate-800 shadow-lg">
        <Link href={`/cost/${cur.city.slug}-4n5d`} className="block">
          <div
            className="relative h-44 p-4 flex flex-col justify-end"
            style={{
              backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.1), rgba(15,23,42,0.92)), url("${photo?.url ?? ''}")`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <span className="absolute top-3 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/40 text-white/90">
              🗓️ {g.label}
            </span>
            <p className="text-[11px] text-white/80">{cur.country.nameKR}</p>
            <p className="text-xl font-black text-white">{cur.emoji} {cur.city.nameKR}</p>
            <p className="text-xs text-white/85">{cur.reason}</p>
          </div>
          <div className="px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-slate-300">4박 5일 알뜰 예상 <strong className="text-white">{Math.round(cur.est.total / 10000)}만원</strong>~</span>
            <span className="text-[11px] text-indigo-300">실시간 최저가 →</span>
          </div>
        </Link>
        {picks.length > 1 && (
          <>
            <button aria-label="이전" onClick={() => setIdx(i => (i - 1 + picks.length) % picks.length)} className="absolute left-2 top-11 w-8 h-8 z-10 rounded-full bg-black/40 text-white">‹</button>
            <button aria-label="다음" onClick={() => setIdx(i => (i + 1) % picks.length)} className="absolute right-2 top-11 w-8 h-8 z-10 rounded-full bg-black/40 text-white">›</button>
            <div className="flex gap-1 justify-center pb-3">
              {picks.map((_, i) => <span key={i} className={`h-1.5 rounded-full ${i === idx % picks.length ? 'w-4 bg-indigo-400' : 'w-1.5 bg-slate-600'}`} />)}
            </div>
          </>
        )}
      </div>

      <div className={`rounded-2xl p-4 border ${advisory.kind === 'recommend' ? 'border-emerald-700/50 bg-emerald-900/10' : 'border-amber-700/50 bg-amber-900/10'}`}>
        <div className="flex items-center gap-2 mb-2">
          <span className="text-2xl">{advisory.emoji}</span>
          <span className={`text-[10px] font-bold ${advisory.kind === 'recommend' ? 'text-emerald-400' : 'text-amber-400'}`}>{advisory.kind === 'recommend' ? '추천' : '주의'}</span>
        </div>
        <p className="text-sm font-semibold text-slate-100 leading-tight">{advisory.title}</p>
        <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">{advisory.body}</p>
        {advisory.cta && <p className="text-[10px] text-slate-500 mt-1.5">{advisory.cta}</p>}
      </div>
    </aside>
  );
}
