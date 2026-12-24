'use client';

import { useId, useState, type ComponentProps } from 'react';

// Form fields of the budget simulator. `record` is what the usage record calls a
// field (lib/usage/events.ts); the number typed into it is never recorded.

export const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
/** 128,900 → "12.9만원"; small and negative amounts as they are. */
export const man = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 10000 ? `${(Math.round(a / 1000) / 10).toLocaleString('ko-KR')}만원` : `${Math.round(a).toLocaleString('ko-KR')}원`;
  return n < 0 ? `-${s}` : s;
};

const BOX = 'rounded-lg border border-slate-600 bg-slate-900/50 text-slate-100 focus-within:border-indigo-400';

export function NumberField({ label, value, max, unit, record, onChange, empty, read = n => n, className = '', id, onDone }: {
  /** for screen readers; leave out when a <label> points at `id` */
  label?: string; value: number; max: number; unit: string; record: string;
  onChange: (v: number) => void;
  /** what 0 looks like: the placeholder instead of "0" */
  empty?: string;
  /** turns what was typed into the value */
  read?: (n: number) => number;
  className?: string; id?: string;
  /** the visitor left the field */
  onDone?: () => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const shown = value === 0 && empty !== undefined ? '' : Math.round(value).toLocaleString('ko-KR');
  return (
    <span className={`flex items-center gap-1 px-2 ${BOX} ${className}`}>
      <input
        id={id} type="text" inputMode="numeric" autoComplete="off" enterKeyHint="done" aria-label={label}
        data-u="plan_set" data-v={record} placeholder={empty}
        value={typed ?? shown}
        onFocus={e => e.target.select()}
        onChange={e => {
          const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
          setTyped(digits);
          onChange(Math.min(max, read(Number(digits))));
        }}
        onBlur={() => { setTyped(null); onDone?.(); }}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        className="w-full min-w-0 bg-transparent py-2 text-right text-sm font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400"
      />
      <span className="shrink-0 text-xs text-slate-300">{unit}</span>
    </span>
  );
}

/**
 * A slider that is easy to hit with a thumb and shows how far it is. The site's
 * own style (globals.css) makes sliders 4px tall; inline styles win over it.
 */
export function Range({ value, min = 0, max, colour = '#818cf8', className = '', ...rest }: Omit<ComponentProps<'input'>, 'type' | 'style' | 'min' | 'max' | 'value'> & {
  value: number; min?: number; max: number; colour?: string;
}) {
  const at = max > min ? Math.min(100, Math.max(0, ((value - min) / (max - min)) * 100)) : 0;
  return (
    <input
      type="range" min={min} max={max} value={value} {...rest}
      style={{ height: 32, background: `linear-gradient(to right, ${colour} ${at}%, #475569 ${at}%) center / 100% 4px no-repeat` }}
      className={`block w-full cursor-pointer focus-visible:outline-2! focus-visible:outline-indigo-300! [&::-webkit-slider-thumb]:h-6! [&::-webkit-slider-thumb]:w-6! [&::-webkit-slider-thumb]:bg-slate-200! ${className}`}
    />
  );
}

export function MoneySlider({ label, value, max, step, record, onChange, note, colour }: {
  label: string; value: number; max: number; step: number; record: string;
  onChange: (v: number) => void; note?: string; colour?: string;
}) {
  const id = useId();
  // A shared plan may hold more than the slider usually offers.
  const top = Math.max(max, Math.ceil(value / step) * step);
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-xs font-medium text-slate-200">{label}</label>
        <NumberField label={`${label} 직접 입력`} value={value} max={20_000_000} unit="원" record={record} onChange={onChange} className="w-32 shrink-0" />
      </div>
      <Range
        id={id} max={top} step={step} value={value} colour={colour} aria-valuetext={won(value)}
        data-u="plan_set" data-v={record} onChange={e => onChange(Number(e.target.value))}
      />
      {note && <p className="text-[11px] text-slate-400">{note}</p>}
    </div>
  );
}

export function Stepper({ label, text, value, min, max, record, onChange, less, more }: {
  label: string; text: string; value: number; min: number; max: number; record: string;
  onChange: (v: number) => void; less: string; more: string;
}) {
  const button = 'flex h-10 w-9 shrink-0 items-center justify-center text-lg text-slate-100 hover:text-indigo-200 disabled:text-slate-600';
  return (
    <div role="group" aria-label={label}>
      <p aria-hidden className="text-xs font-medium text-slate-300">{label}</p>
      <div className={`mt-1 flex items-center justify-between ${BOX}`}>
        <button type="button" aria-label={less} disabled={value <= min} data-u="plan_set" data-v={`${record}:${value - 1}`} onClick={() => onChange(value - 1)} className={button}>−</button>
        <span aria-live="polite" className="whitespace-nowrap text-sm font-semibold tabular-nums">{text}</span>
        <button type="button" aria-label={more} disabled={value >= max} data-u="plan_set" data-v={`${record}:${value + 1}`} onClick={() => onChange(value + 1)} className={button}>+</button>
      </div>
    </div>
  );
}
