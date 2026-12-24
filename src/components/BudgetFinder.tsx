'use client';

import { useEffect, useId, useState } from 'react';
import { useLang } from '@/context/LangContext';
import ShareButton from '@/components/ShareButton';
import { CompareToggle, type ComparePick } from '@/components/home/Compare';
import { BOX, LABEL, TripFields } from '@/components/home/Fields';
import LiveFares from '@/components/home/LiveFares';
import { citiesOfCountry, getCity, primaryCity } from '@/lib/destinations';
import { findByBudget, leftOver, meantWon, optionName, sortOptions, type Option } from '@/lib/home/budget';
import { inMan, man, manText } from '@/lib/home/cost';
import { homeQuery, MAX_MONEY, SORTS, type HomeState, type SortBy } from '@/lib/home/state';
import type { Change } from '@/lib/home/useHomeState';
import { simulatorHref } from '@/lib/plan';
import { getMonthGuide } from '@/lib/season';
import { track } from '@/lib/usage/client';
import { countBand, moneyBand } from '@/lib/usage/values';
import { CATEGORY_COLORS } from '@/lib/utils';

const AMOUNTS = [50, 100, 150, 200, 300, 500];
const SORT_NAMES: Record<SortBy, string> = { price: '가격순', season: '제철 먼저', region: '지역별' };

interface Props {
  state: HomeState;
  change: (patch: Change) => void;
  onOpen: (country: string, city?: string) => void;
  compare: ComparePick;
  /** Today in Korea. */
  today: string;
  /** Exchange rates per US dollar. */
  rates: Record<string, number>;
}

export default function BudgetFinder({ state, change, onOpen, compare, today, rates }: Props) {
  const { t } = useLang();
  const { money, each, nights, people, style, depart, sort } = state;
  const heads = each ? people : 1;
  const total = money * heads;
  const conditions = { style, nights, people, depart, rates };
  const { fits, over } = findByBudget(total, conditions);
  const month = Number((depart || today).slice(5, 7));
  const guide = getMonthGuide(month);

  // Usage record: roughly how many countries fit, once the conditions settle.
  const found = countBand(fits.length);
  useEffect(() => {
    const id = setTimeout(() => track('budget_found', found), 1500);
    return () => clearTimeout(id);
  }, [found]);

  const [showAll, setShowAll] = useState(false);
  const near = over.slice(0, 3);
  const rest = over.slice(3);
  const enoughFor = (o: Option) => Math.min(MAX_MONEY, Math.ceil(inMan(o.cost.total) / heads));
  const lacks = (o: Option) => `${manText(-leftOver(o, total))} 더`;

  const amount = `${each && people > 1 ? '1인당 ' : ''}${manText(money)}`;
  const trip = `${t.nightsDay(nights)}, ${people}명, ${t.styleLabels[style]}`;
  const share = fits.length > 0
    ? `${amount}으로 갈 수 있는 곳 ${fits.length}곳 (${trip})\n${fits.slice(0, 5).map(o => `${o.country.flag} ${optionName(o)} ${man(o.cost.total)}`).join('\n')}${fits.length > 5 ? `\n외 ${fits.length - 5}곳` : ''}\n항공·숙소·식비까지 더한 예상 금액이에요.`
    : `${trip} 여행, 가장 적게 드는 곳은 ${near.map(o => `${optionName(o)} ${man(o.cost.total)}`).join(', ')}이에요. (예상 금액)`;

  // ── Live fares: one city, the season's pick when it fits the budget ──
  const [chosen, setChosen] = useState<string | null>(null);
  const cityOf = (o: Option) => o.city ?? primaryCity(o.country.code);
  const pool = fits.length > 0 ? fits : near;
  const inPool = (slug: string) => pool.some(o => o.country.code === getCity(slug)?.countryCode && (!o.city || o.city.slug === slug || o.also.some(c => c.slug === slug)));
  const pick = guide.picks.map(p => p.city).find(inPool)
    ?? cityOf(pool.find(o => guide.inSeason.includes(o.country.code)) ?? pool[0])?.slug;
  const live = chosen && inPool(chosen) ? chosen : pick;
  const liveCities = pool.flatMap(o => (o.city ? [o.city, ...o.also] : citiesOfCountry(o.country.code)));
  const showLive = (o: Option) => {
    setChosen(cityOf(o)?.slug ?? null);
    document.getElementById('live-deals')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const card = (o: Option) => (
    <ResultCard
      key={o.country.code} option={o} budget={total} state={state} compare={compare}
      season={guide.inSeason.includes(o.country.code) ? `${month}월 제철` : null}
      onOpen={() => onOpen(o.country.code, o.city?.slug)}
      onLive={() => showLive(o)}
    />
  );
  const sorted = sortOptions(fits, sort, month);
  const groups = sort === 'region' ? [...new Set(sorted.map(o => o.country.region))] : [null];

  return (
    <div className="space-y-5">
      <div className="bg-slate-800 rounded-2xl p-4 sm:p-5 border border-slate-700/60 space-y-3 sm:space-y-4">
        <AmountField state={state} change={change} />
        <TripFields state={state} change={change} event="budget_set" today={today} />
      </div>

      <section aria-labelledby="budget-results" className="space-y-3">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-x-3 sm:gap-x-2 gap-y-1.5 sm:gap-y-0.5">
          <h2 id="budget-results" role="status" className="text-base font-bold text-slate-100 break-keep">
            {money === 0 ? '예산을 넣어 주세요' : <>{amount}으로 갈 수 있는 곳 <span className="text-indigo-300">{fits.length}곳</span></>}
          </h2>
          <ShareButton quiet label="공유" title="트립비 예산으로 찾기" text={share} url={`/?${homeQuery({ ...state, country: null, city: null, compare: [], tab: 'budget' })}`} className="sm:col-start-3 sm:row-start-1 sm:row-span-2" />
          <p className="sm:col-start-1 text-xs text-slate-400 break-keep">
            {depart ? `${Number(depart.slice(5, 7))}월 ${Number(depart.slice(8, 10))}일 출발` : '평소'} 항공료에 숙소·식비·교통·관광·쇼핑까지 더한 {people > 1 ? `${people}명 합계 ` : ''}예상 금액이에요.
          </p>
          {fits.length > 1 && (
            <select
              aria-label="결과 순서" data-u="budget_set" data-v="sort:{value}"
              value={sort} onChange={e => change({ sort: e.target.value as SortBy })}
              className="sm:col-start-2 sm:row-start-1 sm:row-span-2 h-9 rounded-xl border border-slate-600 bg-slate-800/60 px-2 text-base sm:text-xs text-slate-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            >
              {SORTS.map(s => <option key={s} value={s}>{SORT_NAMES[s]}</option>)}
            </select>
          )}
        </div>

        {fits.length === 0 && money > 0 && <NothingFits state={state} change={change} cheapest={near[0]} enough={enoughFor(near[0])} rates={rates} />}

        {groups.map(region => (
          <div key={region ?? 'all'} className="space-y-2">
            {region && <h3 className="text-xs font-semibold text-slate-300 pt-1">{t.regionLabels[region as keyof typeof t.regionLabels] ?? region}</h3>}
            <ul className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-3">
              {sorted.filter(o => region === null || o.country.region === region).map(card)}
            </ul>
          </div>
        ))}

        {near.length > 0 && (
          <div className="rounded-2xl border border-slate-700/60 bg-slate-800/50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-100">{money === 0 ? '가장 적게 드는 곳' : '조금만 더 있으면 갈 수 있는 곳'}</h3>
              <button
                type="button" data-u="budget_more" data-v="near"
                onClick={() => change({ money: enoughFor(near[near.length - 1]) })}
                className="text-xs text-indigo-300 hover:text-indigo-200 py-1"
              >
                {heads > 1 ? '1인당 ' : '예산 '}{manText(enoughFor(near[near.length - 1]))}으로 보기 →
              </button>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {near.map(o => (
                <li key={o.country.code}><PlainRow option={o} note={money === 0 ? undefined : lacks(o)} onOpen={() => onOpen(o.country.code, o.city?.slug)} /></li>
              ))}
            </ul>
          </div>
        )}
        {rest.length > 0 && (
          <>
            <button
              type="button"
              data-u={showAll ? undefined : 'budget_more'} data-v="all"
              aria-expanded={showAll}
              onClick={() => setShowAll(v => !v)}
              className="w-full h-11 rounded-xl border border-slate-700/60 text-sm text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              {showAll ? '예산을 넘는 곳 접기' : `예산을 넘는 곳 ${rest.length}곳 더 보기`}
            </button>
            {showAll && (
              <ul className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-2">
                {rest.map(o => (
                  <li key={o.country.code}><PlainRow option={o} note={money === 0 ? undefined : lacks(o)} onOpen={() => onOpen(o.country.code, o.city?.slug)} /></li>
                ))}
              </ul>
            )}
          </>
        )}
        {over.length === 0 && <p className="text-xs text-slate-400">넣은 예산이면 트립비에 있는 모든 나라에 갈 수 있어요.</p>}
      </section>

      {live && (
        <section id="live-deals" aria-label="실시간 최저가" className="space-y-2 scroll-mt-20">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-100">⚡ 실제로는 얼마일까? 실시간 최저가</h2>
            <select
              aria-label="실시간 최저가를 볼 도시" data-u="live_city"
              value={live} onChange={e => setChosen(e.target.value)}
              className="h-9 bg-slate-800 border border-slate-600 rounded-lg px-2 text-base sm:text-xs text-slate-100"
            >
              {liveCities.map(c => <option key={c.slug} value={c.slug}>{c.nameKR}</option>)}
            </select>
          </div>
          <LiveFares city={live} nights={nights} people={people} style={style} depart={depart} budget={total * 10_000} placement="budget-finder" />
        </section>
      )}
    </div>
  );
}

/** Only digits; "1,500,000원", "150.5" and full-width digits are common. */
const digitsOf = (typed: string) => typed.normalize('NFKC').split('.')[0].replace(/\D/g, '').replace(/^0+(?=\d)/, '');

function AmountField({ state, change }: Pick<Props, 'state' | 'change'>) {
  const { t } = useLang();
  const id = useId();
  const { money, each, people } = state;
  // The text while it is being typed; without it the field shows the amount.
  const [typed, setTyped] = useState<string | null>(null);
  const tooMuch = typed !== null && Number(typed) > MAX_MONEY;
  const meant = meantWon(typed ? Number(typed) : money);

  const type = (raw: string) => {
    const digits = digitsOf(raw).slice(0, 12);
    setTyped(digits);
    change({ money: Math.min(MAX_MONEY, Number(digits)) });
  };
  const set = (value: number) => { setTyped(null); change({ money: value }); };

  return (
    <div className="sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-x-3 sm:items-end">
      <div className="flex items-end justify-between gap-2">
        <label htmlFor={id} className={LABEL}>{each && people > 1 ? '1인당 예산' : t.totalBudget}</label>
        {people > 1 && (
          <div role="group" aria-label="금액 기준" className="flex mb-1.5 rounded-lg border border-slate-600 overflow-hidden text-xs">
            {[false, true].map(v => (
              <button
                key={String(v)} type="button" aria-pressed={each === v}
                data-u="budget_set" data-v={`basis:${v ? 'each' : 'all'}`}
                onClick={() => change({ each: v })}
                className={`px-2.5 h-7 ${each === v ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'}`}
              >
                {v ? '1인당' : `${people}명 전체`}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="relative sm:row-start-2">
        <input
          id={id} type="text" inputMode="numeric" autoComplete="off" enterKeyHint="search"
          data-u="budget_set" data-v="money:{man}"
          value={typed ?? (money ? money.toLocaleString('ko-KR') : '')}
          onChange={e => type(e.target.value)}
          onFocus={e => { setTyped(money ? String(money) : ''); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
          onBlur={() => setTyped(null)}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          placeholder="150"
          aria-describedby={`${id}-note`}
          className={`${BOX} pr-14 text-lg sm:text-lg font-semibold placeholder-slate-400`}
        />
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-300 pointer-events-none">만원</span>
      </div>
      <div id={`${id}-note`} aria-live="polite" className="sm:row-start-3 sm:col-span-2">
        {meant !== null ? (
          <p className="mt-1.5 text-xs text-amber-300">
            {tooMuch ? '100억원까지만 계산해요. ' : `${manText(money)}이에요. `}
            <button type="button" data-u="budget_set" data-v="fix:unit" onMouseDown={e => e.preventDefault()} onClick={() => set(meant)} className="py-1 underline underline-offset-2 text-amber-200">
              {manText(meant)}으로 바꾸기
            </button>
          </p>
        ) : null}
      </div>
      <div role="group" aria-label="자주 찾는 예산" className="mt-2 sm:mt-0 sm:row-start-2 flex gap-1.5">
        {AMOUNTS.map(v => (
          <button
            key={v} type="button" aria-pressed={money === v}
            data-u="budget_set" data-v={`money:${moneyBand(v)}`}
            onClick={() => set(v)}
            className={`flex-1 px-1 h-9 sm:h-11 text-xs sm:text-sm rounded-lg sm:rounded-xl border transition-colors ${money === v ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-700/50 text-slate-300 border-slate-600 hover:text-white'}`}
          >
            {v}만
          </button>
        ))}
      </div>
    </div>
  );
}

/** `enough` is the amount for the field that would reach the cheapest place. */
function NothingFits({ state, change, cheapest, enough, rates }: Pick<Props, 'state' | 'change' | 'rates'> & { cheapest: Option; enough: number }) {
  const { t } = useLang();
  const { money, each, nights, people, style, depart } = state;
  const count = (patch: Partial<Pick<HomeState, 'style' | 'nights'>>) =>
    findByBudget(money * (each ? people : 1), { style, nights, people, depart, rates, ...patch }).fits.length;
  const cheap = style === 'budget' ? 0 : count({ style: 'budget' });
  let shorter = nights - 1;
  while (shorter >= 2 && count({ nights: shorter }) === 0) shorter--;

  const WAY = 'h-10 px-3 rounded-xl border border-slate-600 bg-slate-700/50 text-xs text-slate-100 hover:bg-slate-700';
  return (
    <div className="text-center px-4 py-6 bg-slate-800 rounded-2xl border border-slate-700/60">
      <p className="text-sm font-semibold text-slate-100">이 조건으로 갈 수 있는 곳이 아직 없어요</p>
      <p className="text-xs mt-1.5 text-slate-300">가장 적게 드는 곳은 {optionName(cheapest)} {man(cheapest.cost.total)}이에요. 이렇게 바꿔 볼 수 있어요.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {cheap > 0 && (
          <button type="button" data-u="budget_set" data-v="fix:style" onClick={() => change({ style: 'budget' })} className={WAY}>
            {t.styleLabels.budget} 여행으로 바꾸기 ({cheap}곳)
          </button>
        )}
        {shorter >= 2 && shorter < nights && (
          <button type="button" data-u="budget_set" data-v="fix:nights" onClick={() => change({ nights: shorter })} className={WAY}>
            {t.nightsDay(shorter)}로 줄이기 ({count({ nights: shorter })}곳)
          </button>
        )}
        <button type="button" data-u="budget_set" data-v="fix:money" onClick={() => change({ money: enough })} className={WAY}>
          {each && people > 1 ? '1인당 ' : '예산 '}{manText(enough)}으로 올리기
        </button>
      </div>
    </div>
  );
}

const PARTS = [
  ['flight', '항공'], ['accommodation', '숙박'], ['food', '식비'],
  ['localTransport', '교통'], ['activities', '관광'], ['shopping', '쇼핑'],
] as const;

interface CardProps {
  option: Option;
  /** Of the whole party, in 만원. */
  budget: number;
  state: HomeState;
  season: string | null;
  compare: ComparePick;
  onOpen: () => void;
  onLive: () => void;
}

function ResultCard({ option, budget, state, season, compare, onOpen, onLive }: CardProps) {
  const [open, setOpen] = useState(false);
  const { country, city, also, cost } = option;
  const { nights, people, depart } = state;
  const code = country.code;
  const main = city ?? primaryCity(code);
  const left = leftOver(option, budget);
  const TOOL = 'inline-flex items-center rounded-lg border px-2.5 h-9 text-xs transition-colors';

  return (
    <li className="rounded-2xl border border-emerald-800/50 bg-emerald-900/10 overflow-hidden flex flex-col">
      <button
        type="button" data-u="budget_open" data-v={code} onClick={onOpen}
        className="w-full px-4 pt-3.5 pb-3 text-left hover:bg-emerald-900/20 transition-colors group flex-1"
      >
        <span className="flex items-start justify-between gap-3">
          <span className="flex items-center gap-2.5 min-w-0">
            <span className="text-2xl leading-none" aria-hidden>{country.flag}</span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-slate-100 group-hover:text-emerald-300 transition-colors">
                {optionName(option)}
                {season && <span className="ml-1.5 text-[11px] font-medium text-emerald-300">🗓️ {season}</span>}
              </span>
              <span className="block text-xs text-slate-400 truncate">
                {city ? country.nameKR : country.region}{also.length > 0 && ` · ${also.slice(0, 2).map(c => c.nameKR).join(', ')}도 예산 안`}
              </span>
            </span>
          </span>
          <span className="text-right shrink-0">
            <span className="block text-lg font-bold leading-tight text-slate-100">{man(cost.total)}</span>
            <span className="block text-xs text-emerald-300">{people > 1 ? `1인 ${man(cost.perPerson)}` : left > 0 ? `${manText(left)} 남아요` : '예산에 딱 맞아요'}</span>
          </span>
        </span>
        <span className="block mt-2.5 w-full bg-slate-700/50 rounded-full h-1.5" aria-hidden>
          <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, Math.round((inMan(cost.total) / budget) * 100))}%` }} />
        </span>
        {cost.fareLevel > 1.3 && (
          <span className="block text-xs text-amber-300 mt-2">이 날짜는 항공료가 평소보다 {Math.round((cost.fareLevel - 1) * 100)}% 비싸요</span>
        )}
      </button>

      <div className="px-4 pb-3.5">
        <div className="flex flex-wrap gap-1.5">
          <button type="button" data-u="budget_live" data-v={code} onClick={onLive} className={`${TOOL} bg-indigo-600/30 border-indigo-500/50 text-indigo-100 hover:bg-indigo-600/50`}>
            ⚡ 실시간 최저가
          </button>
          {main && (
            <a data-u="budget_sim" data-v={code} href={simulatorHref(main.slug, nights, people, budget * 10_000, depart || undefined)} className={`${TOOL} bg-slate-700/60 border-slate-600 text-slate-200 hover:bg-slate-600`}>
              시뮬레이터
            </a>
          )}
          <button
            type="button" data-u={open ? undefined : 'budget_detail'} data-v={code}
            aria-expanded={open} onClick={() => setOpen(v => !v)}
            className={`${TOOL} bg-slate-700/60 border-slate-600 text-slate-200 hover:bg-slate-600`}
          >
            내역 <span aria-hidden className="ml-1">{open ? '▲' : '▼'}</span>
          </button>
          {main && <CompareToggle slug={main.slug} compare={compare} />}
        </div>
        {open && (
          <dl className="mt-3 space-y-1.5">
            {PARTS.map(([key, label]) => {
              const share = Math.round((cost.breakdown[key] / cost.total) * 100);
              return (
                <div key={key} className="flex items-center gap-2 text-xs">
                  <dt className="w-8 text-slate-300 shrink-0">{label}</dt>
                  <dd className="flex-1 flex items-center gap-2">
                    <span className="flex-1 bg-slate-700/40 rounded-full h-1.5" aria-hidden>
                      <span className="block h-full rounded-full" style={{ width: `${share}%`, backgroundColor: CATEGORY_COLORS[key] }} />
                    </span>
                    <span className="w-16 text-right text-slate-200 shrink-0">{man(cost.breakdown[key])}</span>
                    <span className="w-8 text-right text-slate-400 shrink-0">{share}%</span>
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
      </div>
    </li>
  );
}

function PlainRow({ option, note, onOpen }: { option: Option; note?: string; onOpen: () => void }) {
  return (
    <button
      type="button" data-u="budget_open" data-v={option.country.code} onClick={onOpen}
      className="w-full min-h-14 px-3 py-2 rounded-xl border border-slate-700/60 bg-slate-800/60 hover:bg-slate-700/60 transition-colors text-left flex items-center gap-2.5"
    >
      <span className="text-xl leading-none" aria-hidden>{option.country.flag}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-medium text-slate-100 truncate">{optionName(option)}</span>
        <span className="block text-xs text-slate-400">{man(option.cost.total)}</span>
      </span>
      {note && <span className="text-xs text-amber-300 shrink-0">{note}</span>}
    </button>
  );
}