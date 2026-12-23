'use client';

import { useEffect, useState } from 'react';
import { COUNTRIES } from '@/lib/travel-data';
import { HOT_COURSES, type HotCourse } from '@/lib/hot-courses';
import { getCountryPhoto, fallbackGradient } from '@/lib/country-photos';

// Rotating card of editor-picked sample courses (src/lib/hot-courses.ts).
const COURSES: HotCourse[] = HOT_COURSES.slice(0, 5);

export default function HotCoursesPanel() {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (COURSES.length <= 1) return;
    const t = setInterval(() => setIdx(v => (v + 1) % COURSES.length), 8500);
    return () => clearInterval(t);
  }, []);

  const course = COURSES[idx] ?? COURSES[0];
  if (!course) return null;

  const { countryCode, title, stops, vibe } = course;
  const country = COUNTRIES.find(c => c.code === countryCode);
  const photo = getCountryPhoto(countryCode);
  const bg = photo
    ? { backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.25), rgba(15,23,42,0.9)), url("${photo.url}")`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: fallbackGradient(countryCode) };

  return (
    <section data-u="side_panel" data-v="course" className="relative overflow-hidden rounded-2xl border border-slate-700/60 shadow-lg">
      <div className="relative min-h-[200px] p-4" style={bg}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-pink-300/90 flex items-center gap-1">
            🧭 추천 코스
          </span>
          <span className="text-[10px] text-white/80 font-semibold px-1.5 py-0.5 rounded bg-white/15">에디터 추천</span>
        </div>

        <div className="flex items-center gap-2 mb-1">
          <span className="text-xl">{country?.flag ?? '🌍'}</span>
          <p className="text-base font-extrabold text-white leading-tight" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>{title}</p>
        </div>
        <p className="text-[11px] text-white/80 mb-2">
          {country?.nameKR ?? countryCode}
          {vibe && ` · ${vibe}`}
        </p>

        {stops.length > 0 && (
          <ol className="space-y-1 mt-2">
            {stops.slice(0, 4).map((s, i) => (
              <li key={`${s}-${i}`} className="flex items-center gap-2 text-[11px] text-white/95">
                <span className="shrink-0 w-4 h-4 rounded-full bg-pink-500/80 text-white text-[9px] font-bold flex items-center justify-center">{i + 1}</span>
                <span className="truncate">{s}</span>
              </li>
            ))}
          </ol>
        )}

        <div className="flex items-center gap-1 mt-3">
          {COURSES.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              aria-label={`${i + 1}번째 코스`}
              className={`h-1 rounded-full transition-[width,background-color] duration-200 ${i === idx ? 'w-5 bg-pink-300' : 'w-1.5 bg-white/40'}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
