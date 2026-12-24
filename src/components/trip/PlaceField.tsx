'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Field, inputCls, linkBtn, plainBtn } from '@/components/trip/ui';
import { findPlace, suggestPlaces, type Place } from '@/lib/trips/locate';
import type { Trip } from '@/lib/trips/types';
import { track } from '@/lib/usage/client';

export type Position = Pick<Place, 'lat' | 'lng' | 'placeId'> & { found?: Place };

const PAUSE = 300;

/** Where an activity is: any text, one of the suggestions, or the first find on the map. */
export default function PlaceField({ label, trip, city, value, title, position, onText, onFound, onClear }: {
  label: string;
  trip: Trip;
  /** City of this activity, when it is known. */
  city?: string;
  value: string;
  /** Looked up when the field itself is empty. */
  title: string;
  position: Position | null;
  /** New text. A position belongs to the place it was looked up for, so it goes. */
  onText: (text: string) => void;
  /** `picked` when it was chosen from the suggestions. */
  onFound: (place: Place, picked: boolean) => void;
  onClear: () => void;
}) {
  const [search, setSearch] = useState<'idle' | 'busy' | 'none' | 'failed'>('idle');
  /** What suggestions are wanted for; empty while the list is closed. */
  const [typed, setTyped] = useState('');
  const [options, setOptions] = useState<Place[]>([]);
  const [active, setActive] = useState(-1);
  const turn = useRef(0);
  const list = useId();
  const { countryCode } = trip;

  useEffect(() => {
    if (typed.trim().length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const found = await suggestPlaces(typed, { countryCode }, stop.signal);
      if (stop.signal.aborted) return;
      setOptions(found);
      setActive(-1);
    }, PAUSE);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [typed, countryCode]);

  const close = () => { setTyped(''); setOptions([]); setActive(-1); };
  const isOpen = typed !== '' && options.length > 0;

  const type = (text: string) => {
    turn.current += 1;
    setSearch('idle');
    onText(text);
    setTyped(text);
    if (text.trim().length < 2) setOptions([]);
  };

  const pick = (place: Place) => {
    turn.current += 1;
    close();
    setSearch('idle');
    track('act_find', 'pick');
    onFound(place, true);
  };

  const lookUp = async () => {
    const query = value.trim() || title.trim();
    if (!query) return;
    const mine = ++turn.current;
    close();
    setSearch('busy');
    const place = await findPlace(query, trip, city);
    if (mine !== turn.current) return;
    track('act_found', place && place !== 'failed' ? 'ok' : 'none');
    setSearch(place === 'failed' ? 'failed' : place ? 'idle' : 'none');
    if (place && place !== 'failed') onFound(place, false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.nativeEvent.isComposing) return;
    if (isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      // -1 is the text itself, before the first and after the last suggestion.
      const next = active + (e.key === 'ArrowDown' ? 1 : -1);
      setActive(next < -1 ? options.length - 1 : next === options.length ? -1 : next);
    } else if (isOpen && e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter') {
      // In this field it means "search", not "save".
      e.preventDefault();
      if (isOpen && active >= 0) pick(options[active]);
      else void lookUp();
    }
  };

  return (
    <div>
      <Field label={label}>
        {props => (
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <input {...props} value={value} maxLength={200} onChange={e => type(e.target.value)} onKeyDown={onKeyDown} onBlur={close}
                role="combobox" aria-autocomplete="list" aria-expanded={isOpen} aria-controls={isOpen ? list : undefined}
                aria-activedescendant={isOpen && active >= 0 ? `${list}-${active}` : undefined}
                autoComplete="off" placeholder="장소 이름이나 주소" className={inputCls} />
              {isOpen && (
                <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-xl border border-slate-500 bg-slate-800 shadow-2xl shadow-black/60"
                  // Keeps the focus, and with it the list, until the press is done.
                  onMouseDown={e => e.preventDefault()}>
                  <ul id={list} role="listbox" aria-label="장소 제안" className="max-h-64 overflow-y-auto">
                    {options.map((o, i) => (
                      <li key={`${o.placeId}|${i}`} id={`${list}-${i}`} role="option" aria-selected={i === active} onClick={() => pick(o)} onPointerEnter={() => setActive(i)}
                        className={`cursor-pointer px-3 py-2.5 text-sm ${i === active ? 'bg-indigo-600 text-white' : 'text-slate-100'}`}>
                        <span className="block font-medium break-keep [overflow-wrap:anywhere]">{o.name}</span>
                        {o.address && <span className={`block truncate text-xs ${i === active ? 'text-white' : 'text-slate-300'}`}>{o.address}</span>}
                      </li>
                    ))}
                  </ul>
                  <p className="border-t border-slate-700 px-3 py-1 text-[11px] text-slate-300">© OpenStreetMap 기여자</p>
                </div>
              )}
            </div>
            <button type="button" data-u="act_find" data-v="form" onClick={() => void lookUp()} disabled={search === 'busy' || (!value.trim() && !title.trim())} className={`${plainBtn} shrink-0 px-3`}>{search === 'busy' ? '찾는 중…' : '위치 찾기'}</button>
          </div>
        )}
      </Field>
      <div aria-live="polite" className="mt-1.5 text-xs leading-relaxed">
        {position && (
          <p className="text-emerald-200">
            📍 {position.found ? [position.found.name, position.found.address].filter(Boolean).join(' · ') : '지도에 표시되는 장소예요.'}{' '}
            <a href={`https://www.google.com/maps/search/?${new URLSearchParams({ api: '1', query: `${position.lat},${position.lng}` })}`} target="_blank" rel="noopener noreferrer" className={linkBtn}>맞는지 보기 ↗</a>{' '}
            <button type="button" onClick={() => { setSearch('idle'); onClear(); }} className={linkBtn}>위치 빼기</button>
            {position.found && <span className="block text-[11px] text-slate-400">위치 정보 © OpenStreetMap 기여자</span>}
          </p>
        )}
        {!position && search === 'none' && <p className="text-amber-200">찾지 못했어요. 영어나 현지어 이름으로 바꿔 보세요 (예: Osaka Castle). 위치 없이 저장해도 괜찮아요.</p>}
        {!position && search === 'failed' && <p className="text-amber-200">지금은 위치를 찾을 수 없어요. 위치 없이 저장하고 나중에 지도에서 한꺼번에 찾을 수 있어요.</p>}
        {!position && search === 'idle' && <p className="text-slate-400">위치를 찾아 두면 지도와 이동 거리에 나와요.</p>}
      </div>
    </div>
  );
}