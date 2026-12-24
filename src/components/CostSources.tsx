import RateCredit from '@/components/RateCredit';
import { FARES_CHECKED_AT, fareKind, routeFares } from '@/lib/fares';
import { koDate } from '@/lib/ko';
import { BASE_RATES_AT, GROUND_LEVEL, STAYS_CHECKED_AT, groundSource } from '@/lib/model';
import { getCountryByCode } from '@/lib/travel-data';
import { mainCities, type City } from '@/lib/destinations';

/** How the amounts of a page were worked out: where each part comes from, and from when it is. */
export default function CostSources({ country, city, title = '이 금액은 이렇게 계산했어요' }: { country: string; city?: City; title?: string }) {
  const route = (city ?? mainCities(country)[0]).iata;
  const src = groundSource(country, city);
  const nameKR = getCountryByCode(country)?.nameKR ?? '';
  const nights = routeFares(route)?.nights;
  const survey = <><a href={src.url} rel="noopener" target="_blank" className="text-indigo-300 underline hover:text-indigo-200">{src.org} 조사</a>({src.year})</>;

  return (
    <details className="rounded-2xl border border-slate-700/60 bg-slate-800/40 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold text-slate-200">{title}</summary>
      <dl className="mt-3 space-y-3 text-xs leading-relaxed text-slate-300 break-keep">
        <div>
          <dt className="font-semibold text-slate-100">항공권</dt>
          <dd>
            인천 출발 {nights ? `${nights}박 ` : ''}왕복 1인 요금이에요. 마이리얼트립에서 {koDate(FARES_CHECKED_AT)}에 조회했고, 연휴를 뺀 보통 날의 중간값을 써요.
            알뜰은 {fareKind(route, 'budget')}, 표준은 {fareKind(route, 'standard')}, 프리미엄은 {fareKind(route, 'luxury')} 기준이에요.
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-100">숙소</dt>
          <dd>
            두 명이 쓰는 방 하나의 1박 요금(세금 포함)이에요. 마이리얼트립에서 {koDate(STAYS_CHECKED_AT)}에 조회했어요. 같은 호텔을 여러 달에 조회해
            달마다 오르내리는 폭을 반영했고, 달을 정하지 않으면 1년의 중간값을 써요. 알뜰은 평점 4점 이상인 3성급 이하 숙소(민박·호스텔 포함) 가운데 싼 편, 표준은 3성급과 4성급의 중간, 프리미엄은 5성급 중간값이에요.
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-100">식비·교통·입장료·쇼핑</dt>
          <dd>
            {src.from
              ? <>{nameKR}에서 한국인이 쓴 돈을 따로 조사한 자료가 없어서, {getCountryByCode(src.from)?.nameKR} {survey}의 한국인 지출에 두 나라의 물가 차이(세계은행 자료)를 반영했어요.</>
              : <>{survey}에서 한국인 방문객이 하룻밤에 쓴 돈이에요.</>}
            {src.note && <> {src.note}</>}
            {' '}이 금액을 표준으로 보고, 알뜰은 {Math.round(GROUND_LEVEL.budget * 100)}%, 프리미엄은 {GROUND_LEVEL.luxury}배로 잡았어요.
          </dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-100">환율</dt>
          <dd>외화로 조사한 금액은 {koDate(BASE_RATES_AT)} 환율로 바꿨어요. <RateCredit className="text-indigo-300 underline hover:text-indigo-200" /></dd>
        </div>
      </dl>
    </details>
  );
}
