'use client';

import { useEffect, useRef } from 'react';
import { keep, readKept } from '@/lib/home/kept';

// One photo per visit, never the one of the visit before. It is chosen in the
// browser: a choice made on the server would not match.
const PHOTOS = [
  'photo-1499856871958-5b9627545d1a', // Paris
  'photo-1540959733332-eab4deabeeaf', // Tokyo
  'photo-1570077188670-e3a8d69ac5ff', // Santorini
  'photo-1537996194471-e657df975ab4', // Bali
  'photo-1502086223501-7ea6ecd79368', // Swiss Alps
  'photo-1496442226666-8d4d0e62e6e9', // New York
  'photo-1506973035872-a4ec16b8e8d9', // Sydney
  'photo-1524231757912-21f4fe3a7200', // Istanbul
  'photo-1552832230-c0197dd311b5', // Rome
  'photo-1528127269322-539801943592', // Vietnam
];

const LAST_KEY = 'tripb_hero_last_v1';

export default function HeroBackground() {
  const photo = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const img = photo.current;
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!img || saving) return;
    const last = readKept(LAST_KEY) ?? '';
    const pool = PHOTOS.filter(p => !last.includes(p));
    const chosen = pool[Math.floor(Math.random() * pool.length)] ?? PHOTOS[0];
    keep(LAST_KEY, chosen);
    // It sits behind a dark layer, so a phone does not need the desktop size.
    const width = window.innerWidth < 640 ? 800 : 1600;
    img.src = `https://images.unsplash.com/${chosen}?w=${width}&q=70&auto=format&fit=crop`;
  }, []);

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img ref={photo} alt="" decoding="async" onLoad={e => e.currentTarget.classList.add('hero-photo-in')} className="hero-photo absolute inset-0 w-full h-full object-cover" />
      {/* Readability overlay: dark with a little indigo and sky */}
      <div className="absolute inset-0 bg-gradient-to-b from-slate-900/85 via-slate-900/55 to-slate-900" />
      <div className="absolute inset-0 bg-gradient-to-br from-indigo-950/40 via-transparent to-sky-950/30" />
    </div>
  );
}