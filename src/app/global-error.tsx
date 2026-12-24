'use client';

import ErrorScreen from '@/components/ErrorScreen';
import './globals.css';

/** Shown when the root layout itself failed, so it brings its own <html>. */
export default function GlobalError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="ko">
      <body className="bg-[#0f1117]">
        <title>화면을 불러오지 못했어요 | 트립비</title>
        <ErrorScreen error={error} retry={unstable_retry} />
      </body>
    </html>
  );
}