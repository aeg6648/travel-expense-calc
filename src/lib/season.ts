// Month-aware copy and destination picks. Everything that used to be a
// hard-coded "7~8월 성수기" message now derives from the current month (KST).

export type SeasonKey = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SeasonPick {
  city: string;     // City.slug
  emoji: string;
  reason: string;
}

export interface MonthGuide {
  month: number;         // 1-12
  season: SeasonKey;
  label: string;         // "11월 · 늦가을"
  headline: string;      // hero line
  sub: string;
  picks: SeasonPick[];
  avoid: { label: string; reason: string }[];
  alert: { emoji: string; title: string; body: string };
  /** country codes that are "in season" this month (for badges/sorting) */
  inSeason: string[];
}

export const MONTH_GUIDES: MonthGuide[] = [
  {
    month: 1, season: 'winter', label: '1월 · 한겨울',
    headline: '한겨울엔 따뜻한 남쪽, 아니면 아예 눈 속으로',
    sub: '동남아는 건기 한가운데, 일본은 온천과 설경이 제철이에요.',
    picks: [
      { city: 'cebu', emoji: '🏝️', reason: '건기라 바다가 가장 맑은 시기' },
      { city: 'bangkok', emoji: '🌤️', reason: '연중 가장 선선한 건기(30°C 안팎)' },
      { city: 'sapporo', emoji: '❄️', reason: '설경·온천, 2월 눈축제 전 비교적 한산' },
      { city: 'taipei', emoji: '♨️', reason: '베이터우 온천, 비행 2시간대' },
      { city: 'sydney', emoji: '☀️', reason: '남반구 한여름 해변 시즌' },
    ],
    avoid: [
      { label: '1월 1~5일 출발', reason: '연말연시 성수기 끝자락이라 항공권이 비싸요' },
      { label: '발리', reason: '우기(11~3월)라 스콜이 잦아요' },
    ],
    alert: { emoji: '🧧', title: '설 연휴 항공권', body: '2027년 설 연휴는 2월 6~9일이에요. 설 연휴 출발편은 6~8주 전부터 비싸져서 1월에는 이미 오른 경우가 많아요. 연휴를 피해 하루만 당겨도 차이가 커요.' },
    inSeason: ['PH', 'TH', 'VN', 'JP', 'TW', 'AU', 'NZ', 'SG', 'MY'],
  },
  {
    month: 2, season: 'winter', label: '2월 · 늦겨울',
    headline: '겨울 끝물, 남국의 건기와 북쪽의 눈축제',
    sub: '동남아 건기는 계속되고, 삿포로는 눈축제(2월 초) 시즌이에요.',
    picks: [
      { city: 'sapporo', emoji: '⛄', reason: '삿포로 눈축제(보통 2월 초)' },
      { city: 'danang', emoji: '🏖️', reason: '우기 끝, 선선한 건기 초입' },
      { city: 'phuquoc', emoji: '🏝️', reason: '건기 절정, 바다가 잔잔' },
      { city: 'kotakinabalu', emoji: '🌅', reason: '건기 시작, 석양 투어 제철' },
      { city: 'auckland', emoji: '🥝', reason: '남반구 여름 끝, 날씨 가장 안정' },
    ],
    avoid: [
      { label: '설 연휴 출발', reason: '연휴 항공권 할증이 가장 큰 시기' },
      { label: '발리', reason: '아직 우기예요' },
    ],
    alert: { emoji: '🎿', title: '스키·눈축제 숙소', body: '삿포로 눈축제 주간 숙소는 평소의 2배 가까이 올라요. 오타루·신치토세 근처도 같이 보세요.' },
    inSeason: ['JP', 'VN', 'TH', 'PH', 'MY', 'NZ', 'AU', 'SG'],
  },
  {
    month: 3, season: 'spring', label: '3월 · 초봄',
    headline: '벚꽃 앞당겨 보기, 혹은 동남아 건기 막차',
    sub: '규슈·오키나와부터 벚꽃이 피고, 동남아는 우기 전 마지막 건기예요.',
    picks: [
      { city: 'fukuoka', emoji: '🌸', reason: '3월 하순 벚꽃, 비행 1시간대' },
      { city: 'taipei', emoji: '🌷', reason: '우기 전 선선한 봄' },
      { city: 'hanoi', emoji: '🍜', reason: '안개 낀 늦겨울 지나 쾌적' },
      { city: 'singapore', emoji: '🌆', reason: '연중 비 적은 편인 시기' },
      { city: 'kyoto', emoji: '🌸', reason: '3월 말~4월 초 벚꽃 피크' },
    ],
    avoid: [
      { label: '교토 벚꽃 주말', reason: '숙소가 가장 먼저 동나는 주간이에요' },
    ],
    alert: { emoji: '🌸', title: '벚꽃 예보 오차', body: '벚꽃 개화는 해마다 1주일 정도 오차가 나요. 일정은 3월 말~4월 초 사이로 넉넉히 잡으세요.' },
    inSeason: ['JP', 'TW', 'VN', 'SG', 'TH', 'PH', 'MY'],
  },
  {
    month: 4, season: 'spring', label: '4월 · 봄',
    headline: '봄꽃 시즌, 유럽도 비수기 끝 직전이에요',
    sub: '일본 벚꽃 피크와 유럽의 쾌적한 봄, 태국은 송끄란 축제예요.',
    picks: [
      { city: 'tokyo', emoji: '🌸', reason: '4월 초 벚꽃 피크' },
      { city: 'paris', emoji: '🥐', reason: '성수기 전, 날씨 풀리는 봄' },
      { city: 'istanbul', emoji: '🌷', reason: '튤립 축제 시즌' },
      { city: 'bangkok', emoji: '💦', reason: '송끄란(4/13~15) 물축제' },
      { city: 'taipei', emoji: '🍵', reason: '덥기 전 마지막 쾌적한 달' },
    ],
    avoid: [
      { label: '동남아 내륙', reason: '연중 가장 더운 달(35°C 이상)' },
    ],
    alert: { emoji: '🗓️', title: '5월 황금연휴 예약', body: '5월 초 연휴 항공권은 4월이면 이미 비싸져요. 지금이 마지노선이에요.' },
    inSeason: ['JP', 'FR', 'TR', 'TW', 'IT', 'ES', 'GR', 'NL', 'CZ'],
  },
  {
    month: 5, season: 'spring', label: '5월 · 늦봄',
    headline: '유럽 가기 가장 좋은 달, 발리는 건기 시작',
    sub: '유럽은 덥지도 붐비지도 않고, 발리는 건기가 시작돼요.',
    picks: [
      { city: 'prague', emoji: '🏰', reason: '성수기 전 가장 쾌적한 시기' },
      { city: 'barcelona', emoji: '🌞', reason: '해변 시즌 시작, 아직 덜 붐빔' },
      { city: 'bali', emoji: '🌺', reason: '건기 시작(5~9월)' },
      { city: 'dubrovnik', emoji: '⛵', reason: '여름 크루즈 인파 전' },
      { city: 'ulaanbaatar', emoji: '🐎', reason: '5월 말부터 초원 여행 시즌' },
    ],
    avoid: [
      { label: '5월 초 연휴', reason: '근로자의날~어린이날 항공권 급등' },
      { label: '일본 골든위크(4/29~5/5)', reason: '현지 숙소·관광지 혼잡' },
    ],
    alert: { emoji: '⚠️', title: '황금연휴 주의', body: '5월 초 연휴 항공권은 평소보다 최대 80% 비싸요. 연휴 직후 출발이 같은 일정 최저가예요.' },
    inSeason: ['CZ', 'ES', 'ID', 'HR', 'FR', 'IT', 'GR', 'DE', 'NL', 'GB', 'MN', 'TR'],
  },
  {
    month: 6, season: 'summer', label: '6월 · 초여름',
    headline: '장마는 피해서, 시원한 북쪽이나 건기 섬으로',
    sub: '일본·대만은 장마철, 발리와 북쪽 고원이 답이에요.',
    picks: [
      { city: 'bali', emoji: '🏄', reason: '건기 한가운데, 서핑 시즌' },
      { city: 'ulaanbaatar', emoji: '⛺', reason: '초원 캠핑 시즌 시작' },
      { city: 'vancouver', emoji: '🌲', reason: '맑은 날이 이어지는 초여름' },
      { city: 'interlaken', emoji: '🏔️', reason: '하이킹 시즌 개막' },
      { city: 'sapporo', emoji: '💜', reason: '장마가 없는 홋카이도' },
    ],
    avoid: [
      { label: '일본 본섬·대만', reason: '장마(6월~7월 중순)' },
      { label: '동남아 서해안', reason: '우기 시작(푸켓·다낭 일부)' },
    ],
    alert: { emoji: '☔', title: '장마철 주의', body: '6월 일본·대만은 장마예요. 실내 일정 비중을 높이거나 홋카이도로 돌리세요.' },
    inSeason: ['ID', 'MN', 'CA', 'CH', 'GB', 'HR', 'GR', 'DE', 'CZ', 'NL'],
  },
  {
    month: 7, season: 'summer', label: '7월 · 한여름',
    headline: '여름 성수기, 시원한 곳으로 피서 가기',
    sub: '7월 중순부터 성수기 요금이에요. 시원한 고원·북쪽이 인기예요.',
    picks: [
      { city: 'ulaanbaatar', emoji: '🐎', reason: '나담 축제(7월 중순)' },
      { city: 'sapporo', emoji: '🌻', reason: '평균 25°C 안팎, 라벤더 시즌' },
      { city: 'interlaken', emoji: '🚠', reason: '알프스 하이킹 최적기' },
      { city: 'bali', emoji: '🌅', reason: '건기, 습도 낮음' },
      { city: 'vancouver', emoji: '🐋', reason: '고래 관찰 시즌' },
    ],
    avoid: [
      { label: '7/15~8/20 출발', reason: '여름 성수기로 항공권이 평소의 1.5배' },
      { label: '남유럽 내륙', reason: '폭염(40°C 안팎) 잦음' },
      { label: '동남아', reason: '우기라 스콜이 매일 와요' },
    ],
    alert: { emoji: '🔥', title: '여름 성수기', body: '7~8월 일본·유럽 숙박은 평소의 2배 가까이 올라요. 예산을 30% 여유 있게 잡으세요.' },
    inSeason: ['MN', 'CH', 'ID', 'CA', 'GB', 'NL', 'DE', 'CZ', 'HR', 'GR'],
  },
  {
    month: 8, season: 'summer', label: '8월 · 늦여름',
    headline: '휴가 피크, 태풍 경로는 피해서',
    sub: '대만·오키나와는 태풍 시즌이에요. 고원과 남반구 스키장이 대안이에요.',
    picks: [
      { city: 'sapporo', emoji: '🌾', reason: '본섬보다 10°C 시원' },
      { city: 'bali', emoji: '🏝️', reason: '건기 막바지' },
      { city: 'queenstown', emoji: '🎿', reason: '남반구 스키 시즌' },
      { city: 'zurich', emoji: '🏞️', reason: '호수·알프스 여름 시즌' },
      { city: 'ulaanbaatar', emoji: '🌌', reason: '고비 사막 별 투어' },
    ],
    avoid: [
      { label: '오키나와·대만', reason: '태풍 시즌(8~9월)' },
      { label: '8월 중순 이전 출발', reason: '성수기 요금 구간' },
    ],
    alert: { emoji: '🌀', title: '태풍 시즌', body: '8~9월 대만·오키나와·필리핀은 태풍 결항이 잦아요. 무료취소 숙소와 여행자보험을 챙기세요.' },
    inSeason: ['JP', 'ID', 'NZ', 'CH', 'MN', 'CA', 'NL', 'GB', 'DE'],
  },
  {
    month: 9, season: 'autumn', label: '9월 · 초가을',
    headline: '성수기 끝, 유럽이 다시 한산해지는 달',
    sub: '유럽은 인파가 빠지고, 캐나다는 단풍이 시작돼요.',
    picks: [
      { city: 'rome', emoji: '🍝', reason: '더위 꺾이고 인파 감소' },
      { city: 'santorini', emoji: '🌊', reason: '바다는 따뜻, 가격은 내려감' },
      { city: 'bali', emoji: '🌴', reason: '건기 마지막 달' },
      { city: 'toronto', emoji: '🍁', reason: '9월 말 단풍 시작' },
      { city: 'istanbul', emoji: '🕌', reason: '선선해지는 가을' },
    ],
    avoid: [
      { label: '추석 연휴', reason: '연휴 출발 항공권 급등' },
      { label: '대만·오키나와', reason: '태풍 시즌' },
    ],
    alert: { emoji: '🌕', title: '추석 연휴 항공권', body: '추석 연휴 출발은 평소의 2배 가까이 올라요. 연휴 직후 출발이 가장 저렴해요.' },
    inSeason: ['IT', 'GR', 'ID', 'CA', 'TR', 'ES', 'FR', 'HR', 'CZ', 'DE'],
  },
  {
    month: 10, season: 'autumn', label: '10월 · 가을',
    headline: '여행하기 가장 좋은 달, 단풍과 선선한 날씨',
    sub: '캐나다 단풍 절정, 대만·일본은 날씨가 가장 좋아요.',
    picks: [
      { city: 'taipei', emoji: '🍵', reason: '태풍 지나고 쾌적한 가을' },
      { city: 'osaka', emoji: '🎃', reason: '더위 끝, 맑은 날 많음' },
      { city: 'toronto', emoji: '🍁', reason: '나이아가라 단풍 절정(10월 초)' },
      { city: 'prague', emoji: '🍺', reason: '가을 색 든 구시가' },
      { city: 'dubai', emoji: '🐪', reason: '더위 꺾이는 시즌 시작' },
    ],
    avoid: [
      { label: '10월 초 연휴', reason: '개천절·한글날 연휴 항공권 급등' },
      { label: '다낭·호이안', reason: '우기·홍수 시즌(10~12월)' },
    ],
    alert: { emoji: '⚠️', title: '10월 연휴 주의', body: '개천절·한글날 연휴 출발편은 일찍 마감돼요. 평일 출발로 하루만 옮겨도 20~30% 싸져요.' },
    inSeason: ['TW', 'JP', 'CA', 'CZ', 'AE', 'TR', 'IT', 'ES', 'EG', 'MA', 'GR'],
  },
  {
    month: 11, season: 'autumn', label: '11월 · 늦가을',
    headline: '교토 단풍 아니면 방콕 건기, 11월의 두 갈래',
    sub: '일본은 단풍 절정, 태국·베트남 남부는 건기가 시작돼요. 성수기 전 가격이에요.',
    picks: [
      { city: 'kyoto', emoji: '🍁', reason: '11월 중·하순 단풍 절정' },
      { city: 'bangkok', emoji: '🌤️', reason: '건기 시작, 습도 뚝' },
      { city: 'chiangmai', emoji: '🏮', reason: '이펭(풍등) 축제 시즌' },
      { city: 'hochiminh', emoji: '🛵', reason: '남부 건기 시작' },
      { city: 'dubai', emoji: '🏜️', reason: '야외 활동 가능한 25~30°C' },
    ],
    avoid: [
      { label: '다낭·나트랑', reason: '중부 베트남 우기·홍수 시즌' },
      { label: '발리', reason: '우기 시작' },
    ],
    alert: { emoji: '🍁', title: '단풍·연말 전 막차', body: '12월 23일 이후 연말 성수기 전, 11월이 일본·동남아 최저가 구간이에요.' },
    inSeason: ['JP', 'TH', 'AE', 'TW', 'EG', 'MA', 'SG', 'MY', 'IN', 'NP'],
  },
  {
    month: 12, season: 'winter', label: '12월 · 초겨울',
    headline: '겨울엔 동남아 건기 아니면 일본 온천',
    sub: '동남아 대부분이 건기에 들어서고, 일본은 온천·일루미네이션 시즌이에요.',
    picks: [
      { city: 'cebu', emoji: '🏝️', reason: '건기 시작, 바다가 맑아짐' },
      { city: 'phuquoc', emoji: '🌴', reason: '건기, 파도 잔잔' },
      { city: 'sapporo', emoji: '♨️', reason: '설경 온천·스키 시즌' },
      { city: 'munich', emoji: '🎄', reason: '크리스마스 마켓' },
      { city: 'bangkok', emoji: '☀️', reason: '연중 가장 쾌적한 건기' },
    ],
    avoid: [
      { label: '12/23~1/5 출발', reason: '연말 성수기로 항공권 1.5배 이상' },
      { label: '발리', reason: '우기 한가운데' },
    ],
    alert: { emoji: '🎄', title: '연말 성수기', body: '12월 23일~1월 5일 출발편은 평소의 1.5배 이상이에요. 12월 초중순 출발이 같은 겨울 최저가예요.' },
    inSeason: ['PH', 'VN', 'TH', 'JP', 'DE', 'CZ', 'TW', 'AU', 'MY', 'SG', 'AE'],
  },
];

/** Current month (1-12) in Korea, regardless of server/client timezone. */
export function koreaMonth(d: Date = new Date()): number {
  const kst = new Date(d.getTime() + 9 * 3600 * 1000);
  return kst.getUTCMonth() + 1;
}

export function getMonthGuide(month?: number): MonthGuide {
  const m = month ?? koreaMonth();
  return MONTH_GUIDES[(m - 1 + 12) % 12];
}

export function isInSeason(countryCode: string, month?: number): boolean {
  return getMonthGuide(month).inSeason.includes(countryCode);
}

export const SEASON_LABEL: Record<SeasonKey, string> = {
  spring: '봄', summer: '여름', autumn: '가을', winter: '겨울',
};

/** WMO weather code → short Korean label + emoji (Open-Meteo). */
export function weatherLabel(code: number | null | undefined): { emoji: string; label: string } {
  if (code === null || code === undefined) return { emoji: '🌡️', label: '' };
  if (code === 0) return { emoji: '☀️', label: '맑음' };
  if (code <= 2) return { emoji: '🌤️', label: '구름 조금' };
  if (code === 3) return { emoji: '☁️', label: '흐림' };
  if (code <= 48) return { emoji: '🌫️', label: '안개' };
  if (code <= 57) return { emoji: '🌦️', label: '이슬비' };
  if (code <= 67) return { emoji: '🌧️', label: '비' };
  if (code <= 77) return { emoji: '❄️', label: '눈' };
  if (code <= 82) return { emoji: '🌧️', label: '소나기' };
  if (code <= 86) return { emoji: '🌨️', label: '눈 소나기' };
  return { emoji: '⛈️', label: '뇌우' };
}
