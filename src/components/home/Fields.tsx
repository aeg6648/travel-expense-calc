'use client';

// The trip conditions. The same fields are used by the budget search, the
// country list and the country detail, which share one set of conditions.

import { useId, useRef, useState, type ReactNode, type Ref } from 'react';
import { useLang } from '@/context/LangContext';
import { getHolidayInfo } from '@/lib/holidays';
import { canDepart, departRange, MAX_NIGHTS, MAX_PEOPLE, STYLES, type HomeState } from '@/lib/home/state';
import type { Change } from '@/lib/home/useHomeState';
import type { TravelStyle } from '@/types/travel';

interface Field<T> {
  value: T;
  onChange: (value: T) => void;
  /** Usage record the choice is counted under. */
  event: 'budget_set' | 'country_set';
}

export const LABEL = 'text-xs font-medium text-slate-300 block mb-1.5';
// 16px on phones: iOS zooms the page in when a smaller field gets the focus.
export const BOX = 'w-full h-11 bg-slate-700/60 border border-slate-600 rounded-xl px-3 text-base sm:text-sm text-slate-100 focus:outline-none focus:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-400/60 transition-colors';

const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

export function NightsField({ value, onChange, event }: Field<number>) {
  const { t } = useLang();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{t.duration}</label>
      <select id={id} data-u={event} data-v="nights:{value}" value={value} onChange={e => onChange(Number(e.target.value))} className={BOX}>
        {upTo(MAX_NIGHTS).map(n => <option key={n} value={n}>{t.nightsDay(n)}</option>)}
      </select>
    </div>
  );
}

export function PeopleField({ value, onChange, event }: Field<number>) {
  const { t } = useLang();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={LABEL}>{t.people}</label>
      <select id={id} data-u={event} data-v="adults:{value}" value={value} onChange={e => onChange(Number(e.target.value))} className={BOX}>
        {upTo(MAX_PEOPLE).map(n => <option key={n} value={n}>{n}명</option>)}
      </select>
    </div>
  );
}

const STYLE_ON: Record<TravelStyle, string> = {
  budget: 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200',
  standard: 'bg-indigo-500/20 border-indigo-400/70 text-indigo-100',
  luxury: 'bg-amber-500/15 border-amber-400/60 text-amber-200',
};

export function StyleField({ value, onChange, event, aside }: Field<TravelStyle> & { aside?: ReactNode }) {
  const { t } = useLang();
  const name = useId();
  return (
    <div role="radiogroup" aria-labelledby={`${name}-label`}>
      <div className="flex justify-between">
        <span id={`${name}-label`} className={LABEL}>{t.travelStyle}</span>
        {aside}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {STYLES.map(s => (
          <label
            key={s}
            className={`relative h-11 flex items-center justify-center rounded-xl border text-sm font-medium cursor-pointer transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-400 ${
              value === s ? STYLE_ON[s] : 'bg-slate-700/40 border-slate-600 text-slate-300 hover:text-slate-100 hover:border-slate-500'
            }`}
          >
            <input
              type="radio" name={name} value={s} checked={value === s} onChange={() => onChange(s)}
              data-u={event} data-v="style:{value}" className="sr-only"
            />
            {t.styleLabels[s]}
          </label>
        ))}
      </div>
    </div>
  );
}

const monthDay = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;

export function DepartField({ value, onChange, event, today, inputRef }: Field<string> & { today: string; inputRef?: Ref<HTMLInputElement> }) {
  const { t } = useLang();
  const id = useId();
  const { min, max } = departRange(today);
  // What is in the field while it is not a day that can be used. A date field
  // reports years like 0002 and 0020 while 2027 is being typed.
  const [draft, setDraft] = useState<string | null>(null);
  const wrong = draft !== null && draft >= '1000';
  const holiday = value ? getHolidayInfo(value) : null;

  const pick = (day: string) => {
    if (day === '' || canDepart(day, today)) {
      setDraft(null);
      onChange(day);
      return;
    }
    setDraft(day);
    if (value) onChange('');
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor={id} className={LABEL}>{t.departureDate}</label>
        {(value || draft) && (
          <button type="button" onClick={() => pick('')} className="-mt-1 mb-0.5 py-1 px-1 text-xs text-indigo-300 hover:text-indigo-200">지우기</button>
        )}
      </div>
      <input
        ref={inputRef} id={id} type="date" min={min} max={max}
        data-u={event} data-v="depart:{when}"
        value={draft ?? value}
        onChange={e => pick(e.target.value)}
        aria-invalid={wrong || undefined}
        aria-describedby={`${id}-help`}
        className={BOX}
      />
      <p id={`${id}-help`} aria-live="polite" className={`mt-1.5 text-xs leading-relaxed ${wrong ? 'text-rose-300' : holiday ? 'text-amber-300' : 'text-slate-400'}`}>
        {wrong
          ? `내일(${monthDay(min)})부터 1년 안의 날짜로 골라 주세요. 지금은 날짜 없이 계산했어요.`
          : holiday
            ? t.holidayWarning(holiday.name)
            : value ? '이 날짜의 항공료 수준으로 계산했어요.' : '비워 두면 평소 항공료로 계산해요.'}
      </p>
    </div>
  );
}

interface TripFieldsProps {
  state: HomeState;
  change: (patch: Change) => void;
  event: Field<unknown>['event'];
  /** Today in Korea. */
  today: string;
}

/**
 * All conditions of a trip. The day of departure is optional, so a phone shows
 * a link instead of the field: every row less brings the results closer.
 */
export function TripFields({ state, change, event, today }: TripFieldsProps) {
  const { nights, people, style, depart } = state;
  const [asked, setAsked] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const dated = asked || depart !== '';
  return (
    <div className="grid grid-cols-2 lg:grid-cols-[1fr_1fr_2fr_1.5fr] gap-3">
      <NightsField value={nights} onChange={v => change({ nights: v })} event={event} />
      <PeopleField value={people} onChange={v => change(v === 1 ? { people: v, each: false } : { people: v })} event={event} />
      <div className="col-span-2 lg:col-span-1">
        <StyleField
          value={style} onChange={v => change({ style: v })} event={event}
          aside={!dated && (
            <button
              type="button" className="sm:hidden -mt-1 mb-0.5 py-1 text-xs text-indigo-300"
              onClick={() => { setAsked(true); requestAnimationFrame(() => field.current?.focus()); }}
            >
              + 출발일 넣기
            </button>
          )}
        />
      </div>
      <div className={`col-span-2 lg:col-span-1 ${dated ? '' : 'max-sm:hidden'}`}>
        <DepartField inputRef={field} value={depart} onChange={v => change({ depart: v })} event={event} today={today} />
      </div>
    </div>
  );
}