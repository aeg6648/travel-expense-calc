// Travel tips in the sidebar of the home page, one at a time.
//
// General advice only. Percentages, prices and rules change and need a source:
// those belong in lib/advisories.ts with the day they were checked. The one
// exception is measured by ourselves (weekdays in data/fares.json).

export interface TravelTip {
  id: string;
  emoji: string;
  category: string; // 준비 · 현지 · 돈 · 교통 · 안전 · 문화 · 감성
  title: string;
  body: string;
}

export const TRAVEL_TIPS: TravelTip[] = [
  { id: 'esim',       emoji: '📱', category: '준비', title: 'eSIM은 출국 전에 설치',      body: '유심을 갈아 끼울 필요 없이 QR 코드로 설치해요. 내 폰이 eSIM을 지원하는지 먼저 확인하세요.' },
  { id: 'customs',    emoji: '🛃', category: '현지', title: '입국 신고는 온라인으로 먼저', body: '일본 Visit Japan Web, 태국 TDAC, 싱가포르 SG Arrival Card는 출발 전에 미리 작성할 수 있어요.' },
  { id: 'cash',       emoji: '💳', category: '돈',   title: '해외 결제 카드는 2장',       body: '한 장이 막혀도 다른 한 장으로 결제할 수 있게, 지갑과 가방에 나눠 넣어 두세요.' },
  { id: 'rainy',      emoji: '☔️', category: '준비', title: '우기에는 오전에 움직이기',   body: '오후에 소나기가 자주 오는 지역은 오전에 야외, 오후에 실내로 나누면 일정이 덜 틀어져요.' },
  { id: 'taxi',       emoji: '🚖', category: '교통', title: '택시는 앱으로',             body: '동남아는 Grab, 중국은 DiDi처럼 앱으로 부르면 타기 전에 요금을 알 수 있어요.' },
  { id: 'peak',       emoji: '📆', category: '돈',   title: '요일보다 연휴부터 피하기', body: '3박 4일 일본은 목요일 출발이 보통 날보다 13% 비싸고, 다른 지역은 요일 차이가 거의 없었어요(2026년 12월 조회). 연휴 앞뒤를 피하는 쪽이 훨씬 커요.' },
  { id: 'scam',       emoji: '🛡️', category: '안전', title: '먼저 건네는 물건은 받지 않기', body: '팔찌를 채워 주거나 사진을 찍어 주겠다며 다가온 뒤 돈을 요구하는 일이 있어요. 짧게 거절하고 지나가세요.' },
  { id: 'water',      emoji: '💧', category: '현지', title: '첫날은 생수와 익힌 음식',    body: '물갈이를 하는 편이라면 첫날은 얼음과 날음식을 피하고, 지사제를 챙겨 가세요.' },
  { id: 'metro',      emoji: '🚇', category: '교통', title: '교통카드는 공항에서',        body: 'Suica, 이지카드, 옥토퍼스처럼 충전해서 쓰는 카드는 공항에서 바로 살 수 있어요.' },
  { id: 'snap',       emoji: '📸', category: '감성', title: '사진은 해 뜬 직후',          body: '유명한 곳도 이른 아침에는 한산해요. 야경은 해가 지고 하늘이 아직 파란 때가 가장 예뻐요.' },
  { id: 'tip',        emoji: '🍴', category: '문화', title: '팁은 나라마다 달라요',       body: '미국 식당에서는 팁이 거의 필수이고 일본은 주지 않아요. 유럽은 계산서에 봉사료가 있는지 먼저 보세요.' },
  { id: 'lounge',     emoji: '🛋️', category: '돈',   title: '경유가 길면 라운지 확인',    body: '갖고 있는 신용카드에 공항 라운지 무료 이용이 들어 있는지 출발 전에 확인해 보세요.' },
  { id: 'walk',       emoji: '👟', category: '준비', title: '신발은 신던 걸로',           body: '하루에 2만 보도 걷게 돼요. 새 신발은 출발 전에 며칠 신어 길들이고 가세요.' },
  { id: 'docs',       emoji: '🗂️', category: '준비', title: '여권 사본 따로 보관',        body: '여권 사진 면을 클라우드와 메신저에 하나씩 저장해 두면 잃어버렸을 때 영사관 처리가 수월해요.' },
  { id: 'earlycheck', emoji: '🏨', category: '현지', title: '얼리 체크인은 미리 묻기',    body: '도착 시간을 호텔에 먼저 알려 주세요. 방이 비어 있으면 일찍 들여보내 주거나 짐을 맡아 줘요.' },
  { id: 'season',     emoji: '🌸', category: '감성', title: '벚꽃·단풍은 해마다 달라요',  body: '예보와 함께 작년 같은 주에 올라온 사진을 보면 절정이 언제인지 감이 와요.' },
  { id: 'nightbus',   emoji: '🚌', category: '교통', title: '밤에 이동하면 숙박비가 줄어요', body: '야간 버스나 침대 열차로 도시를 옮기면 하루 숙박비를 아끼고 낮 시간도 벌어요.' },
  { id: 'lostcard',   emoji: '📞', category: '안전', title: '카드 분실신고 번호 저장',    body: '카드를 잃어버리면 뒷면의 번호도 같이 사라져요. 해외에서 거는 번호를 폰에 저장해 두세요.' },
  { id: 'offline',    emoji: '🗺️', category: '준비', title: '오프라인 지도 받아두기',     body: '구글 지도에서 도시 지도를 내려받으면 인터넷이 끊겨도 길을 찾을 수 있어요.' },
  { id: 'vibe',       emoji: '🎧', category: '감성', title: '여행지 영화 한 편 보고 가기', body: '배경이 된 영화나 드라마를 보고 가면 같은 골목도 다르게 보여요.' },
];