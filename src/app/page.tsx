'use client';

import dynamic from 'next/dynamic';
import { useAuth } from '@/context/AuthContext';
import { useLang } from '@/context/LangContext';
import BudgetFinder from '@/components/BudgetFinder';
import SeasonStrip from '@/components/SeasonStrip';
import { CompareBar, type ComparePick } from '@/components/home/Compare';
import Hero from '@/components/home/Hero';
import HomeHeader from '@/components/home/HomeHeader';
import HomeLinks from '@/components/home/HomeLinks';
import { orReload, orReloadLayer } from '@/components/home/LoadFailed';
import MoodRail from '@/components/home/MoodRail';
import { scrollToId, useWide } from '@/lib/home/screen';
import { MAX_COMPARE, type HomeTab } from '@/lib/home/state';
import { TodayStamp, useIsFirstRender, useToday } from '@/lib/home/today';
import { HOME_BOOT, useHomeState } from '@/lib/home/useHomeState';
import { useRates } from '@/lib/home/useRates';
import { getCountryByCode } from '@/lib/travel-data';
import type { VibeId } from '@/lib/vibes';

// Everything but the first screen is downloaded when it is needed. The budget
// search is what a new visitor gets and is part of the server HTML.
const PARTS = {
  country: () => import('@/components/home/CountryTab'),
  detail: () => import('@/components/home/CountryDetail'),
  itinerary: () => import('@/components/ItineraryManager'),
};
const Waiting = () => (
  <div role="status" className="rounded-2xl border border-slate-700/60 bg-slate-800/60 h-80 flex items-center justify-center text-sm text-slate-300">불러오고 있어요</div>
);
const LayerWaiting = () => (
  <div role="status" className="fixed inset-0 z-[9998] bg-slate-950/90 flex items-center justify-center text-sm text-slate-200">불러오고 있어요</div>
);
const CountryTab = dynamic(() => orReload(PARTS.country()), { ssr: false, loading: Waiting });
const CountryDetail = dynamic(() => orReloadLayer(PARTS.detail()), { ssr: false, loading: LayerWaiting });
const ItineraryManager = dynamic(() => orReload(PARTS.itinerary()), { ssr: false, loading: Waiting });
const SidePanels = dynamic(() => orReload(import('@/components/home/SidePanels')), { ssr: false });

/** Fetches a part ahead of the tap that needs it. A failure shows up there. */
const fetchEarly = (part: keyof typeof PARTS) => { PARTS[part]().catch(() => {}); };

export default function Home() {
  const { t } = useLang();
  const { user, loading: authLoading } = useAuth();
  const { state, change, go, closeCountry, reset } = useHomeState();
  const { krwPerUsd, allRates } = useRates();
  const today = useToday();
  const isFirstRender = useIsFirstRender();
  const isWide = useWide();
  const mode = state.tab;
  const month = Number(today.slice(5, 7));
  const country = state.country ? getCountryByCode(state.country) : undefined;

  const handleModeChange = (tab: HomeTab) => go({ tab, country: null, city: null });
  const openCountry = (code: string, city?: string) => go({ country: code, city: city ?? null });
  const pickMood = (mood: VibeId) => {
    if (mode === 'country' && state.mood === mood) { change({ mood: null }); return; }
    go({ tab: 'country', mood, country: null, city: null });
    requestAnimationFrame(() => {
      scrollToId('mood-rail');
      // On a phone the button just pressed is gone: it was in the lower row.
      document.querySelector<HTMLElement>(`#mood-rail [data-v="${mood}"]`)?.focus({ preventScroll: true });
    });
  };
  const compare: ComparePick = {
    picked: state.compare,
    toggle: slug => {
      const rest = state.compare.filter(s => s !== slug);
      change({ compare: rest.length < state.compare.length ? rest : [...rest, slug].slice(0, MAX_COMPARE) });
    },
  };

  return (
    <div className={`min-h-screen bg-slate-900 ${state.compare.length > 0 ? 'pb-20' : ''}`}>
      {/* Only in the server HTML: it has to run before anything is painted. */}
      {isFirstRender && <script dangerouslySetInnerHTML={{ __html: HOME_BOOT }} />}
      <TodayStamp day={today} />
      <button
        type="button"
        onClick={() => document.getElementById('home-pane')?.focus()}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-indigo-600 focus:text-white focus:text-sm"
      >
        본문으로 바로가기
      </button>

      <HomeHeader onHome={reset} onTrips={() => handleModeChange('itinerary')} />

      <main>
        <Hero tab={mode} onTab={handleModeChange} onNear={tab => { if (tab !== 'budget') fetchEarly(tab); }} />

        {/* Phones get the results first and the moods after them, except above
            the country list, which the moods filter. */}
        <div id="mood-rail" className={`scroll-mt-16 ${mode === 'country' ? '' : 'max-sm:hidden'}`}>
          <MoodRail active={mode === 'country' ? state.mood : null} onPick={pickMood} />
        </div>

        <div className="max-w-7xl mx-auto px-4 py-3 sm:py-6 grid grid-cols-1 xl:grid-cols-[300px_minmax(0,1fr)] gap-6">
          <aside aria-label="추천" className="hidden xl:block space-y-4">
            {isWide && <SidePanels month={month} />}
          </aside>

          <div
            id="home-pane" tabIndex={-1}
            // Until the sign-in is read the planner would show its first-visit screen.
            className={`min-w-0 min-h-[70vh] scroll-mt-20 focus:outline-none ${mode === 'itinerary' && authLoading ? 'invisible' : ''}`}
            onPointerDown={() => { if (mode !== 'itinerary') fetchEarly('detail'); }}
          >
          {mode === 'budget' && (
            <BudgetFinder state={state} change={change} onOpen={openCountry} compare={compare} today={today} rates={allRates} />
          )}

          {mode === 'country' && (
            <CountryTab state={state} change={change} onOpen={openCountry} today={today} rates={allRates} />
          )}
          {/* Itinerary mode */}
          {mode === 'itinerary' && (
            <div className="space-y-10">
              <ItineraryManager allRates={allRates} />
              {!user && (
                <div className="max-w-3xl mx-auto">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-1 h-px bg-slate-700/60" />
                    <h2 className="text-xs text-slate-300">아직 어디로 갈지 못 정했다면</h2>
                    <div className="flex-1 h-px bg-slate-700/60" />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      data-u="budget_tab" data-v="card"
                      onClick={() => handleModeChange('budget')}
                      className="group p-5 rounded-2xl border border-slate-700/60 bg-slate-800/60 hover:border-indigo-500/60 hover:bg-indigo-950/30 transition-all text-left"
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-2xl">💰</span>
                        <h3 className="text-sm font-semibold text-slate-100 group-hover:text-indigo-300 transition-colors">{t.modeBudget}</h3>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">예산을 입력하면 그 금액으로 갈 수 있는 나라를 바로 찾아드려요.</p>
                    </button>
                    <button
                      data-u="country_tab" data-v="card"
                      onClick={() => handleModeChange('country')}
                      className="group p-5 rounded-2xl border border-slate-700/60 bg-slate-800/60 hover:border-emerald-500/60 hover:bg-emerald-950/30 transition-all text-left"
                    >
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-2xl">🗺️</span>
                        <h3 className="text-sm font-semibold text-slate-100 group-hover:text-emerald-300 transition-colors">{t.modeCountry}</h3>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">가고 싶은 나라를 고르면 예상 경비와 오늘 기준 실시간 최저가를 볼 수 있어요.</p>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
          </div>
        </div>

        {mode !== 'country' && <div className="sm:hidden border-t border-slate-800/60"><MoodRail active={null} onPick={pickMood} /></div>}
        {/* Wide screens have the same picks in the side column. */}
        <div className="xl:hidden border-t border-slate-800/60"><SeasonStrip month={month} /></div>
        <div className="max-w-5xl mx-auto px-4 pt-6 pb-12">
          <HomeLinks />
        </div>
      </main>

      {country ? (
        <CountryDetail
          country={country} state={state} change={change} onOpen={openCountry} onClose={closeCountry}
          compare={compare} today={today} krwPerUsd={krwPerUsd} allRates={allRates}
        />
      ) : (
        <CompareBar compare={compare} state={state} />
      )}
    </div>
  );
}