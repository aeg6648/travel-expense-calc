import { getCity } from '@/lib/destinations';
import { countryOf, estimateTrip } from '@/lib/estimate';
import { FARES_CHECKED_AT, averageLevel, dayFareFactor } from '@/lib/fares';
import { koDate, monthsText } from '@/lib/ko';
import { fareMonths } from '@/lib/month-facts';

/** The estimate of the city's own page, to the nearest 100,000 won. */
function about(slug: string, nights: number): string {
  const city = getCity(slug);
  if (!city) return '';
  const { total } = estimateTrip({ country: countryOf(city), city, nights, adults: 1, style: 'budget' });
  return `약 ${Math.round(total / 100_000) * 10}만원`;
}

const bangkok = getCity('bangkok')!;
const times = (n: number) => `${n.toFixed(1)}배`;

// Home page FAQ. Rendered visibly on the home page and mirrored there as
// FAQPage structured data — keep it home-only: /cost and other pages ship
// their own FAQPage, and a page must not carry two.
export const HOME_FAQ: { q: string; a: string }[] = [
  {
    q: '해외여행 경비는 어떻게 계산하나요?',
    a: '왕복 항공권은 노선마다, 숙소는 도시와 등급마다 마이리얼트립에서 조회한 요금을 쓰고, 식비·교통·입장료·쇼핑은 각 나라가 조사한 여행자 지출을 더해요. 예산·기간·인원·출발일을 바꾸면 바로 다시 계산하고, 도시를 고르면 오늘 기준 왕복 항공권과 숙소 최저가도 보여드려요.',
  },
  {
    q: '오사카 4박 5일 여행 경비는 얼마인가요?',
    a: `1인 알뜰 여행이면 ${about('osaka', 4)}으로 계산해요. 출발일에 따라 항공권이 가장 크게 달라지니, 트립비 오사카 4박 5일 페이지에서 오늘 기준 실시간 최저가를 확인하세요.`,
  },
  {
    q: '방콕 5박 6일 여행 경비는 얼마인가요?',
    a: `1인 알뜰 여행이면 ${about('bangkok', 5)}으로 계산해요. 비 오는 날은 1월에 평년 2일, 9월에 18일이고, 항공권은 ${monthsText(fareMonths(countryOf(bangkok), bangkok).cheapest)} 출발이 가장 싸요.`,
  },
  {
    q: '연휴·성수기에는 경비가 얼마나 오르나요?',
    a: `${koDate(FARES_CHECKED_AT)}에 조회한 일본 항공권은 설 연휴 첫날(2027년 2월 6일) 출발이 보통 날의 ${times(dayFareFactor('2027-02-06', 'jp'))}, 5월 2일 출발이 ${times(dayFareFactor('2027-05-02', 'jp'))}였어요. 여름 휴가철(7월 24일~8월 11일)은 평균 ${times(averageLevel('jp', '2027-07-24', '2027-08-11'))}로 연휴보다 덜 올라요. 출발일을 넣으면 그 날짜의 요금 수준으로 다시 계산해요.`,
  },
  {
    q: '일행과 예산을 같이 볼 수 있나요?',
    a: '찾은 결과와 예산 시뮬레이터에서 조정한 내용을 링크 하나로 카카오톡에 보낼 수 있어요. 받는 사람은 로그인 없이 같은 화면을 볼 수 있고, 시뮬레이터 결과는 구글 시트·노션·엑셀로 내보낼 수도 있어요.',
  },
];