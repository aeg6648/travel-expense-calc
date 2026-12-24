'use client';

// One country (or one of its cities) in full: cost, live fares, charts, blogs.
// Opens over the page. The address knows it is open, so the back button closes
// it (useHomeState), and a copied link opens it again.

import dynamic from 'next/dynamic';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLang } from '@/context/LangContext';
import BlogPanel from '@/components/BlogPanel';
import CostBandChart from '@/components/CostBandChart';
import CostSummaryCard from '@/components/CostSummaryCard';
import CountryGrid from '@/components/CountryGrid';
import FlightCard from '@/components/FlightCard';
import ShareButton from '@/components/ShareButton';
import { CompareBar, CompareToggle, type ComparePick } from '@/components/home/Compare';
import { DepartField, LABEL, NightsField, PeopleField } from '@/components/home/Fields';
import LiveFares from '@/components/home/LiveFares';
import { orReload } from '@/components/home/LoadFailed';
import { citiesOfCountry, primaryCity } from '@/lib/destinations';
import { costRange, inMan, man, manText, partyCost, type PartyCost } from '@/lib/home/cost';
import { useDialog } from '@/lib/home/layers';
import { otherPlaces } from '@/lib/home/places';
import { homeQuery, STYLES, type HomeState } from '@/lib/home/state';
import type { Change } from '@/lib/home/useHomeState';
import { simulatorHref } from '@/lib/plan';
import { newTripHref } from '@/lib/trips/address';
import type { Country, TravelStyle } from '@/types/travel';

const HistoricalChart = dynamic(() => orReload(import('@/components/HistoricalChart')), {
  ssr: false,
  loading: () => <div className="h-[430px] rounded-2xl border border-slate-700/60 bg-slate-800" aria-hidden />,
});

interface Props {
  country: Country;
  state: HomeState;
  change: (patch: Change) => void;
  onOpen: (country: string, city?: string) => void;
  onClose: () => void;
  compare: ComparePick;
  today: string;
  krwPerUsd: number;
  allRates: Record<string, number>;
}

export default function CountryDetail({ country, state, change, onOpen, onClose, compare, today, krwPerUsd, allRates }: Props) {
  const { t } = useLang();
  const box = useDialog(onClose);
  const { nights, people, style, depart } = state;

  const priced = citiesOfCountry(country.code);
  const others = otherPlaces(country);
  const city = priced.find(c => c.slug === state.city);
  const other = city ? undefined : others.find(name => name === state.city);
  const cityName = city?.nameKR ?? other;
  const name = cityName ?? country.nameKR;
  const main = city ?? primaryCity(country.code);

  const conditions = { style, nights, people, depart, rates: allRates };
  const costs = Object.fromEntries(STYLES.map(s => [s, partyCost(country, { ...conditions, style: s }, city)])) as Record<TravelStyle, PartyCost>;
  const ranges = Object.fromEntries(STYLES.map(s => [s, costRange(country, { ...conditions, style: s }, city)])) as Record<TravelStyle, { min: number; max: number }>;
  const cost = costs[style];
  const apart = city ? inMan(cost.total) - inMan(partyCost(country, conditions).total) : 0;
  const note = apart !== 0
    ? `${country.nameKR} 평균보다 ${manText(Math.abs(apart))} ${apart > 0 ? '더 들어요' : '적게 들어요'}.`
    : other ? `${other}만의 가격 자료가 아직 없어서 ${country.nameKR} 평균으로 계산했어요.` : undefined;

  // Another country picked from the list beside the result starts at its top.
  useEffect(() => { box.current?.scrollTo({ top: 0 }); }, [box, country.code]);

  const LINK = 'inline-flex items-center h-9 px-3 rounded-xl border border-slate-600 bg-slate-800 text-xs text-slate-200 hover:border-slate-500 hover:text-white transition-colors';
  const chip = (on: boolean, quiet = false) => `h-9 px-3 rounded-lg text-xs font-medium transition-colors border ${
    on ? 'bg-indigo-600 text-white border-indigo-600' : quiet ? 'bg-transparent text-slate-300 border-slate-700 hover:text-white hover:border-slate-500' : 'bg-slate-700/50 text-slate-200 border-slate-600 hover:text-white hover:border-slate-500'
  }`;

  return createPortal(
    <div
      ref={box}
      id="country-modal-scroll"
      role="dialog" aria-modal="true" aria-label={`${name} 여행 경비`} tabIndex={-1}
      className="fixed inset-0 z-[9998] bg-slate-950 lg:bg-slate-950/85 lg:backdrop-blur-sm overflow-y-auto overscroll-contain focus:outline-none"
      onClick={onClose}
    >
      {/* Solid and as wide as the screen: prices scroll underneath it. */}
      <div className="sticky top-0 z-20 bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-center gap-2" onClick={e => e.stopPropagation()}>
          <button type="button" onClick={onClose} className="h-10 pr-2 text-sm text-slate-200 hover:text-white">
            {state.tab === 'budget' ? '← 예산 결과로' : t.backToList}
          </button>
          <span className="flex-1" />
          <ShareButton
            quiet label="공유"
            title={`${name} 여행 경비`}
            text={`${name} ${t.nightsDay(nights)} ${people}명, 예상 경비 ${man(cost.total)} (${t.styleLabels[style]} 여행 기준)`}
            url={`/?${homeQuery({ ...state, compare: [] })}`}
          />
          <button type="button" onClick={onClose} aria-label="닫기" className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 flex items-center justify-center">✕</button>
        </div>
      </div>

      <div className="relative min-h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-28" onClick={e => e.stopPropagation()}>
        {/* Phones read top to bottom: cost, conditions, the rest. Wide screens
            have the conditions and the country list in a column on the left. */}
        <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] lg:grid-rows-[auto_1fr] gap-4 lg:gap-5">
          <div className="lg:col-start-2 lg:row-start-1 min-w-0">
            <CostSummaryCard
              country={country} cityName={cityName} note={note}
              style={style} nights={nights} people={people} costs={costs}
              onStyle={s => change({ style: s })}
            />
          </div>

          <div className="lg:col-start-1 lg:row-start-1 lg:row-span-2 min-w-0 space-y-4">
            <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <NightsField value={nights} onChange={v => change({ nights: v })} event="country_set" />
                <PeopleField value={people} onChange={v => change({ people: v })} event="country_set" />
              </div>
              <DepartField value={depart} onChange={v => change({ depart: v })} event="country_set" today={today} />
              {priced.length + others.length > 1 && (
                <div role="group" aria-label={t.citySelect}>
                  <span className={LABEL}>{t.citySelect}</span>
                  <div className="flex flex-wrap gap-1.5">
                    <button type="button" aria-pressed={!cityName} data-u="city_pick" data-v="all" onClick={() => change({ city: null })} className={chip(!cityName)}>{t.allCitiesLabel}</button>
                    {priced.map(c => (
                      <button key={c.slug} type="button" aria-pressed={c === city} data-u="city_pick" data-v={c.nameKR} onClick={() => change({ city: c.slug })} className={chip(c === city)}>{c.nameKR}</button>
                    ))}
                    {others.map(o => (
                      <button key={o} type="button" aria-pressed={o === other} data-u="city_pick" data-v={o} onClick={() => change({ city: o })} className={chip(o === other, true)}>{o}</button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* On a phone this list would be thousands of pixels above the rest. */}
            <div className="hidden lg:block">
              <CountryGrid
                compact selectedCode={country.code} onSelect={onOpen} conditions={conditions}
                region={state.region} onRegion={r => change({ region: r })}
                mood={state.mood} onClearMood={() => change({ mood: null })}
              />
            </div>
          </div>

          <div className="lg:col-start-2 lg:row-start-2 min-w-0 space-y-5">
            {main && (
              <div className="flex flex-wrap gap-2">
                <a data-u="budget_sim" data-v={country.code} href={simulatorHref(main.slug, nights, people, undefined, depart || undefined)} className={LINK}>🎚️ {main.nameKR} 예산 시뮬레이터</a>
                <a data-u="trip_new" data-v="country" href={newTripHref({ country: country.code, city: cityName ?? main.nameKR, nights, start: depart || undefined })} className={LINK}>📝 {cityName ?? main.nameKR} 일정 짜기</a>
                <a href={`/cost/${main.slug}`} className={LINK}>{main.nameKR} 경비 자세히 →</a>
                <a href={`/country/${country.code.toLowerCase()}`} className={LINK}>{country.nameKR} 여행 경비 안내 →</a>
                <CompareToggle slug={main.slug} compare={compare} />
              </div>
            )}

            {main && (
              <section aria-label={`${main.nameKR} 실시간 최저가`} className="space-y-2">
                <h2 className="text-sm font-semibold text-slate-100">⚡ 실제로는 얼마일까?</h2>
                {main !== city && (other || priced.length > 1) && (
                  <p className="text-xs text-slate-300">
                    {other ? `${other} 실시간 가격은 찾을 수 없어서 ${main.nameKR} 가격을 보여드려요.` : '위에서 도시를 고르면 그 도시의 가격으로 바뀌어요.'}
                  </p>
                )}
                <LiveFares city={main.slug} nights={nights} people={people} style={style} depart={depart} placement="country-detail" />
              </section>
            )}

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
              <CostBandChart nights={nights} people={people} costs={costs} ranges={ranges} anyCity={!city && priced.length > 1} />
              <div className="space-y-5">
                <FlightCard country={country} city={city} cityName={cityName} style={style} depart={depart} fare={cost.breakdown.flight / people} level={cost.fareLevel} />
                <HistoricalChart country={country} city={city} nights={nights} people={people} style={style} costs={costs} krwPerUsd={krwPerUsd} allRates={allRates} today={today} />
              </div>
            </div>
            <BlogPanel countryName={country.nameKR} cityName={cityName} />
          </div>
        </div>
      </div>
      <div onClick={e => e.stopPropagation()}><CompareBar compare={compare} state={state} /></div>
    </div>,
    document.body,
  );
}