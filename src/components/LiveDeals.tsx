'use client';

import { useEffect, useMemo, useState } from 'react';
import FareCalendar from '@/components/FareCalendar';
import LiveNotice from '@/components/LiveNotice';
import { goLink } from '@/lib/affiliate';
import { dayLabel, timeLabel } from '@/lib/days';
import { manFare } from '@/lib/fare-calendar';
import type { LiveBlock, LiveDealsResponse, LiveFlight, LiveState, LiveStay } from '@/lib/live/types';
import { useInView, useLive } from '@/lib/live/use-live';
import type { Pick as LivePick } from '@/lib/plan-editor';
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
  /** Called with every new answer */
  onData?: (d: LiveDealsResponse) => void;
  /** The simulator takes prices over itself; elsewhere there is a link to it. */
  onUse?: (pick: LivePick) => void;
  /** Total of the simulator with these prices */
  totalWith?: (pick: LivePick) => number;
  /** false where the page has the fare calendar anyway */
  calendar?: boolean;
}

const fmt = (n: number) => `${Math.round(n).toLocaleString('ko-KR')}원`;
const man = (n: number) => (n >= 10000 ? `${(Math.round(n / 1000) / 10).toLocaleString('ko-KR')}만` : `${n.toLocaleString('ko-KR')}`);
const hm = (m: number) => `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`;

const blocksOf = (d: LiveDealsResponse) => Object.values(d.blocks);
/** Seconds until the missing parts may be there, or null when nothing is missing. */
const retryAfter = (d: LiveDealsResponse) => {
  const missing = blocksOf(d).filter(b => b.state === 'busy' || b.state === 'down');
  return missing.length ? Math.max(...missing.map(b => b.retryAfter ?? 30)) : null;
};
function resultOf(d: LiveDealsResponse): string {
  if (d.flights.length || d.stays.length) return 'ok';
  return retryAfter(d) === null ? 'none' : 'error';
}
/** The hotel to calculate with: the cheapest that guests rate well. */
const goodStay = (stays: LiveStay[]) => stays.find(s => s.rating === null || s.rating >= 4.2) ?? stays[0];

export default function LiveDeals({
  city, nights, adults = 1, budget, depart, style = 'standard', placement = 'live', onData, onUse, totalWith, calendar = true,
}: Props) {
  const [box, setBox] = useState<HTMLElement | null>(null);
  const inView = useInView(box);

  // A day chosen in the calendar below counts until the page asks for something else.
  const trip = [city, nights, depart].join('|');
  const [chosen, setChosen] = useState<{ trip: string; date: string } | null>(null);
  const [open, setOpen] = useState(false);
  const day = chosen?.trip === trip ? chosen.date : depart;

  const url = useMemo(() => {
    const q = new URLSearchParams({ city, nights: String(nights), adults: String(adults), style });
    if (budget) q.set('budget', String(budget));
    if (day) q.set('depart', day);
    return `/api/live-deals?${q}`;
  }, [city, nights, adults, budget, day, style]);
  const { data, current, loading, failed, retryIn, refresh } = useLive<LiveDealsResponse>(url, { enabled: inView, settle: 900, retryAfter });

  useEffect(() => {
    if (data) track('deals', resultOf(data));
  }, [data]);
  useEffect(() => {
    if (failed) trackFailure('deals', 'error');
  }, [failed]);
  useEffect(() => {
    if (data && current) onData?.(data);
  }, [data, current, onData]);

  if (!data) {
    return (
      <div ref={setBox} className="space-y-5 break-keep rounded-2xl border border-indigo-700/40 bg-indigo-950/20 p-4 sm:p-5">
        {failed ? (
          <LiveNotice state="down" what="실시간 가격을" none="" retryIn={null} loading={loading} onRetry={refresh} />
        ) : (
          <>
            <div role="status" className="flex h-[121px] items-start gap-2 text-sm text-indigo-200 sm:h-[60px]">
              <span aria-hidden className="mt-1 inline-block h-3 w-3 shrink-0 animate-pulse rounded-full bg-indigo-400" />
              실시간 항공권·숙소 최저가를 찾는 중이에요 (최대 10초)
            </div>
            <Outline use={Boolean(onUse)} calendar={calendar} />
          </>
        )}
      </div>
    );
  }

  const w = data.weather;
  const { flights, stays, tours } = data.blocks;
  const cheapest = data.flights[0];
  const stay = goodStay(data.stays);
  const both: LivePick | null = cheapest || stay ? { flight: cheapest, stay, from: data } : null;
  const why = (b: LiveBlock) => b.state as Exclude<LiveState, 'ok'>;
  // Prices of a trip that is no longer the one on screen must not get into its budget.
  const use = current ? onUse : undefined;

  return (
    <section ref={setBox} aria-busy={loading} className="space-y-5 break-keep rounded-2xl border border-indigo-700/40 bg-gradient-to-b from-indigo-950/40 to-slate-900/40 p-4 sm:p-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-100">
            {data.city.nameKR} {data.nights}박 {data.nights + 1}일 · {data.adults}명 최저가
          </h3>
          <p className="text-xs text-slate-300">
            인천 출발 {dayLabel(data.depart)} → 귀국 {dayLabel(data.ret)}
          </p>
          {data.moved ? <p className="text-xs text-amber-200">지난 날짜나 내일 출발은 조회할 수 없어 가장 빠른 날로 찾았어요.</p>
            : !day && <p className="text-xs text-slate-400">출발일이 없어 3주 뒤로 찾았어요.</p>}
        </div>
        {w && (
          <div className="rounded-xl border border-slate-700/60 bg-slate-800/70 px-3 py-2 text-xs text-slate-200">
            <p>{w.month}월 평년 날씨 · {w.text}</p>
            <p className="text-[11px] text-slate-400">출처: <a href={w.sourceUrl} target="_blank" rel="noopener" className="underline underline-offset-2">{w.source}</a></p>
          </div>
        )}
      </div>

      {(!current || loading) && (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-indigo-700/50 bg-indigo-950/50 px-3 py-2 text-xs text-indigo-100">
          <span aria-hidden className="inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-indigo-400" />
          {current ? '다시 불러오는 중이에요.' : '조건이 바뀌어 새로 찾는 중이에요. 아래는 바꾸기 전 가격이에요.'}
        </p>
      )}
      {failed && <LiveNotice state="down" what="바뀐 조건의 가격을" none="" retryIn={null} loading={loading} onRetry={refresh} />}

      {/* What it adds up to */}
      {onUse ? use && both && <UseBar pick={both} total={totalWith?.(both)} onUse={use} /> : <Fit data={data} own={/^(plan|budget)/.test(placement)} />}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Flights */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100">✈️ 왕복 항공권 최저가</h4>
            <a href={goLink(data.links.flights, `${placement}-flight-more`)} target="_blank" rel="sponsored noopener" className="whitespace-nowrap py-1 text-[11px] text-indigo-300 hover:text-indigo-200">전체 보기 →</a>
          </div>
          {data.flights.length === 0 ? (
            <LiveNotice state={why(flights)} what="항공권을" none="이 날짜에는 조회된 항공편이 없어요. 다른 날짜로 찾아보세요." retryIn={retryIn} loading={loading} onRetry={refresh} />
          ) : (
            <ul className="space-y-2">
              {data.flights.slice(0, 5).map((f, i) => (
                <Flight key={`${f.airlineCode}${f.out.depart}${f.back?.depart}${f.total}`} f={f} data={data} placement={placement} tag={i === 0 ? '최저가' : null} onUse={use} />
              ))}
              {data.fullService && !data.flights.slice(0, 5).some(f => f.url === data.fullService?.url && f.total === data.fullService.total) && (
                <Flight f={data.fullService} data={data} placement={placement} tag="대형항공 최저가" onUse={use} />
              )}
            </ul>
          )}
          {data.flights.length > 0 && <Checked block={flights} loading={loading} onRetry={refresh} />}
          {calendar && !onUse && (
            <div className="mt-3 space-y-3">
              {data.cheapestDay && !open && (
                <p className="text-xs text-slate-300">
                  앞으로 여섯 달 중에는 <strong className="text-emerald-300">{dayLabel(data.cheapestDay.date)} 출발 {manFare(data.cheapestDay.price)}</strong>이 가장 싸요(예상가).
                </p>
              )}
              <button
                type="button" data-u="fare_open" aria-expanded={open} onClick={() => setOpen(o => !o)}
                className="w-full rounded-xl border border-slate-600 px-3 py-2.5 text-xs font-semibold text-slate-100 hover:border-indigo-400"
              >
                📅 {open ? '날짜별 최저가 접기' : '날짜별 최저가 보기'}
              </button>
            </div>
          )}
        </div>

        {/* Stays */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100">🏨 평점 4.0 이상 숙소 <span className="text-[11px] font-normal text-slate-400">({data.nights}박 · {data.rooms}실)</span></h4>
            <a href={goLink(data.links.stays, `${placement}-stay-more`)} target="_blank" rel="sponsored noopener" className="whitespace-nowrap py-1 text-[11px] text-indigo-300 hover:text-indigo-200">전체 보기 →</a>
          </div>
          {data.stays.length === 0 ? (
            <LiveNotice state={why(stays)} what="숙소를" none="이 날짜에 예약할 수 있는 숙소를 찾지 못했어요. 다른 날짜로 찾아보세요." retryIn={retryIn} loading={loading} onRetry={refresh} />
          ) : (
            <ul className="space-y-2">
              {data.stays.slice(0, 5).map(s => <Stay key={s.gid} s={s} data={data} placement={placement} onUse={use} />)}
            </ul>
          )}
          {data.stays.length > 0 && <Checked block={stays} loading={loading} onRetry={refresh} />}
        </div>
      </div>

      {open && !onUse && (
        <FareCalendar
          city={data.city} nights={data.nights} adults={data.adults} placement={placement} value={data.depart}
          onPick={date => { setChosen({ trip, date }); setOpen(false); box?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}
          pickLabel="이 날짜로 다시 찾기"
        />
      )}

      {/* Tours */}
      {data.tours.length > 0 ? (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-100">🎟️ {data.city.nameKR} 인기 투어·입장권</h4>
            <div className="flex gap-3">
              <a href={goLink(data.links.tours, `${placement}-tour-more`)} target="_blank" rel="sponsored noopener" className="py-1 text-[11px] text-indigo-300 hover:text-indigo-200">마이리얼트립 →</a>
              <a href={goLink(data.links.klook, `${placement}-klook`)} target="_blank" rel="sponsored noopener" className="py-1 text-[11px] text-orange-300 hover:text-orange-200">클룩에서 비교 →</a>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {data.tours.slice(0, 4).map(t => (
              <a
                key={t.url} href={goLink(t.url, `${placement}-tour`)} target="_blank" rel="sponsored noopener"
                className="overflow-hidden rounded-xl border border-slate-700/60 bg-slate-800/70 transition-colors hover:border-indigo-500/60"
              >
                <Photo src={t.image} className="h-20 w-full" />
                <span className="block p-2">
                  <span className="line-clamp-2 text-[11px] leading-snug text-slate-100 wrap-anywhere">{t.title}</span>
                  <span className="mt-1 block text-[11px]">
                    {t.price !== null && <strong className="text-white">{t.price.toLocaleString('ko-KR')}원~</strong>}
                    {t.rating !== null && <span className="ml-1 text-amber-300">★{t.rating}</span>}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </div>
      ) : (tours.state === 'busy' || tours.state === 'down') && (
        <LiveNotice state={tours.state} what="투어를" none="" retryIn={retryIn} loading={loading} onRetry={refresh} />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="max-w-xl text-[11px] leading-relaxed text-slate-400">
          마이리얼트립에서 조회한 가격이라 예약할 때 달라질 수 있어요(항공은 세금·유류할증료 포함 총액, 숙소는 세금 포함 1실 1박).
          {!onUse && ' 현지비용(식비·교통·투어·쇼핑)은 각 나라의 여행자 지출 조사로 계산한 추정치예요.'} 일부 링크는 제휴 링크로, 예약하면 트립비가 수수료를 받을 수 있어요.
        </p>
        {!onUse && data.simHref && (
          <a href={data.simHref} data-u="deals_sim" data-v={data.city.slug} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-indigo-900/40 hover:bg-indigo-500">
            이 가격으로 예산 시뮬레이션 →
          </a>
        )}
      </div>
    </section>
  );
}

/**
 * The finished block in grey, as tall as the real one on every screen: when the
 * prices arrive, nothing below them moves.
 */
function Outline({ use, calendar }: { use: boolean; calendar: boolean }) {
  const grey = 'animate-pulse rounded-xl bg-slate-800/60';
  return (
    <div aria-hidden className="space-y-5">
      <div className={`h-[90px] sm:h-[66px] ${grey}`} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[0, 1].map(column => (
          <div key={column} className="space-y-2">
            <div className={`h-6 w-40 ${grey}`} />
            {[0, 1, 2, 3, 4].map(i => <div key={i} className={`${use ? 'h-28' : 'h-[77px]'} ${grey}`} />)}
            <div className="h-4" />
            {calendar && !use && column === 0 && <div className={`h-12 ${grey}`} />}
          </div>
        ))}
      </div>
      <div className="space-y-2">
        <div className={`h-6 w-40 ${grey}`} />
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {[0, 1, 2, 3].map(i => <div key={i} className={`h-[155px] ${grey}`} />)}
        </div>
      </div>
      <div className={use ? 'h-[58px] md:h-10' : 'h-[124px] md:h-[106px] lg:h-[58px]'} />
    </div>
  );
}

/** When the prices were fetched, and whether they are older than they should be. */
function Checked({ block, loading, onRetry }: { block: LiveBlock; loading: boolean; onRetry: () => void }) {
  if (!block.at) return null;
  if (!block.stale) return <p className="mt-2 text-[11px] text-slate-400">{timeLabel(block.at)} 조회</p>;
  return (
    <p className="mt-2 text-[11px] text-amber-200">
      지금은 새로 불러오지 못해 {timeLabel(block.at)}에 조회한 가격이에요.{' '}
      <button type="button" data-u="live_retry" onClick={onRetry} disabled={loading} className="py-1 underline underline-offset-2">다시 시도</button>
    </p>
  );
}

function Fit({ data, own }: { data: LiveDealsResponse; own: boolean }) {
  const { fit, local } = data;
  if (fit.total === null) return null;
  const rest = fit.remaining;
  // Only some pages know the visitor's own budget. On the others the number to
  // compare with is our estimate for this city.
  const verdict = rest === null ? null : own
    ? rest >= 0 ? `예산 안에 들어와요. ${fmt(rest)} 남아요.` : `예산보다 ${fmt(-rest)} 많아요. 날짜를 옮기거나 숙소 등급을 낮춰 보세요.`
    : `트립비 예상 경비보다 ${fmt(Math.abs(rest))} ${rest >= 0 ? '적어요.' : '많아요. 날짜를 옮겨 보세요.'}`;
  return (
    <div className={`rounded-xl border p-3 text-sm ${rest === null ? 'border-slate-700 bg-slate-800/50' : rest >= 0 ? 'border-emerald-700/60 bg-emerald-900/20' : 'border-rose-700/60 bg-rose-900/20'}`}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-200">
        <span>✈️ 항공 {man(fit.flight ?? 0)}</span><span className="text-slate-400">+</span>
        <span>🏨 숙소 {man(fit.stay ?? 0)}</span><span className="text-slate-400">+</span>
        <span>🍜 현지비용(추정) {man(local.total)}</span><span className="text-slate-400">=</span>
        <strong className="text-white">{fmt(fit.total)}</strong>
      </div>
      {verdict && <p className={`mt-1 text-xs ${rest !== null && rest >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{verdict}</p>}
    </div>
  );
}

function UseBar({ pick, total, onUse }: { pick: LivePick; total: number | undefined; onUse: (pick: LivePick) => void }) {
  const names = [pick.flight && '항공권', pick.stay && '숙소'].filter(Boolean).join('·');
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-slate-700 bg-slate-800/60 p-3">
      <p className="text-xs leading-relaxed text-slate-200">
        {pick.flight && <>항공 {man(pick.flight.total)}원</>}{pick.flight && pick.stay && ' · '}{pick.stay && <>숙소 1박 {man(pick.stay.nightlyWithTax)}원</>}
        {total !== undefined && <>으로 계산하면 총 <strong className="text-white">{fmt(total)}</strong></>}
      </p>
      <button type="button" data-u="plan_use" data-v="both" onClick={() => onUse(pick)} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500">
        {names} 최저가로 계산하기
      </button>
    </div>
  );
}

const CARD = 'rounded-xl border border-slate-700/60 bg-slate-800/70 transition-colors hover:border-indigo-500/60';
const USE = 'w-full rounded-b-xl border-t border-slate-700/60 py-2 text-[11px] font-semibold text-indigo-300 hover:bg-indigo-600/20 hover:text-indigo-200';

function Flight({ f, data, placement, tag, onUse }: { f: LiveFlight; data: LiveDealsResponse; placement: string; tag: string | null; onUse?: (pick: LivePick) => void }) {
  return (
    <li className={CARD}>
      <a href={goLink(f.url || data.links.flights, `${placement}-flight`)} target="_blank" rel="sponsored noopener" className="flex items-center gap-3 p-3">
        <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-700 text-[11px] font-bold text-slate-100">{f.airlineCode}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-100">
            {f.airline} <span className="font-normal text-slate-400">· {f.isDirect ? '직항' : `경유 ${f.stops}회`}</span>
          </span>
          <span className="block text-[11px] text-slate-400">가는편 {f.out.depart}→{f.out.arrive} ({hm(f.out.minutes)})</span>
          {f.back && <span className="block text-[11px] text-slate-400">오는편 {f.back.depart}→{f.back.arrive} ({hm(f.back.minutes)})</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-bold text-white">{man(f.total)}원</span>
          {data.adults > 1 && <span className="block text-[11px] text-slate-400">1인 {man(f.perPerson)}원</span>}
          {tag && <span className="block text-[11px] font-semibold text-emerald-300">{tag}</span>}
        </span>
      </a>
      {onUse && <button type="button" data-u="plan_use" data-v="flight" onClick={() => onUse({ flight: f, from: data })} aria-label={`${f.airline} ${f.out.depart} 출발 ${fmt(f.perPerson)}으로 계산`} className={USE}>이 항공권으로 계산</button>}
    </li>
  );
}

function Stay({ s, data, placement, onUse }: { s: LiveStay; data: LiveDealsResponse; placement: string; onUse?: (pick: LivePick) => void }) {
  return (
    <li className={CARD}>
      <a href={goLink(s.url, `${placement}-stay`)} target="_blank" rel="sponsored noopener" className="flex items-center gap-3 p-2.5">
        <Photo src={s.image} className="h-14 w-14 shrink-0 rounded-lg" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-xs font-semibold text-slate-100">{s.name}</span>
          <span className="block truncate text-[11px] text-slate-400">{s.description}</span>
          <span className="block text-[11px] text-amber-300">
            {s.rating !== null && <>★ {s.rating}</>}
            {s.reviews !== null && <span className="text-slate-400"> ({s.reviews.toLocaleString('ko-KR')})</span>}
            {s.tags.includes('무료취소') && <span className="ml-1.5 text-sky-300">무료취소</span>}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-bold text-white">{man(s.nightlyWithTax)}원<span className="text-[11px] font-normal text-slate-400">/박</span></span>
          <span className="block text-[11px] text-slate-400">총 {man(s.nightlyWithTax * data.nights * data.rooms)}원</span>
        </span>
      </a>
      {onUse && <button type="button" data-u="plan_use" data-v="stay" onClick={() => onUse({ stay: s, from: data })} aria-label={`${s.name} 1박 ${fmt(s.nightlyWithTax)}으로 계산`} className={USE}>이 숙소로 계산</button>}
    </li>
  );
}

/** Thumbnails come from the booking site's own CDN in the right size; an image optimizer would only add cost. */
function Photo({ src, className }: { src: string | undefined; className: string }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span aria-hidden className={`block bg-slate-700 ${className}`} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} className={`object-cover ${className}`} />;
}
