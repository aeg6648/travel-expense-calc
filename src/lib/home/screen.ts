'use client';

import { useSyncExternalStore } from 'react';

// Tailwind's xl. Below it the side column is not shown, and so not downloaded.
const WIDE = '(min-width: 1280px)';

function watchWidth(changed: () => void): () => void {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', changed);
  return () => query.removeEventListener('change', changed);
}

export function useWide(): boolean {
  return useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches, () => false);
}

/** Brings a part of the page to the top, gently unless the visitor turned motion off. */
export function scrollToId(id: string): void {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
}