'use client';

import { useCallback, useRef, useState } from 'react';
import { chipCls, plainBtn } from '@/components/trip/ui';
import { tripDayCount } from '@/lib/trips/dates';
import { locateAll, useLocating, withoutPosition } from '@/lib/trips/locate';
import { dayRouteUrls, hasPlace, placeUrl } from '@/lib/trips/maps';
import { activitiesOn, timeLabel } from '@/lib/trips/order';
import { pointOf, type Point } from '@/lib/trips/route';
import { dragged, fitCamera, MAX_ZOOM, MIN_ZOOM, onScreen, tilesFor, zoomed, type Camera } from '@/lib/trips/tiles';
import type { Activity, Trip } from '@/lib/trips/types';
import { track } from '@/lib/usage/client';

// Google's embedded map needs billing, which this site has switched off.
// These tiles are free for small sites that name the source, let the browser
// send a referrer and never load ahead.
// https://operations.osmfoundation.org/policies/tiles/
const TILES = 'https://tile.openstreetmap.org';

const COLORS = ['#4f46e5', '#be123c', '#047857', '#b45309', '#7e22ce', '#0369a1', '#a21caf', '#3f6212'];
const colorOf = (day: number) => COLORS[(day - 1) % COLORS.length];

interface Stop { a: Activity; at: Point; n: number }

function Tiles({ stops, chosen, onChoose }: { stops: Stop[]; chosen: string | null; onChoose: (id: string | null) => void }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Null follows the stops; anything else is where the visitor moved to.
  const [camera, setCamera] = useState<Camera | null>(null);
  const [broken, setBroken] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; from: Camera } | null>(null);

  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const read = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    read();
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  const { width, height } = size;
  const view = camera ?? fitCamera(stops.map(s => s.at), width || 320, height || 280);
  const days = [...new Set(stops.map(s => s.a.day))];
  const zoomButton = 'w-10 h-10 flex items-center justify-center bg-slate-900/90 hover:bg-slate-800 disabled:opacity-40 text-white text-lg border border-slate-600';

  return (
    <div className="relative">
      <div
        ref={measure}
        role="group"
        aria-label="지도"
        className="relative h-72 sm:h-96 overflow-hidden bg-slate-700 select-none cursor-grab active:cursor-grabbing"
        // Up and down scrolls the page on a phone; sideways moves the map.
        style={{ touchAction: 'pan-y' }}
        onPointerDown={e => {
          if (e.button !== 0 || (e.target as HTMLElement).closest('button, a')) return;
          drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: view };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={e => {
          const d = drag.current;
          if (d && d.id === e.pointerId) setCamera(dragged(d.from, e.clientX - d.x, e.clientY - d.y));
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {width > 0 && tilesFor(view, width, height).map(t => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${t.z}/${t.x}/${t.y}/${t.left}`} src={`${TILES}/${t.z}/${t.x}/${t.y}.png`} alt="" width={256} height={256} draggable={false}
            onError={e => { e.currentTarget.style.visibility = 'hidden'; setBroken(true); }}
            className="absolute max-w-none" style={{ left: t.left, top: t.top }} />
        ))}
        {width > 0 && (
          <svg className="absolute inset-0 pointer-events-none" width={width} height={height} aria-hidden>
            {days.map(day => {
              const points = stops.filter(s => s.a.day === day).map(s => onScreen(s.at, view, width, height)).map(p => `${p.left},${p.top}`).join(' ');
              return (
                <g key={day} fill="none" strokeLinejoin="round" strokeLinecap="round">
                  <polyline points={points} stroke="#fff" strokeWidth={6} opacity={0.9} />
                  <polyline points={points} stroke={colorOf(day)} strokeWidth={3} strokeDasharray="1 7" />
                </g>
              );
            })}
          </svg>
        )}
        {width > 0 && stops.map(s => {
          const on = s.a.id === chosen;
          const { left, top } = onScreen(s.at, view, width, height);
          return (
            <button key={s.a.id} type="button" aria-pressed={on} aria-label={`Day ${s.a.day}, ${s.n}번째, ${s.a.title}`} onClick={() => onChoose(on ? null : s.a.id)}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white text-white font-bold shadow-md shadow-black/50 ${on ? 'w-9 h-9 text-sm z-20' : 'w-7 h-7 text-xs z-10'}`}
              style={{ left, top, backgroundColor: colorOf(s.a.day) }}>
              {s.n}
            </button>
          );
        })}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="absolute right-0 bottom-0 z-20 px-1.5 py-0.5 bg-white/90 text-[11px] text-slate-900 underline">© OpenStreetMap 기여자</a>
      </div>
      <div className="absolute right-2 top-2 z-30 flex flex-col rounded-lg overflow-hidden shadow-lg shadow-black/40">
        <button type="button" aria-label="지도 확대" disabled={view.zoom >= MAX_ZOOM} onClick={() => setCamera(zoomed(view, 1))} className={zoomButton}>+</button>
        <button type="button" aria-label="지도 축소" disabled={view.zoom <= MIN_ZOOM} onClick={() => setCamera(zoomed(view, -1))} className={zoomButton}>−</button>
        {camera && <button type="button" aria-label="모든 장소가 보이게" onClick={() => setCamera(null)} className={zoomButton}>⤢</button>}
      </div>
      {broken && <p className="px-4 py-2 text-xs text-slate-300">지도 그림을 불러오지 못해 장소의 위치와 순서만 보여 드려요.</p>}
    </div>
  );
}

/** Where the stops of a trip are, for one day or for all of them. */
export default function TripMap({ trip, owner }: { trip: Trip; owner: string }) {
  const [day, setDay] = useState(0);
  const [chosen, setChosen] = useState<string | null>(null);
  const [missed, setMissed] = useState<number | 'down' | null>(null);
  const locating = useLocating(trip.id);

  const days = [...new Set(trip.activities.map(a => a.day))].filter(d => d <= tripDayCount(trip)).sort((a, b) => a - b);
  const shown = day === 0 || !days.includes(day) ? days : [day];
  const list = shown.flatMap(d => activitiesOn(trip.activities, d));
  // Numbers are the ones on the cards below.
  const stops = shown.flatMap(d => activitiesOn(trip.activities, d).flatMap((a, i): Stop[] => {
    const at = pointOf(a);
    return at ? [{ a, at, n: i + 1 }] : [];
  }));
  const lost = withoutPosition(list);
  const routes = shown.length === 1 ? dayRouteUrls(list, trip.cities?.[0]) : [];
  const pick = stops.find(s => s.a.id === chosen);

  const find = async () => {
    setMissed(null);
    const { total, found, down } = await locateAll(owner, trip.id, lost.map(a => a.id));
    track('act_found', found > 0 ? 'ok' : 'none');
    setMissed(down ? 'down' : total - found);
  };

  return (
    <div className="rounded-2xl border border-emerald-700/50 bg-slate-800 overflow-hidden">
      <div role="group" aria-label="지도에 보일 날" className="flex items-center gap-1.5 px-3 py-2.5 overflow-x-auto scrollbar-none">
        <button type="button" aria-pressed={shown.length === days.length} onClick={() => setDay(0)} className={`${chipCls(day === 0)} shrink-0`}>전체</button>
        {days.map(d => <button key={d} type="button" aria-pressed={day === d} onClick={() => { setDay(d); setChosen(null); }} className={`${chipCls(day === d)} shrink-0`}>Day {d}</button>)}
      </div>

      {stops.length > 0
        ? <Tiles key={shown.join()} stops={stops} chosen={chosen} onChoose={setChosen} />
        : (
          <p className="px-4 py-10 text-center text-sm text-slate-300 leading-relaxed break-keep">
            {list.some(hasPlace) ? '아직 지도에 표시할 위치가 없어요. 아래에서 한꺼번에 찾을 수 있어요.' : '장소를 넣은 활동이 없어요. 활동에 장소를 적으면 지도에 나와요.'}
          </p>
        )}

      <div className="p-3 sm:p-4 space-y-3 text-sm" aria-live="polite">
        {pick && (
          <p className="text-slate-100">
            <b>{pick.n}. {pick.a.title}</b>{timeLabel(pick.a) && <span className="text-slate-300"> · {timeLabel(pick.a)}</span>}{' '}
            <a data-u="dir_open" href={placeUrl(pick.a, trip.cities?.[0])} target="_blank" rel="noopener noreferrer" className="text-indigo-300 underline underline-offset-2">구글 지도에서 보기 ↗</a>
          </p>
        )}
        {locating && <p role="status" className="text-slate-200">위치를 찾는 중이에요… {locating.done}/{locating.total}</p>}
        {!locating && lost.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" data-u="act_find" data-v="map" onClick={() => void find()} className={plainBtn}>📍 위치 모르는 {lost.length}곳 찾기</button>
            <span className="text-xs text-slate-300 break-keep">{lost.slice(0, 3).map(a => a.title).join(', ')}{lost.length > 3 ? ` 외 ${lost.length - 3}곳` : ''}</span>
          </div>
        )}
        {!locating && missed === 'down' && <p className="text-xs text-amber-200 break-keep">지금은 위치 찾기가 안 돼요. 잠시 뒤 다시 눌러 주세요.</p>}
        {!locating && missed !== 'down' && missed !== null && missed > 0 && <p className="text-xs text-amber-200 break-keep">{missed}곳은 찾지 못했어요. 활동을 수정해서 영어나 현지어 이름으로 바꾸면 찾기 쉬워요.</p>}
        {routes.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {routes.map((href, i) => <a key={href} data-u="dir_open" href={href} target="_blank" rel="noopener noreferrer" className={plainBtn}>구글 지도에서 하루 동선 보기{routes.length > 1 ? ` ${i + 1}` : ''} ↗</a>)}
          </div>
        )}
      </div>
    </div>
  );
}
