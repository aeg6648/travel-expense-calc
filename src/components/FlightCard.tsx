'use client';

import { useLang } from '@/context/LangContext';
import { mainCities, type City } from '@/lib/destinations';
import { FARES_CHECKED_AT, fareKind } from '@/lib/fares';
import { getHolidayInfo } from '@/lib/holidays';
import { inMan, man } from '@/lib/home/cost';
import { koDate } from '@/lib/ko';
import { fareMonths, fareSentence } from '@/lib/month-facts';
import type { Country, TravelStyle } from '@/types/travel';

interface Props {
  country: Country;
  city?: City;
  /** Name shown for the destination, also of places without prices of their own. */
  cityName?: string;
  style: TravelStyle;
  depart: string;
  /** Round trip for one person, as counted in the summary. */
  fare: number;
  /** Fare of the departure day compared with the middle of the year, 1 = the same. */
  level: number;
}

const HIGH = 1.25;
const LOW = 0.92;

export default function FlightCard({ country, city, cityName, style, depart, fare, level }: Props) {
  const { t } = useLang();
  const year = fareMonths(country, city, style);
  const { fares, cheapest, priciest } = year;
  const known = fares.filter((f): f is number => f !== null);
  const [min, max] = [Math.min(...known), Math.max(...known)];
  const chosen = depart ? Number(depart.slice(5, 7)) - 1 : null;
  const unknown = chosen !== null && fares[chosen] === null;
  const holiday = depart ? getHolidayInfo(depart) : null;
  const tone = level >= HIGH ? 'text-rose-300' : level <= LOW ? 'text-emerald-300' : 'text-slate-100';
  const difference = Math.round((level - 1) * 100);
  const iata = (city ?? mainCities(country.code)[0]).iata;

  return (
    <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">{t.flightPriceTitle}</h3>
        <p className="text-xs text-slate-400">인천 ↔ {cityName ?? country.nameKR} 왕복 1인 · {fareKind(iata, style)}</p>
      </div>

      <div>
        <p className={`text-3xl font-bold ${tone}`}>{man(fare)}</p>
        <p className="text-xs text-slate-300 mt-1">
          {!depart
            ? '출발일을 정하지 않아 1년의 중간 가격으로 보여드려요.'
            : unknown
              ? '이 달은 아직 파는 항공편이 적어서 1년의 중간 가격으로 봤어요.'
              : Math.abs(difference) < 5
                ? '평소와 비슷한 때예요.'
                : difference >= 100
                  ? `평소의 ${level.toFixed(1)}배인 때예요.`
                  : `평소보다 ${Math.abs(difference)}% ${difference > 0 ? '비싼' : '싼'} 때예요.`}
          {holiday && !unknown && ` ${holiday.name} 영향이 있어요.`}
        </p>
      </div>

      <div>
        <p className="text-xs text-slate-300 mb-3">
          달마다 얼마일까 <span className="text-slate-400">(연휴를 뺀 보통 날, 만원)</span>
        </p>
        <ol className="flex gap-1 items-end h-28">
          {fares.map((f, i) => (
            <li key={t.monthLabels[i]} className="flex-1 h-full flex flex-col items-center justify-end min-w-0">
              <span className={`text-[10px] leading-none mb-1 tabular-nums ${chosen === i ? 'text-indigo-200 font-bold' : 'text-slate-300'}`}>
                {f === null ? <><span aria-hidden>–</span><span className="sr-only">아직 파는 표가 적음</span></> : inMan(f)}
              </span>
              <span
                aria-hidden
                className={`w-full rounded-t-sm ${f === null ? 'bg-slate-700/50' : chosen === i ? 'bg-indigo-400' : priciest.includes(i) ? 'bg-rose-400/70' : cheapest.includes(i) ? 'bg-emerald-400/70' : 'bg-slate-500/70'}`}
                style={{ height: f === null ? '4%' : `${((f - min) / (max - min || 1)) * 62 + 16}%` }}
              />
              <span className={`text-[10px] mt-1.5 leading-none ${chosen === i ? 'text-indigo-200 font-bold' : 'text-slate-400'}`}>{i + 1}<span className="sr-only">월</span></span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-xs text-slate-300 break-keep">{fareSentence(year) ?? '아직 파는 항공편이 적어서 싼 달을 가리기 어려워요.'} 연휴에는 달과 상관없이 올라요.</p>
        <p className="mt-1 text-xs text-slate-400">마이리얼트립에서 {koDate(FARES_CHECKED_AT)}에 조회한 요금이에요.</p>
      </div>
    </div>
  );
}
