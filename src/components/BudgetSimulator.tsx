'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FLIGHT_CLASSES, HOTEL_TIERS, computePlan, encodePlan, resizeDays, hotelTierPrices,
  type PlanState, type FlightClass,
} from '@/lib/plan';
import { getCity, CITIES } from '@/lib/destinations';
import { getCountryByCode } from '@/lib/travel-data';
import PlanShare from '@/components/PlanShare';
import type { LiveDealsResponse } from '@/lib/live/types';

const won = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const man = (n: number) => {
  const a = Math.abs(n);
  const s = a >= 10000 ? `${(Math.round(a / 1000) / 10).toLocaleString('ko-KR')}만원` : `${a.toLocaleString('ko-KR')}원`;
  return n < 0 ? `-${s}` : s;
};

const CAT = [
  { key: 'flight', label: '항공', color: '#6366f1' },
  { key: 'hotel', label: '숙소', color: '#8b5cf6' },
  { key: 'food', label: '식비', color: '#f59e0b' },
  { key: 'transport', label: '교통', color: '#10b981' },
  { key: 'activities', label: '액티비티', color: '#ef4444' },
  { key: 'shopping', label: '쇼핑', color: '#ec4899' },
] as const;

function starTier(desc: string): number {
  const m = desc.match(/(\d(?:\.\d)?)성급/);
  const s = m ? Number(m[1]) : 3;
  return s >= 4.5 ? 3 : s >= 4 ? 2 : s >= 3 ? 1 : 0;
}

function Slider({ label, value, min, max, step, onChange, suffix, hint, record }: {
  /** What the usage record calls this slider, see lib/usage/events.ts. */
  record: string;
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; suffix?: string; hint?: string;
}) {
  return (
    <label className="block">
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-xs font-medium text-slate-300">{label}</span>
        <span className="text-sm font-semibold text-white tabular-nums">{value.toLocaleString('ko-KR')}{suffix ?? '원'}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))}
        data-u="plan_set" data-v={record}
        onChange={e => onChange(Number(e.target.value))}
        className="w-full accent-indigo-500"
      />
      {hint && <p className="text-[10px] text-slate-500 mt-0.5">{hint}</p>}
    </label>
  );
}

export default function BudgetSimulator({ initial, live, autoLive = false }: { initial: PlanState; live?: LiveDealsResponse | null; autoLive?: boolean }) {
  const [p, setP] = useState<PlanState>(initial);
  const [liveNote, setLiveNote] = useState<string | null>(null);

  // When the plan came without explicit prices, calibrate flight & hotel
  // with today's live lowest fares (MyRealTrip) as soon as they arrive.
  useEffect(() => {
    if (!autoLive || !live || liveNote) return;
    const f = live.flights[0];
    const stay = live.stays.find(s => s.rating === null || s.rating >= 4.2) ?? live.stays[0];
    if (!f && !stay) return;
    setP(prev => ({
      ...prev,
      flightClass: 'lcc',
      flightBase: f ? Math.round(f.perPerson / 0.8 / 1000) * 1000 : prev.flightBase,
      hotelNightly: stay ? Math.round((live.adults >= 2 ? stay.nightlyWithTax / 1.15 : stay.nightlyWithTax) / 1000) * 1000 : prev.hotelNightly,
      hotelTier: stay ? starTier(stay.description) : prev.hotelTier,
    }));
    const t = new Date(live.fetchedAt).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
    const fTxt = f ? `${f.airline} ${Math.round(f.perPerson / 10000)}만원` : '-';
    const sTxt = stay ? `${stay.name} ${Math.round(stay.nightlyWithTax / 1000) / 10}만원/박` : '-';
    setLiveNote(`오늘 ${t} 기준 실시간 최저가 반영: 항공 ${fTxt} · 숙소 ${sTxt}`);
  }, [autoLive, live, liveNote]);
  const city = getCity(p.city);
  const country = city ? getCountryByCode(city.countryCode) : undefined;
  const t = useMemo(() => computePlan(p), [p]);
  const tiers = useMemo(() => (country ? hotelTierPrices(country, city) : [30000, 70000, 130000, 300000]), [country, city]);

  // Keep the URL in sync so the current state can be shared as-is.
  useEffect(() => {
    const q = encodePlan(p);
    const id = setTimeout(() => window.history.replaceState(null, '', `/plan?${q}`), 250);
    return () => clearTimeout(id);
  }, [p]);

  const set = <K extends keyof PlanState>(k: K, v: PlanState[K]) => setP(prev => ({ ...prev, [k]: v }));

  // ── Trade-off insights ──
  const insights = useMemo(() => {
    const out: string[] = [];
    const days = t.days;
    const idx = FLIGHT_CLASSES.findIndex(c => c.id === p.flightClass);
    if (idx > 0) {
      const cur = FLIGHT_CLASSES[idx];
      const lower = FLIGHT_CLASSES[idx - 1];
      const save = Math.round(p.flightBase * (cur.factor - lower.factor)) * p.adults;
      const perDay = Math.round(save / days / p.adults / 1000) * 1000;
      out.push(`항공을 ${cur.label} → ${lower.label}로 낮추면 ${man(save)} 절약. 그 돈이면 1인 하루 식비를 ${man(p.foodPerDay)} → ${man(p.foodPerDay + perDay)}로 올릴 수 있어요.`);
    } else {
      const up = FLIGHT_CLASSES[1];
      const extra = Math.round(p.flightBase * (up.factor - FLIGHT_CLASSES[0].factor)) * p.adults;
      out.push(`${up.label}로 올리면 ${man(extra)} 추가돼요. 1인 하루 식비로 치면 ${man(Math.round(extra / days / p.adults / 1000) * 1000)}어치예요.`);
    }
    if (p.hotelTier > 0) {
      const diff = (tiers[p.hotelTier] - tiers[p.hotelTier - 1]) * t.rooms * p.nights * (p.adults >= 2 ? 1.15 : 1);
      out.push(`숙소를 ${HOTEL_TIERS[p.hotelTier].label} → ${HOTEL_TIERS[p.hotelTier - 1].label}로 낮추면 약 ${man(Math.round(diff))} 줄어요.`);
    }
    const maxShopDay = p.shopping.reduce((m, v, i) => (v > p.shopping[m] ? i : m), 0);
    if (p.shopping[maxShopDay] > 0) {
      const cut = Math.round(p.shopping[maxShopDay] / 2 / 1000) * 1000;
      out.push(`Day ${maxShopDay + 1} 쇼핑 예산을 절반(−${man(cut)})으로 줄이면 총경비는 ${man(t.total - cut)}이 돼요.`);
    }
    if (t.remaining < 0) {
      out.unshift(`예산보다 ${man(-t.remaining)} 많아요. 1인 하루 식비 기준 ${Math.ceil(-t.remaining / Math.max(1, p.foodPerDay * p.adults))}일치예요.`);
    } else {
      out.unshift(`예산 안이에요. ${man(t.remaining)} 남아요(1인 ${man(Math.round(t.remaining / p.adults))}).`);
    }
    return out;
  }, [p, t, tiers]);

  const pct = (v: number) => (t.total > 0 ? (v / t.total) * 100 : 0);
  const usedPct = p.budget > 0 ? Math.min(100, (t.total / p.budget) * 100) : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-5">
      {/* Controls */}
      <div className="space-y-4">
        {/* Mobile: total stays visible while adjusting (summary panel sits below all inputs on small screens) */}
        <div className="lg:hidden sticky top-[45px] z-30 -mx-4 px-4 py-2 bg-slate-900/95 backdrop-blur-md border-b border-slate-700/50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] text-slate-400 truncate">{p.adults}명 총경비 · 1인 {man(t.perPerson)}</p>
            <p className="text-lg font-black text-white tabular-nums leading-tight">
              {won(t.total)}
              {p.budget > 0 && (
                <span className={`ml-2 text-[11px] font-semibold ${t.remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {t.remaining >= 0 ? `${man(t.remaining)} 남음` : `${man(-t.remaining)} 초과`}
                </span>
              )}
            </p>
          </div>
          <a href="#plan-summary" className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white">내역·공유</a>
        </div>
        {liveNote && (
          <div className="rounded-xl border border-emerald-700/50 bg-emerald-900/20 px-4 py-2.5 text-xs text-emerald-200">⚡ {liveNote}</div>
        )}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <label className="block col-span-2 sm:col-span-1">
            <span className="text-xs font-medium text-slate-300">여행지</span>
            <select
              data-u="plan_set" data-v="city:{value}"
              value={p.city}
              onChange={e => {
                const next = e.target.value;
                window.location.href = `/plan?c=${next}&n=${p.nights}&a=${p.adults}&b=${p.budget}${p.depart ? `&d=${p.depart}` : ''}`;
              }}
              className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100"
            >
              {CITIES.map(c => <option key={c.slug} value={c.slug}>{c.nameKR}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">총예산(만원)</span>
            <input
              type="number" inputMode="numeric" min={0} step={10}
              data-u="plan_set" data-v="money:{man}"
              value={Math.round(p.budget / 10000)}
              onChange={e => set('budget', Math.max(0, Number(e.target.value) || 0) * 10000)}
              className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">인원</span>
            <select data-u="plan_set" data-v="adults:{value}" value={p.adults} onChange={e => {
              const a = Number(e.target.value);
              setP(prev => ({ ...prev, adults: a, shopping: prev.shopping.map(v => Math.round((v / prev.adults) * a / 1000) * 1000) }));
            }} className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100">
              {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}명</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-medium text-slate-300">출발일</span>
            <input type="date" data-u="plan_set" data-v="depart:{when}" value={p.depart ?? ''} onChange={e => set('depart', e.target.value || undefined)}
              className="mt-1 w-full bg-slate-700/60 border border-slate-600 rounded-xl px-3 py-2 text-sm text-slate-100" />
          </label>
          <div className="col-span-2 sm:col-span-4">
            <Slider record="nights:{value}" label="기간" value={p.nights} min={1} max={14} step={1} suffix={`박 ${p.nights + 1}일`}
              onChange={v => setP(prev => resizeDays(prev, v))} />
          </div>
        </div>

        {/* Flight */}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">✈️ 항공권 등급</h3>
            <span className="text-xs text-slate-400">{man(t.flight)}</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {FLIGHT_CLASSES.map(c => (
              <button key={c.id} type="button" data-u="plan_set" data-v={`flight:${c.id}`} onClick={() => set('flightClass', c.id as FlightClass)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${p.flightClass === c.id ? 'bg-indigo-600/30 border-indigo-500 text-white' : 'bg-slate-700/40 border-slate-600 text-slate-300 hover:border-slate-500'}`}>
                <p className="text-xs font-semibold">{c.label}</p>
                <p className="text-[10px] text-slate-400">1인 {man(Math.round(p.flightBase * c.factor))} · {c.hint}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Hotel */}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">🏨 숙소</h3>
            <span className="text-xs text-slate-400">{man(t.hotel)} · {t.rooms}실 × {p.nights}박</span>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {HOTEL_TIERS.map((h, i) => (
              <button key={h.label} type="button" data-u="plan_set" data-v={`hotel:${i}`} onClick={() => setP(prev => ({ ...prev, hotelTier: i, hotelNightly: tiers[i] }))}
                className={`p-2 rounded-xl border text-center transition-colors ${p.hotelTier === i ? 'bg-violet-600/30 border-violet-500 text-white' : 'bg-slate-700/40 border-slate-600 text-slate-300 hover:border-slate-500'}`}>
                <p className="text-xs font-semibold">{h.short}</p>
                <p className="text-[10px] text-slate-400">{man(tiers[i])}/박</p>
              </button>
            ))}
          </div>
          <Slider record="hotel_price" label="1실 1박 요금" value={p.hotelNightly} min={10000} max={Math.max(600000, tiers[3] * 1.5)} step={5000}
            onChange={v => set('hotelNightly', v)} hint="실시간 최저가에서 넘어왔다면 그 숙소 요금이 들어 있어요." />
        </div>

        {/* Daily */}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-4">
          <h3 className="text-sm font-semibold text-slate-100">🍜 하루 지출 (1인 기준)</h3>
          <Slider record="food" label="식비 / 1일" value={p.foodPerDay} min={0} max={250000} step={5000} onChange={v => set('foodPerDay', v)} hint={`${t.days}일 × ${p.adults}명 = ${man(t.food)}`} />
          <Slider record="transport" label="현지교통 / 1일" value={p.transportPerDay} min={0} max={150000} step={5000} onChange={v => set('transportPerDay', v)} hint={`${t.days}일 × ${p.adults}명 = ${man(t.transport)}`} />
          <Slider record="activities" label="액티비티·입장권 (여행 전체)" value={p.activities} min={0} max={2000000} step={10000} onChange={v => set('activities', v)} hint={`× ${p.adults}명 = ${man(t.activities)}`} />
        </div>

        {/* Per-day shopping + course memo */}
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">🛍️ 일자별 코스·쇼핑 예산 (일행 전체)</h3>
            <span className="text-xs text-slate-400">{man(t.shopping)}</span>
          </div>
          <div className="space-y-3">
            {p.shopping.slice(0, t.days).map((v, i) => (
              <div key={i} className="grid grid-cols-[52px_minmax(0,1fr)] gap-3 items-start">
                <span className="text-xs font-semibold text-slate-300 pt-1.5">Day {i + 1}</span>
                <div className="space-y-1.5">
                  <input
                    data-u="plan_set" data-v="memo"
                    value={p.memos[i] ?? ''}
                    maxLength={60}
                    placeholder={i === 0 ? '예: 도착 → 체크인 → 야시장' : '코스 메모'}
                    onChange={e => setP(prev => { const m = [...prev.memos]; m[i] = e.target.value; return { ...prev, memos: m }; })}
                    className="w-full bg-slate-700/50 border border-slate-600 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500"
                  />
                  <div className="flex items-center gap-2">
                    <input type="range" min={0} max={1000000} step={10000} value={v} data-u="plan_set" data-v="shopping" className="flex-1 accent-pink-500"
                      onChange={e => setP(prev => { const s = [...prev.shopping]; s[i] = Number(e.target.value); return { ...prev, shopping: s }; })} />
                    <span className="w-20 text-right text-xs text-slate-200 tabular-nums">{man(v)}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Summary (sticky) */}
      <aside id="plan-summary" className="lg:sticky lg:top-20 self-start space-y-4 scroll-mt-28">
        <div className="bg-slate-800 rounded-2xl p-5 border border-slate-700/60 space-y-4">
          <div>
            <p className="text-xs text-slate-400">{city?.nameKR} {p.nights}박 {p.nights + 1}일 · {p.adults}명 총경비</p>
            <p className="text-3xl font-black text-white tabular-nums">{won(t.total)}</p>
            <p className="text-xs text-slate-400">1인 {won(t.perPerson)}</p>
          </div>
          {p.budget > 0 && (
            <div>
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span>예산 {man(p.budget)}</span>
                <span className={t.remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{t.remaining >= 0 ? `${man(t.remaining)} 남음` : `${man(-t.remaining)} 초과`}</span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-700 overflow-hidden">
                <div className={`h-full ${t.remaining >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${usedPct}%` }} />
              </div>
            </div>
          )}
          <div className="h-3 rounded-full overflow-hidden flex">
            {CAT.map(c => <div key={c.key} style={{ width: `${pct(t[c.key])}%`, backgroundColor: c.color }} />)}
          </div>
          <ul className="space-y-1.5 text-xs">
            {CAT.map(c => (
              <li key={c.key} className="flex items-center justify-between">
                <span className="flex items-center gap-2 text-slate-300"><span className="w-2 h-2 rounded-full" style={{ backgroundColor: c.color }} />{c.label}</span>
                <span className="text-slate-100 tabular-nums">{won(t[c.key])} <span className="text-slate-500">{Math.round(pct(t[c.key]))}%</span></span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-indigo-950/40 rounded-2xl p-4 border border-indigo-700/40 space-y-2">
          <p className="text-xs font-semibold text-indigo-200">💡 이렇게 조정하면</p>
          <ul className="space-y-1.5">
            {insights.map((s, i) => <li key={i} className="text-xs text-slate-200 leading-relaxed">• {s}</li>)}
          </ul>
        </div>

        <PlanShare plan={p} />
      </aside>
    </div>
  );
}
