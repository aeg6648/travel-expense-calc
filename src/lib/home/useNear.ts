'use client';

import { useEffect, useRef, useState } from 'react';

/** True from the moment the element comes near the screen. For parts that cost a request. */
export function useNear() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const seen = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      setNear(true);
      seen.disconnect();
    }, { rootMargin: '150px' });
    seen.observe(ref.current);
    return () => seen.disconnect();
  }, []);
  return [ref, near] as const;
}