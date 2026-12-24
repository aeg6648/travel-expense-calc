'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CELEB_TRIPS } from '@/lib/celeb-trips';
import { getCountryPhoto, photoUrl } from '@/lib/country-photos';

// Sidebar card: celebrity / TV-show trips, newest first, each with a news source.
export default function CelebTripsPanel() {
  const trips = [...CELEB_TRIPS].sort((a, b) => b.aired.localeCompare(a.aired));
  const [idx, setIdx] = useState(0);
  const t = trips[idx % trips.length];
  const photo = getCountryPhoto(t.countryCode);
  const bg = photo
    ? { backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.15), rgba(15,23,42,0.92)), url("${photoUrl(photo, 640)}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: 'linear-gradient(135deg, #0e7490, #312e81)' };

  return (
    <div data-u="side_panel" data-v="celeb" className="relative rounded-2xl overflow-hidden border border-slate-700/60 bg-slate-800 shadow-lg">
      <Link href={`/trending#${t.id}`} prefetch={false} className="block">
        <div className="relative h-44 p-4 flex flex-col justify-end" style={bg}>
          <span className="absolute top-3 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/40 text-white/90">🎬 {t.channel} · {t.show}</span>
          <p className="text-[11px] text-white/80">{t.who}</p>
          <p className="text-lg font-black text-white leading-snug">📍 {t.place}</p>
          <p className="text-xs text-white/85 line-clamp-1">{t.spots.slice(0, 2).join(' · ')}</p>
        </div>
      </Link>
      <div className="px-4 py-3 space-y-1.5">
        <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">{t.note}</p>
        <div className="flex items-center justify-between text-[11px]">
          <a href={t.sources[0].url} target="_blank" rel="noopener" className="py-1 text-slate-400 hover:text-slate-200">출처: {t.sources[0].label} {t.sources[0].date.slice(5).replace('-', '/')}</a>
          {t.citySlug
            ? <Link href={`/cost/${t.citySlug}-4n5d`} prefetch={false} className="py-1 text-indigo-300 hover:text-indigo-200">경비·최저가 →</Link>
            : <Link href="/trending" prefetch={false} className="py-1 text-indigo-300 hover:text-indigo-200">전체 보기 →</Link>}
        </div>
      </div>
      <button type="button" aria-label="이전 여행지" onClick={() => setIdx(i => (i - 1 + trips.length) % trips.length)} className="absolute left-2 top-11 w-8 h-8 z-10 rounded-full bg-black/40 text-white">‹</button>
      <button type="button" aria-label="다음 여행지" onClick={() => setIdx(i => (i + 1) % trips.length)} className="absolute right-2 top-11 w-8 h-8 z-10 rounded-full bg-black/40 text-white">›</button>
      <div aria-hidden className="flex gap-1 justify-center pb-3">
        {trips.map((x, i) => <span key={x.id} className={`h-1.5 rounded-full ${i === idx % trips.length ? 'w-4 bg-pink-400' : 'w-1.5 bg-slate-600'}`} />)}
      </div>
    </div>
  );
}
