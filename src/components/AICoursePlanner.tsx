'use client';

import { useEffect, useRef, useState } from 'react';
import { TYPE_ICONS } from '@/components/trip/ActivityForm';
import { useSnack } from '@/components/trip/Snack';
import { CloseButton, Field, Group, inputCls, plainBtn } from '@/components/trip/ui';
import type { CourseItem, CourseOption } from '@/lib/ai/course-types';
import { getCountryByCode } from '@/lib/travel-data';
import { cityChoices } from '@/lib/trips/cities';
import { tripDayCount } from '@/lib/trips/dates';
import { feeDay, activityOf, readCourse, searchFor, type CourseAnswer } from '@/lib/trips/from-course';
import { money, sumIn, type Rates } from '@/lib/trips/money';
import type { NewActivity, Trip } from '@/lib/trips/types';
import { track, trackFailure } from '@/lib/usage/client';
import { countBand } from '@/lib/usage/values';

const WISHES = [
  { icon: '🍜', text: '현지 맛집 위주', id: 'food' },
  { icon: '📸', text: '사진 잘 나오는 곳', id: 'photo' },
  { icon: '🌃', text: '저녁엔 야경', id: 'night' },
  { icon: '🛍️', text: '쇼핑 시간 넉넉히', id: 'shopping' },
  { icon: '☕', text: '카페·휴식 포함', id: 'cafe' },
  { icon: '🏛️', text: '역사·문화 명소', id: 'history' },
  { icon: '💑', text: '커플 데이트 코스', id: 'couple' },
  { icon: '👶', text: '아이와 함께', id: 'kids' },
  { icon: '🚶', text: '많이 안 걷게', id: 'easy' },
  { icon: '🌧️', text: '비 오면 실내 위주', id: 'rain' },
];

/** Days that can be asked for in one go. An answer may hold fewer. */
const BATCH = 7;
/** Seconds. The server itself stops after 60. */
const GIVE_UP = 70;

/** Calls `tick` every second with the seconds that have passed. */
function everySecond(tick: (passed: number) => void): () => void {
  const startedAt = Date.now();
  const timer = setInterval(() => tick(Math.round((Date.now() - startedAt) / 1000)), 1000);
  return () => clearInterval(timer);
}

const PROBLEMS = {
  offline: '인터넷에 연결되지 않았어요. 연결을 확인하고 다시 눌러 주세요.',
  slow: 'AI가 1분 넘게 답하지 않아서 멈췄어요. 날짜를 줄이거나 잠시 뒤에 다시 눌러 주세요.',
  limit: '지금은 요청이 많아요. 1분쯤 뒤에 다시 눌러 주세요.',
  failed: '코스를 받지 못했어요. 잠시 뒤에 다시 눌러 주세요.',
  empty: '코스를 만들지 못했어요. 원하는 점을 조금 바꿔서 다시 눌러 주세요.',
};

export interface CourseStop { activity: NewActivity; query: string }

interface Range { from: number; to: number }
const rangeLabel = (r: Range) => (r.from === r.to ? `Day ${r.from}` : `Day ${r.from}~${r.to}`);

const keyOf = (option: string, day: number, i: number) => `${option}|${day}|${i}`;
const keysOf = (o: CourseOption) => o.days.flatMap(d => d.items.map((_, i) => keyOf(o.id, d.day, i)));

export default function AICoursePlanner({ trip, rates, onAdd, onOpen, onClose }: {
  trip: Trip;
  rates: Rates;
  /** Puts stops into the trip; returns how many were there already. */
  onAdd: (stops: CourseStop[]) => { added: number; repeats: number };
  /** Brings this box back after it was closed. */
  onOpen: () => void;
  onClose: () => void;
}) {
  const country = getCountryByCode(trip.countryCode);
  const totalDays = tripDayCount(trip);
  const [request, setRequest] = useState('');
  const [city, setCity] = useState(() => trip.cities?.[0] ?? cityChoices(trip.countryCode).find(c => trip.name.includes(c)) ?? '');
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(Math.min(totalDays, BATCH));
  const [pace, setPace] = useState<'relaxed' | 'normal' | 'packed'>('normal');
  const [travelers, setTravelers] = useState(2);
  /** Days of the answer on screen, and days that are being asked for. */
  const [asked, setAsked] = useState<Range>({ from: 1, to: 1 });
  const [asking, setAsking] = useState<Range>({ from: 1, to: 1 });
  const [seconds, setSeconds] = useState<number | null>(null);
  const [answer, setAnswer] = useState<CourseAnswer | null>(null);
  const [problem, setProblem] = useState('');
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [moved, setMoved] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState<{ added: number; repeats: number; next: Range | null } | null>(null);
  const running = useRef<AbortController | null>(null);
  const lastWish = useRef('');
  const box = useRef<HTMLElement>(null);
  const snack = useSnack();
  useEffect(() => () => running.current?.abort(), []);

  const loading = seconds !== null;
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);
  const first = Math.min(from, totalDays);
  const last = Math.min(Math.max(first, to), first + BATCH - 1, totalDays);

  const ask = async (dayFrom = first, dayTo = last) => {
    const stop = new AbortController();
    running.current?.abort();
    running.current = stop;
    let slow = false;
    const stopClock = everySecond(passed => {
      setSeconds(passed);
      if (passed > GIVE_UP) { slow = true; stop.abort(); }
    });
    setSeconds(0);
    setAsking({ from: dayFrom, to: dayTo });
    setProblem('');
    setSaved(null);
    // For someone who closed the box and went on with something else.
    const callBack = (text: string) => { if (box.current?.offsetParent === null) snack({ text, action: { label: '보기', run: onOpen } }); };
    const fail = (message: string) => { trackFailure('ai_result', 'error'); setProblem(message); callBack('AI 코스를 받지 못했어요'); };
    try {
      const wish = {
        countryCode: trip.countryCode, city: city || undefined, tripName: trip.name, request: request.trim(),
        dayFrom, dayTo, startDate: trip.startDate || undefined, travelers, pace,
        existing: trip.activities.filter(a => a.type !== 'transport' && a.type !== 'flight').map(a => a.title),
      };
      // The server repeats its answer to the same wishes. Asking for the same
      // again means that the answer was not liked.
      const again = JSON.stringify(wish) === lastWish.current;
      lastWish.current = '';
      const res = await fetch('/api/ai/course', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...wish, ...(again ? { fresh: true } : {}) }),
        signal: stop.signal,
      });
      const course = readCourse(await res.json().catch(() => null), dayFrom, dayTo);
      if (course.options.length === 0) {
        fail(course.message || (res.status === 429 ? PROBLEMS.limit : res.ok ? PROBLEMS.empty : PROBLEMS.failed));
        return;
      }
      lastWish.current = JSON.stringify(wish);
      track('ai_result', course.fromAI ? 'ok' : 'basic');
      setAnswer(course);
      setAsked({ from: dayFrom, to: dayTo });
      setActive(0);
      setMoved({});
      // The whole first course is picked, so one more tap is enough.
      setPicked(new Set(keysOf(course.options[0])));
      callBack('AI 코스가 준비됐어요');
    } catch {
      if (slow) fail(PROBLEMS.slow);
      else if (!stop.signal.aborted) fail(navigator.onLine ? PROBLEMS.failed : PROBLEMS.offline);
    } finally {
      stopClock();
      if (running.current === stop) { running.current = null; setSeconds(null); }
    }
  };

  const option = answer?.options[active];
  const chosen = (answer?.options ?? []).flatMap(o => o.days.flatMap(d => d.items.flatMap((item, i) => {
    const key = keyOf(o.id, d.day, i);
    return picked.has(key) ? [{ item, day: moved[key] ?? d.day }] : [];
  })));
  const cur = country?.currency ?? trip.currency;
  const { total } = sumIn(chosen.map(({ item }) => ({ cost: item.cost ?? 0, currency: item.currency ?? cur })), cur, rates);

  const pick = (keys: string[], on: boolean) => setPicked(now => {
    const next = new Set(now);
    for (const key of keys) if (on) next.add(key); else next.delete(key);
    return next;
  });

  const save = () => {
    if (!answer || chosen.length === 0) return;
    track('ai_save', countBand(chosen.length));
    const result = onAdd(chosen.map(({ item, day }) => ({ activity: activityOf(item, day, cur, answer.fromAI), query: searchFor(item) })));
    setSaved({ ...result, next: gapIn(answer.options.filter(o => keysOf(o).some(k => picked.has(k)))) ?? (asked.to < totalDays ? { from: asked.to + 1, to: Math.min(totalDays, asked.to + BATCH) } : null) });
    setAnswer(null);
    setPicked(new Set());
  };

  /** The first days that were asked for and that none of these courses has. */
  const gapIn = (options: CourseOption[]): Range | null => {
    const has = new Set(options.flatMap(o => o.days.map(d => d.day)));
    const left = days.filter(d => d >= asked.from && d <= asked.to && !has.has(d));
    if (left.length === 0) return null;
    let to = left[0];
    while (left.includes(to + 1)) to += 1;
    return { from: left[0], to };
  };
  const more = saved?.next;
  const gap = answer && option ? gapIn([option]) : null;
  const on = 'bg-fuchsia-700 border-fuchsia-400 text-white font-semibold';
  const off = 'border-slate-600 text-slate-300 hover:border-slate-400 hover:text-white';

  const stopRow = (o: CourseOption, day: number, item: CourseItem, i: number) => {
    const key = keyOf(o.id, day, i);
    const checked = picked.has(key);
    return (
      <li key={key} className={`flex items-start gap-2 rounded-lg border p-2.5 ${checked ? 'border-fuchsia-500/70 bg-fuchsia-950/40' : 'border-slate-700 bg-slate-800/60'}`}>
        <label className="flex flex-1 min-w-0 items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={checked} onChange={e => pick([key], e.target.checked)} className="mt-0.5 w-5 h-5 shrink-0 accent-fuchsia-500" />
          <span className="min-w-0 text-sm text-slate-100 break-keep [overflow-wrap:anywhere]">
            {item.time && <span className="mr-1.5 text-xs text-slate-300 tabular-nums">{item.time}</span>}
            <span aria-hidden>{TYPE_ICONS[item.type]}</span> <b>{item.title}</b>
            {item.titleLocal && item.titleLocal !== item.title && <span className="ml-1 text-xs text-slate-300">{item.titleLocal}</span>}
            <span className="block text-xs text-slate-300">
              {[item.area, item.durationMin && `약 ${item.durationMin}분`, item.cost && (item.costChecked ? `입장료 ${money(item.cost, item.currency ?? cur)} (${feeDay(item.costChecked)} 확인)` : `추정 ${money(item.cost, item.currency ?? cur)}`)].filter(Boolean).join(' · ')}
            </span>
            {item.tip && <span className="block mt-0.5 text-xs text-slate-300">💡 {item.tip}</span>}
          </span>
        </label>
        {checked && totalDays > 1 && (
          <select aria-label={`${item.title} 넣을 날`} value={moved[key] ?? day} onChange={e => { const d = Number(e.target.value); setMoved(m => ({ ...m, [key]: d })); }} className="shrink-0 min-h-8 rounded-lg border border-slate-600 bg-slate-800 px-1 text-xs text-slate-100">
            {days.map(d => <option key={d} value={d}>Day {d}</option>)}
          </select>
        )}
      </li>
    );
  };

  return (
    <section ref={box} aria-label="AI 코스 추천" className="rounded-2xl border border-fuchsia-600/50 bg-gradient-to-b from-fuchsia-950/40 to-slate-900 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-fuchsia-100">✨ AI 코스 추천</h3>
          <p className="mt-0.5 text-xs text-slate-300">원하는 여행을 말하면 코스 3개를 짜 드려요. 마음에 드는 곳만 골라 담을 수 있어요.</p>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      {saved && (
        <div role="status" className="rounded-xl border border-emerald-600/60 bg-emerald-950/40 p-3 space-y-2 text-sm text-slate-100">
          <p>
            {saved.added > 0 ? `${saved.added}곳을 일정에 담았어요.` : '새로 담은 곳이 없어요.'}
            {saved.repeats > 0 && ` 이미 있는 ${saved.repeats}곳은 뺐어요.`}
          </p>
          <div className="flex flex-wrap gap-2">
            {more && <button type="button" data-u="ai_ask" data-v={request.trim() ? 'text' : 'empty'} onClick={() => { setFrom(more.from); setTo(more.to); void ask(more.from, more.to); }} className={plainBtn}>{rangeLabel(more)}도 이어서 받기</button>}
            <button type="button" onClick={onClose} className={plainBtn}>담은 일정 보기</button>
          </div>
        </div>
      )}

      <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (!loading) void ask(); }}>
        <Field label="원하는 점 (비워 두어도 돼요)" hint="구글의 AI가 읽는 글이에요. 이름이나 연락처는 적지 마세요.">
          {props => <textarea {...props} value={request} maxLength={500} rows={3} onChange={e => setRequest(e.target.value)} placeholder={`예: ${country?.nameKR ?? '여기'}는 처음이라 대표 명소는 꼭 보고 싶고, 저녁엔 야경. 너무 많이 걷지 않게.`} className={inputCls} />}
        </Field>
        <div className="flex flex-wrap gap-1.5">
          {WISHES.map(w => {
            const has = request.includes(w.text);
            return (
              <button key={w.id} type="button" aria-pressed={has} data-u="ai_set" data-v={`wish:${w.id}`}
                onClick={() => setRequest(r => (has ? r.split(', ').filter(x => x !== w.text).join(', ').replace(w.text, '') : [r.trim(), w.text].filter(Boolean).join(', ')).slice(0, 500))}
                className={`min-h-8 px-3 py-1 text-xs rounded-full border transition-colors ${has ? on : off}`}>{w.icon} {w.text}</button>
            );
          })}
        </div>
        <div className="grid grid-cols-1 min-[22rem]:grid-cols-2 md:grid-cols-4 gap-3">
          <Field label="도시">
            {props => (
              <select {...props} data-u="ai_set" data-v="city:{value}" value={city} onChange={e => setCity(e.target.value)} className={inputCls}>
                <option value="">알아서 추천</option>
                {[...new Set([...(trip.cities ?? []), ...cityChoices(trip.countryCode)])].map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            )}
          </Field>
          <Field label="인원">
            {props => (
              <select {...props} data-u="ai_set" data-v="adults:{value}" value={travelers} onChange={e => setTravelers(Number(e.target.value))} className={inputCls}>
                {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}명</option>)}
              </select>
            )}
          </Field>
          <Group label={totalDays > BATCH ? `날짜 (한 번에 ${BATCH}일까지)` : '날짜'} className="min-[22rem]:col-span-2 md:col-span-1">
            <div className="flex items-center gap-1">
              <select aria-label="첫날" data-u="ai_set" data-v="day" value={first} onChange={e => { const d = Number(e.target.value); setFrom(d); setTo(Math.min(totalDays, d + (last - first))); }} className={`${inputCls} md:px-1.5!`}>
                {days.map(d => <option key={d} value={d}>{d}일</option>)}
              </select>
              <span aria-hidden className="text-slate-300">~</span>
              <select aria-label="마지막 날" data-u="ai_set" data-v="day" value={last} onChange={e => setTo(Number(e.target.value))} className={`${inputCls} md:px-1.5!`}>
                {days.filter(d => d >= first && d < first + BATCH).map(d => <option key={d} value={d}>{d}일</option>)}
              </select>
            </div>
          </Group>
          <Group label="하루 일정" className="min-[22rem]:col-span-2 md:col-span-1">
            <div className="grid grid-cols-3 gap-1">
              {([['relaxed', '여유'], ['normal', '보통'], ['packed', '빡빡']] as const).map(([v, label]) => (
                <button key={v} type="button" aria-pressed={pace === v} data-u="ai_set" data-v={`pace:${v}`} onClick={() => setPace(v)} className={`min-h-10 rounded-lg border text-xs ${pace === v ? on : off}`}>{label}</button>
              ))}
            </div>
          </Group>
        </div>
        <div className="flex gap-2">
          <button type="submit" data-u="ai_ask" data-v={request.trim() ? 'text' : 'empty'} disabled={loading} className="flex-1 min-h-11 rounded-xl bg-gradient-to-r from-fuchsia-700 to-indigo-600 text-sm font-bold text-white disabled:opacity-70">
            {loading ? `AI가 코스를 짜는 중이에요… ${seconds}초` : answer ? `${rangeLabel({ from: first, to: last })} 다시 추천받기` : `${rangeLabel({ from: first, to: last })} 코스 3개 추천받기`}
          </button>
          {loading && <button type="button" onClick={() => running.current?.abort()} className={plainBtn}>그만두기</button>}
        </div>
        {loading && <p role="status" className="text-xs text-slate-300">보통 10~30초 걸려요.{asking.to - asking.from > 3 ? ' 날이 많으면 1분까지 걸릴 수 있어요.' : ''} 이 창을 접어도 계속 만들어요.</p>}
        {problem && <p role="alert" className="rounded-xl border border-amber-700/70 bg-amber-950/40 p-3 text-sm text-amber-100 break-keep">{problem}</p>}
      </form>

      {answer && option && (
        <div className={`space-y-3 ${loading ? 'opacity-50' : ''}`}>
          {(answer.message || gap) && <p role="status" className="text-sm text-amber-100 break-keep">{answer.message || `${rangeLabel(gap!)}은 이번 답에 없어요. 마음에 드는 곳을 담은 뒤에 이어서 받을 수 있어요.`}</p>}
          <div role="group" aria-label="코스 고르기" className="grid gap-2 sm:grid-cols-3">
            {answer.options.map((o, i) => {
              const n = keysOf(o).filter(k => picked.has(k)).length;
              return (
                <button key={o.id} type="button" aria-pressed={i === active} onClick={() => setActive(i)} className={`rounded-xl border p-3 text-left ${i === active ? 'border-fuchsia-400 bg-fuchsia-900/40' : 'border-slate-600 bg-slate-800/60 hover:border-slate-400'}`}>
                  <span className="block text-xs font-bold text-fuchsia-200">코스 {String.fromCharCode(65 + i)}{n > 0 ? ` · ${n}곳 고름` : ''}</span>
                  <span className="block text-sm font-bold text-white">{o.title}</span>
                  <span className="block text-xs text-slate-300 line-clamp-2">{o.concept}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => { setPicked(new Set(keysOf(option))); setMoved({}); }} className={`${plainBtn} text-xs`}>이 코스만 통째로 고르기</button>
            {picked.size > 0 && <button type="button" onClick={() => setPicked(new Set())} className={`${plainBtn} text-xs`}>모두 빼기</button>}
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {option.days.map(d => {
              const keys = d.items.map((_, i) => keyOf(option.id, d.day, i));
              const all = keys.every(k => picked.has(k));
              return (
                <div key={d.day} className="rounded-xl border border-slate-700 bg-slate-900/60 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-bold text-white">Day {d.day}{d.area && <span className="font-normal text-slate-300"> · {d.area}</span>}{d.theme && <span className="block text-xs font-normal text-fuchsia-100">{d.theme}</span>}</h4>
                    <button type="button" onClick={() => pick(keys, !all)} className="shrink-0 py-1 text-xs text-slate-300 underline underline-offset-2 hover:text-white">{all ? '하루 빼기' : '하루 고르기'}</button>
                  </div>
                  <ol className="mt-2 space-y-2">{d.items.map((item, i) => stopRow(option, d.day, item, i))}</ol>
                </div>
              );
            })}
          </div>
          {/* data-bottom-bar: see globals.css */}
          <div data-bottom-bar className="sticky bottom-2 z-30 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-500/60 bg-slate-950 px-3 py-2.5 shadow-xl shadow-black/50">
            <p className="text-xs text-slate-200"><b className="text-white">{chosen.length}곳</b> 골랐어요{total > 0 && ` · 1인 약 ${money(total, cur)} (추정)`}</p>
            <button type="button" onClick={save} disabled={chosen.length === 0} className="min-h-10 rounded-lg bg-fuchsia-700 hover:bg-fuchsia-600 px-4 text-sm font-bold text-white disabled:opacity-50">일정에 {chosen.length}곳 담기</button>
          </div>
          <p className="text-xs text-slate-300 break-keep">AI 추천은 틀릴 수 있고 ‘추정’이라고 적힌 금액은 AI가 어림한 값이에요. 담은 뒤에 지도에서 위치를 확인하고, 못 찾은 곳은 표시해 드려요. 운영 시간과 휴무일은 가기 전에 확인해 주세요.</p>
        </div>
      )}
    </section>
  );
}
