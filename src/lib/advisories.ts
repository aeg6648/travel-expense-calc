// Non-seasonal travel advisories. Keep only items with a checked source and
// a check date in `cta`; seasonal copy lives in lib/season.ts.

export interface TravelAdvisory {
  id: string;
  kind: 'recommend' | 'alert';
  emoji: string;
  title: string;
  body: string;
  cta?: string;
}

export const TRAVEL_ADVISORIES: TravelAdvisory[] = [
  {
    id: 'eu-ees',
    kind: 'alert',
    emoji: '🛂',
    title: '유럽 입국: EES 전면 시행',
    body: '2026년 4월 10일부터 솅겐 29개국 입국 시 여권 도장 대신 지문 4개와 얼굴 사진을 등록해요. 첫 입국 때 줄이 길 수 있으니 환승 시간을 넉넉히 잡으세요.',
    cta: '출처: EU 집행위원회 · 2026.11 확인',
  },
  {
    id: 'eu-etias',
    kind: 'alert',
    emoji: '⚠️',
    title: 'ETIAS는 아직 신청받지 않아요',
    body: '2026년 12월 24일 기준 유럽 ETIAS는 시행 전이고 신청도 받지 않아요. 시스템을 만드는 EU 기관(eu-LISA)은 12월 4일 "2027년 시행을 목표로 준비 중"이라고 밝혔지만 날짜는 정해지지 않았고, 시작일은 몇 달 전에 공지한다고 해요. 돈을 받는 "ETIAS 신청 대행" 사이트는 비공식이니 주의하세요.',
    cta: '출처: travel-europe.europa.eu · eu-LISA 2026.12.4 발표 · 2026.12.24 확인',
  },
  {
    id: 'free-cancel',
    kind: 'recommend',
    emoji: '🧾',
    title: '무료취소 숙소로 먼저 잡기',
    body: '가격이 자주 바뀌는 시즌엔 무료취소 숙소로 먼저 잡아두고, 출발 2~3주 전 실시간 최저가를 다시 확인해 갈아타는 게 가장 안전해요.',
  },
];
