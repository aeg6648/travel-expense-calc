'use client';

import { useState } from 'react';

export default function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      data-u="copy"
      onClick={async () => {
        try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className="shrink-0 text-[11px] px-2 py-1 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100"
    >
      {done ? '복사됨' : '복사'}
    </button>
  );
}
