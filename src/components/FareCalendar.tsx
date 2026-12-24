'use client';

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import LiveNotice from '@/components/LiveNotice';
import { goLink, mrtFlightSearchUrl } from '@/lib/affiliate';
import { WEEKDAY_KR, addDays, dayLabel, daysBetween, koreaToday, timeLabel } from '@/lib/days';
import {
  airlineName, cardName, cheaperNear, fareAnswer, fareLevel, fareStats, longBreaks, manFare, monthGrid, monthLabel, packEnd, shortFare, unpackFares,
  type FareDay, type MonthStat,
} from '@/lib/fare-calendar';
import type { FareCalendarResponse } from '@/lib/live/types';
import { LAST_DAY } from '@/lib/live/params';
import { useInView, useLive } from '@/lib/live/use-live';
import { simulatorHref } from '@/lib/plan';
import { track, trackFailure } from '@/lib/usage/client';
import { departBand } from '@/lib/usage/values';

/** What the calendar knows, for pages that use the fares themselves. */
export interface FareNews {
  city: string;
  nights: number;
  at: string | null;
  fares: FareDay[];
  /** months the low-cost airlines have not opened yet, see fareStats() */
  closed: string[];
}

interface Props {
  city: { slug: string; nameKR: string; iata: string };
  nights: number;
  /** for the booking link; fares are always shown for one */
  adults?: number;
  /** Where it stands on the site (for click attribution). */
  placement: string;
  title?: string;
  /** The page takes the chosen day over. */
  value?: string;
  onPick?: (day: string) => void;
  /** with onPick: a tap only shows the day, this button takes it over */
  pickLabel?: string;
  onFares?: (news: FareNews) => void;
  /** Shown until there are fares, and for routes without any. */
  children?: ReactNode;
}

// Cheapest fifth of the days … dearest fifth. The price is in every cell, so the
// colour is never the only sign.
const COLOURS = [
  'bg-emerald-500/30 text-emerald-100',
  'bg-emerald-500/10 text-emerald-200',
  'bg-slate-700/50 text-slate-100',
  'bg-amber-500/15 text-amber-200',
  'bg-rose-500/20 text-rose-200',
];

const CARD = 'space-y-4 break-keep rounded-2xl border border-slate-700/60 bg-slate-800 p-4 sm:p-5';
/** About as tall as the finished calendar, so that nothing below it moves when the fares arrive. */
const TALL = 'min-h-[990px] sm:min-h-[910px]';

const retryAfter = (d: FareCalendarResponse) => (d.state === 'busy' || d.state === 'down' ? d.retryAfter ?? 30 : null);
const wonText = (n: number) => `${n.toLocaleString('ko-KR')}원`;

export default function FareCalendar({ city, nights, adults = 1, placement, title = '언제 가면 제일 쌀까요?', value, onPick, pickLabel, onFares, children }: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const inView = useInView(box);
  const [today] = useState(() => koreaToday());

  const route = `${city.slug}:${nights}`;
  const url = `/api/fare-calendar?city=${city.slug}&nights=${nights}`;
  const near = useLive<FareCalendarResponse>(url, { enabled: inView, settle: 700, retryAfter });
  // After a change of the trip length the old fares stay, marked as such, until
  // the new ones are there. The page would jump otherwise.
  const first = near.data?.city.slug === city.slug && !near.failed ? near.data : null;
  const outdated = first !== null && !near.current;

  // The half year after that is only asked for when somebody wants to see it, or
  // when the trip leaves then.
  const [laterFor, setLaterFor] = useState<string | null>(null);
  const beyond = Boolean(value && first?.fares && value > packEnd(first.fares) && value <= addDays(today, LAST_DAY));
  const wantsLater = laterFor === route || beyond;
  const later = useLive<FareCalendarResponse>(`${url}&part=2`, { enabled: inView && wantsLater, retryAfter });
  const second = wantsLater && later.data?.city.slug === city.slug && later.data.nights === first?.nights ? later.data : null;
  const laterState = later.failed ? 'down' : second?.state ?? null;
  const { days, stats, breaks, marks } = useMemo(() => {
    const a = unpackFares(first?.fares);
    const b = unpackFares(second?.fares).filter(d => !a.length || d.date > a[a.length - 1].date);
    const all = [...a, ...b];
    const holidays = { ...first?.marks, ...second?.marks };
    return { days: all, stats: fareStats(all), marks: holidays, breaks: longBreaks(holidays) };
  }, [first, second]);
  const byDate = useMemo(() => new Map(days.map(d => [d.date, d])), [days]);

  const state = first?.state;
  useEffect(() => {
    if (state) track('fares', state === 'ok' ? 'ok' : state === 'none' ? 'none' : 'error');
  }, [state, url]);
  const failed = near.failed;
  useEffect(() => {
    if (failed) trackFailure('fares', 'error');
  }, [failed]);

  const at = first?.at ?? null;
  const length = first?.nights ?? nights;
  useEffect(() => {
    if (!onFares || !(first || failed)) return;
    onFares({ city: city.slug, nights: length, at, fares: days, closed: stats?.months.filter(m => m.closed).map(m => m.month) ?? [] });
  }, [onFares, first, failed, stats, days, city.slug, length, at]);

  // The day whose details are shown, and the month on the page. Both follow the
  // data until the visitor touches them.
  const [tapped, setTapped] = useState<string | null>(null);
  const [turnedTo, setTurnedTo] = useState<string | null>(null);
  const chosen = (onPick && !pickLabel ? value : tapped ?? value) ?? null;
  const shown = (chosen && byDate.get(chosen)) || stats?.cheapest || null;
  const month = turnedTo && stats?.months.some(m => m.month === turnedTo) ? turnedTo : shown?.date.slice(0, 7) ?? '';

  if (!stats || !shown) {
    const why = near.failed ? 'down' : first && first.state !== 'ok' ? first.state : null;
    return (
      <div ref={setBox} className={`${CARD} ${why ? '' : TALL}`}>
        <h3 className="text-sm font-semibold text-slate-100">📅 {title}</h3>
        {why ? (
          <LiveNotice
            state={why} what="날짜별 요금을" retryIn={near.retryIn} loading={near.loading} onRetry={near.refresh}
            none={`${city.nameKR} 노선은 날짜별 요금이 나오지 않아요.${children ? ' 대신 달마다 보통 얼마인지 아래에 적었어요.' : ' 출발일을 직접 고르면 추정 요금으로 계산해요.'}`}
          />
        ) : (
          <p className="text-xs text-slate-400">날짜별 최저가를 불러오는 중이에요.</p>
        )}
        {children}
        {!why && <div aria-hidden className="h-80 animate-pulse rounded-xl bg-slate-700/30" />}
      </div>
    );
  }

  const answer = fareAnswer(stats, today);
  const choose = (date: string) => {
    if (onPick && !pickLabel) onPick(date);
    else setTapped(date);
    setTurnedTo(date.slice(0, 7));
  };

  const missing = chosen !== null && chosen !== shown.date;
  return (
    <div ref={setBox} aria-busy={outdated} className={CARD}>
      {outdated && (
        <p role="status" className="rounded-xl border border-indigo-700/50 bg-indigo-950/50 px-3 py-2 text-xs text-indigo-100">
          {nights}박 {nights + 1}일 요금으로 바꾸는 중이에요. 아래는 {length}박 {length + 1}일 요금이에요.
        </p>
      )}
      <div className="space-y-1.5">
        <h3 className="text-xs font-semibold text-indigo-300">📅 {title}</h3>
        <p className="text-base font-bold leading-snug text-white sm:text-lg">{answer.head}</p>
        <ul className="space-y-0.5 text-xs leading-relaxed text-slate-300">
          {answer.facts.map(f => <li key={f}>{f}</li>)}
        </ul>
      </div>

      <Months months={stats.months} month={month} today={today} cheapest={stats.cheapMonth?.month ?? null} onTurn={setTurnedTo}>
        {laterState !== 'ok' && (
          <button
            type="button" data-u="fare_more" onClick={() => (laterState ? later.refresh() : setLaterFor(route))}
            disabled={later.loading || laterState === 'none'}
            className="w-[76px] shrink-0 self-stretch rounded-xl border border-dashed border-slate-600 px-1.5 text-[11px] leading-snug text-slate-300 hover:border-indigo-400 disabled:text-slate-400 disabled:hover:border-slate-600"
          >
            {later.loading ? '불러오는 중' : laterState === 'none' ? '더 뒤는 판매 전' : later.retryIn !== null ? `${later.retryIn}초쯤 뒤 다시 찾기` : laterState ? '다시 시도' : '그 뒤 6개월 보기'}
          </button>
        )}
      </Months>

      <Month
        month={month} today={today} byDate={byDate} steps={stats.steps} stat={stats.months.find(m => m.month === month)}
        months={stats.months.map(m => m.month)} marks={marks} breaks={breaks}
        chosen={chosen} onChoose={choose} onTurn={setTurnedTo}
      />

      <Details
        day={shown} days={days} median={stats.median} nights={length} today={today}
        closed={stats.months.some(m => m.closed && m.month === shown.date.slice(0, 7))}
        lead={!missing ? (chosen === null ? '가장 싼 날짜' : null)
          : `${dayLabel(chosen, today)} ${later.loading ? '요금을 찾는 중이에요.' : '출발은 조회된 요금이 없어요.'} 아래는 가장 싼 날짜예요.`}
        onChoose={choose}
      >
        {onPick && (pickLabel || shown.date !== value) && (
          <button
            type="button" data-u="fare_plan" onClick={() => onPick(shown.date)} disabled={shown.date === value}
            className="flex-1 whitespace-nowrap rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500 disabled:bg-slate-700 disabled:text-slate-300"
          >
            {pickLabel ?? '이 날짜로 정하기'}
          </button>
        )}
        {(!onPick || pickLabel) && (
          <Link
            href={simulatorHref(city.slug, nights, adults, undefined, shown.date)} data-u="fare_plan"
            className={`flex-1 whitespace-nowrap rounded-xl px-4 py-2.5 text-center text-xs font-semibold ${pickLabel ? 'border border-slate-600 text-slate-100 hover:border-indigo-400' : 'bg-indigo-600 text-white hover:bg-indigo-500'}`}
          >
            이 날짜로 예산 짜기
          </Link>
        )}
        <a
          href={goLink(mrtFlightSearchUrl({ dest: city.iata, depart: shown.date, ret: addDays(shown.date, length), adults }), `${placement}-flight`)}
          target="_blank" rel="sponsored noopener"
          className="flex-1 whitespace-nowrap rounded-xl border border-slate-600 px-4 py-2.5 text-center text-xs font-semibold text-slate-100 hover:border-indigo-400"
        >
          항공권 보러 가기
        </a>
      </Details>

      <p className="text-[11px] leading-relaxed text-slate-400">
        인천 출발 {length}박 {length + 1}일 1인 왕복, 직항과 경유 모두{days.some(d => d.card) ? ', 카드 할인가 포함' : ''}.
        {' '}마이리얼트립 요금 달력을 {timeLabel(first?.at ?? 0)}에 조회했어요{first?.stale ? '(지금은 새로 불러오지 못했어요)' : ''}.
        {' '}예상 최저가라 예약할 때 달라질 수 있어요.
      </p>
    </div>
  );
}

function Months({ months, month, today, cheapest, onTurn, children }: {
  months: MonthStat[]; month: string; today: string; cheapest: string | null; onTurn: (month: string) => void; children: ReactNode;
}) {
  const top = Math.max(...months.map(m => m.median));
  // Keeps the month on the page in sight when it was turned with the arrows.
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && strip.current) strip.current.scrollLeft = el.offsetLeft - (strip.current.clientWidth - el.offsetWidth) / 2;
  }, [month, months.length]);
  return (
    <div>
      <p className="mb-1.5 text-[11px] text-slate-400">달마다 보통 얼마인지 (만원)</p>
      <div ref={strip} className="relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {months.map((m, i) => {
          const on = m.month === month;
          const cheap = m.month === cheapest;
          return (
            <button
              key={m.month} type="button" aria-pressed={on} data-u="fare_month" onClick={() => onTurn(m.month)}
              aria-label={`${monthLabel(m.month, today)}, 보통 ${manFare(m.median)}, 최저 ${manFare(m.low.price)}${cheap ? ', 가장 싼 달' : ''}${m.closed ? ', 저비용항공 판매 전' : ''}`}
              className={`w-[62px] shrink-0 rounded-xl border px-1 py-2 text-center ${on ? 'border-indigo-400 bg-indigo-600/20' : 'border-slate-700 bg-slate-900/40 hover:border-slate-500'}`}
            >
              <span className="block text-[11px] text-slate-300">{(i === 0 || m.month.endsWith('-01')) && <span className="text-slate-400">{m.month.slice(2, 4)}년 </span>}{Number(m.month.slice(5))}월</span>
              <span aria-hidden className="mt-1 flex h-6 items-end justify-center">
                <span className={`w-6 rounded-sm ${m.closed ? 'bg-slate-600' : cheap ? 'bg-emerald-400' : 'bg-indigo-400/70'}`} style={{ height: `${Math.max(12, (m.median / top) * 100)}%` }} />
              </span>
              <span className={`mt-1 block text-xs font-bold tabular-nums ${m.closed ? 'text-slate-400' : cheap ? 'text-emerald-300' : 'text-slate-100'}`}>{shortFare(m.median)}</span>
              <span className="block text-[10px] text-slate-400">{m.closed ? '판매 전' : cheap ? '싼 달' : `최저 ${shortFare(m.low.price)}`}</span>
            </button>
          );
        })}
        {children}
      </div>
    </div>
  );
}

function Month({ month, months, today, byDate, steps, stat, marks, breaks, chosen, onChoose, onTurn }: {
  month: string; months: string[]; today: string; byDate: Map<string, FareDay>; steps: number[]; stat: MonthStat | undefined;
  marks: Record<string, string>; breaks: ReturnType<typeof longBreaks>;
  chosen: string | null; onChoose: (date: string) => void; onTurn: (month: string) => void;
}) {
  const id = useId();
  const table = useRef<HTMLTableElement>(null);
  const moving = useRef(false);
  const [focus, setFocus] = useState<string | null>(null);
  useEffect(() => {
    if (!moving.current || !focus) return;
    moving.current = false;
    table.current?.querySelector<HTMLElement>(`[data-day="${focus}"]`)?.focus();
  }, [focus, month]);

  const inMonth = [...byDate.keys()].filter(d => d.startsWith(month));
  // One day of the grid is in the tab order; the arrow keys reach the others.
  const tabStop = [focus, chosen, stat?.low.date].find(d => d && inMonth.includes(d)) ?? inMonth[0];
  const i = months.indexOf(month);

  const onKey = (e: KeyboardEvent) => {
    const from = (e.target as HTMLElement).dataset.day;
    if (!from) return;
    const all = [...byDate.keys()].sort();
    const find = (step: number) => {
      const want = addDays(from, step);
      return step > 0 ? all.find(d => d >= want) : all.filter(d => d <= want).pop();
    };
    const inTurn = (n: number) => all.find(d => d.startsWith(months[i + n] ?? '-'));
    const go: Record<string, () => string | undefined> = {
      ArrowLeft: () => find(-1), ArrowRight: () => find(1), ArrowUp: () => find(-7), ArrowDown: () => find(7),
      Home: () => inMonth[0], End: () => inMonth[inMonth.length - 1], PageUp: () => inTurn(-1), PageDown: () => inTurn(1),
    };
    if (!go[e.key]) return;
    e.preventDefault();
    const to = go[e.key]();
    if (!to) return;
    moving.current = true;
    setFocus(to);
    if (!to.startsWith(month)) onTurn(to.slice(0, 7));
  };

  const breakOf = (d: string) => breaks.find(b => d >= b.start && d <= b.end);
  const notes = [
    ...breaks.filter(b => b.start.slice(0, 7) <= month && b.end.slice(0, 7) >= month)
      .map(b => `${b.name} 연휴 ${Number(b.start.slice(5, 7))}월 ${Number(b.start.slice(8))}일~${b.end.slice(5, 7) === b.start.slice(5, 7) ? '' : `${Number(b.end.slice(5, 7))}월 `}${Number(b.end.slice(8))}일`),
    ...Object.keys(marks).filter(d => d.startsWith(month) && !breakOf(d)).map(d => `${marks[d]} ${Number(d.slice(8))}일`),
  ];
  const arrow = 'flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600 text-slate-200 hover:border-indigo-400 disabled:opacity-40 disabled:hover:border-slate-600';

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <button type="button" data-u="fare_month" aria-label="이전 달" disabled={i <= 0} onClick={() => onTurn(months[i - 1])} className={arrow}>‹</button>
        <p id={id} aria-live="polite" className="text-sm font-bold text-slate-100">{month.slice(0, 4)}년 {Number(month.slice(5))}월</p>
        <button type="button" data-u="fare_month" aria-label="다음 달" disabled={i < 0 || i >= months.length - 1} onClick={() => onTurn(months[i + 1])} className={arrow}>›</button>
      </div>
      {stat?.closed && (
        <p className="rounded-lg bg-slate-900/50 px-3 py-2 text-[11px] leading-relaxed text-slate-300">저비용항공은 아직 이 달 표를 팔지 않아요. 지금 보이는 요금은 대형항공 위주라 비싸 보일 수 있어요.</p>
      )}
      <table ref={table} aria-labelledby={id} onKeyDown={onKey} className="w-full table-fixed border-separate border-spacing-0.5">
        <thead>
          <tr>
            {WEEKDAY_KR.map((w, n) => (
              <th key={w} scope="col" abbr={`${w}요일`} className={`pb-1 text-[11px] font-medium ${n === 0 ? 'text-rose-300' : n === 6 ? 'text-sky-300' : 'text-slate-400'}`}>{w}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(month).map((week, n) => (
            <tr key={n}>
              {week.map((date, w) => {
                if (!date) return <td key={w} />;
                const day = byDate.get(date);
                const num = Number(date.slice(8));
                const red = w === 0 || date in marks;
                const rest = breakOf(date);
                const number = (
                  <span className={`block text-[11px] leading-none ${red ? 'text-rose-200' : w === 6 ? 'text-sky-200' : 'text-slate-300'}`}>
                    {num}
                  </span>
                );
                const bar = <span aria-hidden className={`absolute inset-x-1 top-0 h-0.5 rounded-full ${rest ? 'bg-rose-400' : ''}`} />;
                if (!day) {
                  return (
                    <td key={date} className="p-0">
                      <span className="relative flex h-12 flex-col items-center justify-center gap-1 rounded-lg opacity-70">
                        {bar}{number}
                        <span aria-hidden className="text-xs text-slate-400">·</span>
                        <span className="sr-only">{date < today ? '지난 날짜' : '요금 없음'}</span>
                      </span>
                    </td>
                  );
                }
                const low = stat?.low.date === date;
                const on = chosen === date;
                return (
                  <td key={date} className="p-0">
                    <button
                      type="button" data-day={date} data-u="fare_day" data-v={departBand(date, Date.parse(today))}
                      tabIndex={date === tabStop ? 0 : -1} aria-pressed={on} onClick={() => { setFocus(date); onChoose(date); }}
                      aria-label={`${dayLabel(date)} 출발 ${wonText(day.price)}${low ? ', 이 달 최저가' : ''}${rest ? `, ${rest.name} 연휴` : marks[date] ? `, ${marks[date]}` : ''}`}
                      className={`relative flex h-12 w-full flex-col items-center justify-center gap-1 rounded-lg ${COLOURS[fareLevel(day.price, steps)]} ${on ? 'ring-2 ring-white' : low ? 'ring-1 ring-emerald-400' : 'hover:ring-1 hover:ring-indigo-300'}`}
                    >
                      {bar}{number}
                      <span className="block text-xs font-semibold leading-none tabular-nums">{shortFare(day.price)}</span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5">
          싼 날
          <span aria-hidden className="flex gap-0.5">{COLOURS.map(c => <span key={c} className={`h-2.5 w-4 rounded-sm ${c}`} />)}</span>
          비싼 날 · 단위 만원
        </span>
        {stat && <span>이 달 최저 <strong className="text-emerald-300">{Number(stat.low.date.slice(8))}일 {manFare(stat.low.price)}</strong></span>}
      </div>
      {notes.length > 0 && <p className="text-[11px] text-rose-200">{notes.join(' · ')}</p>}
    </div>
  );
}

function Details({ day, days, median, nights, today, closed, lead, onChoose, children }: {
  day: FareDay; days: FareDay[]; median: number; nights: number; today: string; closed: boolean;
  /** why this day is shown when it is not the one the visitor chose */
  lead: string | null;
  onChoose: (date: string) => void; children: ReactNode;
}) {
  const diff = day.price - median;
  const better = cheaperNear(days, day.date);
  const back = addDays(day.date, nights);
  return (
    <div className="space-y-3 rounded-xl border border-slate-700 bg-slate-900/50 p-3.5">
      <div aria-live="polite" className="space-y-1">
        {lead && <p className="text-[11px] font-semibold text-emerald-300">{lead}</p>}
        <p className="text-sm text-slate-200"><strong className="text-white">{dayLabel(day.date, today)}</strong> 출발, {dayLabel(back, day.date)} 귀국</p>
        <p className="text-xl font-black tabular-nums text-white">{wonText(day.price)} <span className="text-xs font-medium text-slate-400">1인 왕복 예상 최저가</span></p>
        <p className="text-xs leading-relaxed text-slate-300">
          {day.airline && `${airlineName(day.airline)}${day.card ? ` · ${cardName(day.card)} 결제 시` : ''} · `}
          {closed ? '저비용항공이 표를 열면 더 내려갈 수 있어요.'
            : Math.abs(diff) < median * 0.03 ? '보통 수준이에요.'
              : `보통보다 ${manFare(Math.abs(diff))} ${diff < 0 ? '싸요.' : '비싸요.'}`}
        </p>
      </div>
      {better && (
        <button type="button" data-u="fare_day" data-v="near" onClick={() => onChoose(better.date)} className="text-left text-xs text-emerald-300 underline underline-offset-2 hover:text-emerald-200">
          {dayLabel(better.date)}로 {Math.abs(daysBetween(day.date, better.date))}일 {better.date < day.date ? '당기면' : '미루면'} 1인 {manFare(day.price - better.price)} 더 싸요
        </button>
      )}
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}
