'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { LiveDealsResponse } from '@/lib/live/types';
import { goLink } from '@/lib/affiliate';
import { weatherLabel } from '@/lib/season';
import { encodePlan, defaultPlan } from '@/lib/plan';
import { track, trackFailure } from '@/lib/usage/client';

interface Props {
  city: string;
  nights: number;
  adults?: number;
  budget?: number;
  depart?: string;
  style?: 'budget' | 'standard' | 'luxury';
  /** Where the widget is placed (for click attribution) */
  placement?: string;
  /** Called once live data arrives (used by the simulator to auto-calibrate) */
  onData?: (d: LiveDealsResponse) => void;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const man = (n: number) => (n >= 10000 ? `${(Math.round(n / 1000) / 10).toLocaleString('ko-KR')}만` : `${n.toLocaleString('ko-KR')}`);
const hm = (m: number) => `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;
const md = (d: string) => {
  const [, mm, dd] = d.split('-');
  return `${Number(mm)}/${Number(dd)}`;
};

export default function LiveDeals({ city, nights, adults = 1, budget, depart, style = 'standard', placement = 'live', onData }: Props) {
  const [data, setData] = useState<LiveDealsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // Only hit the live API once the widget is on screen (saves upstream quota).
  useEffect(() => {
    if (visible) return;
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver(entries => {
      if (entries.some(e => e.isIntersecting)) { setVisible(true); io.disconnect(); }
    }, { rootMargin: '200px' });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  const qs = useMemo(() => {
    const q = new URLSearchParams({ city, nights: String(nights), adults: String(adults), style });
    if (budget) q.set('budget', String(budget));
    if (depart) q.set('depart', depart);
    return q.toString();
  }, [city, nights, adults, budget, depart, style]);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/api/live-deals?${qs}`)
      .then(r => r.json())
      .then((j: LiveDealsResponse & { error?: string }) => {
        if (!alive) return;
        if (!j.ok) setError(j.error ?? '조회 실패');
        setData(j.ok ? j : null);
        track('deals', !j.ok ? 'error' : j.flights.length || j.stays.length ? 'ok' : 'none');
        if (j.ok) onData?.(j);
      })
      .catch(() => {
        if (!alive) return;
        trackFailure('deals', 'error');
        setError('실시간 가격을 불러오지 못했어요');
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [qs, visible]);

  const simHref = useMemo(() => {
    if (!data) return null;
    const p = defaultPlan(data.city.slug, { nights: data.nights, adults: data.adults, budget: budget || undefined, depart: data.depart });
    if (!p) return null;
    if (data.flights[0]) p.flightBase = Math.round(data.flights[0].perPerson / 0.8 / 1000) * 1000;
    const cheapStay = data.stays.find(s => s.rating === null || s.rating >= 4.2) ?? data.stays[0];
    if (cheapStay) {
      const perRoom = data.adults >= 2 ? cheapStay.nightlyWithTax / 1.15 : cheapStay.nightlyWithTax;
      p.hotelNightly = Math.round(perRoom / 1000) * 1000;
    }
    if (!budget) p.budget = 0;
    return `/plan?${encodePlan(p)}`;
  }, [data, budget]);

  if (loading) {
    return (
      <div ref={boxRef} className="rounded-2xl border border-indigo-700/40 bg-indigo-950/20 p-5">
        <div className="flex items-center gap-2 text-sm text-indigo-200">
          <span className="inline-block w-3 h-3 rounded-full bg-indigo-400 animate-pulse" />
          오늘 기준 실시간 항공권·숙소 최저가를 찾는 중이에요 (최대 10초)
        </div>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {[0, 1, 2, 3].map(i => <div key={i} className="h-20 rounded-xl bg-slate-800/60 animate-pulse" />)}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-slate-700/60 bg-slate-800/40 p-5 text-sm text-slate-400">
        지금은 실시간 가격 조회가 몰려서 불러오지 못했어요. 1~2분 뒤 새로고침해 주세요.
      </div>
    );
  }

  const w = data.weather;
  const wl = weatherLabel(w?.current?.code);
  const rooms = Math.ceil(data.adults / 2);
  const fetched = new Date(data.fetchedAt);
  const fetchedLabel = `${fetched.toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric', timeZone: 'Asia/Seoul' })} ${fetched.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' })}`;
  const remaining = data.fit.remaining;

  return (
    <section className="rounded-2xl border border-indigo-700/40 bg-gradient-to-b from-indigo-950/40 to-slate-900/40 p-4 sm:p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold text-indigo-300 tracking-wide">{Date.now() - fetched.getTime() < 15 * 60 * 1000 ? 'LIVE' : '최근 조회'} · {fetchedLabel} 기준</p>
          <h3 className="text-lg font-bold text-slate-100">
            {data.city.nameKR} {data.nights}박 {data.nights + 1}일 · {data.adults}명 실시간 최저가
          </h3>
          <p className="text-xs text-slate-400">인천 출발 {md(data.depart)} → 귀국 {md(data.ret)} 기준</p>
        </div>
        {w?.current && (
          <div className="px-3 py-2 rounded-xl bg-slate-800/70 border border-slate-700/60 text-xs text-slate-200">
            <span className="text-base mr-1">{wl.emoji}</span>
            지금 {data.city.nameKR} {Math.round(w.current.temp)}°C {wl.label}
            {w.daily[0] && <span className="text-slate-400"> · 이번 주 {Math.round(Math.min(...w.daily.map(d => d.min)))}~{Math.round(Math.max(...w.daily.map(d => d.max)))}°C</span>}
          </div>
        )}
      </div>

      {/* Budget fit */}
      {data.fit.total !== null && (
        <div className={`rounded-xl p-3 border text-sm ${remaining === null ? 'border-slate-700 bg-slate-800/50' : remaining >= 0 ? 'border-emerald-700/60 bg-emerald-900/20' : 'border-rose-700/60 bg-rose-900/20'}`}>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-200">
            <span>✈️ 항공 {man(data.fit.flight ?? 0)}</span><span className="text-slate-500">+</span>
            <span>🏨 숙소 {man(data.fit.stay ?? 0)}</span><span className="text-slate-500">+</span>
            <span>🍜 현지비용(추정) {man(data.local.total)}</span><span className="text-slate-500">=</span>
            <strong className="text-white">{fmt(data.fit.total)}</strong>
          </div>
          {remaining !== null && (
            <p className={`mt-1 text-xs ${remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {remaining >= 0 ? `예산 안에 들어와요. ${fmt(remaining)} 남아요.` : `예산보다 ${fmt(-remaining)} 많아요. 날짜를 옮기거나 숙소 등급을 낮춰 보세요.`}
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Flights */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-semibold text-slate-100">✈️ 왕복 항공권 최저가</h4>
            <a href={goLink(data.links.flights, `${placement}-flight-more`)} target="_blank" rel="sponsored noopener" className="text-[11px] text-indigo-300 hover:text-indigo-200">전체 보기 →</a>
          </div>
          {data.flights.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">이 날짜엔 조회된 항공편이 없어요. 아래 더 싼 날짜를 확인해 보세요.</p>
          ) : (
            <ul className="space-y-2">
              {data.flights.slice(0, 5).map((f, i) => (
                <li key={i}>
                  <a
                    href={goLink(f.url || data.links.flights, `${placement}-flight`)}
                    target="_blank"
                    rel="sponsored noopener"
                    className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/70 border border-slate-700/60 hover:border-indigo-500/60 transition-colors"
                  >
                    <span className="w-9 h-9 rounded-lg bg-slate-700 text-[11px] font-bold text-slate-100 flex items-center justify-center shrink-0">{f.airlineCode}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-100 truncate">
                        {f.airline} <span className="font-normal text-slate-400">· {f.isDirect ? '직항' : `경유 ${f.stops}회`}</span>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        가는편 {f.out.depart}→{f.out.arrive} ({hm(f.out.minutes)})
                        {f.back && <> · 오는편 {f.back.depart}→{f.back.arrive}</>}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-white">{man(f.total)}원</p>
                      {data.adults > 1 && <p className="text-[10px] text-slate-400">1인 {man(f.perPerson)}원</p>}
                      {i === 0 && <p className="text-[10px] text-emerald-300 font-semibold">최저가</p>}
                    </div>
                  </a>
                </li>
              ))}
            </ul>
          )}
          {data.calendar.length > 0 && (
            <div className="mt-3">
              <p className="text-[11px] text-slate-400 mb-1.5">📅 앞으로 6개월 직항 왕복 최저가 날짜 ({data.nights + 1}일 일정, 1인 참고가)</p>
              <div className="flex flex-wrap gap-1.5">
                {data.calendar.slice(0, 5).map((c, i) => (
                  <span key={i} className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-200">
                    {md(c.departureDate)}~{md(c.returnDate)} <strong className="text-emerald-300">{man(c.totalPrice)}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Stays */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-semibold text-slate-100">🏨 평점 4.0+ 숙소 최저가 <span className="text-[11px] font-normal text-slate-400">({data.nights}박 · {rooms}실)</span></h4>
            <a href={goLink(data.links.stays, `${placement}-stay-more`)} target="_blank" rel="sponsored noopener" className="text-[11px] text-indigo-300 hover:text-indigo-200">전체 보기 →</a>
          </div>
          {data.stays.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">조건에 맞는 숙소를 찾지 못했어요.</p>
          ) : (
            <ul className="space-y-2">
              {data.stays.slice(0, 5).map(s => {
                const stayTotal = s.nightlyWithTax * data.nights * rooms;
                return (
                  <li key={s.gid}>
                    <a
                      href={goLink(s.url, `${placement}-stay`)}
                      target="_blank"
                      rel="sponsored noopener"
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60 hover:border-indigo-500/60 transition-colors"
                    >
                      {s.image ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={s.image} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" loading="lazy" />
                      ) : <span className="w-14 h-14 rounded-lg bg-slate-700 shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-slate-100 truncate">{s.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{s.description}</p>
                        <p className="text-[11px] text-amber-300">
                          {s.rating !== null && <>★ {s.rating}</>}
                          {s.reviews !== null && <span className="text-slate-500"> ({s.reviews.toLocaleString('ko-KR')})</span>}
                          {s.tags.includes('무료취소') && <span className="ml-1.5 text-sky-300">무료취소</span>}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-sm font-bold text-white">{man(s.nightlyWithTax)}원<span className="text-[10px] font-normal text-slate-400">/박</span></p>
                        <p className="text-[10px] text-slate-400">총 {man(stayTotal)}원</p>
                      </div>
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Tours */}
      {data.tours.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h4 className="text-sm font-semibold text-slate-100">🎟️ {data.city.nameKR} 인기 투어·입장권</h4>
            <div className="flex gap-3">
              <a href={goLink(data.links.tours, `${placement}-tour-more`)} target="_blank" rel="sponsored noopener" className="text-[11px] text-indigo-300 hover:text-indigo-200">마이리얼트립 →</a>
              <a href={goLink(data.links.klook, `${placement}-klook`)} target="_blank" rel="sponsored noopener" className="text-[11px] text-orange-300 hover:text-orange-200">클룩에서 비교 →</a>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {data.tours.slice(0, 4).map((t, i) => (
              <a
                key={i}
                href={goLink(t.url, `${placement}-tour`)}
                target="_blank"
                rel="sponsored noopener"
                className="rounded-xl overflow-hidden bg-slate-800/70 border border-slate-700/60 hover:border-indigo-500/60 transition-colors"
              >
                {t.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={t.image} alt="" className="w-full h-20 object-cover" loading="lazy" />
                )}
                <div className="p-2">
                  <p className="text-[11px] text-slate-100 line-clamp-2 leading-snug">{t.title}</p>
                  <p className="text-[11px] mt-1">
                    {t.price !== null && <strong className="text-white">{t.price.toLocaleString('ko-KR')}원~</strong>}
                    {t.rating !== null && <span className="text-amber-300 ml-1">★{t.rating}</span>}
                  </p>
                </div>
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[10px] text-slate-500 leading-relaxed max-w-xl">
          가격은 마이리얼트립 조회 시점 기준이며 예약 시 달라질 수 있어요(항공은 세금·유류할증 포함 총액, 숙소는 세금 포함 1실 1박).
          현지비용(식비·교통·투어·쇼핑)은 물가 기반 추정치예요. 일부 링크는 제휴 링크로, 예약 시 트립비가 소정의 수수료를 받을 수 있어요.
        </p>
        {simHref && (
          <a href={simHref} data-u="deals_sim" data-v={data.city.slug} className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-900/40">
            이 가격으로 예산 시뮬레이션 →
          </a>
        )}
      </div>
    </section>
  );
}
