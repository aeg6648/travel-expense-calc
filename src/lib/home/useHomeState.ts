'use client';

// Keeps the home page and its address in step (see state.ts for the names).
//
// Changing screens (a tab, a mood, opening a country) adds a history entry, so
// the back button returns to the screen before. Changing a condition rewrites
// the current entry, so the back button is not filled with slider steps.
//
// The address is read directly instead of with useSearchParams: that hook would
// take the whole page out of the server HTML (Next docs, "Prerendering").

import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { foreignQuery, hasOwnParams, HOME_DEFAULTS, homeQuery, parseHome, type HomeState } from '@/lib/home/state';

export const TRIPS_PREFIX = 'trip-b-itineraries-';

/** Whether this device has a saved trip, whoever is signed in. */
export function hasSavedTrips(): boolean {
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key?.startsWith(TRIPS_PREFIX)) continue;
      // Old or broken entries must not decide where a visit starts.
      try {
        const saved: unknown = JSON.parse(window.localStorage.getItem(key) ?? '');
        if (Array.isArray(saved) && saved.length > 0) return true;
      } catch { /* not a trip list */ }
    }
  } catch { /* storage is blocked */ }
  return false;
}

/**
 * Runs while the HTML is being read, before anything is painted. The HTML shows
 * the default search; a visit that starts elsewhere waits for React instead of
 * flashing the wrong screen (globals.css hides the pane). The timer is for a
 * visit where our scripts never arrive.
 */
export const HOME_BOOT = `(function(){try{
var own=/[?&](t|b|e|n|p|s|d|o|r|v|c|y|vs)=/.test(location.search),trips=false;
if(!own)for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('${TRIPS_PREFIX}')===0&&/^\\s*\\[\\s*[^\\s\\]]/.test(localStorage.getItem(k)||''))trips=true}
if(own||trips){var h=document.documentElement;h.setAttribute('data-home-wait','');setTimeout(function(){h.removeAttribute('data-home-wait')},8000)}
}catch(e){}})();`;

function readAddress(): HomeState {
  const state = parseHome(window.location.search);
  if (hasOwnParams(window.location.search)) return state;
  return { ...state, tab: hasSavedTrips() ? 'itinerary' : 'budget' };
}

/** Marks the entry that was added when a country was opened. */
interface Entry { tripbLayer?: boolean }
const entry = () => (window.history.state ?? {}) as Entry;

export type Change = Partial<HomeState>;

export function useHomeState() {
  const [state, setState] = useState<HomeState>(HOME_DEFAULTS);
  const now = useRef(state);
  const timer = useRef<number | undefined>(undefined);
  const leaving = useRef(false);

  const show = useCallback((next: HomeState) => {
    now.current = next;
    setState(next);
  }, []);

  const write = useCallback((how: 'push' | 'replace', bare = false, layer?: boolean) => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (window.location.pathname !== '/') return;
    const query = [bare ? '' : homeQuery(now.current), foreignQuery(window.location.search)].filter(Boolean).join('&');
    const url = query ? `/?${query}` : '/';
    const mine: Entry = { tripbLayer: layer ?? (how === 'replace' ? entry().tripbLayer : false) };
    // Safari allows 100 of these in 30 seconds and throws after that.
    try { window.history[how === 'push' ? 'pushState' : 'replaceState'](mine, '', url); } catch { /* the next change is written again */ }
  }, []);

  /** Conditions: the current entry follows, shortly after the last change. */
  const change = useCallback((patch: Change) => {
    show({ ...now.current, ...patch });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => write('replace'), 350);
  }, [show, write]);

  /** Another screen: a new entry. */
  const go = useCallback((patch: Change, bare = false) => {
    if (timer.current !== undefined) write('replace');
    const before = now.current;
    show({ ...before, ...patch });
    const opens = !before.country && Boolean(now.current.country);
    // Another country while one is open replaces it: back still closes.
    const swaps = Boolean(before.country && now.current.country);
    if (!swaps && homeQuery(before) === homeQuery(now.current) && !bare) return;
    write(swaps ? 'replace' : 'push', bare, swaps ? undefined : opens);
  }, [show, write]);

  const closeCountry = useCallback(() => {
    if (!now.current.country || leaving.current) return;
    if (timer.current !== undefined) write('replace');
    if (entry().tripbLayer) {
      leaving.current = true; // a second tap on the button must not go back twice
      window.setTimeout(() => { leaving.current = false; }, 1000);
      window.history.back();
    } else {
      // Opened from a link: there is no list behind it in the history.
      show({ ...now.current, country: null, city: null });
      write('replace', false, false);
    }
  }, [show, write]);

  /** The logo: as if the site was opened anew. */
  const reset = useCallback(() => {
    const tab = hasSavedTrips() ? 'itinerary' : 'budget';
    go({ ...HOME_DEFAULTS, compare: now.current.compare, tab }, now.current.compare.length === 0);
  }, [go]);

  useLayoutEffect(() => {
    const read = () => {
      window.clearTimeout(timer.current);
      timer.current = undefined;
      leaving.current = false;
      const next = readAddress();
      const before = now.current;
      if (before.country && !next.country && before.tab === next.tab) {
        // Closing a country keeps what was changed inside it.
        const { nights, people, style, depart, compare } = before;
        show({ ...next, nights, people, style, depart, compare });
        write('replace', false, false);
      } else {
        show(next);
      }
    };
    // A press can lead to another page or open something on top. The last change
    // has to be in the address before that, or it is gone on the way back.
    const settle = (e: Event) => {
      if (timer.current !== undefined && (!(e instanceof KeyboardEvent) || e.key === 'Enter')) write('replace');
    };
    show(readAddress());
    document.documentElement.removeAttribute('data-home-wait');
    window.addEventListener('popstate', read);
    window.addEventListener('pointerdown', settle, true);
    window.addEventListener('keydown', settle, true);
    return () => {
      window.removeEventListener('popstate', read);
      window.removeEventListener('pointerdown', settle, true);
      window.removeEventListener('keydown', settle, true);
      window.clearTimeout(timer.current);
    };
  }, [show, write]);

  return { state, change, go, closeCountry, reset };
}
