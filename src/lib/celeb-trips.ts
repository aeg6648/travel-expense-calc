// 연예인·예능이 다녀온 해외 여행지 (2026).
// 규칙: 기사로 확인된 내용만 넣는다. 모든 항목에 기사 출처·날짜를 단다.
// 마지막 확인: 2026-11-30.

export interface CelebTrip {
  id: string;
  who: string;            // 출연자
  show: string;           // 프로그램
  channel: string;
  aired: string;          // 방송(공개)일 YYYY-MM-DD
  place: string;          // 표시용 "도시/지역, 나라"
  countryCode: string;    // country-photos / flags
  spots: string[];        // 방송에 나온 장소·활동
  note: string;           // 한 줄 요약 (기사 내용 범위 안에서)
  citySlug?: string;      // 트립비 경비 페이지가 있으면
  cityLabel?: string;     // 경비 페이지가 근처 도시 기준일 때 설명
  searchKeyword: string;  // 투어·숙소 검색용
  sources: { label: string; url: string; date: string }[];
}

export const CELEB_TRIPS: CelebTrip[] = [
  {
    id: 'wonji-cheonwoohee-jiuzhaigou-2026',
    who: '원지·천우희',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-11-21',
    place: '구채구, 중국 쓰촨성',
    countryCode: 'CN',
    spots: ['구채구 (해발 약 3,000m 세계자연유산)', '장해 (구채구에서 가장 넓은 호수)'],
    note: '천우희가 "중국 오면 꼭 한 번 가 보고 싶었던 곳"이라고 꼽은 구채구. 호수를 보다가 갑자기 몰려든 인파에 갇히는 상황도 격었다.',
    searchKeyword: '구채구',
    sources: [
      { label: '스타뉴스', url: 'https://www.starnewskorea.com/broadcast-show/2026/11/20/2026112010282326789', date: '2026-11-20' },
      { label: 'iMBC 연예', url: 'https://enews.imbc.com/News/RetrieveNewsInfo/525573', date: '2026-11-21' },
    ],
  },
  {
    id: 'kwaktube-jangdongyoon-india-2026',
    who: '곽튜브·장동윤',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-11-21',
    place: '뉴델리·라다크(레), 인도',
    countryCode: 'IN',
    spots: ['뉴델리 현지 미용실 풀케어 (11/14 방송)', '라다크 레 (해발 약 3,500m, 바이커들의 성지)'],
    note: '히말라야 바이크 여행을 하러 라다크에 갔지만 곽튜브가 레 도착 직후 고산지대 증상으로 산소호흡기를 찼다.',
    citySlug: 'delhi',
    cityLabel: '델리 기준',
    searchKeyword: '라다크',
    sources: [
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16276311', date: '2026-11-14' },
      { label: '스타뉴스', url: 'https://www.starnewskorea.com/broadcast-show/2026/11/20/2026112010282326789', date: '2026-11-20' },
    ],
  },
  {
    id: 'panibottle-kyuhyun-uk-2026',
    who: '빠니보틀·규현',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-11-21',
    place: '폰트커실트 수로교·세븐 시스터즈, 영국',
    countryCode: 'GB',
    spots: ['폰트커실트 수로교 카누', '세븐 시스터즈 해안 절벽'],
    note: '영국 여행 마지막 날, 높은 수로교 위 운하를 따라 직접 노를 저어 이동했고 해안 절경 세븐 시스터즈로 마무리했다.',
    citySlug: 'london',
    cityLabel: '런던 기준',
    searchKeyword: '세븐 시스터즈',
    sources: [
      { label: '한스경제', url: 'http://www.hansbiz.co.kr/news/articleView.html?idxno=885771', date: '2026-11-21' },
      { label: '스타뉴스', url: 'https://www.starnewskorea.com/broadcast-show/2026/11/20/2026112010282326789', date: '2026-11-20' },
    ],
  },
  {
    id: 'kwaktube-nz-2026',
    who: '곽튜브',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-10-17',
    place: '뉴질랜드',
    countryCode: 'NZ',
    spots: ['빙하 헬기 투어', '프라이빗 온천'],
    note: '20시간 넘게 날아가 빙하 투어를 잡았지만 기상 악화로 취소, 플랜 B로 온천과 헬기 투어에 다시 도전했다.',
    citySlug: 'queenstown',
    cityLabel: '퀸스타운 기준',
    searchKeyword: '뉴질랜드 빙하',
    sources: [
      { label: '위키트리', url: 'https://www.wikitree.co.kr/articles/1167128', date: '2026-10-18' },
      { label: '비즈엔터', url: 'https://enter.etoday.co.kr/news/view/304211', date: '2026-10-24' },
    ],
  },
  {
    id: 'wonji-singapore-2026',
    who: '원지',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-10-17',
    place: '싱가포르',
    countryCode: 'SG',
    spots: ['센토사섬 집라인 (높이 75m·길이 450m)', '카야 토스트', '칠리 크랩', '머라이언 공원'],
    note: '"성장일기"를 주제로 평소 피하던 액티비티에 도전. 현지인에게 맛집 3곳을 추천받는 미션도 했다.',
    citySlug: 'singapore',
    searchKeyword: '센토사',
    sources: [
      { label: '위키트리', url: 'https://www.wikitree.co.kr/articles/1167128', date: '2026-10-18' },
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16256520', date: '2026-10-24' },
    ],
  },
  {
    id: 'panibottle-maldives-2026',
    who: '빠니보틀',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-10-17',
    place: '몰디브 바두섬',
    countryCode: 'MV',
    spots: ['발광 플랑크톤 밤바다', '너스샤크 스노클링'],
    note: '비행기 4번, 배 3번을 갈아타며 29시간 이동. 발광 플랑크톤 촬영은 실패했지만 상어 떼 사이를 헤엄쳤다.',
    searchKeyword: '몰디브',
    sources: [
      { label: '위키트리', url: 'https://www.wikitree.co.kr/articles/1167128', date: '2026-10-18' },
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16256520', date: '2026-10-24' },
    ],
  },
  {
    id: 'jeonhyunmoo-kurashiki-2026',
    who: '전현무·이준·강미나',
    show: '디스이즈 현무로드',
    channel: 'MBN',
    aired: '2026-11-15',
    place: '구라시키, 일본 오카야마현',
    countryCode: 'JP',
    spots: ['오카야마현 구라시키'],
    note: '패키지가 아닌 현지 개척형 여행. 전현무와 이준이 구라시키에서 강미나와 합류했다.',
    citySlug: 'osaka',
    cityLabel: '간사이(오사카) 기준',
    searchKeyword: '구라시키',
    sources: [
      { label: '앳스타일', url: 'http://www.atstar1.com/news/articleView.html?idxno=6040631', date: '2026-11-12' },
    ],
  },
  {
    id: 'jeonhyunmoo-almaty-2026',
    who: '전현무',
    show: '나 혼자 산다',
    channel: 'MBC',
    aired: '2026-08-14',
    place: '알마티, 카자흐스탄',
    countryCode: 'KZ',
    spots: ['그린 바자르 (당근 김치)', '콜사이 호수'],
    note: '이틀 휴가에 공항에서 즉석으로 행선지를 정해 7시간 비행, 29시간 동안 알마티를 돌았다.',
    searchKeyword: '알마티',
    sources: [
      { label: '스타뉴스', url: 'https://www.starnewskorea.com/broadcast-show/2026/08/15/2026081501003042866', date: '2026-08-14' },
      { label: '텐아시아', url: 'https://www.tenasia.co.kr/article/2026081427624', date: '2026-08-14' },
    ],
  },
  {
    id: 'zico-taiwan-2026',
    who: '추성훈·김종국·지코',
    show: '상남자의 여행법 in 대만',
    channel: 'SBS Plus·MBN',
    aired: '2026-10-06',
    place: '대만',
    countryCode: 'TW',
    spots: ['대만 여행 (5월 일본 규슈 편에 이은 시즌)'],
    note: '추성훈·김종국에 지코가 막내로 합류한 대만 편.',
    citySlug: 'taipei',
    cityLabel: '타이베이 기준',
    searchKeyword: '대만',
    sources: [
      { label: '연합뉴스', url: 'https://www.yna.co.kr/view/AKR20260917045600005', date: '2026-09-17' },
    ],
  },
  {
    id: 'abc-tour-nhatrang-2026',
    who: '유빈·정혁·장준',
    show: '2026 ABC 투어 in 냐짱',
    channel: 'SBS Plus 유튜브',
    aired: '2026-08-05',
    place: '나트랑(냐짱), 베트남',
    countryCode: 'VN',
    spots: ['액티비티·뷔페·콘텐츠 코스를 출연자가 직접 설계'],
    note: '세 출연자가 A(액티비티)·B(뷔페)·C(콘텐츠)를 하나씩 맡아 나트랑 코스를 짰다.',
    citySlug: 'nhatrang',
    searchKeyword: '나트랑',
    sources: [
      { label: '뉴스핌', url: 'https://www.newspim.com/news/view/20260805000463', date: '2026-08-05' },
    ],
  },
  {
    id: 'tent-southfrance-2026',
    who: '텐트 밖은 유럽 출연진',
    show: '텐트 밖은 유럽 남프랑스 편',
    channel: 'tvN',
    aired: '2026-07-10',
    place: '니스·프로방스, 프랑스',
    countryCode: 'FR',
    spots: ['니스 프롬나드 데 장글레 (파란 의자)', '쿠르 살레야 꽃시장', '무스티에 생트 마리', '베르동 협곡'],
    note: '방송에 나온 남프랑스 코스. 니스에 숙소를 두고 무스티에 생트 마리·베르동 협곡은 당일 투어로 다녀오는 동선이 많다.',
    citySlug: 'nice',
    searchKeyword: '니스',
    sources: [
      { label: '에스콰이어 코리아', url: 'https://www.esquirekorea.co.kr/article/1905544', date: '2026-07-10' },
    ],
  },
  {
    id: 'cloy-iseltwald-2026',
    who: '현빈·손예진 (드라마 사랑의 불시착)',
    show: '사랑의 불시착 촬영지',
    channel: 'tvN',
    aired: '2026-09-29',
    place: '이젤트발트, 스위스',
    countryCode: 'CH',
    spots: ['브리엔츠 호수 나무 부두 (피아노 장면)', '인터라켄에서 버스로 약 20분'],
    note: '방문객이 몰리면서 부두에 개찰구가 생겼고, 부두 사진 촬영은 5스위스프랑 입장료가 있다.',
    citySlug: 'interlaken',
    searchKeyword: '인터라켄',
    sources: [
      { label: '뉴스와', url: 'https://news-wa.com/article/travel/tour-world/2026/09/29/20260929500081', date: '2026-09-29' },
    ],
  },
];

export const CELEB_CHECKED_AT = '2026-11-30';
