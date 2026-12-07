// 연예인·예능이 다녀온 해외 여행지 (2026).
// 규칙: 기사로 확인된 내용만 넣는다. 모든 항목에 기사 출처·날짜를 단다.
// 마지막 확인: 2026-12-07.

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
    id: 'panibottle-leeseokhoon-norway-2026',
    who: '빠니보틀·이석훈',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-12-05',
    place: '핀세역, 노르웨이',
    countryCode: 'NO',
    spots: ['핀세역 (기차 정차 7분)'],
    note: '정차 7분인 핀세역에서 커피 6잔을 주문했다가 출발 직전까지 한 잔도 안 나와 기차를 향해 전력 질주했다.',
    searchKeyword: '노르웨이 기차',
    sources: [
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16294206', date: '2026-12-05' },
      { label: 'iMBC 연예', url: 'http://enews.imbc.com/News/RetrieveNewsInfo/527164', date: '2026-12-05' },
    ],
  },
  {
    id: 'kwaktube-parksungwoong-namibia-2026',
    who: '곽튜브·박성웅',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-12-05',
    place: '월비스 베이·샌드위치 하버, 나미비아',
    countryCode: 'NA',
    spots: ['샌드위치 하버 사막 투어 (예약)', '월비스 베이'],
    note: '전용 차량 두 대의 VVIP 사막 투어를 잡았지만, 가이드가 예약한 샌드위치 하버 대신 월비스 베이로 가며 추가금을 요구했다.',
    searchKeyword: '나미비아',
    sources: [
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16294206', date: '2026-12-05' },
      { label: '스포츠동아', url: 'https://sports.donga.com/ent/article/all/20261205/135147578/1', date: '2026-12-05' },
    ],
  },
  {
    id: 'wonji-choijisu-botswana-2026',
    who: '원지·최지수',
    show: '지구마불 세계여행4',
    channel: 'ENA',
    aired: '2026-12-05',
    place: '보츠와나·빅토리아 폭포',
    countryCode: 'BW',
    spots: ['빅토리아 폭포 (폭 약 1.7km, 낙차 108m)', '번지점프'],
    note: '원지가 15년 전 처음 혼자 떠났던 보츠와나를 다시 찾은 여행. 빅토리아 폭포를 보고 최지수가 생애 첫 번지점프에 도전했다.',
    searchKeyword: '빅토리아 폭포',
    sources: [
      { label: '톱스타뉴스', url: 'https://www.topstarnews.net/news/articleView.html?idxno=16292960', date: '2026-12-04' },
      { label: 'iMBC 연예', url: 'http://enews.imbc.com/News/RetrieveNewsInfo/527162', date: '2026-12-05' },
    ],
  },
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

export const CELEB_CHECKED_AT = '2026-12-07';
