'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useLang } from '@/context/LangContext';
import { COUNTRY_PHOTOS, fallbackGradient, photoUrl } from '@/lib/country-photos';
import { man, partyCost, type TripConditions } from '@/lib/home/cost';
import { findPlaces, type PlaceHit } from '@/lib/home/places';
import { COUNTRIES, REGIONS } from '@/lib/travel-data';
import { track } from '@/lib/usage/client';
import { REGION_KEYS } from '@/lib/usage/values';
import { getVibe, type VibeId } from '@/lib/vibes';

interface Props {
  selectedCode?: string | null;
  onSelect: (country: string, city?: string) => void;
  /** The card prices follow these. */
  conditions: TripConditions;
  region: string;
  onRegion: (region: string) => void;
  mood: VibeId | null;
  onClearMood: () => void;
  /** Narrow side column (beside an open result): two cards per row. */
  compact?: boolean;
}

export default function CountryGrid({ selectedCode = null, onSelect, conditions, region, onRegion, mood, onClearMood, compact }: Props) {
  const { t } = useLang();
  const id = useId();
  const [search, setSearch] = useState('');
  const words = search.trim();
  const vibe = getVibe(mood);

  // Searching looks everywhere: someone who types a name wants that place, not
  // "nothing found" because a filter was still on.
  const list: PlaceHit[] = words
    ? findPlaces(words)
    : (vibe ? vibe.countries.flatMap(code => COUNTRIES.find(c => c.code === code) ?? []) : COUNTRIES)
        .filter(c => region === '전체' || c.region === region)
        .map(country => ({ country }));

  // Usage record: only what a search led to, never the words typed.
  const found = list.length === 0 ? 'none' : list.length === 1 ? list[0].country.code : 'many';
  const noted = useRef('');
  useEffect(() => {
    if (!words) return;
    const id = setTimeout(() => {
      if (noted.current === words) return;
      noted.current = words;
      track('country_search', found);
    }, 1500);
    return () => clearTimeout(id);
  }, [words, found]);
  const pick = (hit: PlaceHit) => {
    if (words && noted.current !== words) {
      noted.current = words;
      track('country_search', hit.country.code);
    }
    onSelect(hit.country.code, hit.city?.slug ?? hit.other);
  };

  return (
    <div className="space-y-4">
      {vibe && !words && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-indigo-500/40 bg-gradient-to-r from-indigo-900/40 via-slate-800 to-slate-800">
          <p className="flex items-center gap-2 min-w-0 text-sm font-semibold text-slate-100">
            <span className="text-xl" aria-hidden>{vibe.emoji}</span>
            <span className="truncate">{vibe.label} 여행지 {list.length}곳</span>
          </p>
          <button type="button" onClick={onClearMood} className="text-xs px-3 h-9 rounded-lg bg-slate-700/60 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors shrink-0">
            전체 보기
          </button>
        </div>
      )}

      <form
        role="search"
        className="relative"
        onSubmit={e => {
          e.preventDefault();
          if (words && list.length === 1) pick(list[0]);
          else (document.activeElement as HTMLElement | null)?.blur(); // puts the phone keyboard away
        }}
      >
        <label htmlFor={id} className="sr-only">{t.searchPlaceholder}</label>
        <input
          id={id} type="text" enterKeyHint="search" autoComplete="off"
          placeholder={t.searchPlaceholder}
          value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => { if (e.key === 'Escape' && search) { e.stopPropagation(); setSearch(''); } }}
          className="w-full h-11 bg-slate-700/50 border border-slate-600 rounded-xl px-4 pr-11 text-base sm:text-sm text-slate-100 placeholder-slate-400 focus:outline-none focus:border-indigo-400 focus-visible:ring-2 focus-visible:ring-indigo-400/60 transition-colors"
        />
        {search && (
          <button type="button" aria-label="검색어 지우기" onClick={() => setSearch('')} className="absolute right-0 top-0 w-11 h-11 text-slate-300 hover:text-white text-sm">✕</button>
        )}
      </form>

      {!words && (
        <div role="group" aria-label="지역" className="flex flex-wrap gap-1.5">
          {REGIONS.map(r => (
            <button
              key={r} type="button" aria-pressed={region === r}
              data-u="region" data-v={REGION_KEYS[r]}
              onClick={() => onRegion(r)}
              className={`px-3 h-8 rounded-full text-xs font-medium transition-colors border ${
                region === r
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-700/50 text-slate-300 border-slate-600 hover:border-slate-500 hover:text-white'
              }`}
            >
              {t.regionLabels[r as keyof typeof t.regionLabels] ?? r}
            </button>
          ))}
        </div>
      )}

      <p role="status" className="sr-only">{list.length}곳</p>

      {list.length > 0 ? (
        <ul className={`grid grid-cols-2 gap-3 ${compact ? '' : 'sm:grid-cols-3'}`}>
          {list.map(hit => (
            <li key={hit.country.code} className="flex">
              <PlaceCard hit={hit} conditions={conditions} isSelected={selectedCode === hit.country.code} onSelect={() => pick(hit)} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="text-center py-8 space-y-3 text-sm text-slate-300">
          <p>
            {words
              ? '아직 그 이름으로는 찾을 수 없어요. 나라 이름이나 큰 도시 이름으로 찾아보세요.'
              : `${vibe ? `${vibe.label}에 어울리는 곳이 ` : ''}이 지역에는 없어요.`}
          </p>
          <button type="button" onClick={() => { setSearch(''); onRegion('전체'); }} className="h-10 px-4 rounded-xl border border-slate-600 text-xs text-slate-100 hover:border-slate-500">
            {words ? '전체 목록 보기' : '모든 지역 보기'}
          </button>
        </div>
      )}
    </div>
  );
}

function PlaceCard({ hit, conditions, isSelected, onSelect }: { hit: PlaceHit; conditions: TripConditions; isSelected: boolean; onSelect: () => void }) {
  const { t } = useLang();
  const { country, city, other } = hit;
  const [noPhoto, setNoPhoto] = useState(false);
  const photo = noPhoto ? undefined : COUNTRY_PHOTOS[country.code];
  // Same calculation as the detail, so the price on the card is the price
  // shown after opening it.
  const cost = partyCost(country, conditions, city);
  const region = t.regionLabels[country.region as keyof typeof t.regionLabels] ?? country.region;

  return (
    <button
      type="button"
      data-u="country_open" data-v={country.code}
      onClick={onSelect}
      aria-current={isSelected || undefined}
      className={`group w-full flex flex-col rounded-2xl text-left transition-all duration-200 hover:scale-[1.02] overflow-hidden border ${
        isSelected ? 'border-indigo-500 shadow-lg shadow-indigo-900/40 ring-2 ring-indigo-500/30' : 'border-slate-700/60 hover:border-slate-500'
      }`}
    >
      <span className="block h-28 shrink-0 relative overflow-hidden" style={photo ? undefined : { background: fallbackGradient(country.code) }}>
        {photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photoUrl(photo, 500)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" onError={() => setNoPhoto(true)} />
        )}
        {/* Two shades: the top one for the flag, the bottom one for the name. */}
        <span className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-transparent" />
        <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
        <span aria-hidden className="absolute top-2.5 left-3 text-2xl text-white" style={{ filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.7))' }}>{country.flag}</span>
        <span className="absolute bottom-0 inset-x-0 px-3 py-2.5" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
          <span className="block font-bold text-white text-sm leading-tight">{city?.nameKR ?? other ?? country.nameKR}</span>
          <span className="block text-white/85 text-[11px] mt-0.5">{city || other ? country.nameKR : region}</span>
        </span>
        {isSelected && (
          <span aria-hidden className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-indigo-500 flex items-center justify-center text-[10px] text-white font-bold shadow">✓</span>
        )}
      </span>
      <span className="block p-3 bg-slate-800 flex-1">
        <span className="block text-xs font-semibold text-indigo-300 mb-2">
          {conditions.nights}{t.nightUnit}{conditions.people > 1 ? ` ${conditions.people}명` : ''} 약 {man(cost.total)}
        </span>
        <span className="flex flex-wrap gap-1">
          {country.tags.slice(0, 2).map(tag => (
            <span key={tag} className="text-[11px] px-1.5 py-0.5 rounded-full bg-slate-700 text-slate-300">#{tag}</span>
          ))}
        </span>
      </span>
    </button>
  );
}