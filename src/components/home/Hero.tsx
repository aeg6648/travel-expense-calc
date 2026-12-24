'use client';

import { useRef, useState } from 'react';
import HeroBackground from '@/components/HeroBackground';
import { useLang } from '@/context/LangContext';
import { usePopover } from '@/lib/home/layers';
import type { HomeTab } from '@/lib/home/state';

// Hero title colours. Each character gets a solid light colour instead of a
// background-clip gradient: forced dark mode on phones (Chrome/Samsung
// "force dark") inverts light backgrounds, which turned the clipped gradient
// text black.
const HERO_TINT_STOPS = [[255, 255, 255], [199, 210, 254], [186, 230, 253]];
function heroTint(progress: number): string {
  const scaled = Math.min(Math.max(progress, 0), 1) * (HERO_TINT_STOPS.length - 1);
  const i = Math.min(Math.floor(scaled), HERO_TINT_STOPS.length - 2);
  const from = HERO_TINT_STOPS[i];
  const to = HERO_TINT_STOPS[i + 1];
  const mix = from.map((c, k) => Math.round(c + (to[k] - c) * (scaled - i)));
  return `rgb(${mix.join(', ')})`;
}

type Finder = Exclude<HomeTab, 'itinerary'>;

const HINTS: Record<Finder, string> = {
  country: '가고 싶은 나라나 도시를 고르면 항공·숙소·식비 예상 경비와 실시간 최저가를 보여드려요.',
  budget: '예산을 넣으면 그 돈으로 갈 수 있는 곳을 바로 찾아드려요.',
};

interface Props {
  tab: HomeTab;
  onTab: (tab: HomeTab) => void;
  /** A finger or the mouse is on a tab: its code can start loading. */
  onNear: (tab: HomeTab) => void;
}

export default function Hero({ tab, onTab, onNear }: Props) {
  const { t } = useLang();
  // Which tab's "i" explanation is open. The mouse opens it by hovering, a
  // finger or the keyboard by pressing.
  const [hint, setHint] = useState<Finder | null>(null);
  const row = usePopover(hint !== null, () => setHint(null));
  // While the mouse rests on it, a press must not close what hovering opened.
  // Asked per pointer, not per device: a tablet can have a mouse as well.
  const hovered = useRef<Finder | null>(null);
  const hover = (id: Finder | null) => { hovered.current = id; setHint(id); };
  const pressHint = (id: Finder) => setHint(h => (hovered.current === id || h !== id ? id : null));

  const finders: { id: Finder; icon: string; label: string }[] = [
    { id: 'country', icon: '🗺️', label: t.modeCountry },
    { id: 'budget', icon: '💰', label: t.modeBudget },
  ];
  const title = Array.from(t.heroTitle);

  return (
    // No overflow-hidden here: the explanation opens below the tabs and must be
    // able to extend past the hero. The background and the glow clip themselves.
    // z-20 keeps the explanation above what follows.
    <div className="relative z-20 bg-slate-900 px-4 pt-5 pb-4 sm:pt-8 sm:pb-6">
      <HeroBackground />
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-600/10 rounded-full blur-3xl" />
      </div>

      <div className="relative max-w-3xl mx-auto text-center">
        <p className="inline-flex items-center px-3 py-0.5 sm:py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-medium text-white/90 mb-2 sm:mb-3 uppercase tracking-[0.2em]">
          Plan B for your trip
        </p>
        <h1 aria-label={t.heroTitle} className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.2] mb-1 sm:mb-2 text-white">
          {title.map((ch, i) => (
            <span key={i} aria-hidden style={{ color: heroTint(title.length > 1 ? i / (title.length - 1) : 0) }}>{ch}</span>
          ))}
        </h1>
        <p className="text-white/85 text-[15px] sm:text-lg mb-4 sm:mb-6 max-w-xl mx-auto leading-relaxed break-keep">{t.heroSubtitle}</p>

        <nav aria-label="무엇을 할까요" className="max-w-xl mx-auto">
          <button
            type="button"
            data-u="trip_tab" data-v="top"
            aria-current={tab === 'itinerary' ? 'page' : undefined}
            onPointerEnter={() => onNear('itinerary')} onFocus={() => onNear('itinerary')}
            onClick={() => onTab('itinerary')}
            className={`relative w-full flex items-center justify-center gap-3 py-3.5 sm:py-5 px-6 rounded-2xl font-bold transition-all border-2 mb-2 sm:mb-3 ${
              tab === 'itinerary'
                ? 'bg-indigo-600 border-indigo-500 text-white shadow-xl shadow-indigo-900/50'
                : 'bg-gradient-to-br from-amber-600/20 via-pink-600/15 to-indigo-600/20 border-amber-500/60 text-amber-50 hover:from-amber-600/30 hover:to-indigo-600/30 hover:border-amber-400 shadow-lg shadow-amber-900/20'
            }`}
          >
            <span className="text-2xl leading-none" aria-hidden>📅</span>
            <span className="text-base">{t.modeItinerary}</span>
          </button>

          <div ref={row} className="relative flex gap-2">
            {finders.map(({ id, icon, label }) => (
              <div key={id} className="relative flex-1 min-w-0">
                <button
                  type="button"
                  data-u={`${id}_tab`} data-v="top"
                  aria-current={tab === id ? 'page' : undefined}
                  onPointerEnter={() => onNear(id)} onFocus={() => onNear(id)}
                  onClick={() => { setHint(null); onTab(id); }}
                  className={`w-full h-11 sm:h-12 flex items-center justify-center gap-1.5 px-4 rounded-xl text-sm font-medium transition-all border ${
                    tab === id
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-900/40'
                      : 'bg-slate-800/80 border-slate-600/70 text-slate-200 hover:text-white hover:border-slate-500 hover:bg-slate-700/70'
                  }`}
                >
                  <span aria-hidden>{icon}</span>
                  <span className="whitespace-nowrap">{label}</span>
                </button>
                {/* A 32px touch area around the 16px mark. */}
                <button
                  type="button"
                  data-u="tab_info" data-v={id}
                  aria-label={`${label} 설명`}
                  aria-expanded={hint === id}
                  aria-describedby={hint === id ? 'home-tab-hint' : undefined}
                  onClick={() => pressHint(id)}
                  onPointerEnter={e => { if (e.pointerType === 'mouse') hover(id); }}
                  onPointerLeave={e => { if (e.pointerType === 'mouse') hover(null); }}
                  className="absolute top-0 right-0 w-8 h-8 rounded-xl flex items-center justify-center cursor-help"
                >
                  <span
                    aria-hidden
                    className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center transition-colors ${hint === id ? 'bg-slate-100 text-slate-900' : 'bg-slate-600 text-slate-100'}`}
                  >
                    i
                  </span>
                </button>
              </div>
            ))}
            {/* Below the tabs and exactly as wide as the row, so it stays on the
                screen on phones and never covers the main button. */}
            {hint && (
              <div
                id="home-tab-hint" role="tooltip"
                className="absolute top-full left-0 right-0 mt-2 z-30 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-600 shadow-xl shadow-black/50 text-xs leading-relaxed text-slate-100 text-left pointer-events-none"
              >
                <span
                  aria-hidden
                  className={`absolute bottom-full ${hint === 'country' ? 'left-1/4' : 'left-3/4'} -translate-x-1/2 block w-0 h-0 border-l-[6px] border-r-[6px] border-b-[6px] border-l-transparent border-r-transparent border-b-slate-600`}
                />
                {HINTS[hint]}
              </div>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}