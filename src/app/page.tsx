'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { TravelStyle } from '@/types/travel';
import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import { CITIES } from '@/lib/destinations';
import { getHolidayInfo } from '@/lib/holidays';
import { STYLE_LABELS } from '@/lib/utils';
import { useLang } from '@/context/LangContext';
import { useAuth } from '@/context/AuthContext';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import TripBLogo from '@/components/TripBLogo';
import HeroBackground from '@/components/HeroBackground';
import SeasonPanel from '@/components/SeasonPanel';
import CelebTripsPanel from '@/components/CelebTripsPanel';
import HotCoursesPanel from '@/components/HotCoursesPanel';
import TravelTipsPanel from '@/components/TravelTipsPanel';
import { VIBES, getVibe, type VibeId } from '@/lib/vibes';

import CountryGrid from '@/components/CountryGrid';
import CostSummaryCard from '@/components/CostSummaryCard';
import CostBandChart from '@/components/CostBandChart';
import HistoricalChart from '@/components/HistoricalChart';
import FlightCard from '@/components/FlightCard';
import BlogPanel from '@/components/BlogPanel';
import BudgetFinder from '@/components/BudgetFinder';
import ItineraryManager from '@/components/ItineraryManager';
import AdBanner from '@/components/AdBanner';
import SeasonStrip from '@/components/SeasonStrip';
import { HOME_FAQ } from '@/lib/home-faq';
import { NOTICES } from '@/lib/notices';

type Mode = 'budget' | 'country' | 'itinerary';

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

export default function Home() {
  const { t } = useLang();
  const { user, loading: authLoading, signOut } = useAuth();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [imgError, setImgError] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const [showAnnouncements, setShowAnnouncements] = useState(false);
  const announceRef = useRef<HTMLDivElement>(null);
  const [announcementsSeen, setAnnouncementsSeen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    setAnnouncementsSeen(localStorage.getItem('tripb_announcements_seen_v2') === NOTICES[0].date);
  }, []);

  const handleLogoClick = () => {
    handleTabClick('itinerary');
  };

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
      if (announceRef.current && !announceRef.current.contains(e.target as Node)) {
        setShowAnnouncements(false);
      }
      if (hintRowRef.current && !hintRowRef.current.contains(e.target as Node)) {
        setHintFor(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Reset profile image error state when user changes (re-login)
  useEffect(() => { setImgError(false); }, [user?.sub]);
  const datePickerRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>('itinerary');
  // Which secondary tab's "i" explanation is open. Opened by hover on
  // devices with a mouse and by tap on touch screens.
  const [hintFor, setHintFor] = useState<Mode | null>(null);
  const hintRowRef = useRef<HTMLDivElement>(null);
  const canHover = () => typeof window !== 'undefined' && window.matchMedia('(hover: hover)').matches;
  const [activeVibe, setActiveVibe] = useState<VibeId | null>(null);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState<string | null>(null);
  const [style, setStyle] = useState<TravelStyle>('standard');
  const [duration, setDuration] = useState(5);
  const [departureDate, setDepartureDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [krwPerUsd, setKrwPerUsd] = useState(1318);
  const [allRates, setAllRates] = useState<Record<string, number>>({
    KRW: 1318, JPY: 160.7, THB: 34, VND: 26063, TWD: 33.03,
    SGD: 1.296, PHP: 64.1, IDR: 18407, HKD: 7.83, EUR: 0.924,
    TRY: 51, AUD: 1.519, USD: 1, GBP: 0.77, CAD: 1.423, CNY: 6.67,
  });
  const [rateLoading, setRateLoading] = useState(true);
  const [originCode, setOriginCode] = useState('KR');

  const selectedCountry = selectedCode ? getCountryByCode(selectedCode) : null;
  const holidayInfo = getHolidayInfo(departureDate);

  useEffect(() => {
    fetch('/api/exchange-rates')
      .then(r => r.json())
      .then(data => {
        if (data.rates?.KRW) setKrwPerUsd(Math.round(data.rates.KRW));
        if (data.rates) setAllRates(data.rates);
      })
      .catch(() => {})
      .finally(() => setRateLoading(false));
  }, []);

  const handleSelectCountry = useCallback((code: string) => {
    setSelectedCode(code);
    setSelectedCity(null);
    setMode('country');
    // The result opens in a full-screen layer with its own scrolling, so the
    // page behind stays where it was (closing returns to the same spot in the
    // list) and only that layer goes back to its top when another country is
    // picked from inside it.
    setTimeout(() => {
      document.getElementById('country-modal-scroll')?.scrollTo({ top: 0 });
    }, 50);
  }, []);

  const handleModeChange = (m: Mode) => {
    setMode(m);
    if (m !== 'country') setSelectedCode(null);
  };

  const handleTabClick = (m: Mode) => {
    handleModeChange(m);
  };

  const SECONDARY_TABS: { id: Mode; icon: string; label: string; hint: string }[] = [
    { id: 'country', icon: '🗺️', label: t.modeCountry, hint: '가고 싶은 나라를 고르면 항공·숙박·식비 예상 경비와 실시간 최저가를 보여줍니다.' },
    { id: 'budget', icon: '💰', label: t.modeBudget, hint: '예산을 입력하면 갈 수 있는 나라를 자동으로 찾아줍니다.' },
  ];

  return (
    <div className="min-h-screen bg-slate-900">
      {/* ── Minimal header ── */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link
            href="/"
            onClick={handleLogoClick}
            className="flex items-center group"
          >
            <TripBLogo size={34} className="transition-transform group-hover:scale-[1.03]" />
          </Link>

          <div className="flex items-center gap-2">
            {/* 📢 Announcements. On phones the list spans the header; from sm up it
                hangs from the bell. */}
            <div className="sm:relative" ref={announceRef}>
              <button
                data-u={showAnnouncements ? undefined : 'notice'}
                onClick={() => {
                  setShowAnnouncements(v => !v);
                  if (!announcementsSeen) {
                    localStorage.setItem('tripb_announcements_seen_v2', NOTICES[0].date);
                    setAnnouncementsSeen(true);
                  }
                }}
                className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-indigo-500/50 text-slate-300 hover:text-slate-100 transition-all"
                title="공지사항"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
                </svg>
                {!announcementsSeen && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pink-500 animate-pulse shadow-md shadow-pink-500/50" />
                )}
              </button>

              {showAnnouncements && (
                <div className="absolute inset-x-3 sm:left-auto sm:right-0 sm:w-80 top-full mt-2 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-200">📢 공지사항</span>
                    <span className="text-[10px] text-slate-500">{NOTICES.length}건</span>
                  </div>
                  <div className="max-h-[70vh] overflow-y-auto divide-y divide-slate-700">
                    {NOTICES.map((notice, i) => (
                      <section key={notice.date} className="p-4 space-y-2">
                        <div className="flex items-center gap-2">
                          {i === 0 && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500/30 to-pink-500/30 border border-amber-500/40 text-amber-200 font-bold">
                              NEW
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500">{notice.date}</span>
                        </div>
                        <h3 className="text-sm font-bold text-slate-100 leading-snug">{notice.title}</h3>
                        <ul className="text-xs text-slate-300 leading-relaxed list-disc pl-4 space-y-1">
                          {notice.lines.map((line, k) => <li key={k}>{line}</li>)}
                        </ul>
                      </section>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {authLoading ? (
              // Show the login button straight away; if we discover a stored
              // session within the same tick, it'll flip to the avatar. Keeps
              // the header from having a blank slot.
              <GoogleSignInButton size="medium" text="signin_with" theme="filled_black" compactOnMobile />
            ) : user ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setShowUserMenu(v => !v)}
                  className="flex items-center gap-1.5 pl-1 pr-2 py-0.5 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-indigo-500/50 transition-all overflow-hidden"
                >
                  {imgError ? (
                    <div className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
                      {user.name.charAt(0).toUpperCase()}
                    </div>
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.picture}
                      alt=""
                      className="w-6 h-6 rounded-full shrink-0"
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                    />
                  )}
                  <span className="text-xs text-slate-300 hidden sm:block max-w-[72px] truncate leading-none">{user.name.split(' ')[0]}</span>
                  <svg className={`w-3 h-3 text-slate-500 shrink-0 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
                    {/* 유저 정보 */}
                    <div className="px-3 py-3 border-b border-slate-700">
                      <p className="text-xs font-semibold text-slate-100 truncate">{user.name}</p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{user.email}</p>
                    </div>
                    {/* 내 여행 일정 */}
                    <button
                      data-u="trip_tab" data-v="menu"
                      onClick={() => { setShowUserMenu(false); handleModeChange('itinerary'); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-300 hover:bg-slate-700 hover:text-slate-100 transition-colors text-left"
                    >
                      <span className="text-base">📅</span>
                      <span>{t.modeItinerary}</span>
                    </button>
                    {/* 문의 */}
                    <a
                      href="mailto:snusmh@gmail.com?subject=%5BTRIP-B%5D%20%EB%AC%B8%EC%9D%98"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-400 hover:bg-slate-700 hover:text-slate-100 transition-colors text-left border-t border-slate-700/60"
                    >
                      <span className="text-base">✉️</span>
                      <span>문의하기</span>
                    </a>
                    {/* 로그아웃 */}
                    <button
                      data-u="logout"
                      onClick={() => { setShowUserMenu(false); signOut(); }}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-slate-400 hover:bg-red-900/30 hover:text-red-400 transition-colors text-left"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
                      </svg>
                      <span>로그아웃</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <GoogleSignInButton size="medium" text="signin_with" theme="filled_black" compactOnMobile />
            )}
          </div>
        </div>
      </header>

      <main>
        {/* ── Hero ── */}
        {/* No overflow-hidden here: the tab explanation opens below the tabs and
            must be able to extend past the hero. HeroBackground and the glow clip
            themselves. z-20 keeps that explanation above the rails that follow. */}
        <div className="relative z-20 bg-slate-900 pt-10 pb-8 px-4">
          <HeroBackground />
          {/* Soft glow over the background for extra depth */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-indigo-600/10 rounded-full blur-3xl" />
          </div>

          <div className="relative max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-[11px] font-medium text-white/90 mb-4 uppercase tracking-[0.2em]">
              Plan B for your trip
            </div>
            <h1 aria-label={t.heroTitle} className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight leading-[1.25] mb-3 text-white">
              {Array.from(t.heroTitle).map((ch, i, chars) => (
                <span key={i} aria-hidden style={{ color: heroTint(chars.length > 1 ? i / (chars.length - 1) : 0) }}>
                  {ch}
                </span>
              ))}
            </h1>
            <p className="text-white/75 text-base sm:text-lg mb-8 max-w-xl mx-auto leading-relaxed">
              {t.heroSubtitle}
            </p>

            {/* ── Itinerary (hero) tab ── */}
            <button
              data-u="trip_tab" data-v="top"
              onClick={() => handleTabClick('itinerary')}
              className={`relative w-full max-w-xl mx-auto flex items-center justify-center gap-3 py-5 px-6 rounded-2xl font-bold transition-all border-2 mb-3 ${
                mode === 'itinerary'
                  ? 'bg-indigo-600 border-indigo-500 text-white shadow-xl shadow-indigo-900/50'
                  : 'bg-gradient-to-br from-amber-600/20 via-pink-600/15 to-indigo-600/20 border-amber-500/60 text-amber-50 hover:from-amber-600/30 hover:to-indigo-600/30 hover:border-amber-400 shadow-lg shadow-amber-900/20'
              }`}
            >
              {mode !== 'itinerary' && (
                <span className="absolute -top-2 -right-2 px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-pink-500 text-[10px] font-bold text-white shadow-md shadow-amber-900/40 animate-pulse">
                  NEW
                </span>
              )}
              <span className="text-2xl">📅</span>
              <span className="text-base">{t.modeItinerary}</span>
            </button>

            {/* ── Secondary tabs ── */}
            <div ref={hintRowRef} className="relative flex gap-2 w-full max-w-xl mx-auto mb-0">
              {SECONDARY_TABS.map(({ id, icon, label }) => (
                <button
                  key={id}
                  data-u={`${id}_tab`} data-v="top"
                  onClick={() => { setHintFor(null); handleTabClick(id); }}
                  className={`relative flex-1 min-w-0 flex flex-col sm:flex-row items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl text-sm font-medium transition-all border ${
                    mode === id
                      ? 'bg-indigo-600 border-indigo-500 text-white shadow-md shadow-indigo-900/40'
                      : 'bg-slate-800/70 border-slate-700/60 text-slate-400 hover:text-slate-200 hover:border-slate-600 hover:bg-slate-700/60'
                  }`}
                >
                  {/* "i": a 32px touch area around the 16px mark. A span, not a
                      button, because it sits inside the tab button. */}
                  <span
                    role="button"
                    data-u="tab_info" data-v={id}
                    tabIndex={0}
                    aria-label={`${label} 설명`}
                    aria-expanded={hintFor === id}
                    className="absolute top-0 right-0 z-30 w-8 h-8 flex items-center justify-center cursor-help group/info"
                    onClick={(e) => {
                      e.stopPropagation();
                      // With a mouse the hover already opened it; a tap toggles.
                      setHintFor(h => (canHover() ? id : h === id ? null : id));
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        e.stopPropagation();
                        setHintFor(h => (h === id ? null : id));
                      }
                    }}
                    onMouseEnter={() => { if (canHover()) setHintFor(id); }}
                    onMouseLeave={() => { if (canHover()) setHintFor(h => (h === id ? null : h)); }}
                  >
                    <span
                      aria-hidden
                      className={`w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center transition-colors ${
                        hintFor === id ? 'bg-slate-200 text-slate-900' : 'bg-slate-600/50 text-slate-200/80 group-hover/info:bg-slate-500/80 group-hover/info:text-slate-100'
                      }`}
                    >
                      i
                    </span>
                  </span>
                  <span className="text-base sm:text-sm">{icon}</span>
                  <span className="text-[11px] sm:text-sm">{label}</span>
                </button>
              ))}
              {/* Explanation: below the tabs and exactly as wide as the row, so it
                  stays on screen on phones and never covers the main button. */}
              {SECONDARY_TABS.filter(tab => tab.id === hintFor).map(tab => (
                <div
                  key={tab.id}
                  role="tooltip"
                  className="absolute top-full left-0 right-0 mt-2 z-30 px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-600 shadow-xl shadow-black/50 text-xs leading-relaxed text-slate-100 text-left pointer-events-none"
                >
                  <span
                    aria-hidden
                    className={`absolute bottom-full ${tab.id === 'country' ? 'left-1/4' : 'left-3/4'} -translate-x-1/2 block w-0 h-0 border-l-[6px] border-r-[6px] border-b-[6px] border-l-transparent border-r-transparent border-b-slate-600`}
                  />
                  <span className="block font-semibold text-indigo-200 mb-0.5">{tab.label}</span>
                  {tab.hint}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Vibes rail — lives outside the clipped hero so hover/scale doesn't get cut ── */}
        <div className="bg-slate-900 border-b border-slate-800/60">
          <div className="max-w-7xl mx-auto px-4 py-3">
            <div className="flex items-center gap-2 overflow-x-auto scrollbar-none py-1.5">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-slate-500 mr-1">무드로 찾기</span>
              {VIBES.map(v => {
                const active = activeVibe === v.id;
                return (
                  <button
                    key={v.id}
                    data-u={active ? undefined : 'mood'} data-v={v.id}
                    onClick={() => {
                      const next = active ? null : v.id;
                      setActiveVibe(next);
                      if (next) {
                        setSelectedCode(null);
                        handleTabClick('country');
                        setTimeout(() => {
                          document.getElementById('country-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 150);
                      }
                    }}
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-white text-slate-900 border-white'
                        : `bg-gradient-to-br ${v.gradient.from} ${v.gradient.to} text-white border-white/20 hover:border-white/40`
                    }`}
                  >
                    <span className="text-sm leading-none">{v.emoji}</span>
                    <span>{v.label}</span>
                    {active && <span className="text-[10px] opacity-60 ml-0.5">✕</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <SeasonStrip />

        {/* ── Content (with seasonal sidebar on wide screens) ── */}
        <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 xl:grid-cols-[300px_minmax(0,1fr)] gap-6">
          <aside className="hidden xl:block sticky top-24 self-start space-y-4">
            <CelebTripsPanel />
            <SeasonPanel />
            <HotCoursesPanel />
            <TravelTipsPanel />
          </aside>

          <div>

          {/* Budget mode */}
          {mode === 'budget' && (
            <BudgetFinder allRates={allRates} onSelectCountry={handleSelectCountry} originCode={originCode} onOriginChange={setOriginCode} />
          )}

          {/* Country mode — no selection */}
          {mode === 'country' && !selectedCode && (
            <div className="space-y-6">
              <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-4">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t.travelConditions}</h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-2">{t.travelStyle}</label>
                    <div className="flex gap-2">
                      {(['budget', 'standard', 'luxury'] as TravelStyle[]).map(s => {
                        const glassMap: Record<string, { border: string; text: string; bg: string }> = {
                          budget:   { bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.35)', text: '#6ee7b7' },
                          standard: { bg: 'rgba(99,102,241,0.12)',  border: 'rgba(99,102,241,0.35)', text: '#a5b4fc' },
                          luxury:   { bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.35)', text: '#fcd34d' },
                        };
                        const g = glassMap[s];
                        const isActive = style === s;
                        return (
                          <button
                            key={s}
                            data-u="country_set" data-v={`style:${s}`} onClick={() => setStyle(s)}
                            className="flex-1 py-2 rounded-xl text-xs font-medium transition-all border"
                            style={isActive
                              ? { backgroundColor: g.bg, color: g.text, borderColor: g.border }
                              : { backgroundColor: 'rgba(255,255,255,0.04)', color: '#94a3b8', borderColor: '#334155' }
                            }
                          >
                            {t.styleLabels[s]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-medium text-slate-300">{t.duration}</label>
                      <span className="text-sm font-bold text-slate-100">{t.nightsDay(duration)}</span>
                    </div>
                    <input
                      type="range" min={2} max={14} value={duration}
                      data-u="country_set" data-v="nights:{value}"
                      onChange={e => setDuration(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                      <span>2{t.nightUnit}</span><span>8{t.nightUnit}</span><span>14{t.nightUnit}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-2">{t.departureDate}</label>
                    <input
                      type="date"
                      data-u="country_set" data-v="depart:{when}"
                      value={departureDate}
                      onChange={e => setDepartureDate(e.target.value)}
                      className="w-full bg-slate-700/50 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-indigo-500 transition-colors"
                    />
                    {holidayInfo && (
                      <div className={`mt-2 flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg ${
                        holidayInfo.priceMultiplier >= 1.8
                          ? 'bg-red-900/30 text-red-400 border border-red-800/50'
                          : 'bg-amber-900/30 text-amber-400 border border-amber-800/50'
                      }`}>
                        <span>{holidayInfo.priceMultiplier >= 1.8 ? '🔴' : '🟡'}</span>
                        <span>{holidayInfo.name} — 항공 {Math.round((holidayInfo.priceMultiplier - 1) * 100)}% 상승</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <CountryGrid selectedCode={selectedCode} onSelect={handleSelectCountry} style={style} duration={duration} departureDate={departureDate} krwPerUsd={krwPerUsd} vibeId={activeVibe} onClearVibe={() => setActiveVibe(null)} />
            </div>
          )}

          {/* Country mode — country selected: rendered as a full-screen modal
              via portal so it ignores the sidebar layout that was squeezing it. */}
          {mode === 'country' && selectedCode && selectedCountry && (
            <CountryDetailModal onClose={() => setSelectedCode(null)}>
              {/* Back + settings header (horizontal on wide, stacked on mobile) */}
              <div className="flex items-start gap-4 flex-col lg:flex-row">
                <div className="lg:w-[320px] shrink-0 space-y-4 w-full">
                <button
                  onClick={() => setSelectedCode(null)}
                  className="flex items-center gap-1.5 text-sm lg:text-xs py-2 lg:py-0 text-slate-300 lg:text-slate-400 hover:text-slate-100 transition-colors"
                >
                  {t.backToList}
                </button>

                <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{t.travelConditions}</h3>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-2">{t.travelStyle}</label>
                    <div className="flex gap-2">
                      {(['budget', 'standard', 'luxury'] as TravelStyle[]).map(s => {
                        const glassMap: Record<string, { border: string; text: string; bg: string }> = {
                          budget:   { bg: 'rgba(16,185,129,0.12)',  border: 'rgba(16,185,129,0.35)', text: '#6ee7b7' },
                          standard: { bg: 'rgba(99,102,241,0.12)',  border: 'rgba(99,102,241,0.35)', text: '#a5b4fc' },
                          luxury:   { bg: 'rgba(245,158,11,0.12)',  border: 'rgba(245,158,11,0.35)', text: '#fcd34d' },
                        };
                        const g = glassMap[s];
                        const isActive = style === s;
                        return (
                          <button
                            key={s}
                            data-u="country_set" data-v={`style:${s}`} onClick={() => setStyle(s)}
                            className="flex-1 py-2 rounded-xl text-xs font-medium transition-all border"
                            style={isActive
                              ? { backgroundColor: g.bg, color: g.text, borderColor: g.border }
                              : { backgroundColor: 'rgba(255,255,255,0.04)', color: '#94a3b8', borderColor: '#334155' }
                            }
                          >
                            {t.styleLabels[s]}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <label className="text-xs font-medium text-slate-300">{t.duration}</label>
                      <span className="text-sm font-bold text-slate-100">{t.nightsDay(duration)}</span>
                    </div>
                    <input
                      type="range" min={2} max={14} value={duration}
                      data-u="country_set" data-v="nights:{value}"
                      onChange={e => setDuration(Number(e.target.value))}
                      className="w-full"
                    />
                    <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                      <span>2{t.nightUnit}</span><span>8{t.nightUnit}</span><span>14{t.nightUnit}</span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-slate-300 block mb-2">{t.departureDate}</label>
                    <div className="relative flex items-center w-full bg-slate-700/50 border border-slate-600 rounded-xl focus-within:border-indigo-500/60 hover:border-slate-500 transition-all">
                      <input
                        type="text"
                        data-u="country_set" data-v="depart:{when}"
                        value={departureDate}
                        onChange={e => setDepartureDate(e.target.value.replace(/[./]/g, '-'))}
                        onBlur={e => {
                          const val = e.target.value.replace(/[./]/g, '-');
                          if (/^\d{4}-\d{2}-\d{2}$/.test(val)) setDepartureDate(val);
                        }}
                        placeholder="YYYY-MM-DD"
                        className="flex-1 bg-transparent px-3 py-2 text-sm text-slate-200 focus:outline-none placeholder-slate-600 min-w-0"
                      />
                      <div className="relative flex-shrink-0">
                        <button
                          type="button"
                          onClick={() => datePickerRef.current?.showPicker?.()}
                          className="px-3 py-2 text-slate-500 hover:text-slate-300 transition-colors border-l border-slate-700/60"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                            <rect x="3" y="4" width="18" height="18" rx="3" stroke="currentColor" fill="none" />
                            <path strokeLinecap="round" d="M3 9h18M8 2v4M16 2v4" />
                          </svg>
                        </button>
                        <input
                          ref={datePickerRef}
                          type="date"
                          data-u="country_set" data-v="depart:{when}"
                          value={departureDate}
                          onChange={e => setDepartureDate(e.target.value)}
                          className="absolute bottom-0 right-0 opacity-0 w-0 h-0 pointer-events-none"
                          tabIndex={-1}
                        />
                      </div>
                    </div>
                    {holidayInfo && (
                      <div className={`mt-2 flex items-center gap-1.5 text-xs px-2 py-1.5 rounded-lg ${
                        holidayInfo.priceMultiplier >= 1.8
                          ? 'bg-red-900/30 text-red-400 border border-red-800/50'
                          : 'bg-amber-900/30 text-amber-400 border border-amber-800/50'
                      }`}>
                        <span>{holidayInfo.priceMultiplier >= 1.8 ? '🔴' : '🟡'}</span>
                        <span>{holidayInfo.name} — 항공 {Math.round((holidayInfo.priceMultiplier - 1) * 100)}% 상승</span>
                      </div>
                    )}
                  </div>

                  {selectedCountry.cities && selectedCountry.cities.length > 0 && (
                    <div className="border-t border-slate-700/60 pt-4">
                      <label className="text-xs font-medium text-slate-300 block mb-2">
                        {t.citySelect}
                        <span className="text-slate-500 ml-1">· {t.allCitiesHint}</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          data-u="city_pick" data-v="all"
                          onClick={() => setSelectedCity(null)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                            selectedCity === null
                              ? 'bg-slate-200 text-slate-900 border-slate-200'
                              : 'bg-slate-700/50 text-slate-400 border-slate-600 hover:text-slate-200'
                          }`}
                        >{t.allCitiesLabel}</button>
                        {selectedCountry.cities.map(city => (
                          <button
                            key={city}
                            data-u="city_pick" data-v={city === selectedCity ? 'all' : city}
                            onClick={() => setSelectedCity(city === selectedCity ? null : city)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all border ${
                              selectedCity === city
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-700/50 text-slate-400 border-slate-600 hover:text-slate-200'
                            }`}
                          >{city}</button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Wide screens keep the country list beside the result. On a phone
                    the same list would sit above the result (about 3,700px of
                    scrolling before the cost appears), so it is left out there:
                    "국가 목록으로" goes back to it. */}
                <div className="hidden lg:block">
                  <CountryGrid compact selectedCode={selectedCode} onSelect={handleSelectCountry} style={style} duration={duration} departureDate={departureDate} krwPerUsd={krwPerUsd} vibeId={activeVibe} onClearVibe={() => setActiveVibe(null)} />
                </div>
                </div>

                {/* Middle: detail — takes the remaining space */}
                <div id="cost-detail" className="flex-1 min-w-0 space-y-5">
                  <CostSummaryCard
                    country={selectedCountry}
                    style={style}
                    duration={duration}
                    departureDate={departureDate}
                    currentKrwPerUsd={krwPerUsd}
                    selectedCity={selectedCity}
                    onStyleChange={setStyle}
                  />
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    <CostBandChart
                      country={selectedCountry}
                      style={style}
                      duration={duration}
                      departureDate={departureDate}
                      currentKrwPerUsd={krwPerUsd}
                      selectedCity={selectedCity}
                    />
                    <div className="space-y-5">
                      <HistoricalChart
                        country={selectedCountry}
                        duration={duration}
                        currentKrwPerUsd={krwPerUsd}
                        allRates={allRates}
                      />
                      <FlightCard
                        country={selectedCountry}
                        departureDate={departureDate}
                        style={style}
                      />
                    </div>
                  </div>
                  <BlogPanel country={selectedCountry} duration={duration} selectedCity={selectedCity} />
                </div>
              </div>
            </CountryDetailModal>
          )}

          {/* Itinerary mode */}
          {mode === 'itinerary' && (
            user ? (
              <ItineraryManager
                userId={user.sub}
                allRates={allRates}
                userDisplay={{ name: user.name, picture: user.picture }}
              />
            ) : (
              <div className="space-y-10">
                <div className="flex flex-col items-center justify-center py-12 gap-5">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-500/30 to-pink-500/30 border border-amber-500/40 flex items-center justify-center text-3xl shadow-lg shadow-amber-900/30">
                    📅
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-slate-100 mb-2">{t.loginRequired}</p>
                    <p className="text-slate-400 text-sm max-w-sm">{t.loginDesc}</p>
                  </div>
                  <GoogleSignInButton size="large" text="signin_with" theme="outline" width={240} />
                </div>

                <div className="max-w-3xl mx-auto">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="flex-1 h-px bg-slate-700/60" />
                    <span className="text-xs text-slate-500">로그인 전에 둘러보기</span>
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
                      <p className="text-xs text-slate-400 leading-relaxed">예산을 입력하면 그 금액으로 갈 수 있는 나라를 바로 찾아드려요.</p>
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
                      <p className="text-xs text-slate-400 leading-relaxed">가고 싶은 나라를 고르면 예상 경비와 오늘 기준 실시간 최저가를 볼 수 있어요.</p>
                    </button>
                  </div>
                </div>
              </div>
            )
          )}
          </div>
        </div>

        {/* Site map links at the bottom. Rendered in every mode so they are in
            the server HTML: the home page starts in itinerary mode, and search
            engines only follow links they can see there. */}
        {!selectedCode && (
          <div className="max-w-5xl mx-auto px-4 pb-12">
            <SeoSection />
          </div>
        )}
      </main>
    </div>
  );
}

// Full-screen modal wrapper used by the country detail view. Renders
// via a portal so it escapes the sidebar grid that was squeezing the
// detail column.
function CountryDetailModal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);
  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(
    <div
      id="country-modal-scroll"
      className="fixed inset-0 z-[9998] bg-slate-950/85 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative min-h-full max-w-7xl mx-auto p-4 sm:p-6 lg:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="sticky top-4 ml-auto w-10 h-10 rounded-full bg-slate-800/90 hover:bg-slate-700 backdrop-blur border border-slate-700 text-slate-200 flex items-center justify-center shadow-lg z-10 block"
          aria-label="닫기"
        >✕</button>
        {/* Phones: "국가 목록으로" shares the close button's row. Wide screens:
            the close button gets its own row so it does not cover the summary. */}
        <div className="-mt-10 lg:mt-2">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

function SeoSection() {
  return (
    <div data-u="footer" className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-8 space-y-6 text-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-100 mb-2">여행 경비 계산기</h2>
        <p className="text-slate-400 leading-relaxed">
          예산에 맞는 해외 여행지를 찾고, 항공권·숙박·식비 분배를 한눈에 확인하세요.
          일본·태국·베트남·유럽 등 주요 여행지의 예상 경비와 오늘 기준 실시간 항공권·숙소 최저가를 함께 보여줍니다.
        </p>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">🗺️ 국가별 경비 가이드</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {COUNTRIES.map(c => (
            <a key={c.code} href={`/country/${c.code.toLowerCase()}`} className="text-indigo-400 hover:text-indigo-300 transition-colors">{c.flag} {c.nameKR} 여행 경비</a>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">🏙️ 도시별 여행 경비</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {CITIES.filter(c => c.popular).map(c => (
            <a key={c.slug} href={`/cost/${c.slug}`} className="text-indigo-400 hover:text-indigo-300 transition-colors">{c.nameKR} 여행 경비</a>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">💸 일정·예산별 경비</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {[
            { href: '/plan', label: '🎚️ 예산 시뮬레이터' },
            { href: '/cost', label: '🏙️ 도시별 여행 경비 전체' },
            { href: '/course', label: '🗓️ 3박 4일 완성 일정' },
            { href: '/trending', label: '📺 연예인·예능 여행지' },
            { href: '/cost/bangkok-3n4d', label: '방콕 3박4일 경비' },
            { href: '/cost/osaka-3n4d', label: '오사카 3박4일 경비' },
            { href: '/cost/tokyo-2people', label: '도쿄 2인 여행 예산' },
            { href: '/cost/danang-4n5d', label: '다낭 4박5일 경비' },
            { href: '/budget/100', label: '100만원 해외여행 추천' },
            { href: '/budget/50', label: '50만원 해외여행 추천' },
          ].map(({ href, label }) => (
            <a key={href} href={href} className="text-indigo-400 hover:text-indigo-300 transition-colors">{label}</a>
          ))}
        </div>
      </div>      <div>
        <h3 className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-3">📖 여행 예산 가이드</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
          {[
            { href: '/guides/20s-first-overseas-travel-budget', label: '🎒 20대 첫 해외여행 예산 얼마면 될까?' },
            { href: '/guides/japan-travel-cost-2026', label: '🗼 2026 일본 여행 경비 총정리' },
            { href: '/guides/southeast-asia-budget-ranking', label: '🌴 동남아 가성비 국가 순위' },
            { href: '/guides/peak-season-travel-cost', label: '📈 성수기 항공권 가격 차트' },
          ].map(({ href, label }) => (
            <a key={href} href={href} className="text-indigo-400 hover:text-indigo-300 transition-colors">{label}</a>
          ))}
        </div>
      </div>
      <div>
        <h2 className="text-base font-bold text-slate-100 mb-3">자주 묻는 질문</h2>
        <div className="space-y-2">
          {HOME_FAQ.map(({ q, a }, i) => (
            <details key={q} className="group rounded-xl border border-slate-700/50 bg-slate-900/40 px-4 py-3">
              <summary data-v={i + 1} className="cursor-pointer list-none text-slate-200 font-medium flex items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <h3 className="text-sm font-medium">{q}</h3>
                <span className="text-slate-500 transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-slate-400 leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              inLanguage: 'ko-KR',
              mainEntity: HOME_FAQ.map(({ q, a }) => ({
                '@type': 'Question',
                name: q,
                acceptedAnswer: { '@type': 'Answer', text: a },
              })),
            }),
          }}
        />
      </div>
      <p className="text-xs text-slate-500 border-t border-slate-700/60 pt-4">
        항공·숙소는 실시간 조회가, 나머지 경비는 물가 기반 추정치라 실제와 다를 수 있어요. 참고용으로 사용하세요.
        · <a href="/guides" className="text-indigo-400 hover:text-indigo-300">전체 가이드</a>
        · <a href="/privacy" className="text-indigo-400 hover:text-indigo-300">개인정보처리방침</a>
      </p>
    </div>
  );
}
