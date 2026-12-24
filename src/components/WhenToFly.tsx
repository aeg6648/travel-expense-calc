import FareCalendar from '@/components/FareCalendar';
import { koreaToday, timeLabel } from '@/lib/days';
import type { City } from '@/lib/destinations';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { koDate, monthsText } from '@/lib/ko';
import type { FareMonths } from '@/lib/month-facts';
import { fareAnswer, fareStats, shortFare } from '@/lib/fare-calendar';
import { peekCalendar } from '@/lib/live/deals';

interface Props {
  city: City;
  nights: number;
  adults: number;
  /** measured fares of each month for one adult */
  months: FareMonths;
  placement: string;
}

/**
 * When to fly to a city. The page itself is rendered with fares that are already
 * stored, if there are any: search robots would otherwise use up the lookups of
 * the visitors. The calendar then loads in the browser.
 */
export default async function WhenToFly({ city, nights, adults, months, placement }: Props) {
  const today = koreaToday();
  const known = await peekCalendar(city.iata, nights);
  const stats = known && fareStats(known.v);
  const answer = stats && fareAnswer(stats, today);
  const thisMonth = Number(today.slice(5, 7)) - 1;
  const onSale = months.fares.flatMap((fare, i) => (fare === null ? [] : [i]));
  // fareMonths() names no cheap month when fares are known for a few months only.
  const compared = months.cheapest.length > 0;

  return (
    <FareCalendar city={{ slug: city.slug, nameKR: city.nameKR, iata: city.iata }} nights={nights} adults={adults} placement={placement} title={`${city.nameKR}, 언제 가면 제일 쌀까요?`}>
      {answer && known ? (
        <div className="space-y-1 text-sm leading-relaxed text-slate-200">
          <p className="font-bold text-white">{answer.head}</p>
          {answer.facts.map(f => <p key={f} className="text-xs text-slate-300">{f}</p>)}
          <p className="text-[11px] text-slate-400">마이리얼트립 요금 달력, {timeLabel(known.at)} 조회. 인천 출발 {nights}박 {nights + 1}일 1인 왕복 예상 최저가예요.</p>
        </div>
      ) : (
        <div>
          {!compared && (
            <p className="mb-2 text-xs leading-relaxed text-slate-200">
              {onSale.length > 0 ? `표가 넉넉히 나온 달이 ${monthsText(onSale)}뿐이라 어느 달이 싼지는 아직 알 수 없어요.` : '표가 넉넉히 나온 달이 아직 없어서 달마다 비교할 수 없어요.'}
            </p>
          )}
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-12">
            {(compared ? months.fares.map((_, i) => i) : onSale).map(i => {
              const fare = months.fares[i];
              const cheap = months.cheapest.includes(i);
              const dear = months.priciest.includes(i);
              return (
                <div key={i} className={`rounded-lg border px-0.5 py-2 text-center ${cheap ? 'border-emerald-600 bg-emerald-900/30' : dear ? 'border-rose-700 bg-rose-900/20' : 'border-slate-700 bg-slate-900/40'} ${i === thisMonth ? 'ring-1 ring-indigo-400' : ''}`}>
                  <p className="text-[11px] text-slate-300">{i + 1}월</p>
                  <p className="text-xs font-semibold tabular-nums">{fare === null ? <><span aria-hidden>–</span><span className="sr-only">파는 표가 적음</span></> : <>{shortFare(fare * adults)}<span className="sr-only">만원</span></>}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-slate-400">단위 만원. 인천 출발 {adults}인 왕복, 연휴를 뺀 보통 날의 중간값이에요(마이리얼트립 {koDate(FARES_CHECKED_AT)} 조회).{compared && ` 초록은 싼 달, 빨강은 비싼 달${onSale.length < 12 ? ', –는 아직 파는 표가 적은 달' : ''}이에요.`}</p>
        </div>
      )}
    </FareCalendar>
  );
}
