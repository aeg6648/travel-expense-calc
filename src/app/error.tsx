'use client';

import ErrorScreen from '@/components/ErrorScreen';

/** Shown in place of a page that failed to render. */
export default function PageError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ErrorScreen error={error} retry={unstable_retry} />;
}