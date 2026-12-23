'use client';

import { useMemo, useState } from 'react';
import { getCountryByCode } from '@/lib/travel-data';
import { CITIES, primaryCity } from '@/lib/destinations';
import type { CourseOption, CourseResponse, CourseItem } from '@/lib/ai/course-types';
import { track, trackFailure } from '@/lib/usage/client';
import { countBand } from '@/lib/usage/values';

type NewActivity = {
  day: number; time: string; title: string; location: string; locationPlaceId?: string; rating?: number;
  cost: number; currency: string; type: 'flight' | 'accommodation' | 'food' | 'activity' | 'transport' | 'other';
  notes: string; city?: string; order?: number; lat?: number; lng?: number;
};

interface Props {
  countryCode: string;
  tripName?: string;
  startDate?: string;
  totalDays: number;
  existingTitles: string[];
  onConfirm: (acts: NewActivity[]) => void;
  onClose: () => void;
}

const CHIPS = [
  { e: '🍜', t: '현지 맛집 위주', id: 'food' },
  { e: '📸', t: '사진 잘 나오는 곳', id: 'photo' },
  { e: '🌃', t: '저녁엔 야경', id: 'night' },
  { e: '🛍️', t: '쇼핑 시간 넉넉히', id: 'shopping' },
  { e: '☕', t: '카페·휴식 포함', id: 'cafe' },
  { e: '🏛️', t: '역사·문화 명소', id: 'history' },
  { e: '💑', t: '커플 데이트 코스', id: 'couple' },
  { e: '👶', t: '아이와 함께', id: 'kids' },
  { e: '🚶', t: '많이 안 걷게', id: 'easy' },
  { e: '🌧️', t: '비 오면 실내 위주', id: 'rain' },
];

const TYPE_ICON: Record<string, string> = { food: '🍜', activity: '📍', transport: '🚆', other: '✨' };

const key = (opt: string, day: number, i: number) => `${opt}|${day}|${i}`;

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLng = (b.lng - a.lng) * Math.PI / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export default function AICoursePlanner({ countryCode, tripName, startDate, totalDays, existingTitles, onConfirm, onClose }: Props) {
  const country = getCountryByCode(countryCode);
  const [request, setRequest] = useState('');
  // Pre-select the city if the trip name mentions one (e.g. "교토 단풍 여행").
  const [city, setCity] = useState(() => (country?.cities ?? []).find(c => tripName?.includes(c)) ?? '');
  const [dayFrom, setDayFrom] = useState(1);
  const [dayTo, setDayTo] = useState(Math.min(totalDays, 3));
  const [pace, setPace] = useState<'relaxed' | 'normal' | 'packed'>('normal');
  const [travelers, setTravelers] = useState(2);
  const [loading, setLoading] = useState(false);
  const [resp, setResp] = useState<CourseResponse | null>(null);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<Record<string, boolean>>({});
  const [moved, setMoved] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);

  const dayOptions = Array.from({ length: Math.max(1, totalDays) }, (_, i) => i + 1);

  const ask = async () => {
    setLoading(true);
    setResp(null);
    setPicked({});
    setMoved({});
    try {
      const r = await fetch('/api/ai/course', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode, city: city || undefined, tripName, request, dayFrom, dayTo, startDate, travelers, pace, existing: existingTitles }),
      });
      const j = (await r.json()) as CourseResponse;
      setResp(j);
      setActive(0);
      track('ai_result', j.options.length === 0 ? 'error' : j.source === 'ai' ? 'ok' : 'basic');
      // Pre-select the whole first option so "담기" works in one click.
      const first = j.options[0];
      if (first) {
        const p: Record<string, boolean> = {};
        first.days.forEach(d => d.items.forEach((_, i) => { p[key(first.id, d.day, i)] = true; }));
        setPicked(p);
      }
    } catch {
      trackFailure('ai_result', 'error');
      setResp({ ok: false, source: 'ai', options: [], error: '추천을 불러오지 못했어요. 다시 시도해 주세요.' });
    } finally {
      setLoading(false);
    }
  };

  const opt: CourseOption | undefined = resp?.options[active];

  const selected = useMemo(() => {
    const out: { optId: string; day: number; idx: number; item: CourseItem }[] = [];
    for (const o of resp?.options ?? []) {
      for (const d of o.days) d.items.forEach((item, idx) => {
        if (picked[key(o.id, d.day, idx)]) out.push({ optId: o.id, day: moved[key(o.id, d.day, idx)] ?? d.day, idx, item });
      });
    }
    return out;
  }, [resp, picked, moved]);

  const total = selected.reduce((s, x) => s + (x.item.cost ?? 0), 0);

  const toggleDay = (o: CourseOption, day: number, on: boolean) => {
    const d = o.days.find(x => x.day === day);
    if (!d) return;
    setPicked(prev => {
      const n = { ...prev };
      d.items.forEach((_, i) => { n[key(o.id, day, i)] = on; });
      return n;
    });
  };

  const takeWhole = (o: CourseOption) => {
    // Replace the selection with this option only.
    const p: Record<string, boolean> = {};
    o.days.forEach(d => d.items.forEach((_, i) => { p[key(o.id, d.day, i)] = true; }));
    setPicked(p);
    setMoved({});
  };

  const confirm = async () => {
    if (!selected.length) return;
    track('ai_save', countBand(selected.length));
    setSaving(true);
    // Check each place against Google Places so the map, directions and
    // ratings work, and flag anything we could not find.
    const enriched: NewActivity[] = [];
    const queue = [...selected].sort((a, b) => a.day - b.day || (a.item.time || '').localeCompare(b.item.time || ''));
    const anchorCity = CITIES.find(c => c.countryCode === countryCode && (c.nameKR === city || tripName?.includes(c.nameKR))) ?? primaryCity(countryCode);
    const anchor = anchorCity ? { lat: anchorCity.lat, lng: anchorCity.lon } : undefined;
    const results = await Promise.all(queue.map(async (x, i) => {
      const q = x.item.searchQuery || `${x.item.titleLocal || x.item.title} ${x.item.area ?? ''}`;
      let place: { placeId?: string; name?: string; address?: string; rating?: number; location?: { lat: number; lng: number } | null } | null = null;
      if (x.item.type !== 'transport') {
        try {
          await new Promise(r => setTimeout(r, i * 120));
          const u = `/api/geocode?q=${encodeURIComponent(q)}${anchor ? `&lat=${anchor.lat}&lng=${anchor.lng}` : ''}`;
          const j = await (await fetch(u)).json();
          const g = j.place as { name: string; address: string; lat: number; lng: number; placeId?: string; rating?: number } | null;
          // Reject matches far outside the destination (wrong place with the same name).
          if (g && (!anchor || km(anchor, { lat: g.lat, lng: g.lng }) < 400)) {
            place = { placeId: g.placeId, name: g.name, address: g.address, rating: g.rating, location: { lat: g.lat, lng: g.lng } };
          }
        } catch { place = null; }
      }
      return { x, place };
    }));
    results.forEach(({ x, place }, i) => {
      const notes = [x.item.tip, x.item.durationMin ? `약 ${x.item.durationMin}분` : '', 'AI 추천', place || x.item.type === 'transport' ? '' : '⚠️ 위치 확인 필요']
        .filter(Boolean).join(' · ');
      enriched.push({
        day: x.day,
        time: x.item.time || '',
        title: x.item.title,
        location: place ? [place.name, place.address].filter(Boolean).join(' · ') : (x.item.area || ''),
        locationPlaceId: place?.placeId,
        rating: place?.rating,
        cost: x.item.cost ?? 0,
        currency: x.item.currency || country?.currency || 'KRW',
        type: x.item.type,
        notes,
        city: x.item.area,
        order: i,
        lat: place?.location?.lat,
        lng: place?.location?.lng,
      });
    });
    setSaving(false);
    onConfirm(enriched);
  };

  return (
    <div className="rounded-2xl border border-fuchsia-600/40 bg-gradient-to-b from-fuchsia-950/30 to-slate-900/60 p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-fuchsia-200">✨ AI 코스 추천 <span className="text-[11px] font-normal text-slate-400">원하는 여행을 말하면 코스 3개를 짜드려요</span></h3>
        <button onClick={onClose} className="text-slate-400 hover:text-white text-sm">✕</button>
      </div>

      {/* Step 1 — ask */}
      <div className="space-y-3">
        <textarea
          value={request}
          onChange={e => setRequest(e.target.value)}
          rows={3}
          placeholder={`예: ${country?.nameKR ?? ''} 처음이라 대표 명소는 꼭 보고 싶고, 점심은 현지 맛집, 저녁엔 야경. 너무 많이 걷지 않게.`}
          className="w-full bg-slate-800/80 border border-slate-600 rounded-xl px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-fuchsia-500"
        />
        <div className="flex flex-wrap gap-1.5">
          {CHIPS.map(c => (
            <button key={c.t} type="button"
              data-u="ai_set" data-v={`wish:${c.id}`}
              onClick={() => setRequest(r => (r.includes(c.t) ? r : (r ? `${r}, ${c.t}` : c.t)))}
              className={`text-[11px] px-2.5 py-1 rounded-full border ${request.includes(c.t) ? 'bg-fuchsia-600/40 border-fuchsia-500 text-white' : 'border-slate-600 text-slate-300 hover:border-slate-400'}`}>
              {c.e} {c.t}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          <label className="block">
            <span className="text-slate-400">도시</span>
            <select data-u="ai_set" data-v="city:{value}" value={city} onChange={e => setCity(e.target.value)} className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-slate-100">
              <option value="">알아서 추천</option>
              {(country?.cities ?? []).map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-slate-400">일정 (최대 4일씩)</span>
            <div className="mt-1 flex items-center gap-1">
              <select data-u="ai_set" data-v="day" value={dayFrom} onChange={e => { const v = Number(e.target.value); setDayFrom(v); setDayTo(t => Math.min(Math.max(t, v), v + 3)); }} className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-1.5 py-1.5 text-slate-100">
                {dayOptions.map(d => <option key={d} value={d}>Day {d}</option>)}
              </select>
              <span className="text-slate-500">~</span>
              <select data-u="ai_set" data-v="day" value={dayTo} onChange={e => setDayTo(Number(e.target.value))} className="flex-1 bg-slate-800 border border-slate-600 rounded-lg px-1.5 py-1.5 text-slate-100">
                {dayOptions.filter(d => d >= dayFrom && d <= dayFrom + 3).map(d => <option key={d} value={d}>Day {d}</option>)}
              </select>
            </div>
          </label>
          <label className="block">
            <span className="text-slate-400">페이스</span>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {([['relaxed', '여유'], ['normal', '보통'], ['packed', '빡빡']] as const).map(([v, l]) => (
                <button key={v} type="button" data-u="ai_set" data-v={`pace:${v}`} onClick={() => setPace(v)} className={`py-1.5 rounded-lg border ${pace === v ? 'bg-fuchsia-600/40 border-fuchsia-500 text-white' : 'border-slate-600 text-slate-300'}`}>{l}</button>
              ))}
            </div>
          </label>
          <label className="block">
            <span className="text-slate-400">인원</span>
            <select data-u="ai_set" data-v="adults:{value}" value={travelers} onChange={e => setTravelers(Number(e.target.value))} className="mt-1 w-full bg-slate-800 border border-slate-600 rounded-lg px-2 py-1.5 text-slate-100">
              {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}명</option>)}
            </select>
          </label>
        </div>
        <button data-u="ai_ask" data-v={request.trim() ? 'text' : 'empty'} onClick={ask} disabled={loading} className="w-full py-2.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 text-white text-sm font-bold disabled:opacity-60">
          {loading ? 'AI가 코스를 짜는 중… (10~30초)' : resp ? '🔄 다시 추천받기' : '✨ 코스 3개 추천받기'}
        </button>
      </div>

      {loading && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {[0, 1, 2].map(i => <div key={i} className="h-24 rounded-xl bg-slate-800/70 animate-pulse" />)}
        </div>
      )}

      {resp && !loading && (
        <div className="space-y-3">
          {resp.error && <p className="text-[11px] text-amber-300">{resp.error}</p>}
          {resp.options.length === 0 && <p className="text-sm text-slate-400">추천할 코스를 만들지 못했어요. 요청을 조금 바꿔 다시 시도해 주세요.</p>}

          {/* Option tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {resp.options.map((o, i) => {
              const n = o.days.reduce((s, d) => s + d.items.filter((_, k) => picked[key(o.id, d.day, k)]).length, 0);
              return (
                <button key={o.id} onClick={() => setActive(i)}
                  className={`text-left p-3 rounded-xl border transition-colors ${i === active ? 'border-fuchsia-500 bg-fuchsia-900/30' : 'border-slate-700 bg-slate-800/60 hover:border-slate-500'}`}>
                  <p className="text-[10px] text-fuchsia-300 font-bold">코스 {String.fromCharCode(65 + i)}{n ? ` · ${n}곳 선택` : ''}</p>
                  <p className="text-sm font-bold text-white">{o.title}</p>
                  <p className="text-[11px] text-slate-400 line-clamp-2">{o.concept}</p>
                  <div className="flex flex-wrap gap-1 mt-1">{o.tags.map(t => <span key={t} className="text-[9px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">#{t}</span>)}</div>
                </button>
              );
            })}
          </div>

          {/* Timeline of the active option */}
          {opt && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button onClick={() => takeWhole(opt)} className="text-[11px] px-2.5 py-1 rounded-lg border border-fuchsia-500/60 text-fuchsia-200 hover:bg-fuchsia-900/30">이 코스만 통째로 선택</button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {opt.days.map(d => {
                  const allOn = d.items.every((_, i) => picked[key(opt.id, d.day, i)]);
                  return (
                    <div key={d.day} className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-bold text-white">Day {d.day}{d.area ? <span className="font-normal text-slate-400"> · {d.area}</span> : null}</p>
                        <button onClick={() => toggleDay(opt, d.day, !allOn)} className="text-[10px] text-slate-400 hover:text-white">{allOn ? '하루 전체 해제' : '하루 전체 선택'}</button>
                      </div>
                      {d.theme && <p className="text-[11px] text-fuchsia-200/80 mb-2">{d.theme}</p>}
                      <ol className="relative border-l border-slate-700 ml-2 space-y-2">
                        {d.items.map((it, i) => {
                          const k = key(opt.id, d.day, i);
                          const on = !!picked[k];
                          return (
                            <li key={k} className="ml-3">
                              <span className={`absolute -left-[5px] mt-2 w-2.5 h-2.5 rounded-full ${on ? 'bg-fuchsia-400' : 'bg-slate-600'}`} />
                              <div onClick={() => setPicked(p => ({ ...p, [k]: !p[k] }))}
                                className={`cursor-pointer rounded-lg p-2 border transition-colors ${on ? 'border-fuchsia-600/60 bg-fuchsia-950/30' : 'border-slate-700/60 bg-slate-800/40 opacity-70 hover:opacity-100'}`}>
                                <div className="flex items-start gap-2">
                                  <input type="checkbox" checked={on} readOnly className="mt-0.5 accent-fuchsia-500" />
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs text-slate-100">
                                      <span className="text-slate-400 tabular-nums mr-1">{it.time}</span>
                                      {TYPE_ICON[it.type]} <b>{it.title}</b>
                                      {it.titleLocal && <span className="text-[10px] text-slate-500 ml-1">{it.titleLocal}</span>}
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                      {[it.area, it.durationMin ? `${it.durationMin}분` : '', it.cost ? `${it.cost.toLocaleString()} ${it.currency}` : '무료/미정'].filter(Boolean).join(' · ')}
                                    </p>
                                    {it.tip && <p className="text-[10px] text-slate-500 mt-0.5">💡 {it.tip}</p>}
                                  </div>
                                  {on && totalDays > 1 && (
                                    <select
                                      value={moved[k] ?? d.day}
                                      onClick={e => e.stopPropagation()}
                                      onChange={e => { const v = Number(e.target.value); setMoved(m => ({ ...m, [k]: v })); }}
                                      className="text-[10px] bg-slate-800 border border-slate-600 rounded px-1 py-0.5 text-slate-200"
                                      title="다른 날로 옮기기">
                                      {dayOptions.map(x => <option key={x} value={x}>D{x}</option>)}
                                    </select>
                                  )}
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Sticky confirm bar. data-bottom-bar: see globals.css */}
          <div data-bottom-bar className="sticky bottom-2 z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-600/50 bg-slate-900/95 backdrop-blur px-3 py-2.5">
            <p className="text-xs text-slate-200">
              선택 <b className="text-white">{selected.length}곳</b>
              {total > 0 && <> · 1인 예상 {total.toLocaleString()} {country?.currency}</>}
              <span className="text-slate-500"> · 코스 A·B·C를 섞어서 골라도 돼요</span>
            </p>
            <button onClick={confirm} disabled={!selected.length || saving}
              className="px-4 py-2 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold disabled:opacity-50">
              {saving ? '지도에서 장소 확인 중…' : `내 일정에 ${selected.length}곳 담기`}
            </button>
          </div>
          <p className="text-[10px] text-slate-500">AI 추천은 틀릴 수 있어요. 담을 때 지도 데이터에서 장소를 확인하고, 못 찾은 곳은 일정에 ⚠️로 표시해요. 운영시간·휴무는 방문 전에 확인하세요.</p>
        </div>
      )}
    </div>
  );
}
