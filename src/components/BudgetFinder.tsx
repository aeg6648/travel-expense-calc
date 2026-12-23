'use client';

import { useState, useMemo, useEffect } from 'react';
import { COUNTRIES } from '@/lib/travel-data';
import { getFlightMultiplier, getHolidayInfo } from '@/lib/holidays';
import { formatKRWShort, STYLE_COLORS } from '@/lib/utils';
import { TravelStyle } from '@/types/travel';
import { useLang } from '@/context/LangContext';
import LiveDeals from '@/components/LiveDeals';
import { citiesOfCountry, getCity } from '@/lib/destinations';
import { getMonthGuide } from '@/lib/season';
import { simulatorHref } from '@/lib/plan';
import { track } from '@/lib/usage/client';
import { countBand, moneyBand } from '@/lib/usage/values';

const ORIGIN_COUNTRIES = [
  { code: 'KR', flag: '🇰🇷' },
  { code: 'US', flag: '🇺🇸' },
  { code: 'JP', flag: '🇯🇵' },
  { code: 'CN', flag: '🇨🇳' },
  { code: 'AU', flag: '🇦🇺' },
  { code: 'GB', flag: '🇬🇧' },
  { code: 'DE', flag: '🇩🇪' },
  { code: 'FR', flag: '🇫🇷' },
  { code: 'CA', flag: '🇨🇦' },
  { code: 'SG', flag: '🇸🇬' },
  { code: 'TW', flag: '🇹🇼' },
  { code: 'HK', flag: '🇭🇰' },
];

// Distance multiplier vs Korea baseline (rough estimate)
const ORIGIN_FLIGHT_MULTIPLIER: Record<string, number> = {
  KR: 1.0, JP: 0.85, CN: 0.9, HK: 0.95, TW: 0.9,
  SG: 1.05, AU: 1.15, US: 1.6, GB: 1.7, DE: 1.65,
  FR: 1.65, CA: 1.65,
};

interface Props {
  allRates: Record<string, number>;
  onSelectCountry: (code: string) => void;
  originCode: string;
  onOriginChange: (code: string) => void;
}

export default function BudgetFinder({ allRates, onSelectCountry, originCode, onOriginChange }: Props) {
  const { t } = useLang();
  // 입력은 만원 단위 (150 → 1,500,000원)
  const [budgetInput, setBudgetInput] = useState('150');
  const [duration, setDuration] = useState(5);
  const [departureDate, setDepartureDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [style, setStyle] = useState<TravelStyle>('standard');
  const [showBreakdown, setShowBreakdown] = useState<string | null>(null);
  const [liveCity, setLiveCity] = useState<string | null>(null);
  const guide = getMonthGuide();

  const holidayInfo = getHolidayInfo(departureDate);

  const budgetKRW = useMemo(() => {
    const amount = parseFloat(budgetInput.replace(/,/g, '')) || 0;
    return amount * 10000;
  }, [budgetInput]);

  const originMultiplier = ORIGIN_FLIGHT_MULTIPLIER[originCode] ?? 1.0;

  const results = useMemo(() => {
    return COUNTRIES.map(country => {
      const costs = country.costs[style];
      const durationRatio = duration / country.defaultDuration;
      const rateRatio = (allRates['KRW'] ?? 1450) / 1380;
      const flightBase = costs.breakdown.flight;
      const flightMulti = getFlightMultiplier(departureDate, country.flight.monthlyMultipliers, country.flight.holidayMultiplier);
      const flightCost = Math.round(flightBase * flightMulti * originMultiplier);
      const nonFlightBase = costs.avg - flightBase;
      const accommodationCost = Math.round(costs.breakdown.accommodation * durationRatio * rateRatio);
      const foodCost = Math.round(costs.breakdown.food * durationRatio * rateRatio);
      const transportCost = Math.round(costs.breakdown.localTransport * durationRatio * rateRatio);
      const activitiesCost = Math.round(costs.breakdown.activities * durationRatio * rateRatio);
      const shoppingCost = Math.round(costs.breakdown.shopping * durationRatio * rateRatio);
      const total = flightCost + accommodationCost + foodCost + transportCost + activitiesCost + shoppingCost;
      const withinBudget = total <= budgetKRW;
      const budgetPct = Math.round((total / budgetKRW) * 100);
      return {
        country, total, flightCost, accommodationCost, foodCost,
        transportCost, activitiesCost, shoppingCost,
        withinBudget, budgetPct, flightMulti,
      };
    }).sort((a, b) => a.total - b.total);
  }, [budgetKRW, duration, departureDate, style, allRates, originMultiplier]);

  const withinBudget = results.filter(r => r.withinBudget);
  // Usage record: roughly how many countries fit, once the conditions settle.
  const found = countBand(withinBudget.length);
  useEffect(() => {
    const id = setTimeout(() => track('budget_found', found), 1500);
    return () => clearTimeout(id);
  }, [found]);
  // Default live target: the cheapest in-budget destination that is in season this month.
  // Default live target: this month's curated pick that fits the budget, then
  // any in-season destination, then simply the cheapest one.
  const inBudgetCodes = new Set(withinBudget.map(r => r.country.code));
  const seasonalPick = guide.picks.map(p => getCity(p.city)).find(c => c && inBudgetCodes.has(c.countryCode));
  const fallbackCode = (withinBudget.find(r => guide.inSeason.includes(r.country.code)) ?? withinBudget[0])?.country.code;
  const liveSlug = liveCity ?? seasonalPick?.slug ?? (fallbackCode ? citiesOfCountry(fallbackCode)[0]?.slug : undefined);
  const liveCountry = liveSlug ? COUNTRIES.find(c => citiesOfCountry(c.code).some(x => x.slug === liveSlug)) : undefined;
  const [liveBudget, setLiveBudget] = useState(budgetKRW);
  useEffect(() => {
    const id = setTimeout(() => setLiveBudget(budgetKRW), 800);
    return () => clearTimeout(id);
  }, [budgetKRW]);
  const liveOptions = useMemo(() => {
    const list = withinBudget.flatMap(r => citiesOfCountry(r.country.code));
    if (liveSlug && !list.some(c => c.slug === liveSlug) && liveCountry) list.unshift(...citiesOfCountry(liveCountry.code).filter(c => c.slug === liveSlug));
    return list;
  }, [withinBudget, liveSlug, liveCountry]);
  const openLive = (code: string) => {
    const slug = citiesOfCountry(code)[0]?.slug;
    if (!slug) return;
    setLiveCity(slug);
    setTimeout(() => document.getElementById('live-deals')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const over = results.filter(r => !r.withinBudget);
  const originInfo = ORIGIN_COUNTRIES.find(o => o.code === originCode);
  const originName = t.originCountryNames[originCode as keyof typeof t.originCountryNames] ?? originCode;

  const formatKRWAmount = (krw: number) => `${formatKRWShort(krw)}원`;

  return (
    <div className="space-y-5">
      {/* Input card */}
      <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-4">
        {/* Budget input row */}
        <div>
          <label className="text-xs font-medium text-slate-300 block mb-2">{t.totalBudget}</label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              data-u="budget_set" data-v="money:{man}"
              value={budgetInput}
              onChange={e => setBudgetInput(e.target.value.replace(/[^0-9.]/g, ''))}
              placeholder="150"
              className="w-full bg-slate-700/60 border border-slate-600 rounded-xl px-4 py-2.5 pr-16 text-lg font-semibold text-slate-100 placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400 pointer-events-none">
              만원
            </span>
          </div>
        </div>

        {/* Quick budget chips */}
        <div className="flex flex-wrap gap-1.5">
          {[50, 100, 150, 200, 300, 500].map(v => (
            <button key={v} type="button" data-u="budget_set" data-v={`money:${moneyBand(v)}`} onClick={() => setBudgetInput(String(v))}
              className={`px-2.5 py-1 text-xs rounded-lg border transition-colors ${budgetInput === String(v) ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-700/50 text-slate-400 border-slate-600 hover:text-slate-200'}`}>
              {v}만원
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Duration */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-2">{t.duration}</label>
            <div className="flex gap-1.5 flex-wrap">
              {[3, 4, 5, 7, 10].map(d => (
                <button
                  key={d}
                  data-u="budget_set" data-v={`nights:${d}`}
                  onClick={() => setDuration(d)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${
                    duration === d
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-slate-700/50 text-slate-400 border-slate-600 hover:text-slate-200 hover:border-slate-500'
                  }`}
                >
                  {d}{t.nightUnit}
                </button>
              ))}
            </div>
          </div>

          {/* Style */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-2">{t.travelStyle}</label>
            <div className="flex gap-1.5 flex-wrap">
              {(['budget', 'standard', 'luxury'] as TravelStyle[]).map(s => (
                <button
                  key={s}
                  data-u="budget_set" data-v={`style:${s}`}
                  onClick={() => setStyle(s)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all border"
                  style={style === s
                    ? { backgroundColor: STYLE_COLORS[s], color: '#fff', borderColor: 'transparent' }
                    : { backgroundColor: 'rgba(51,65,85,0.5)', color: '#94a3b8', borderColor: '#475569' }
                  }
                >
                  {t.styleLabels[s]}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Origin */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-2">{t.originCountry}</label>
            <select
              data-u="budget_set" data-v="origin:{value}"
              value={originCode}
              onChange={e => onOriginChange(e.target.value)}
              className="w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors"
            >
              {ORIGIN_COUNTRIES.map(o => (
                <option key={o.code} value={o.code}>{o.flag} {t.originCountryNames[o.code as keyof typeof t.originCountryNames] ?? o.code}</option>
              ))}

            </select>
          </div>

          {/* Date */}
          <div>
            <label className="text-xs font-medium text-slate-300 block mb-2">{t.departureDate}</label>
            <input
              type="date"
              data-u="budget_set" data-v="depart:{when}"
              value={departureDate}
              onChange={e => setDepartureDate(e.target.value)}
              className="w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-indigo-500 transition-colors"
            />
          </div>
        </div>

        {originCode !== 'KR' && (
          <div className="flex items-center gap-2 p-2.5 rounded-lg bg-sky-900/20 border border-sky-700/40 text-xs text-sky-300">
            <span>{originInfo?.flag}</span>
            <span>{t.originNote(originName)}</span>
          </div>
        )}

        {holidayInfo && (
          <div className={`flex items-center gap-2 p-2 rounded-lg text-xs ${
            holidayInfo.priceMultiplier >= 1.8
              ? 'bg-red-900/30 text-red-400 border border-red-800/50'
              : 'bg-amber-900/30 text-amber-400 border border-amber-800/50'
          }`}>
            <span>{holidayInfo.priceMultiplier >= 1.8 ? '🔴' : '🟡'}</span>
            <span>{t.holidayWarning(holidayInfo.name, Math.round((holidayInfo.priceMultiplier - 1) * 100))}</span>
          </div>
        )}
      </div>

      {/* Live lowest prices for the budget */}
      {liveSlug && liveCountry && liveBudget > 0 && (
        <div id="live-deals" className="space-y-2 scroll-mt-20">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-100">💸 예산 {Number(budgetInput).toLocaleString()}만원으로 · 오늘 기준 실시간 최저가</span>
            <select
              data-u="live_city"
              value={liveSlug}
              onChange={e => setLiveCity(e.target.value)}
              className="bg-slate-800 border border-slate-600 rounded-lg px-2 py-1 text-xs text-slate-100"
            >
              {liveOptions.map(c => <option key={c.slug} value={c.slug}>{c.nameKR}</option>)}
            </select>
            {guide.inSeason.includes(liveCountry.code) && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-900/40 text-emerald-300 border border-emerald-700/50">🗓️ {guide.label.split(' · ')[0]} 제철</span>
            )}
          </div>
          <LiveDeals city={liveSlug} nights={duration} adults={1} budget={liveBudget} depart={departureDate} style={style} placement="budget-finder" />
        </div>
      )}

      {/* Results */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            {t.resultsTitle} <span className="text-indigo-400 ml-1">{withinBudget.length}{t.destinations}</span>
          </h2>
          <span className="text-xs text-slate-400">
            {duration}{t.nightUnit} · {t.styleLabels[style]} · {Number(budgetInput).toLocaleString()}만원
          </span>
        </div>

        {withinBudget.length === 0 && (
          <div className="text-center py-10 text-slate-400 bg-slate-800 rounded-2xl border border-slate-700/60">
            <p className="text-3xl mb-2">😅</p>
            <p className="text-sm">{t.noResults}</p>
            <p className="text-xs mt-1 text-slate-500">{t.noResultsHint}</p>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {withinBudget.map(({ country, total, flightCost, accommodationCost, foodCost, transportCost, activitiesCost, shoppingCost, budgetPct, flightMulti }) => {
            const isOpen = showBreakdown === country.code;
            return (
              <div
                key={country.code}
                className="rounded-2xl border border-emerald-800/50 bg-emerald-900/10 overflow-hidden"
              >
                <button
                  data-u="budget_open" data-v={country.code}
                  onClick={() => onSelectCountry(country.code)}
                  className="w-full p-4 text-left hover:bg-emerald-900/20 transition-all group"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <img
                        src={`https://flagcdn.com/w40/${country.code.toLowerCase()}.png`}
                        alt={country.nameKR}
                        className="w-8 h-5 object-cover rounded shadow-md flex-shrink-0"
                      />
                      <div>
                        <p className="text-sm font-semibold text-slate-100 group-hover:text-emerald-300 transition-colors">{country.nameKR}{guide.inSeason.includes(country.code) && <span className="ml-1.5 text-[10px] font-medium text-emerald-300">🗓️ 지금 제철</span>}</p>
                        <p className="text-[11px] text-slate-400">{t.regionLabels[country.region as keyof typeof t.regionLabels] ?? country.region} · {duration}{t.nightUnit}</p>
                      </div>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-900/40 text-emerald-400 border border-emerald-800/50 shrink-0">
                      {budgetPct}%
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 mb-2">
                    <span className="text-xl font-bold text-slate-100">
                      {formatKRWAmount(total)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-700/50 rounded-full h-1.5">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(budgetPct, 100)}%` }} />
                  </div>
                  {flightMulti > 1.3 && (
                    <p className="text-[10px] text-amber-400 mt-1.5">{t.peakSeasonWarning(Math.round((flightMulti-1)*100))}</p>
                  )}
                </button>

                {/* Budget breakdown toggle */}
                <div className="px-4 pb-3">
                  <div className="flex gap-2 mb-2">
                    <button
                      data-u="budget_live" data-v={country.code}
                      onClick={() => openLive(country.code)}
                      className="text-[11px] px-2 py-1 rounded-lg bg-indigo-600/30 border border-indigo-500/50 text-indigo-200 hover:bg-indigo-600/50"
                    >
                      ⚡ 실시간 최저가
                    </button>
                    {citiesOfCountry(country.code)[0] && (
                      <a
                        data-u="budget_sim" data-v={country.code}
                        href={simulatorHref(citiesOfCountry(country.code)[0].slug, duration, 1, budgetKRW, departureDate)}
                        className="text-[11px] px-2 py-1 rounded-lg bg-slate-700/60 border border-slate-600 text-slate-200 hover:bg-slate-600"
                      >
                        🎚️ 예산 시뮬레이터
                      </a>
                    )}
                  </div>
                  <button
                    data-u={isOpen ? undefined : 'budget_detail'} data-v={country.code}
                    onClick={() => setShowBreakdown(isOpen ? null : country.code)}
                    className="text-xs text-slate-400 hover:text-indigo-300 transition-colors flex items-center gap-1 py-1.5 -my-0.5"
                  >
                    {isOpen ? t.budgetBreakdownHide : t.budgetBreakdownShow}
                  </button>
                  {isOpen && (
                    <div className="mt-2 space-y-1.5">
                      {[
                        { label: t.catFlight, cost: flightCost, color: 'bg-indigo-500' },
                        { label: t.catAccommodation, cost: accommodationCost, color: 'bg-violet-500' },
                        { label: t.catFood, cost: foodCost, color: 'bg-amber-500' },
                        { label: t.catTransport, cost: transportCost, color: 'bg-emerald-500' },
                        { label: t.catActivities, cost: activitiesCost, color: 'bg-red-500' },
                        { label: t.catShopping, cost: shoppingCost, color: 'bg-pink-500' },
                      ].map(({ label, cost, color }) => (
                        <div key={label} className="flex items-center gap-2 text-[11px]">
                          <span className="w-14 text-slate-400 shrink-0">{label}</span>
                          <div className="flex-1 bg-slate-700/40 rounded-full h-1.5">
                            <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.round((cost / total) * 100)}%` }} />
                          </div>
                          <span className="w-14 text-right text-slate-300 shrink-0">
                            {formatKRWAmount(cost)}
                          </span>
                          <span className="w-7 text-right text-slate-500 shrink-0">{Math.round((cost / total) * 100)}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {over.length > 0 && (
          <>
            <div className="flex items-center gap-2 mt-4">
              <div className="flex-1 h-px bg-slate-700/60" />
              <span className="text-xs text-slate-500">{t.overBudgetLabel} ({over.length}{t.destinations})</span>
              <div className="flex-1 h-px bg-slate-700/60" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {over.map(({ country, total, budgetPct }) => (
                <button
                  key={country.code}
                  data-u="budget_open" data-v={country.code}
                  onClick={() => onSelectCountry(country.code)}
                  className="p-3 rounded-2xl border border-slate-700/40 bg-slate-800/60 hover:bg-slate-700/60 transition-all text-left opacity-60 hover:opacity-100"
                >
                  <div className="flex items-center gap-2">
                    <img src={`https://flagcdn.com/w40/${country.code.toLowerCase()}.png`} alt={country.nameKR} className="w-7 h-5 object-cover rounded shadow-sm shrink-0" />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium text-slate-300">{country.nameKR}</p>
                        <span className="text-xs text-red-400">+{budgetPct - 100}% {t.overBudgetSuffix}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {formatKRWAmount(total)} {t.estimatedCost}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
