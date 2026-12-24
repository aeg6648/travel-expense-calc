'use client';

import { useId } from 'react';

// Form pieces shared by the trip planner. Text in fields is 16px on phones:
// iOS zooms the page when a smaller field gets the focus.

export const inputCls = 'w-full min-h-10 text-ellipsis bg-slate-800 border border-slate-600 rounded-xl px-3 py-2 text-base sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 transition-colors';
export const primaryBtn = 'inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors';
export const plainBtn = 'inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl border border-slate-600 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-sm transition-colors';
export const dangerBtn = 'inline-flex items-center justify-center gap-1.5 min-h-10 px-4 py-2 rounded-xl border border-red-800/70 hover:bg-red-900/30 disabled:opacity-50 text-red-300 text-sm transition-colors';
export const linkBtn = 'text-xs text-slate-300 underline underline-offset-2 decoration-slate-500 hover:text-white py-1.5';
export const cardCls = 'rounded-2xl border border-slate-700/60 bg-slate-800/80';

export const chipCls = (on: boolean) =>
  `min-h-8 px-3 py-1 text-xs rounded-full border transition-colors ${on ? 'bg-indigo-600 border-indigo-400 text-white font-semibold' : 'bg-slate-800 border-slate-600 text-slate-300 hover:text-white hover:border-slate-400'}`;

/** A label above one field. */
export function Field({ label, hint, error, children, className = '' }: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  children: (props: { id: string; 'aria-describedby'?: string; 'aria-invalid'?: true }) => React.ReactNode;
}) {
  const id = useId();
  const note = error || hint;
  return (
    <div className={className}>
      <label htmlFor={id} className="block mb-1 text-xs font-medium text-slate-300">{label}</label>
      {children({ id, ...(note ? { 'aria-describedby': `${id}-note` } : {}), ...(error ? { 'aria-invalid': true as const } : {}) })}
      {note && <p id={`${id}-note`} role={error ? 'alert' : undefined} className={`mt-1 text-xs leading-relaxed ${error ? 'text-red-300' : 'text-slate-400'}`}>{note}</p>}
    </div>
  );
}

/** A label above a row of buttons. */
export function Group({ label, children, className = '' }: { label: React.ReactNode; children: React.ReactNode; className?: string }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className={className}>
      <p id={id} className="mb-1 text-xs font-medium text-slate-300">{label}</p>
      {children}
    </div>
  );
}

/** A box that opens inside the page, with a title and a close button. */
export function Panel({ title, note, onClose, children, className = 'border-slate-600 bg-slate-800/80' }: {
  title: React.ReactNode;
  note?: React.ReactNode;
  onClose?: () => void;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`rounded-2xl border p-4 space-y-4 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={id} className="text-sm font-bold text-slate-100">{title}</h3>
          {note && <p className="mt-0.5 text-xs text-slate-300 leading-relaxed break-keep">{note}</p>}
        </div>
        {onClose && <CloseButton onClick={onClose} />}
      </div>
      {children}
    </section>
  );
}

export function CloseButton({ onClick, label = '닫기' }: { onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="shrink-0 -mr-1 -mt-1 w-9 h-9 rounded-lg text-slate-300 hover:text-white hover:bg-slate-700 text-base leading-none">✕</button>
  );
}

/** A message that stays until it is dealt with. */
export function Notice({ tone = 'info', children, onClose }: { tone?: 'info' | 'warn'; children: React.ReactNode; onClose?: () => void }) {
  return (
    <div role={tone === 'warn' ? 'alert' : 'status'} className={`flex items-start justify-between gap-3 rounded-2xl border p-4 text-sm leading-relaxed break-keep ${tone === 'warn' ? 'border-amber-700/70 bg-amber-950/40 text-amber-100' : 'border-indigo-700/60 bg-indigo-950/40 text-slate-100'}`}>
      <div className="min-w-0 space-y-2">{children}</div>
      {onClose && <CloseButton onClick={onClose} />}
    </div>
  );
}
