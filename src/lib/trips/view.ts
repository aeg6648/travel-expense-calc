// Moving between the screens of the planner (see address.ts).

import { useSyncExternalStore } from 'react';
import { hashOf, viewOf, type View } from '@/lib/trips/address';

const listeners = new Set<() => void>();

// The logo writes a new address without telling anybody. Only this newer
// interface reports it; a browser without it keeps showing the open trip.
const navigation = () => (window as { navigation?: EventTarget }).navigation;

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  window.addEventListener('popstate', tell);
  window.addEventListener('hashchange', tell);
  navigation()?.addEventListener('currententrychange', tell);
  return () => {
    listeners.delete(tell);
    window.removeEventListener('popstate', tell);
    window.removeEventListener('hashchange', tell);
    navigation()?.removeEventListener('currententrychange', tell);
  };
}

export const useHash = () => useSyncExternalStore(subscribe, () => window.location.hash, () => '');

/** `replace` takes the place of the current screen instead of coming after it. */
export function show(view: View, replace = false): void {
  const { history, location } = window;
  const afterList = replace ? history.state?.afterList === true : viewOf(location.hash).name === 'list';
  // The address names the planner's tab as well. The home page opens it by
  // itself only for somebody who already has trips on that device.
  const query = new URLSearchParams(location.search);
  query.set('t', 'trip');
  const url = `${location.pathname}?${query}${hashOf(view)}`;
  if (replace) history.replaceState({ afterList }, '', url);
  else history.pushState({ afterList }, '', url);
  listeners.forEach(tell => tell());
}

/** Goes one step back when that is the list; otherwise opens the list here. */
export function backToList(): void {
  if (window.history.state?.afterList === true) window.history.back();
  else show({ name: 'list' }, true);
}
