'use client';

import { useId, useState, type ReactNode } from 'react';
import { MoneySlider, NumberField, Range, Stepper, man, won } from '@/components/plan/fields';
import { isDay, timeLabel } from '@/lib/days';
import { CITIES } from '@/lib/destinations';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { koDate, monthsText } from '@/lib/ko';
import { STAYS_CHECKED_AT } from '@/lib/model';
import {
  FLIGHT_CLASSES, HOTEL_TIERS, MAX_ADULTS, MAX_BUDGET, MAX_NIGHTS, STYLES, computePlan, fareOf, flightHint, resizeDays, roomRate, roomSeason, styleOf, tiersOf,
  withAdults, withShopping, type PlanState,
} from '@/lib/plan';
import { freeFare, inHotelClass, inStyle, moveTo, priced, typedFare, typedRoom, type Draft, type FareSource, type Found } from '@/lib/plan-editor';
import { getCountryByCode } from '@/lib/travel-data';

interface Props {
  draft: Draft;
  /** the draft with the flight price it has right now */
  plan: PlanState;
  source: FareSource;
  fares: ReturnType<typeof priced>['fares'];
  found: Found;
  today: string;
  /** `tag`: what is being changed, see edit() */
  change: (tag: string, to: (d: Draft) => Draft) => void;
  /** the fare calendar, placed after the basics */
  children: ReactNode;
}

const CARD = 'rounded-2xl border border-slate-700/60 bg-slate-800 p-4 sm:p-5';
const PICK = 'flex flex-col justify-start rounded-xl border text-left transition-colors';
const ON = 'border-indigo-400 bg-indigo-600/30 text-white';
const OFF = 'border-slate-600 bg-slate-700/40 text-slate-200 hover:border-slate-400';
const LABEL = 'block text-xs font-medium text-slate-300';
const FIELD = 'mt-1 block h-[42px] w-full min-w-0 rounded-lg border border-slate-600 bg-slate-900/50 px-3 text-sm text-slate-100 focus:border-indigo-400 focus:outline-none';

const STYLE_TEXT = {
  budget: ['알뜰', '최저가 항공, 저렴한 숙소'],
  standard: ['표준', '중간 가격 항공, 3~4성급'],
  luxury: ['프리미엄', '대형 항공사, 5성급'],
} as const;

const ROOMS_FROM = `등급별 금액은 ${koDate(STAYS_CHECKED_AT)}에 조회한 요금으로 잡았어요.`;

/** Cities under their country, so that the list can be scanned. */
const GROUPS = [...new Set(CITIES.map(c => c.countryCode))].map(code => ({
  name: getCountryByCode(code)?.nameKR ?? code,
  cities: CITIES.filter(c => c.countryCode === code),
}));

/** All inputs of the simulator. The state lives in PlanWorkspace. */
export default function BudgetSimulator({ draft, plan: p, source, fares, found, today, change, children }: Props) {
  const t = computePlan(p);
  const tiers = tiersOf(p.city, p);
  const style = styleOf(p);
  const edit = (tag: string, to: (plan: PlanState) => PlanState) => change(tag, d => ({ ...d, plan: to(d.plan) }));
  const rate = roomRate(p);
  const liveRate = found.tiers?.[p.hotelTier] ?? null;
  const fare = fareOf(p);
  // Business class is only offered where somebody has looked its price up.
  const classes = FLIGHT_CLASSES.filter(c => fares[c.id] !== null);
  const searched = p.flightClass === 'lcc' ? found.lowest : p.flightClass === 'fsc' ? found.full : null;
  const shopping = t.shopping;

  return (
    <div className="space-y-4 break-keep">
      <h2 className="sr-only">여행 조건과 항목별 비용</h2>
      <div className={`${CARD} grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-4`}>
        <label className="col-span-2 block sm:col-span-2">
          <span className={LABEL}>여행지</span>
          <select data-u="plan_set" data-v="city:{value}" value={p.city} onChange={e => { const to = e.target.value; change('city', d => moveTo(d, to)); }} className={FIELD}>
            {GROUPS.map(g => (
              <optgroup key={g.name} label={g.name}>
                {g.cities.map(c => <option key={c.slug} value={c.slug}>{c.nameKR}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="sm:col-span-2">
          <Stepper
            label="기간" text={`${p.nights}박 ${p.nights + 1}일`} value={p.nights} min={1} max={MAX_NIGHTS} record="nights" less="하루 줄이기" more="하루 늘리기"
            onChange={v => change('nights', d => ({ ...freeFare(d), plan: resizeDays(d.plan, v) }))}
          />
        </div>
        <div className="sm:col-span-2">
          <Stepper
            label="인원" text={`${p.adults}명`} value={p.adults} min={1} max={MAX_ADULTS} record="adults" less="한 명 줄이기" more="한 명 늘리기"
            onChange={v => edit('adults', x => withAdults(x, v))}
          />
        </div>
        <DepartField value={p.depart} today={today} onChange={v => change('depart', d => ({ ...freeFare(d), plan: { ...d.plan, depart: v } }))} />
        <label className="block sm:col-span-3">
          <span className={LABEL}>총예산 <span className="text-slate-400">(선택)</span></span>
          <NumberField
            value={Math.round(p.budget / 10_000)} max={MAX_BUDGET / 10_000} unit="만원" record="money:{man}" empty="예: 150"
            // Nobody has 1,200,000만원: the visitor typed the amount in won.
            read={n => (n * 10_000 > MAX_BUDGET ? Math.round(n / 10_000) : n)}
            onChange={v => edit('budget', x => ({ ...x, budget: v * 10_000 }))} className="mt-1 h-[42px]"
          />
        </label>
      </div>

      <div className={`${CARD} space-y-3`}>
        <div>
          <h3 className="text-sm font-semibold text-slate-100">🎒 여행 스타일로 한 번에 맞추기</h3>
          <p className="mt-0.5 text-[11px] text-slate-400">고른 뒤 아래에서 하나씩 바꿀 수 있어요.</p>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {STYLES.map(s => {
            const total = computePlan(priced(inStyle(draft, s), found).plan).total;
            return (
              <button
                key={s} type="button" aria-pressed={style === s} data-u="plan_set" data-v={`style:${s}`}
                onClick={() => change('style', d => inStyle(d, s))}
                className={`${PICK} p-2.5 ${style === s ? ON : OFF}`}
              >
                <span className="block text-xs font-semibold">{STYLE_TEXT[s][0]}</span>
                <span className="block text-sm font-bold tabular-nums">{man(total)}</span>
                <span className="block text-[11px] leading-snug text-slate-300">{p.budget > 0 && total > p.budget ? '예산 초과' : STYLE_TEXT[s][1]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {children}

      <div className={`${CARD} space-y-3`}>
        <Head icon="✈️" title="항공권" amount={`${man(t.flight)}${p.adults > 1 ? ` · ${p.adults}명` : ''}`} />
        <div className={`grid gap-2 ${classes.length > 3 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
          {classes.map(c => (
            <button
              key={c.id} type="button" aria-pressed={p.flightClass === c.id} data-u="plan_set" data-v={`flight:${c.id}`}
              onClick={() => change('class', d => (d.plan.flightClass === c.id ? d : { ...freeFare(d), plan: { ...d.plan, flightClass: c.id } }))}
              className={`${PICK} p-2.5 ${p.flightClass === c.id ? ON : OFF}`}
            >
              <span className="block text-xs font-semibold">{c.short}</span>
              <span className="block text-sm font-bold tabular-nums">{man(fares[c.id] ?? 0)}</span>
              <span className="block text-[11px] leading-snug text-slate-300">{c.id === 'lcc' && found.day ? '이 날짜 예상 최저가' : flightHint(p.city, c.id)}</span>
            </button>
          ))}
        </div>
        <FareNote draft={draft} source={source} found={found} plan={p} level={fares.lcc === fares.fsc} />
        {draft.fareDropped && source.kind !== 'kept' && <p className="text-[11px] text-amber-200">여행 조건이 바뀌어 항공권을 새로 계산했어요. 앞 금액은 되돌리기로 돌아가요.</p>}
        {draft.fare === 'kept' && found.day && p.flightClass === 'lcc' && Math.abs(found.day.price - fare) >= 5000 && (
          <Offer
            text={`요금 달력의 이 날짜 예상 최저가는 1인 ${man(found.day.price)}이에요.`} button="달력 가격으로"
            onClick={() => change('fare', freeFareQuietly)}
          />
        )}
        {draft.fare === 'auto' && searched !== null && Math.abs(searched - fare) >= 5000 && (
          <Offer
            text={`방금 조회한 이 날짜 ${p.flightClass === 'fsc' ? '대형 항공사 ' : ''}최저가는 1인 ${man(searched)}이에요.`} button="이 가격으로"
            onClick={() => change('fare', d => ({ ...typedFare(d, searched), fareNote: `${p.flightClass === 'fsc' ? '대형 항공사 ' : ''}실시간 최저가, ${timeLabel(found.searchAt ?? '')} 조회` }))}
          />
        )}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-200">1인 왕복 직접 입력</span>
          <NumberField
            label="1인 왕복 항공 요금 직접 입력" value={fare} max={20_000_000} unit="원" record="fare" className="w-36 shrink-0"
            onChange={v => change('fare', d => typedFare(d, v))}
          />
        </div>
      </div>

      <div className={`${CARD} space-y-3`}>
        <Head icon="🏨" title="숙소" amount={`${man(t.hotel)} · ${t.rooms}실 × ${p.nights}박`} />
        <div className="grid grid-cols-4 gap-2">
          {HOTEL_TIERS.map((h, i) => (
            <button
              key={h.label} type="button" aria-pressed={p.hotelTier === i} aria-label={`${h.label} 1박 ${man(roomRate({ hotelNightly: tiers[i], adults: p.adults }))}`}
              data-u="plan_set" data-v={`hotel:${i}`}
              onClick={() => change('hotel', d => inHotelClass(d, i))}
              className={`${PICK} p-2 text-center ${p.hotelTier === i ? ON : OFF}`}
            >
              <span className="block text-xs font-semibold">{h.short}</span>
              <span className="block whitespace-nowrap text-[11px] tabular-nums text-slate-300">{man(roomRate({ hotelNightly: tiers[i], adults: p.adults }))}</span>
            </button>
          ))}
        </div>
        <MoneySlider
          label="1실 1박" record="hotel_price" value={rate} max={Math.max(600_000, Math.ceil((tiers[3] * 1.5) / 100_000) * 100_000)} step={5000}
          onChange={v => change('hotel_price', d => typedRoom(d, v))} note={draft.hotelNote ?? roomNote(p, draft.hotel === 'kept', tiers)}
        />
        <RoomSeason plan={p} />
        {liveRate !== null && Math.abs(liveRate - rate) >= 5000 && (
          <Offer
            text={`방금 조회한 ${HOTEL_TIERS[p.hotelTier].label} 최저가는 1박 ${man(liveRate)}이에요.`} button="이 가격으로"
            onClick={() => change('hotel', d => typedRoom(d, liveRate, `${HOTEL_TIERS[d.plan.hotelTier].label} 실시간 최저가, ${timeLabel(found.searchAt ?? '')} 조회`))}
          />
        )}
      </div>

      <div className={`${CARD} space-y-4`}>
        <Head icon="🍜" title="식비·교통·투어" amount={man(t.food + t.transport + t.activities)} />
        <MoneySlider record="food" label="식비 (1인 하루)" value={p.foodPerDay} max={250_000} step={5000} onChange={v => edit('food', x => ({ ...x, foodPerDay: Math.min(1_000_000, v) }))} note={`${t.days}일 × ${p.adults}명 = ${man(t.food)}`} />
        <MoneySlider record="transport" label="현지교통 (1인 하루)" value={p.transportPerDay} max={150_000} step={1000} onChange={v => edit('transport', x => ({ ...x, transportPerDay: Math.min(1_000_000, v) }))} note={`${t.days}일 × ${p.adults}명 = ${man(t.transport)}`} />
        <MoneySlider record="activities" label="투어·입장권 (1인)" value={p.activities} max={1_000_000} step={10_000} onChange={v => edit('activities', x => ({ ...x, activities: v }))} note={`${p.adults}명 = ${man(t.activities)}`} />
      </div>

      <Days plan={p} total={shopping} edit={edit} />
    </div>
  );
}

const freeFareQuietly = (d: Draft): Draft => ({ ...freeFare(d), fareDropped: undefined });

function Head({ icon, title, amount }: { icon: string; title: string; amount: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h3 className="text-sm font-semibold text-slate-100"><span aria-hidden>{icon} </span>{title}</h3>
      <span className="text-xs tabular-nums text-slate-300">{amount}</span>
    </div>
  );
}

function Offer({ text, button, onClick }: { text: string; button: string; onClick: () => void }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-700/50 bg-emerald-900/20 px-3 py-2">
      <p className="text-xs leading-relaxed text-emerald-100">{text}</p>
      <button type="button" data-u="plan_use" data-v="offer" onClick={onClick} className="shrink-0 rounded-lg border border-emerald-500/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-600/30">{button}</button>
    </div>
  );
}

/** Where the flight price comes from. A price without its source would be a claim. */
function FareNote({ draft, source, found, plan, level }: {
  draft: Draft; source: FareSource; found: Found; plan: PlanState;
  /** the big airlines cost as much as the cheapest flight */
  level: boolean;
}) {
  const text = {
    kept: draft.fare === 'auto' ? '이 노선의 비즈니스석은 조회된 요금이 없어, 저장된 금액 그대로 계산해요.' : draft.fareNote ?? '이 계획에 저장된 금액이에요.',
    calendar: `이 날짜의 예상 최저가예요(요금 달력, ${timeLabel(source.at ?? '')} 조회${found.day?.card ? ', 카드 할인가' : ''}).${found.dayNights === plan.nights ? '' : ` ${found.dayNights}박 기준이라 ${plan.nights}박 요금을 찾는 중이에요.`}`,
    estimate: `이 노선을 ${koDate(FARES_CHECKED_AT)}에 조회한 요금으로 계산했어요.${level ? ' 그날은 대형 항공사도 최저가와 같았어요.' : ''}${
      plan.flightClass === 'biz' || plan.flightClass === 'mid' ? ''
        : !plan.depart ? ' 요금 달력에서 출발일을 고르면 그날 최저가로 바뀌어요.'
          : plan.flightClass === 'fsc' ? ' 맨 아래 최저가 목록에서 이 날짜 요금을 볼 수 있어요.'
            : found.calendar ? ' 요금 달력에 이 날짜 요금이 없어요.' : ''}`,
  }[source.kind];
  return <p className="text-[11px] leading-relaxed text-slate-300">{text}</p>;
}

/** What the room rate stands for, and whether it follows the dates. `tiers`: the usual rates on these dates. */
function roomNote(p: PlanState, kept: boolean, tiers: number[]): string {
  const who = p.adults > 1 ? '한 방에 두 명까지 묵는 요금이에요.' : '한 명이 묵는 요금이에요.';
  if (kept) return `${who} 정해 둔 금액이라 날짜를 바꿔도 그대로예요. 등급을 누르면 날짜에 맞춘 요금으로 바뀌어요.`;
  const moved = tiers[p.hotelTier] !== tiersOf(p.city, { nights: p.nights })[p.hotelTier];
  return `${who} ${moved ? '고른 날짜에 맞춘 1박 평균이에요. ' : ''}${ROOMS_FROM}`;
}

function RoomSeason({ plan }: { plan: PlanState }) {
  const season = roomSeason(plan.city, plan);
  const off = season ? Math.round((season.level - 1) * 100) : 0;
  if (!season || Math.abs(off) < 10) return null;
  return (
    <p className={`text-[11px] leading-relaxed ${off > 0 ? 'text-amber-200' : 'text-emerald-300'}`}>
      {monthsText(season.months)}은 숙소가 1년 중간보다 {Math.abs(off)}% {off > 0 ? '비싼' : '싼'} 때예요.
    </p>
  );
}

function DepartField({ value, today, onChange }: { value: string | undefined; today: string; onChange: (v: string | undefined) => void }) {
  // While a date is typed on a keyboard it goes through years like 0002.
  const [typed, setTyped] = useState<string | null>(null);
  const past = typed !== null && isDay(typed) && typed > '2000' && typed < today;
  const note = useId();
  return (
    <div className="sm:col-span-3">
      <label className="block">
        <span className={LABEL}>출발일 <span className="text-slate-400">(선택)</span></span>
        <input
          type="date" data-u="plan_set" data-v="depart:{when}" min={today} value={typed ?? value ?? ''} aria-invalid={past} aria-describedby={past ? note : undefined}
          onChange={e => {
            const v = e.target.value;
            if (v === '' || (isDay(v) && v >= today && v < `${Number(today.slice(0, 4)) + 3}`)) { setTyped(null); onChange(v || undefined); } else setTyped(v);
          }}
          onBlur={() => setTyped(null)}
          className={`${FIELD} appearance-none`}
        />
      </label>
      {past && <p id={note} className="mt-1 text-[11px] text-rose-300">지난 날짜예요.</p>}
    </div>
  );
}

function Days({ plan: p, total, edit }: { plan: PlanState; total: number; edit: (tag: string, to: (plan: PlanState) => PlanState) => void }) {
  const [open, setOpen] = useState(() => p.memos.some(Boolean));
  const days = p.nights + 1;
  return (
    <div className={`${CARD} space-y-3`}>
      <Head icon="🛍️" title="쇼핑·코스" amount={man(total)} />
      <MoneySlider record="shopping" label={p.adults > 1 ? '쇼핑 (일행 전체)' : '쇼핑 (여행 전체)'} value={total} max={2_000_000} step={10_000} colour="#f472b6" onChange={v => edit('shopping', x => withShopping(x, v))} />
      <button
        type="button" aria-expanded={open} data-u="plan_set" data-v="days" onClick={() => setOpen(o => !o)}
        className="w-full rounded-xl border border-slate-600 px-3 py-2.5 text-xs font-semibold text-slate-100 hover:border-indigo-400"
      >
        {open ? '일자별 메모·쇼핑 접기' : '일자별로 코스 메모하고 쇼핑 나누기'}
      </button>
      {open && (
        <ol className="space-y-3">
          {Array.from({ length: days }, (_, i) => (
            <li key={i} className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-3">
              <span className="pt-2.5 text-xs font-semibold text-slate-200">Day {i + 1}</span>
              <div className="space-y-1">
                <input
                  data-u="plan_set" data-v="memo" aria-label={`Day ${i + 1} 코스 메모`} value={p.memos[i] ?? ''} maxLength={60}
                  placeholder={i === 0 ? '예: 도착, 체크인, 야시장' : '코스 메모'}
                  onChange={e => { const v = e.target.value; edit(`memo${i}`, x => ({ ...x, memos: x.memos.map((m, n) => (n === i ? v : m)) })); }}
                  className="w-full rounded-lg border border-slate-600 bg-slate-900/50 px-2.5 py-2 text-sm text-slate-100 placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none"
                />
                <div className="flex items-center gap-2">
                  <Range
                    max={Math.max(500_000, p.shopping[i] ?? 0)} step={10_000} value={p.shopping[i] ?? 0} colour="#f472b6"
                    aria-label={`Day ${i + 1} 쇼핑`} aria-valuetext={won(p.shopping[i] ?? 0)} data-u="plan_set" data-v="shopping"
                    onChange={e => { const v = Number(e.target.value); edit(`shop${i}`, x => ({ ...x, shopping: x.shopping.map((s, n) => (n === i ? v : s)) })); }}
                    className="min-w-0 flex-1"
                  />
                  <span className="w-16 text-right text-xs tabular-nums text-slate-200">{man(p.shopping[i] ?? 0)}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
