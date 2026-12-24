// Background of a trip card: the visitor's choice, else the country's photo,
// else a colour gradient.

import type { CSSProperties } from 'react';
import { fallbackGradient, getCountryPhoto } from '@/lib/country-photos';
import type { Trip } from '@/lib/trips/types';

export function tripBackground(trip: Pick<Trip, 'theme' | 'countryCode'>): CSSProperties {
  if (trip.theme?.kind === 'color') {
    return { backgroundImage: `linear-gradient(rgba(15,23,42,0.35), rgba(15,23,42,0.6)), linear-gradient(135deg, ${trip.theme.from}, ${trip.theme.to})` };
  }
  const photo = trip.theme?.kind === 'photo' ? trip.theme.url : getCountryPhoto(trip.countryCode)?.url;
  if (!photo) return { background: fallbackGradient(trip.countryCode) };
  // The colour underneath shows while the photo loads, or when it is gone.
  return {
    backgroundColor: '#1e293b',
    backgroundImage: `linear-gradient(180deg, rgba(15,23,42,0.45), rgba(15,23,42,0.88)), url("${photo}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
}

export const COLOR_THEMES: { label: string; from: string; to: string }[] = [
  { label: '선셋', from: '#be123c', to: '#f59e0b' },
  { label: '인디고', from: '#1e3a8a', to: '#6366f1' },
  { label: '에메랄드', from: '#065f46', to: '#10b981' },
  { label: '라벤더', from: '#581c87', to: '#a78bfa' },
  { label: '오션', from: '#0c4a6e', to: '#22d3ee' },
  { label: '장미', from: '#831843', to: '#f472b6' },
  { label: '탠', from: '#78350f', to: '#fbbf24' },
  { label: '자정', from: '#020617', to: '#1e293b' },
];

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?w=1200&q=80&auto=format&fit=crop`;

export const PHOTO_THEMES: { label: string; url: string }[] = [
  { label: '호수와 산', url: photo('1476514525535-07fb3b4ae5f1') },
  { label: '바닷가', url: photo('1507525428034-b723cf961d3e') },
  { label: '지도와 여권', url: photo('1488085061387-422e29b40080') },
  { label: '해변 야자수', url: photo('1504150558240-0b4fd8946624') },
  { label: '초록 숲', url: photo('1470071459604-3b5ec3a7fe05') },
];
