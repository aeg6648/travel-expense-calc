'use client';

import { useState } from 'react';
import { TYPE_ICONS } from '@/components/trip/ActivityForm';
import { cardCls, plainBtn, primaryBtn } from '@/components/trip/ui';
import { dateLabel, dateOfDay } from '@/lib/trips/dates';
import { dayRouteUrls, hasPlace, hopUrl, placeUrl } from '@/lib/trips/maps';
import { money, sumIn, type Rates } from '@/lib/trips/money';
import { timeLabel } from '@/lib/trips/order';
import { guessHop, kmLabel, minutesLabel, shorterRoute } from '@/lib/trips/route';
import type { Activity, Trip } from '@/lib/trips/types';

export interface DayActions {
  add: (day: number) => void;
  edit: (a: Activity) => void;
  remove: (a: Activity) => void;
  step: (a: Activity, by: -1 | 1) => void;
  moveTo: (a: Activity, day: number) => void;
  /** Drops a dragged activity in front of another one, or at the end. */
  drop: (id: string, day: number, before: string | null) => void;
  reorder: (day: number, ids: string[]) => void;
}

const iconBtn = 'w-8 h-8 flex items-center justify-center rounded-lg text-xs text-slate-300 hover:text-white hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent';

/** How to get from one stop to the next. */
function Hop({ from, to, city }: { from: Activity; to: Activity; city?: string }) {
  if (!hasPlace(from) || !hasPlace(to) || to.type === 'transport' || to.type === 'flight') return null;
  const hop = guessHop(from, to);
  return (
    <p className="pl-9 py-1 text-xs text-slate-400">
      {hop && <>{hop.icon} {hop.name} 약 {minutesLabel(hop.minutes)} · {kmLabel(hop.km)} </>}
      <a data-u="dir_open" href={hopUrl(from, to, hop?.mode, city)} target="_blank" rel="noopener noreferrer" aria-label={`${from.title}에서 ${to.title}까지 길찾기`} className="inline-block py-1 text-slate-300 underline underline-offset-2 decoration-slate-600 hover:text-white">길찾기 ↗</a>
    </p>
  );
}

function Card({ a, n, trip, last, dayCount, dragging, onDrag, actions }: {
  a: Activity;
  n: number;
  trip: Trip;
  last: boolean;
  dayCount: number;
  dragging: string | null;
  onDrag: (id: string | null) => void;
  actions: DayActions;
}) {
  const [menu, setMenu] = useState(false);
  const [full, setFull] = useState(false);
  const [over, setOver] = useState(false);
  const city = trip.cities?.[0];
  const long = a.notes.length > 110 || a.notes.split('\n').length > 3;
  const days = Array.from({ length: Math.max(dayCount, a.day) }, (_, i) => i + 1);
  const daySelect = (cls: string) => (
    <select aria-label={`${a.title} 다른 날로 옮기기`} value={a.day} onChange={e => { setMenu(false); actions.moveTo(a, Number(e.target.value)); }} className={cls}>
      {days.map(d => <option key={d} value={d}>Day {d}</option>)}
    </select>
  );
  return (
    <div
      id={`act-${a.id}`}
      tabIndex={-1}
      onDragOver={e => { if (dragging && dragging !== a.id) { e.preventDefault(); setOver(true); } }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { if (!dragging) return; e.preventDefault(); e.stopPropagation(); setOver(false); actions.drop(dragging, a.day, a.id); }}
      className={`scroll-mt-32 rounded-xl border bg-slate-900/60 p-3 transition-colors focus:outline-none focus:border-indigo-400 ${over ? 'border-t-2 border-t-indigo-400 border-slate-700' : 'border-slate-700'} ${dragging === a.id ? 'opacity-40' : ''}`}
    >
      <div className="flex items-start gap-3">
        <span aria-hidden draggable onDragStart={e => { e.dataTransfer.setData('text/plain', a.title); e.dataTransfer.effectAllowed = 'move'; onDrag(a.id); }} onDragEnd={() => onDrag(null)} title="끌어서 옮기기"
          className="shrink-0 w-6 h-6 rounded-full bg-indigo-600 text-white text-[11px] font-bold flex items-center justify-center sm:cursor-grab">{n}</span>
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-300">
            {timeLabel(a) && <span className="font-semibold text-slate-100 tabular-nums">{timeLabel(a)}</span>}
            {a.cost > 0 && <span className="text-emerald-200">{money(a.cost, a.currency)}</span>}
            {a.rating !== undefined && <span title="활동을 저장할 때의 구글 평점이에요">★ {a.rating}</span>}
          </p>
          <h4 className="mt-0.5 text-sm font-semibold text-white break-keep [overflow-wrap:anywhere]"><span aria-hidden>{TYPE_ICONS[a.type]}</span> {a.title}</h4>
          {hasPlace(a) && (
            <p className="mt-1 text-xs">
              <a href={placeUrl(a, city)} target="_blank" rel="noopener noreferrer" className="text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-white break-keep [overflow-wrap:anywhere]">📍 {a.location && !a.title.includes(a.location) ? a.location : '지도에서 보기'} ↗</a>
              {a.unverified && <span className="ml-1.5 text-amber-200">위치를 확인해 주세요</span>}
            </p>
          )}
          {a.transportMode && <p className="mt-1 text-xs text-sky-200 break-keep [overflow-wrap:anywhere]">{a.transportMode}</p>}
          {a.menuItems && <p className="mt-1 text-xs text-amber-100 break-keep [overflow-wrap:anywhere]">🍽️ {a.menuItems.join(', ')}</p>}
          {a.notes && <p className={`mt-1 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-keep [overflow-wrap:anywhere] ${long && !full ? 'line-clamp-3' : ''}`}>{a.notes}</p>}
          {(long || a.link) && (
            <p className="flex flex-wrap gap-x-3">
              {long && <button type="button" aria-expanded={full} onClick={() => setFull(v => !v)} className="py-1.5 text-xs text-slate-300 underline underline-offset-2">{full ? '메모 접기' : '메모 더 보기'}</button>}
              {a.link && <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="py-1.5 text-xs text-indigo-300 underline underline-offset-2">관련 페이지 ↗</a>}
            </p>
          )}
        </div>
        <button type="button" aria-expanded={menu} aria-label={`${a.title} 메뉴`} onClick={() => setMenu(v => !v)} className="sm:hidden shrink-0 -mr-1.5 -mt-1.5 w-10 h-10 rounded-lg text-lg leading-none text-slate-300 hover:bg-slate-700">⋯</button>
        <div role="group" aria-label={`${a.title} 관리`} className="hidden sm:flex shrink-0 items-center gap-0.5">
          <button type="button" aria-label={`${a.title} 위로`} disabled={n === 1} onClick={() => actions.step(a, -1)} className={iconBtn}>▲</button>
          <button type="button" aria-label={`${a.title} 아래로`} disabled={last} onClick={() => actions.step(a, 1)} className={iconBtn}>▼</button>
          {days.length > 1 && daySelect('h-8 rounded-lg border border-slate-600 bg-slate-800 px-1 text-xs text-slate-200')}
          <button type="button" aria-label={`${a.title} 수정`} onClick={() => actions.edit(a)} className={iconBtn}>✏️</button>
          <button type="button" aria-label={`${a.title} 삭제`} onClick={() => actions.remove(a)} className={iconBtn}>🗑️</button>
        </div>
      </div>
      {menu && (
        <div role="group" aria-label={`${a.title} 관리`} className="sm:hidden mt-3 grid grid-cols-3 gap-2 text-sm">
          <button type="button" onClick={() => { setMenu(false); actions.edit(a); }} className={`${plainBtn} px-2`}>✏️ 수정</button>
          <button type="button" disabled={n === 1} onClick={() => actions.step(a, -1)} className={`${plainBtn} px-2`}>▲ 위로</button>
          <button type="button" disabled={last} onClick={() => actions.step(a, 1)} className={`${plainBtn} px-2`}>▼ 아래로</button>
          {days.length > 1 && <label className="col-span-2 flex items-center gap-2 text-xs text-slate-300">다른 날로 {daySelect('min-h-10 flex-1 rounded-xl border border-slate-600 bg-slate-800 px-2 text-base text-slate-100')}</label>}
          <button type="button" onClick={() => actions.remove(a)} className={`${plainBtn} px-2 text-red-300`}>🗑️ 삭제</button>
        </div>
      )}
    </div>
  );
}

function RouteIdeaBox({ list, onApply, onClose }: { list: Activity[]; onApply: (ids: string[]) => void; onClose: () => void }) {
  const idea = shorterRoute(list);
  return (
    <div role="status" className="mb-3 rounded-xl border border-indigo-500/50 bg-indigo-950/50 p-3 text-sm text-slate-100 space-y-3">
      {idea ? (
        <>
          <p className="break-keep">볼거리 순서를 바꾸면 이동 거리가 <b>{kmLabel(idea.beforeKm)}</b>에서 <b className="text-emerald-200">{kmLabel(idea.afterKm)}</b>로 줄어요. 첫 장소, 식사, 숙소, 이동은 그대로 두고 직선거리로 계산했어요.</p>
          <ol className="flex flex-wrap items-center gap-1.5 text-xs">
            {idea.ids.map((id, i) => (
              <li key={id} className="flex items-center gap-1.5">
                {i > 0 && <span aria-hidden className="text-slate-400">→</span>}
                <span className={`rounded-full border px-2 py-0.5 ${list[i].id === id ? 'border-slate-600 text-slate-300' : 'border-emerald-500 text-emerald-100'}`}>{list.find(a => a.id === id)?.title}</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onApply(idea.ids)} className={primaryBtn}>이 순서로 바꾸기</button>
            <button type="button" onClick={onClose} className={plainBtn}>그대로 두기</button>
          </div>
        </>
      ) : (
        <div className="flex items-center justify-between gap-3">
          <p>지금 순서가 이미 짧은 동선이에요.</p>
          <button type="button" onClick={onClose} className={plainBtn}>확인</button>
        </div>
      )}
    </div>
  );
}

/** One day of a trip: its activities in order and everything to change them. */
export default function DaySection({ trip, day, dayCount, list, today, rates, editing, form, dragging, onDrag, actions }: {
  trip: Trip;
  day: number;
  dayCount: number;
  list: Activity[];
  today: boolean;
  rates: Rates;
  /** Id of the activity whose place the form takes, or 'new'. */
  editing: string | null;
  form: React.ReactNode;
  dragging: string | null;
  onDrag: (id: string | null) => void;
  actions: DayActions;
}) {
  const [optimising, setOptimising] = useState(false);
  const date = dateLabel(dateOfDay(trip, day));
  const { total } = sumIn(list, trip.currency, rates);
  const located = list.filter(a => a.lat !== undefined).length;
  const [route] = dayRouteUrls(list, trip.cities?.[0]);
  return (
    <section
      id={`day-${day}`}
      tabIndex={-1}
      aria-labelledby={`day-${day}-title`}
      onDragOver={e => { if (dragging) e.preventDefault(); }}
      onDrop={e => { if (dragging) { e.preventDefault(); actions.drop(dragging, day, null); } }}
      className={`${cardCls} scroll-mt-32 outline-none p-3 sm:p-4 ${today ? 'border-emerald-500/70' : ''}`}
    >
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3 id={`day-${day}-title`} className="text-base font-bold text-indigo-200">
          Day {day}{date && <span className="ml-2 text-sm font-normal text-slate-200">{date}</span>}
          {today && <span className="ml-2 rounded-full bg-emerald-700 px-2 py-0.5 text-[11px] text-white">오늘</span>}
        </h3>
        {total > 0 && <span className="text-xs text-emerald-200">{money(total, trip.currency)}</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {route && <a data-u="dir_open" href={route} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center rounded-lg px-2 text-xs text-slate-300 underline underline-offset-2 decoration-slate-600 hover:text-white">지도 동선 ↗</a>}
          {located >= 3 && <button type="button" data-u="route_opt" aria-expanded={optimising} onClick={() => setOptimising(v => !v)} className="min-h-9 rounded-lg border border-slate-600 px-2.5 text-xs text-slate-200 hover:bg-slate-700">동선 줄이기</button>}
          <button type="button" data-u="act_form" onClick={() => actions.add(day)} className="min-h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white hover:bg-indigo-500" aria-label={`Day ${day}에 활동 추가`}>+ 활동</button>
        </div>
      </div>

      {optimising && <RouteIdeaBox list={list} onClose={() => setOptimising(false)} onApply={ids => { setOptimising(false); actions.reorder(day, ids); }} />}

      {list.length === 0 && editing === null && <p className="rounded-xl border border-dashed border-slate-600 px-3 py-5 text-center text-sm text-slate-300">아직 비어 있어요</p>}
      <ol>
        {list.map((a, i) => (
          <li key={a.id}>
            {editing === a.id
              ? form
              : <Card a={a} n={i + 1} trip={trip} last={i === list.length - 1} dayCount={dayCount} dragging={dragging} onDrag={onDrag} actions={actions} />}
            {i < list.length - 1 && (list[i + 1].type === 'transport' || !hasPlace(a) || !hasPlace(list[i + 1])
              ? <div className="h-2" />
              : <Hop from={a} to={list[i + 1]} city={trip.cities?.[0]} />)}
          </li>
        ))}
      </ol>
      {editing === 'new' && <div className={list.length > 0 ? 'mt-3' : ''}>{form}</div>}
    </section>
  );
}
