import { manwon } from '@/lib/estimate';
import { CLIMATE_SOURCE, climateOf, monthWeather } from '@/lib/climate';
import type { City } from '@/lib/destinations';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { koDate } from '@/lib/ko';
import { roomsByMonth } from '@/lib/model';
import { goodMonths, type FareMonths, type TripMonths } from '@/lib/month-facts';

const NUMBER = 'py-2 text-right tabular-nums whitespace-nowrap';
const priceTone = (i: number, { cheapest, priciest }: Pick<FareMonths, 'cheapest' | 'priciest'>) =>
  cheapest.includes(i) ? 'font-semibold text-emerald-300' : priciest.includes(i) ? 'text-rose-300' : 'text-slate-200';
/** The colours in words, for those who hear the table. */
const Tone = ({ i, of }: { i: number; of: Pick<FareMonths, 'cheapest' | 'priciest'> }) =>
  of.cheapest.includes(i) ? <span className="sr-only"> (싼 달)</span> : of.priciest.includes(i) ? <span className="sr-only"> (비싼 달)</span> : null;

/** One row per month: usual weather, the fare on sale and what the trip costs, so that all can be weighed at once. */
export default function MonthTable({ city, fares, trip, month }: { city: City; fares: FareMonths; trip: TripMonths; month: number }) {
  const climate = climateOf(city.slug);
  const rooms = roomsByMonth(city, 'budget');
  const good = goodMonths(city);
  const source = climate && CLIMATE_SOURCE[climate.src];
  return (
    <>
      <div className="overflow-hidden rounded-2xl border border-slate-700">
        <table className="w-full text-[13px] sm:text-sm">
          <thead className="bg-slate-800/60 text-xs text-slate-300">
            <tr>
              <th scope="col" className="py-3 pl-3 pr-1 text-left">달</th>
              {climate && <th scope="col" className="px-1 py-3 text-right sm:px-1.5">낮 / 밤</th>}
              {climate && <th scope="col" className="px-1 py-3 text-right sm:px-1.5">비<span className="hidden sm:inline">{climate.wet ? ' 오는 날' : ''}</span></th>}
              <th scope="col" className="px-1 py-3 text-right sm:px-1.5"><span className="hidden sm:inline">왕복 </span>항공권</th>
              <th scope="col" className="py-3 pl-1 pr-3 text-right sm:pl-1.5">{trip.nights}박 총경비</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {fares.fares.map((fare, i) => {
              const w = monthWeather(city.slug, i);
              return (
                <tr key={i} className={i === month ? 'bg-indigo-950/40' : undefined}>
                  <th scope="row" className="py-2 pl-3 pr-1 text-left font-medium text-slate-100 whitespace-nowrap">
                    {i + 1}월{i === month && <span className="sr-only"> (이번 달)</span>}
                    {good.includes(i) && <span className="ml-1 font-normal sm:ml-1.5 sm:rounded-full sm:bg-emerald-900/40 sm:px-1.5 sm:py-0.5 sm:text-[11px] sm:text-emerald-200"><span aria-hidden className="sm:hidden">☀️</span><span className="sr-only sm:not-sr-only">날씨 좋음</span></span>}
                  </th>
                  {climate && w && <td className={`${NUMBER} px-1 text-slate-200 sm:px-1.5`}>{w.hi}° / {w.lo}°</td>}
                  {climate && w && <td className={`${NUMBER} px-1 text-slate-200 sm:px-1.5`}>{w.wet === null ? `${w.mm}mm` : `${w.wet}일`}</td>}
                  <td className={`${NUMBER} px-1 sm:px-1.5 ${priceTone(i, fares)}`}>
                    {fare === null ? <span className="text-slate-400">판매 전</span> : manwon(fare)}<Tone i={i} of={fares} />
                  </td>
                  <td className={`${NUMBER} pl-1 pr-3 sm:pl-1.5 ${fare === null ? 'text-slate-400' : priceTone(i, trip)}`}>
                    {manwon(trip.totals[i])}<Tone i={i} of={trip} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-400 break-keep">
        {source && climate && <>날씨는 예보가 아니라 {climate.years ? `${climate.years.replace('-', '~')}년 ` : ''}평년값이에요(<a href={source.url} target="_blank" rel="noopener" className="underline hover:text-slate-200">{source.name}</a>). </>}
        항공권은 인천 출발 1인 왕복, 연휴를 뺀 보통 날의 중간값이에요(마이리얼트립 {koDate(FARES_CHECKED_AT)} 조회).
        {' '}총경비는 혼자 알뜰하게 다녀오는 {trip.nights}박 {trip.nights + 1}일에 드는 돈 전부예요.
        {rooms && (rooms.complete ? ' 숙소는 같은 호텔을 달마다 조회해 반영했어요.' : ' 숙소는 같은 호텔을 여러 달에 조회했고, 조회하지 않은 달은 앞뒤 달의 사이 값이에요.')}
        {fares.unknown.length > 0 && ' 항공권이 판매 전인 달은 1년 중간 요금으로 계산했어요.'}
        {good.length > 0 && <span className="sm:hidden"> ☀️는 날씨가 좋은 달이에요.</span>} 초록은 싼 달, 빨강은 비싼 달이에요.
      </p>
    </>
  );
}
