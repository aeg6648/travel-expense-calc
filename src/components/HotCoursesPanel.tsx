'use client';

import { useState } from 'react';
import Link from 'next/link';
import { fallbackGradient, getCountryPhoto, photoUrl } from '@/lib/country-photos';
import { HOT_COURSES } from '@/lib/hot-courses';
import { getCountryByCode } from '@/lib/travel-data';

/**
 * Editor-picked sample courses (src/lib/hot-courses.ts). It used to move on by
 * itself every few seconds, which took the list away from anyone still reading.
 */
export default function HotCoursesPanel() {
  const [idx, setIdx] = useState(0);
  const course = HOT_COURSES[idx];
  if (!course) return null;

  const { countryCode, title, stops, vibe } = course;
  const country = getCountryByCode(countryCode);
  const photo = getCountryPhoto(countryCode);
  const bg = photo
    ? { backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.45), rgba(15,23,42,0.92)), url("${photoUrl(photo, 640)}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: fallbackGradient(countryCode) };
  const move = (by: number) => setIdx(i => (i + by + HOT_COURSES.length) % HOT_COURSES.length);

  return (
    <section data-u="side_panel" data-v="course" aria-label="추천 코스" className="relative overflow-hidden rounded-2xl border border-slate-700/60 shadow-lg">
      <div className="relative min-h-[240px] p-4 flex flex-col" style={bg}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-pink-200">🧭 추천 코스 {idx + 1}/{HOT_COURSES.length}</span>
          <span className="flex gap-1">
            <button type="button" aria-label="이전 코스" onClick={() => move(-1)} className="w-8 h-8 rounded-full bg-black/40 text-white hover:bg-black/60">‹</button>
            <button type="button" aria-label="다음 코스" onClick={() => move(1)} className="w-8 h-8 rounded-full bg-black/40 text-white hover:bg-black/60">›</button>
          </span>
        </div>
        <p className="text-base font-extrabold text-white leading-tight" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>{country?.flag} {title}</p>
        <p className="text-xs text-white/85 mt-1">{country?.nameKR ?? countryCode} · {vibe}</p>
        <ol className="space-y-1 mt-3 flex-1">
          {stops.map((s, i) => (
            <li key={s} className="flex items-center gap-2 text-xs text-white">
              <span aria-hidden className="shrink-0 w-4 h-4 rounded-full bg-pink-600 text-white text-[10px] font-bold flex items-center justify-center">{i + 1}</span>
              <span className="truncate">{s}</span>
            </li>
          ))}
        </ol>
        <Link href={`/country/${countryCode.toLowerCase()}`} prefetch={false} className="mt-2 py-1 self-start text-xs font-semibold text-indigo-200 hover:text-white">
          {country?.nameKR} 여행 경비 보기 →
        </Link>
      </div>
    </section>
  );
}