'use client';

import { useEffect, useState } from 'react';
import AICoursePlanner, { type CourseStop } from '@/components/AICoursePlanner';
import ActivityForm from '@/components/trip/ActivityForm';
import Countdown, { useToday } from '@/components/trip/Countdown';
import DaySection, { type DayActions } from '@/components/trip/DaySection';
import ExportMenu from '@/components/trip/ExportMenu';
import PackingList from '@/components/trip/PackingList';
import ShareSheet from '@/components/trip/ShareSheet';
import { useSnack } from '@/components/trip/Snack';
import SpotPicker, { SPOT_COUNTRIES } from '@/components/trip/SpotPicker';
import ThemeEditor from '@/components/trip/ThemeEditor';
import TripDates from '@/components/trip/TripDates';
import TripForm, { type Overflow, type TripFields } from '@/components/trip/TripForm';
import TripMap from '@/components/trip/TripMap';
import { cardCls, chipCls, dangerBtn, Panel, plainBtn, primaryBtn } from '@/components/trip/ui';
import type { GoogleUser } from '@/context/AuthContext';
import { getCountryByCode } from '@/lib/travel-data';
import { newId } from '@/lib/trips/clean';
import { lengthLabel, phaseOf, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { locateAll, useLocating } from '@/lib/trips/locate';
import { convert, money, sumIn, type Rates } from '@/lib/trips/money';
import { activitiesOn, addActivities, beyond, changeDay, placeActivity, removeActivity, reorderDay, replaceActivity, restoreActivity, stepActivity, withoutRepeats } from '@/lib/trips/order';
import { isShareBehind, SHARE_PROBLEMS, stopShare } from '@/lib/trips/share';
import { TYPE_NAMES } from '@/lib/trips/sheet';
import { editTrip } from '@/lib/trips/store';
import { tripBackground } from '@/lib/trips/theme';
import { ACTIVITY_TYPES, type Activity, type NewActivity, type Trip } from '@/lib/trips/types';
import { track } from '@/lib/usage/client';
import { countBand } from '@/lib/usage/values';

type Tool = 'ai' | 'map' | 'spots' | 'pack' | 'share' | 'export' | 'edit' | 'theme' | 'delete';

const SHADOW = { textShadow: '0 1px 4px rgba(0,0,0,0.8)' };

const glide = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Money planned so far against the budget. */
function Costs({ trip, rates, onSetBudget }: { trip: Trip; rates: Rates; onSetBudget: () => void }) {
  const { total, missing } = sumIn(trip.activities, trip.currency, rates);
  const cur = trip.currency;
  const other = cur === 'KRW' ? undefined : convert(total, cur, 'KRW', rates);
  const left = trip.budget - total;
  const over = trip.budget > 0 && left < 0;
  const byType = ACTIVITY_TYPES
    .map(type => ({ type, sum: sumIn(trip.activities.filter(a => a.type === type), cur, rates).total }))
    .filter(x => x.sum > 0);
  if (total === 0 && trip.budget === 0) return null;
  return (
    <section aria-label="비용" className={`${cardCls} p-4`}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="text-sm text-slate-200">적어 둔 비용 <b className="text-lg text-white">{money(total, cur)}</b>{other ? <span className="text-xs text-slate-300"> 약 {money(other, 'KRW')}</span> : null}</p>
        {trip.budget > 0
          ? <p className={`text-sm ${over ? 'text-red-300' : 'text-emerald-200'}`}>예산 {money(trip.budget, cur)}에서 {over ? `${money(-left, cur)} 넘었어요` : `${money(left, cur)} 남았어요`}</p>
          : <button type="button" onClick={onSetBudget} className="py-1 text-xs text-indigo-300 underline underline-offset-2">예산 정하기</button>}
      </div>
      {trip.budget > 0 && (
        <div className="mt-2 h-2 rounded-full bg-slate-700" aria-hidden>
          <div className={`h-full rounded-full ${over ? 'bg-red-400' : 'bg-indigo-400'}`} style={{ width: `${Math.min((total / trip.budget) * 100, 100)}%` }} />
        </div>
      )}
      {byType.length > 1 && <p className="mt-2 text-xs text-slate-300">{byType.map(x => `${TYPE_NAMES[x.type]} ${money(x.sum, cur)}`).join(' · ')}</p>}
      {missing.length > 0 && <p className="mt-2 text-xs text-amber-200">{missing.join(', ')} 금액은 환율을 몰라서 합계에 넣지 못했어요.</p>}
      {new Set(trip.activities.filter(a => a.cost > 0).map(a => a.currency)).size > 1 && <p className="mt-2 text-xs text-slate-400">다른 통화는 오늘 환율로 바꿔 더했어요.</p>}
    </section>
  );
}

export default function TripDetail({ trip, owner, user, rates, startWithAI, onBack, onDelete }: {
  trip: Trip;
  owner: string;
  user: GoogleUser | null;
  rates: Rates;
  startWithAI: boolean;
  onBack: () => void;
  onDelete: (trip: Trip) => void;
}) {
  const [tool, setTool] = useState<Tool | null>(startWithAI ? 'ai' : null);
  // Stays on the page once opened, so closing it does not lose the courses.
  const [aiOpened, setAiOpened] = useState(startWithAI);
  const [form, setForm] = useState<{ day: number; id?: string } | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [stopping, setStopping] = useState<'busy' | string | null>(null);
  const [goal, setGoal] = useState<{ id: string } | null>(null);
  const snack = useSnack();
  const today = useToday();
  const locating = useLocating(trip.id);

  const country = getCountryByCode(trip.countryCode);
  const dayCount = tripDayCount(trip);
  const phase = phaseOf(trip, today);
  const outside = beyond(trip.activities, dayCount);
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);

  // A form or box that closes makes the page shorter, which would leave the
  // visitor far below the trip. What was just changed comes back into view.
  useEffect(() => {
    const el = goal && document.getElementById(goal.id);
    if (!el) return;
    const { top, bottom } = el.getBoundingClientRect();
    if (top < 110 || bottom > window.innerHeight - 90) el.scrollIntoView({ block: goal.id === 'trip-tools' || bottom - top > window.innerHeight / 2 ? 'start' : 'center' });
    el.focus({ preventScroll: true });
  }, [goal]);

  // On a phone the buttons can be near the lower edge. The box that one of
  // them opens would then stay out of sight.
  useEffect(() => {
    const el = tool && document.getElementById('trip-tools');
    if (el && el.getBoundingClientRect().bottom > window.innerHeight * 0.55) el.scrollIntoView({ behavior: glide(), block: 'start' });
  }, [tool]);

  const change = (fn: (t: Trip) => Trip) => editTrip(owner, trip.id, fn);
  const changeActivities = (fn: (list: Activity[]) => Activity[]) => change(t => ({ ...t, activities: fn(t.activities) }));
  /** Says what happened and offers to take it back. */
  const say = (text: string, kind: string, undo: () => void) =>
    snack({ text, action: { label: '되돌리기', run: () => { undo(); track('trip_undo', kind); } } });

  const open = (next: Tool | null) => {
    setTool(tool === next ? null : next);
    if (next === 'ai') setAiOpened(true);
  };
  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: glide(), block: 'start' });
  const closeTool = () => { setTool(null); setGoal({ id: 'trip-tools' }); };
  const editInfo = () => { setTool('edit'); setGoal({ id: 'trip-tools' }); };

  const actions: DayActions = {
    add: day => setForm({ day }),
    edit: a => setForm({ day: a.day, id: a.id }),
    remove: a => {
      track('act_delete');
      // The button that was pressed is gone, so its neighbour gets the focus.
      const list = activitiesOn(trip.activities, a.day);
      const at = list.findIndex(x => x.id === a.id);
      const next = list[at + 1] ?? list[at - 1];
      changeActivities(all => removeActivity(all, a.id));
      setGoal({ id: next ? `act-${next.id}` : `day-${a.day}` });
      say(`지웠어요: ${a.title}`, 'act', () => { changeActivities(all => restoreActivity(all, { ...a, order: at })); setGoal({ id: `act-${a.id}` }); });
    },
    step: (a, by) => { track('act_move'); changeActivities(list => stepActivity(list, a.id, by)); },
    moveTo: (a, day) => {
      track('act_move');
      changeActivities(list => changeDay(list, a.id, day));
      snack({ text: `Day ${day}로 옮겼어요: ${a.title}`, action: { label: '보러 가기', run: () => goTo(`act-${a.id}`) } });
    },
    drop: (id, day, before) => { setDragging(null); track('act_move'); changeActivities(list => placeActivity(list, id, day, before)); },
    reorder: (day, ids) => {
      // Older trips have no stored positions, so the shown ones are kept.
      const old = new Map(activitiesOn(trip.activities, day).map((a, order) => [a.id, { ...a, order }]));
      changeActivities(list => reorderDay(list, day, ids));
      say(`Day ${day} 순서를 바꿨어요. 시간은 새 순서에 맞췄어요.`, 'route', () => changeActivities(list => list.map(a => {
        const was = old.get(a.id);
        return was ? { ...a, order: was.order, time: was.time, part: was.part } : a;
      })));
    },
  };

  const saveActivity = (a: NewActivity | Activity, more: boolean) => {
    const old = 'id' in a;
    const id = old ? a.id : newId();
    track(old ? 'act_edit' : 'act_save', a.type);
    changeActivities(list => (old ? replaceActivity(list, a) : addActivities(list, [{ ...a, id }])));
    snack({ text: old ? `고쳤어요: ${a.title}` : `Day ${a.day}에 추가했어요: ${a.title}` });
    setForm(more ? { day: a.day } : null);
    if (!more) setGoal({ id: `act-${id}` });
  };

  const cancelForm = () => {
    if (form) setGoal({ id: form.id ? `act-${form.id}` : `day-${form.day}` });
    setForm(null);
  };

  const addSpot = (a: NewActivity) => {
    const id = newId();
    track('explore_save', countBand(1));
    changeActivities(list => addActivities(list, [{ ...a, id }]));
    say(`Day ${a.day}에 담았어요: ${a.title}`, 'explore', () => changeActivities(list => removeActivity(list, id)));
    void locateAll(owner, trip.id, [id]);
  };

  const addCourse = (stops: CourseStop[]) => {
    const { fresh, repeats } = withoutRepeats(trip.activities, stops.map(s => s.activity));
    const queries = new Map<string, string>();
    const added = fresh.map(activity => {
      const id = newId();
      const { query } = stops.find(s => s.activity === activity)!;
      if (activity.unverified) queries.set(id, query);
      return { ...activity, id };
    });
    if (added.length > 0) {
      changeActivities(list => addActivities(list, added));
      say(`${added.length}곳을 담았어요`, 'ai', () => changeActivities(list => added.reduce((left, a) => removeActivity(left, a.id), list)));
      void locateAll(owner, trip.id, [...queries.keys()], queries);
    }
    return { added: added.length, repeats: repeats.length };
  };

  const saveInfo = (fields: TripFields, overflow: Overflow | null) => {
    const { name, countryCode, cities, startDate, endDate, nights, budget, currency, notes } = trip;
    const before: TripFields = { name, countryCode, cities, startDate, endDate, nights, budget, currency, notes };
    const newLast = tripDayCount(fields);
    const affected = overflow ? beyond(trip.activities, newLast) : [];
    const ids = new Set(affected.map(a => a.id));
    track('trip_edit');
    change(t => ({
      ...t,
      ...fields,
      activities: overflow === 'move' ? affected.reduce((list, a) => changeDay(list, a.id, newLast), t.activities)
        : overflow === 'delete' ? affected.reduce((list, a) => removeActivity(list, a.id), t.activities)
        : t.activities,
    }));
    closeTool();
    say('여행 정보를 바꿨어요', 'trip', () => change(t => ({
      ...t,
      ...before,
      activities: affected.length > 0 ? [...t.activities.filter(a => !ids.has(a.id)), ...affected] : t.activities,
    })));
  };

  const deleteWithPage = async () => {
    if (!trip.share) return;
    setStopping('busy');
    const answer = await stopShare(trip.share, { sub: user?.sub });
    if ('problem' in answer) { setStopping(SHARE_PROBLEMS[answer.problem]); return; }
    track('trip_unshare');
    onDelete({ ...trip, share: undefined });
  };

  const behind = isShareBehind(trip);
  const packed = trip.packingList?.length ? `${trip.packingList.filter(i => i.checked).length}/${trip.packingList.length}` : '';
  const tools: { id: Tool; icon: string; label: string; u?: string; v?: string; note?: string }[] = [
    { id: 'ai', icon: '✨', label: 'AI 코스', u: 'ai_open', v: 'button' },
    { id: 'map', icon: '🗺️', label: '지도', u: 'map_open' },
    ...(SPOT_COUNTRIES.includes(trip.countryCode) ? [{ id: 'spots' as const, icon: '📍', label: '명소 담기', u: 'explore_open' }] : []),
    { id: 'pack', icon: '🧳', label: packed ? `짐 ${packed}` : '짐 목록', u: 'pack_open' },
    { id: 'share', icon: '📤', label: trip.share ? '공유 중' : '공유', note: behind ? '바뀐 내용이 있어요' : undefined },
    { id: 'export', icon: '📦', label: '내보내기' },
    { id: 'edit', icon: '✏️', label: '정보 수정' },
    { id: 'theme', icon: '🎨', label: '배경', u: 'theme_open' },
  ];
  const activityForm = form && (
    <ActivityForm key={form.id ?? 'new'} trip={trip} day={form.day} editing={form.id ? trip.activities.find(a => a.id === form.id) : undefined} rates={rates} onSave={saveActivity} onCancel={cancelForm} />
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onBack} className="min-h-10 pr-3 text-sm text-slate-200 hover:text-white">← 여행 목록</button>
        <button type="button" onClick={() => (trip.share ? open('delete') : onDelete(trip))} className="min-h-10 px-2 text-sm text-red-300 hover:text-red-200">여행 삭제</button>
      </div>

      <header className="overflow-hidden rounded-2xl border border-slate-700/60 p-4 sm:p-5 shadow-xl shadow-black/30" style={tripBackground(trip)}>
        <Countdown trip={trip} className="mb-2" />
        <div className="flex items-start gap-3">
          <span className="text-3xl leading-tight drop-shadow" aria-hidden>{country?.flag ?? '🌍'}</span>
          <div className="min-w-0">
            <h2 className="text-xl sm:text-2xl font-bold text-white break-keep [overflow-wrap:anywhere]" style={SHADOW}>{trip.name}</h2>
            <p className="mt-0.5 flex flex-wrap gap-x-2.5 text-sm text-white" style={SHADOW}>
              {[[country?.nameKR, trip.cities?.join('·')].filter(Boolean).join(' '), rangeLabel(trip) || '날짜 미정', lengthLabel(dayCount)].filter(Boolean).map(x => <span key={x} className="break-keep">{x}</span>)}
            </p>
          </div>
        </div>
        {trip.notes && (
          <details className="group mt-3 rounded-xl bg-black/50 px-3 py-2 text-sm text-white">
            <summary className="cursor-pointer list-none text-xs font-semibold">📝 메모 <span className="font-normal group-open:hidden">{trip.notes.split('\n')[0].slice(0, 40)}{trip.notes.length > 40 || trip.notes.includes('\n') ? '…' : ''}</span></summary>
            <p className="mt-2 whitespace-pre-wrap break-keep [overflow-wrap:anywhere] leading-relaxed">{trip.notes}</p>
          </details>
        )}
      </header>

      <div id="trip-tools" tabIndex={-1} className="scroll-mt-24 outline-none grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {tools.map(t => (
          <button key={t.id} type="button" aria-expanded={tool === t.id} data-u={tool === t.id ? undefined : t.u} data-v={t.v} onClick={() => open(t.id)}
            className={`relative flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 min-h-14 sm:min-h-10 px-1 sm:px-3.5 rounded-xl border text-xs sm:text-sm transition-colors ${tool === t.id ? 'border-indigo-400 bg-indigo-600 text-white font-semibold' : t.id === 'ai' ? 'border-fuchsia-500/70 bg-fuchsia-950/50 text-white hover:bg-fuchsia-900/60' : 'border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700'}`}>
            <span aria-hidden className="text-base leading-none">{t.icon}</span>{t.label}
            {t.note && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border-2 border-slate-900"><span className="sr-only">{t.note}</span></span>}
          </button>
        ))}
      </div>

      {aiOpened && <div id="trip-ai" tabIndex={-1} className="scroll-mt-24 outline-none" hidden={tool !== 'ai'}><AICoursePlanner trip={trip} rates={rates} onAdd={addCourse} onOpen={() => { setTool('ai'); setGoal({ id: 'trip-ai' }); }} onClose={closeTool} /></div>}
      {tool === 'map' && <TripMap trip={trip} owner={owner} />}
      {tool === 'spots' && <SpotPicker trip={trip} onAdd={addSpot} onClose={closeTool} />}
      {tool === 'share' && <ShareSheet trip={trip} user={user} onShare={share => change(t => ({ ...t, share }))} onClose={closeTool} />}
      {tool === 'export' && <ExportMenu trip={trip} rates={rates} onEditDates={editInfo} onClose={closeTool} />}
      {tool === 'edit' && <TripForm trip={trip} rates={rates} onSave={saveInfo} onCancel={closeTool} />}
      {tool === 'theme' && <ThemeEditor trip={trip} onChange={theme => change(t => ({ ...t, theme }))} onClose={closeTool} />}
      {tool === 'pack' && (
        <PackingList trip={trip} onClose={closeTool} onChange={(fn, said) => {
          const before = trip.packingList;
          change(t => ({ ...t, packingList: fn(t.packingList ?? []) }));
          if (said) say(said, 'pack', () => change(t => ({ ...t, packingList: before })));
        }} />
      )}
      {tool === 'delete' && trip.share && (
        <Panel title="공유 중인 여행이에요" onClose={() => { setTool(null); setStopping(null); }} className="border-red-800/70 bg-red-950/30" note="여행만 지우면 보낸 링크는 계속 열려요. 그리고 나중에 이 기기에서 공유를 멈출 수 없어요.">
          {stopping && stopping !== 'busy' && <p role="alert" className="text-sm text-amber-200">{stopping}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={stopping === 'busy'} onClick={() => void deleteWithPage()} className={primaryBtn}>{stopping === 'busy' ? '지우는 중…' : '공유 페이지도 함께 지우기'}</button>
            <button type="button" disabled={stopping === 'busy'} onClick={() => onDelete(trip)} className={dangerBtn}>여행만 지우기</button>
            <button type="button" onClick={() => { setTool(null); setStopping(null); }} className={plainBtn}>취소</button>
          </div>
        </Panel>
      )}

      {locating && tool !== 'map' && <p role="status" className="text-xs text-slate-300">장소의 위치를 지도에서 확인하고 있어요… {locating.done}/{locating.total}</p>}

      <TripDates trip={trip} />

      <Costs trip={trip} rates={rates} onSetBudget={editInfo} />

      {trip.activities.length === 0 && !form && tool !== 'ai' && (
        <section className={`${cardCls} p-5 text-center space-y-3`}>
          <p className="text-sm text-slate-100 break-keep">하루하루 무엇을 할지 채워 볼까요?</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" data-u="act_form" onClick={() => setForm({ day: 1 })} className={primaryBtn}>+ 첫 활동 추가</button>
            <button type="button" data-u="ai_open" data-v="empty" onClick={() => open('ai')} className={plainBtn}>✨ AI로 코스 받기</button>
          </div>
        </section>
      )}

      {dayCount > 3 && (
        <nav aria-label="날짜로 이동" className="sticky top-14 z-20 -mx-4 px-4 pt-4 pb-2 flex gap-1.5 overflow-x-auto scrollbar-none bg-slate-900 border-b border-slate-700/60">
          {days.map(d => (
            <button key={d} type="button" onClick={() => goTo(`day-${d}`)} className={`${chipCls(phase?.kind === 'during' && phase.day === d)} shrink-0`}>
              {d}일{phase?.kind === 'during' && phase.day === d ? ' 오늘' : ''}
            </button>
          ))}
        </nav>
      )}

      {days.map(d => (
        <DaySection key={d} trip={trip} day={d} dayCount={dayCount} list={activitiesOn(trip.activities, d)} today={phase?.kind === 'during' && phase.day === d} rates={rates}
          editing={form && form.day === d ? form.id ?? 'new' : null} form={activityForm} dragging={dragging} onDrag={setDragging} actions={actions} />
      ))}

      {outside.length > 0 && (
        <section className={`${cardCls} border-amber-700/70 p-4 space-y-3`}>
          <h3 className="text-sm font-bold text-amber-100">여행 날짜 밖의 활동 {outside.length}개</h3>
          <p className="text-xs text-slate-300">{outside.slice(0, 5).map(a => `Day ${a.day} ${a.title}`).join(', ')}{outside.length > 5 ? ' …' : ''}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => changeActivities(list => outside.reduce((all, a) => changeDay(all, a.id, dayCount), list))} className={plainBtn}>마지막 날(Day {dayCount})로 옮기기</button>
            <button type="button" onClick={editInfo} className={plainBtn}>여행 날짜 늘리기</button>
          </div>
        </section>
      )}

      {trip.activities.length > 1 && <p className="text-xs text-slate-400">이동 시간은 두 곳 사이 직선거리로 어림한 값이에요. 정확한 길은 ‘길찾기’에서 확인해 주세요.</p>}

    </div>
  );
}
