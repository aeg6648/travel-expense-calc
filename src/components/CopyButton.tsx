'use client';

import { useState } from 'react';

const KO = { copy: '복사', done: '복사됨', failed: '복사 실패' };

/** The clipboard API is missing in some in-app browsers; the old way still works there. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* try the old way */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.style.position = 'fixed';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}

export default function CopyButton({ text, labels = KO }: { text: string; labels?: typeof KO }) {
  const [state, setState] = useState<keyof typeof KO>('copy');
  return (
    <button
      type="button"
      data-u="copy"
      onClick={async () => {
        const ok = await copyText(text).catch(() => false);
        setState(ok ? 'done' : 'failed');
        setTimeout(() => setState('copy'), 1500);
      }}
      className="shrink-0 text-xs px-2.5 py-1.5 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100"
    >
      <span aria-live="polite">{labels[state]}</span>
    </button>
  );
}
