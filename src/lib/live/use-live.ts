'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Loading of live prices in the browser. What it takes care of:
//   - an address is only asked for while the part of the page is on screen
//   - an answer that arrives after the visitor changed something is thrown away
//   - "too many lookups" is tried once more by itself
//   - leaving the page cancels requests; that is not a failure

/** Answers of the last minutes, so that going back to an earlier date is instant. */
const kept = new Map<string, { at: number; data: unknown }>();
const KEEP_MS = 5 * 60_000;
const KEEP_MAX = 40;
/** A visitor is not made to wait longer than this for the second try. */
const LONGEST_WAIT = 75;

export interface Live<T> {
  /** the last answer, possibly for an earlier address */
  data: T | null;
  /** `data` belongs to the address asked for now */
  current: boolean;
  loading: boolean;
  /** no answer at all for this address */
  failed: boolean;
  /** seconds until it tries again by itself, or null */
  retryIn: number | null;
  refresh: () => void;
}

interface Options<T> {
  /** false: do not ask yet */
  enabled: boolean;
  /** how long to wait after a change before asking, in milliseconds */
  settle?: number;
  /** seconds until another try makes sense, or null when the answer is complete */
  retryAfter: (data: T) => number | null;
}

export function useLive<T>(url: string, { enabled, settle = 0, retryAfter }: Options<T>): Live<T> {
  const [target, setTarget] = useState<string | null>(null);
  const [held, setHeld] = useState<{ url: string; data: T } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [round, setRound] = useState(0);
  const [triedTwice, setTriedTwice] = useState<string | null>(null);
  const last = useRef<string | null>(null);

  if (enabled && target !== url) {
    setTarget(url);
    setAsking(true);
  }

  useEffect(() => {
    if (!target) return;
    const stop = new AbortController();
    const ask = async () => {
      const hit = kept.get(target);
      try {
        let data = hit && Date.now() - hit.at < KEEP_MS ? (hit.data as T) : null;
        if (!data) {
          const res = await fetch(target, { signal: stop.signal });
          const body = await res.json() as { ok: boolean; blocks?: unknown };
          if (stop.signal.aborted) return;
          // `blocks` tell why every part is missing and when to ask again: an answer too.
          if (!body.ok && !body.blocks) throw new Error('refused');
          data = body as T;
          if (retryAfter(data) === null) {
            kept.delete(target);
            kept.set(target, { at: Date.now(), data });
            if (kept.size > KEEP_MAX) kept.delete(kept.keys().next().value as string);
          }
        }
        setHeld({ url: target, data });
        setFailed(null);
      } catch {
        if (stop.signal.aborted) return;
        setFailed(target);
      }
      setAsking(false);
    };
    // Only a changed address waits; the first one and a retry are asked at once.
    const id = window.setTimeout(ask, last.current !== null && last.current !== target ? settle : 0);
    last.current = target;
    return () => { window.clearTimeout(id); stop.abort(); };
    // `settle` and `retryAfter` never change what is asked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, round]);

  const refresh = useCallback(() => {
    if (!target) return;
    kept.delete(target);
    setAsking(true);
    setRound(n => n + 1);
  }, [target]);

  const current = held?.url === url;
  const wait = current && !asking && triedTwice !== url ? retryAfter(held.data) : null;
  const retryIn = wait !== null && wait <= LONGEST_WAIT ? wait : null;

  useEffect(() => {
    if (retryIn === null) return;
    // Spread out: everybody who was turned away got the same number of seconds.
    const id = window.setTimeout(() => { setTriedTwice(url); refresh(); }, (retryIn + 1 + Math.random() * 4) * 1000);
    return () => window.clearTimeout(id);
  }, [retryIn, url, refresh]);

  const isFailed = failed === url && !asking;
  useEffect(() => {
    if (!isFailed) return;
    const onShow = (e: PageTransitionEvent) => { if (e.persisted) refresh(); };
    window.addEventListener('online', refresh);
    window.addEventListener('pageshow', onShow);
    return () => { window.removeEventListener('online', refresh); window.removeEventListener('pageshow', onShow); };
  }, [isFailed, refresh]);

  return { data: held?.data ?? null, current, loading: asking, failed: isFailed, retryIn, refresh };
}

/**
 * Whether the element is on screen or about to be. Takes the element itself
 * (from `ref={setBox}` with a state), because a page may replace it, for example
 * when the loading box makes room for the finished block.
 */
export function useInView(el: HTMLElement | null, margin = '200px'): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      const id = window.setTimeout(() => setInView(true), 0);
      return () => window.clearTimeout(id);
    }
    const io = new IntersectionObserver(entries => setInView(entries[entries.length - 1].isIntersecting), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [el, margin]);
  return inView;
}
