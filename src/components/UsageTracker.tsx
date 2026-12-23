'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { pageView, startUsage } from '@/lib/usage/client';

/**
 * Mounted once in the root layout. lib/usage/events.ts explains what is
 * recorded; the owner's own page /usage is left out.
 */
export default function UsageTracker() {
  const pathname = usePathname() || '/';
  const recorded = pathname !== '/usage';

  useEffect(() => {
    if (recorded) return startUsage();
  }, [recorded]);

  useEffect(() => {
    if (recorded) pageView(pathname);
  }, [recorded, pathname]);

  return null;
}
