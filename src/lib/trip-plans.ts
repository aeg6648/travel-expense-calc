// Ready-made itineraries ("완성 일정") shown at /course and /course/[slug].
//
// Content rules (same as the rest of the site):
// - Every price and opening time comes from a page we actually read on
//   PLAN_CHECKED_AT. Each stop carries its source.
// - If the official page does not state a fee, we say so instead of writing
//   "free". If two sources disagree, we show both and leave the amount out of
//   the total (`counted: false`).
// - Restaurant prices are not listed. Food and lodging come from the site's
//   cost model on the page, clearly labelled as estimates.
// Re-check monthly (weekly routine, first week of the month).

export const PLAN_CHECKED_AT = '2026-12-06';
/** Closures and price changes were looked up to the end of this month. */
export const PLAN_NOTICES_UNTIL = '2027-03-31';

/** KRW per one unit of local currency. open.er-api.com, 2026-12-05 update. */
export const PLAN_FX = { date: '2026-12-05', JPY: 8.2045, TWD: 39.942, VND: 0.05057 } as const;

export type PlanCurrency = 'JPY' | 'TWD' | 'VND';

export interface PlanSource {
  label: string;
  url: string;
  /** false = not the operator's or a government site; shown as "비공식". */
  official: boolean;
}

export interface PlanCost {
  /** Per adult, in local currency. */
  amount: number;
  cur: PlanCurrency;
  /** Display text when the plain amount would mislead (ranges, "부터"). */
  text?: string;
  /** false = optional, unofficial or disputed; left out of the total. */
  counted?: boolean;
}

export interface PlanStop {
  time: string;
  title: string;
  body: string;
  cost?: PlanCost;
  hours?: string;
  caution?: string;
  src?: PlanSource;
}

export interface PlanDay {
  title: string;
  stops: PlanStop[];
}

export interface TripPlan {
  slug: string;
  citySlug: string;
  nights: number;
  cur: PlanCurrency;
  /** Where to stay so the route works. */
  base: string;
  summary: string;
  days: PlanDay[];
  /** Closures and price changes between now and the end of March 2027. */
  notices: string[];
  /** Optional passes and add-ons, with sources. */
  extras: { text: string; src: PlanSource }[];
  /** What the confirmed total does not include. */
  notIncluded: string[];
}

const CUR_UNIT: Record<PlanCurrency, string> = { JPY: '엔', TWD: '대만달러', VND: '동' };

export function formatLocal(amount: number, cur: PlanCurrency): string {
  if (cur === 'TWD') return `NT$${amount.toLocaleString('ko-KR')}`;
  return `${amount.toLocaleString('ko-KR')}${CUR_UNIT[cur]}`;
}

/** Local amount → KRW, rounded to 100 won. */
export function toKRW(amount: number, cur: PlanCurrency): number {
  return Math.round((amount * PLAN_FX[cur]) / 100) * 100;
}

export function confirmedTotal(plan: TripPlan): number {
  let sum = 0;
  for (const day of plan.days) {
    for (const stop of day.stops) {
      if (stop.cost && stop.cost.counted !== false) sum += stop.cost.amount;
    }
  }
  return sum;
}

export function planSources(plan: TripPlan): PlanSource[] {
  const seen = new Map<string, PlanSource>();
  for (const day of plan.days) for (const stop of day.stops) if (stop.src) seen.set(stop.src.url, stop.src);
  for (const extra of plan.extras) seen.set(extra.src.url, extra.src);
  return Array.from(seen.values());
}

export function getPlan(slug: string): TripPlan | undefined {
  return TRIP_PLANS.find(p => p.slug === slug);
}

export function planForCity(citySlug: string): TripPlan | undefined {
  return TRIP_PLANS.find(p => p.citySlug === citySlug);
}

export const TRIP_PLANS: TripPlan[] = [
  // ───────────────────────── 오사카 ─────────────────────────
  {
    slug: 'osaka-3n4d',
    citySlug: 'osaka',
    nights: 3,
    cur: 'JPY',
    base: '난바역 주변',
    summary: '오사카성·신세카이·하루카스 야경에 교토 당일치기(후시미이나리·기요미즈데라)를 넣은 3박 4일이에요.',
    days: [
      {
        title: '도착 · 난바·도톤보리',
        stops: [
          {
            time: '오후',
            title: '간사이공항 → 난바 (난카이 공항급행)',
            body: '특급권 없이 타는 공항급행 요금이에요. 특급 라피트는 운임 970엔에 특급권 700엔이 붙어 1,670엔이에요.',
            cost: { amount: 970, cur: 'JPY' },
            src: { label: '난카이 전철 운임 검색 (12/6 승차 기준)', url: 'https://kensaku.nankai.co.jp/pc/N1?USR=PC', official: true },
          },
          {
            time: '저녁',
            title: '도톤보리·신사이바시 산책',
            body: '숙소를 난바 주변에 잡으면 첫날은 걸어서 다닐 수 있어요. 저녁 식비는 위 경비 표의 식비 추정에 들어 있어요.',
          },
        ],
      },
      {
        title: '오사카성 · 신세카이 · 하루카스 야경',
        stops: [
          {
            time: '09:00',
            title: '오사카 메트로 1일권 (엔조이 에코 카드)',
            body: '평일 820엔, 토·일·공휴일 620엔이에요. 지하철 기본요금은 190엔이에요. 합계에는 평일 요금을 넣었어요.',
            cost: { amount: 820, cur: 'JPY' },
            src: { label: '오사카 메트로 엔조이 에코 카드', url: 'https://subway.osakametro.co.jp/guide/page/enjoy-eco.php', official: true },
          },
          {
            time: '09:30',
            title: '오사카성 천수각',
            body: '입장 예약은 받지 않아요. 줄이 길면 17:30 전에 매표를 마감할 수 있어요.',
            cost: { amount: 1200, cur: 'JPY' },
            hours: '9:00~18:00 (입장 17:30까지)',
            caution: '12월 28일~1월 1일 휴관',
            src: { label: '오사카성 천수각 이용 안내', url: 'https://www.osakacastle.net/guide', official: true },
          },
          {
            time: '12:30',
            title: '구로몬시장 점심',
            body: '시장 전체 영업시간은 따로 없고 가게마다 달라요. 상점가 홈페이지에 실린 가게들은 대체로 8~10시에 열고 17~18시에 닫아요. 일요일·공휴일과 1월 1~4일 전후에 쉬는 가게가 많아요.',
            src: { label: '구로몬시장 상점가 진흥조합', url: 'https://kuromon.com/jp/', official: true },
          },
          {
            time: '15:00',
            title: '쓰텐카쿠 전망대 (신세카이)',
            body: '모든 티켓이 입장 시간을 지정하는 예약제예요. 저녁 시간대는 매진될 수 있어요.',
            cost: { amount: 1500, cur: 'JPY' },
            hours: '9:00~21:45 (입장 21:15까지)',
            caution: '12월 30일~1월 3일은 1,800엔. 12/31은 19:00까지, 1/1은 10:00~20:00',
            src: { label: '쓰텐카쿠 영업 안내', url: 'https://www.tsutenkaku.co.jp/annai', official: true },
          },
          {
            time: '17:30',
            title: '아베노 하루카스 300 전망대',
            body: '당일 현장 요금이에요. 전날까지 웹에서 사면 1,980엔이에요. 환불과 재입장은 안 돼요.',
            cost: { amount: 2200, cur: 'JPY' },
            hours: '9:00~22:00 (입장 21:30까지)',
            src: { label: '하루카스 300 티켓 안내', url: 'https://www.abenoharukas-300.jp/observatory/ticket', official: true },
          },
        ],
      },
      {
        title: '교토 당일치기 · 우메다 야경',
        stops: [
          {
            time: '08:30',
            title: '난바 → 요도야바시 (오사카 메트로)',
            body: '구간 요금은 확인하지 못해 기본요금 190엔으로 넣었어요. 실제로는 조금 더 나올 수 있어요.',
            cost: { amount: 190, cur: 'JPY', text: '190엔부터' },
            src: { label: '오사카 메트로 운임 (2026년 10월 기준 안내)', url: 'https://subway.osakametro.co.jp/guide/fare/fare/price.php', official: true },
          },
          {
            time: '09:00',
            title: '요도야바시 → 후시미이나리 (게이한 본선)',
            body: '요도야바시역 출발 운임표 기준이에요.',
            cost: { amount: 480, cur: 'JPY' },
            src: { label: '게이한 전철 운임표 (2025-10-01 개정)', url: 'https://www.keihan.co.jp/traffic/station/assets/pdf/fare/010.pdf', official: true },
          },
          {
            time: '10:00',
            title: '후시미이나리 신사',
            body: '경내는 문 닫는 시간이 없어요. 무료라는 표기는 교토부관광연맹 안내에 있고, 신사 홈페이지에는 요금 안내가 없어요.',
            cost: { amount: 0, cur: 'JPY', text: '무료' },
            hours: '경내 상시 개방 (기도 접수 8:30~16:30)',
            caution: '12월 30일~1월 6일은 주차장 폐쇄, 주변 교통 통제',
            src: { label: '교토시 관광 공식 사이트', url: 'https://ja.kyoto.travel/tourism/single01.php?category_id=7&tourism_id=448', official: true },
          },
          {
            time: '13:00',
            title: '기요미즈데라',
            body: '후시미이나리에서 게이한 전철로 기요미즈고조역까지 간 뒤 걸어 올라가요. 이 구간 운임은 확인하지 못해 합계에 넣지 않았어요.',
            cost: { amount: 500, cur: 'JPY' },
            hours: '6:00~18:00 (2026년 12월)',
            caution: '2027년 시간표는 확인일에 아직 공개 전이었어요',
            src: { label: '기요미즈데라 참배 안내', url: 'https://www.kiyomizudera.or.jp/access.php', official: true },
          },
          {
            time: '16:30',
            title: '교토가와라마치 → 오사카우메다 (한큐 교토선)',
            body: '기온을 지나 가와라마치까지 걸은 뒤 한큐를 타요. 한큐 공식 안내의 마지막 갱신일이 2024년 2월이라, 그 뒤 운임이 바뀌었는지는 확인하지 못했어요.',
            cost: { amount: 410, cur: 'JPY' },
            src: { label: '한큐 전철 FAQ (2024-02-13 갱신)', url: 'https://faq.hankyu.co.jp/faq/show/1930?site_domain=default', official: true },
          },
          {
            time: '18:30',
            title: '우메다 스카이빌딩 공중정원 전망대',
            body: '세금 포함 요금이에요.',
            cost: { amount: 2000, cur: 'JPY' },
            hours: '9:30~22:30 (입장 22:00까지)',
            src: { label: '우메다 스카이빌딩 전망대 안내', url: 'https://www.skybldg.co.jp/observatory/information', official: true },
          },
          {
            time: '20:30',
            title: '우메다 → 난바 (오사카 메트로)',
            body: '구간 요금은 확인하지 못해 기본요금 190엔으로 넣었어요.',
            cost: { amount: 190, cur: 'JPY', text: '190엔부터' },
            src: { label: '오사카 메트로 운임 (2026년 10월 기준 안내)', url: 'https://subway.osakametro.co.jp/guide/fare/fare/price.php', official: true },
          },
        ],
      },
      {
        title: '난바 쇼핑 · 귀국',
        stops: [
          {
            time: '오전',
            title: '난바·신사이바시 쇼핑',
            body: '쇼핑비는 합계에 넣지 않았어요.',
          },
          {
            time: '오후',
            title: '난바 → 간사이공항 (난카이 공항급행)',
            body: '첫날과 같은 요금이에요.',
            cost: { amount: 970, cur: 'JPY' },
            src: { label: '난카이 전철 운임 검색 (12/6 승차 기준)', url: 'https://kensaku.nankai.co.jp/pc/N1?USR=PC', official: true },
          },
        ],
      },
    ],
    notices: [
      '오사카성 천수각은 12월 28일~1월 1일에 쉬어요.',
      '쓰텐카쿠는 12월 30일~1월 3일에 1,800엔이고, 12/31과 1/1은 단축 운영해요.',
      '오사카 주유패스는 2027년 3월 31일까지 판매한다고 안내돼 있고, 그 뒤 일정은 공지가 없어요.',
    ],
    extras: [
      {
        text: '오사카 주유패스: 1일 3,500엔, 2일 5,000엔. 디지털 전용이고 온라인에서만 팔아요.',
        src: { label: '오사카 주유패스 공식', url: 'https://osaka-amazing-pass.com/info.html', official: true },
      },
      {
        text: '유니버설 스튜디오 재팬 1데이 패스(12세 이상): 날짜에 따라 8,400~11,900엔. 12월 남은 날짜는 9,400~11,900엔이에요 (12/6 판매 달력 기준).',
        src: { label: 'USJ 공식 스토어', url: 'https://store.usj.co.jp/ja/jp/store/c/ticket/1DBASIC?config=true', official: true },
      },
    ],
    notIncluded: ['식비·숙박·쇼핑', '후시미이나리 → 기요미즈고조 전철 운임', '오사카 메트로 구간 요금 중 기본요금을 넘는 부분'],
  },

  // ───────────────────────── 도쿄 ─────────────────────────
  {
    slug: 'tokyo-3n4d',
    citySlug: 'tokyo',
    nights: 3,
    cur: 'JPY',
    base: '우에노역 주변',
    summary: '아사쿠사·스카이트리, 쓰키지·팀랩, 메이지신궁·시부야 스카이를 지하철 48시간권 하나로 도는 3박 4일이에요.',
    days: [
      {
        title: '도착 · 우에노',
        stops: [
          {
            time: '오후',
            title: '나리타공항 → 게이세이우에노 (스카이라이너)',
            body: '운임 1,280엔에 라이너 요금 1,300엔을 더한 종이 승차권 기준이에요. IC카드는 2,567엔이에요. 아사쿠사 쪽에 묵으면 액세스특급으로 1,290엔에 갈 수 있어요.',
            cost: { amount: 2580, cur: 'JPY' },
            caution: '2027년 3월 13일부터 라이너 요금이 200엔 올라 2,780엔이 될 예정',
            src: { label: '게이세이 스카이라이너 요금 안내', url: 'https://www.keisei.co.jp/keisei/tetudou/skyliner/jp/skyliner/ticket.php', official: true },
          },
          {
            time: '저녁',
            title: '우에노공원·아메요코',
            body: '우에노공원은 무료로 들어갈 수 있어요(안의 일부 시설은 유료). 아메요코는 상점가라 따로 입장 안내가 없어요.',
            cost: { amount: 0, cur: 'JPY', text: '무료' },
            hours: '우에노공원 5:00~23:00',
            src: { label: '도쿄도 공원협회 우에노공원', url: 'https://www.tokyo-park.or.jp/park/ueno/index.html', official: true },
          },
        ],
      },
      {
        title: '아사쿠사 · 스카이트리 · 신주쿠 야경',
        stops: [
          {
            time: '09:00',
            title: '도쿄 서브웨이 티켓 48시간권',
            body: '도쿄메트로와 도에이 지하철 전 노선을 처음 쓴 시각부터 48시간 탈 수 있어요. 해외 방문객이 살 수 있어요. 24시간권 1,000엔, 72시간권 2,000엔이에요. 이 일정에서는 둘째 날 아침부터 넷째 날 아침까지 써요.',
            cost: { amount: 1500, cur: 'JPY' },
            src: { label: '도쿄메트로 기획 승차권', url: 'https://www.tokyometro.jp/en/ticket/travel/index.html', official: true },
          },
          {
            time: '09:30',
            title: '센소지 (아사쿠사)',
            body: '공식 사이트에 입장료 표기가 없어요.',
            hours: '본당 6:30~17:00 (10~3월)',
            caution: '12월 17~19일은 하고이타 시장으로 붐벼요',
            src: { label: '센소지 공식', url: 'https://www.senso-ji.jp/about/', official: true },
          },
          {
            time: '11:30',
            title: '도쿄 스카이트리 덴보데크 (350m)',
            body: '날짜별 변동 가격이라 방문일 요금은 웹 예약 사이트에서 확인해야 해요. 합계에는 최저가 1,800엔을 넣었어요.',
            cost: { amount: 1800, cur: 'JPY', text: '1,800엔부터' },
            hours: '12월 평일 10:00~22:00, 토·일 9:00~22:00 (입장은 1시간 전까지)',
            caution: '4층 창구·발매기에서 사면 1장당 500엔 추가',
            src: { label: '도쿄 스카이트리 티켓 안내', url: 'https://www.tokyo-skytree.jp/en/ticket/', official: true },
          },
          {
            time: '17:00',
            title: '도쿄도청 전망대 (신주쿠)',
            body: '예약은 받지 않고 20~30분 줄을 설 수 있어요. 야경은 남쪽 전망대에서 봐요.',
            cost: { amount: 0, cur: 'JPY', text: '무료' },
            hours: '9:30~22:00 (남쪽 입장 21:30까지, 북쪽은 17:30까지)',
            caution: '남쪽은 첫째·셋째 화요일, 북쪽은 둘째·넷째 월요일 휴무. 12/29~31, 1/2~3 휴무',
            src: { label: '도쿄도청 전망실 안내', url: 'https://www.zaimu.metro.tokyo.lg.jp/tochousha/goannai/tenbou', official: true },
          },
        ],
      },
      {
        title: '쓰키지 · 팀랩 · 메이지신궁 · 시부야',
        stops: [
          {
            time: '09:00',
            title: '쓰키지 장외시장 아침',
            body: '일반 손님은 9:00~14:00가 권장 시간이에요. 휴무일은 가게마다 다르고, 일요일·공휴일에는 음식점 위주로 3분의 1 정도만 열어요.',
            hours: '9:00~14:00 권장 (14시 이후는 가게별)',
            caution: '12월은 특히 붐벼요. 걸으면서 먹지 말아 달라는 안내가 있어요',
            src: { label: '쓰키지 장외시장 공식', url: 'https://www.tsukiji.or.jp/ordinary/faq', official: true },
          },
          {
            time: '11:30',
            title: '팀랩 플래닛 도쿄 (도요스)',
            body: '입장 시간을 지정해서 예매해요. 변동 가격제라 날짜에 따라 달라질 수 있어요.',
            cost: { amount: 3800, cur: 'JPY', text: '3,800엔 (변동 가격)' },
            hours: '8:00~22:00 (입장은 1시간 전까지)',
            caution: '2027년 1월 14일, 2월 4일 휴관. 12/31~1/2는 20:30까지',
            src: { label: '팀랩 플래닛 공식', url: 'https://www.teamlab.art/e/planets/', official: true },
          },
          {
            time: '14:30',
            title: '메이지신궁',
            body: '공식 사이트에 입장료 표기가 없어요. 해 지는 시각에 맞춰 일찍 닫으니 16시 전에 들어가야 해요.',
            hours: '12월 6:40~16:00, 1월 6:40~16:20',
            src: { label: '메이지신궁 공식', url: 'https://www.meijijingu.or.jp/', official: true },
          },
          {
            time: '16:00',
            title: '시부야 스카이',
            body: '15시 이후 입장하는 웹 예매 요금이에요. 15시 전 입장은 웹 2,700엔이에요. 현장 구매는 각각 300엔 비싸요. 2주 전부터 팔고, 웹이 매진이면 현장도 매진이에요.',
            cost: { amount: 3400, cur: 'JPY' },
            caution: '1월 1일 휴업. 12/31, 1/2, 1/3 단축 영업. 평소 영업시간은 공식 안내에서 확인하지 못했어요',
            src: { label: '시부야 스카이 티켓 안내', url: 'https://www.shibuya-scramble-square.com/sky/ticket/', official: true },
          },
        ],
      },
      {
        title: '우에노 · 귀국',
        stops: [
          {
            time: '오전',
            title: '우에노 동물원 (선택)',
            body: '시간이 남으면 들러요. 선택 일정이라 합계에 넣지 않았어요.',
            cost: { amount: 600, cur: 'JPY', counted: false },
            hours: '9:30~17:00 (입장 16:00까지)',
            caution: '월요일과 12월 29일~1월 1일 휴원',
            src: { label: '우에노 동물원 입장 안내', url: 'https://www.tokyo-zoo.net/en/ueno/visitor-info/tickets/index.html', official: true },
          },
          {
            time: '오후',
            title: '게이세이우에노 → 나리타공항 (스카이라이너)',
            body: '첫날과 같은 요금이에요.',
            cost: { amount: 2580, cur: 'JPY' },
            caution: '2027년 3월 13일부터 2,780엔 예정',
            src: { label: '게이세이 스카이라이너 요금 안내', url: 'https://www.keisei.co.jp/keisei/tetudou/skyliner/jp/skyliner/ticket.php', official: true },
          },
        ],
      },
    ],
    notices: [
      '도쿄도청 전망대는 12월 29~31일과 1월 2~3일에 쉬어요.',
      '시부야 스카이는 1월 1일에 쉬고, 팀랩 플래닛은 2027년 1월 14일과 2월 4일에 쉬어요.',
      '스카이라이너는 2027년 3월 13일부터 편도 2,780엔으로 오를 예정이에요.',
    ],
    extras: [
      {
        text: '도쿄메트로 기본요금은 승차권 180엔, IC카드 178엔이에요. 하루에 6번 이상 타면 24시간권(1,000엔)이 더 싸요.',
        src: { label: '도쿄메트로 운임', url: 'https://www.tokyometro.jp/en/ticket/regular/index.html', official: true },
      },
    ],
    notIncluded: ['식비·숙박·쇼핑', '스카이트리의 방문일별 추가 요금', '우에노 동물원(선택)'],
  },

  // ───────────────────────── 타이베이 ─────────────────────────
  {
    slug: 'taipei-3n4d',
    citySlug: 'taipei',
    nights: 3,
    cur: 'TWD',
    base: '시먼역 또는 타이베이역 주변',
    summary: '야시장 두 곳, 타이베이 101과 샹산 야경, 예류·스펀·지우펀 근교, 고궁박물원을 넣은 3박 4일이에요.',
    days: [
      {
        title: '도착 · 룽산쓰 · 닝샤 야시장',
        stops: [
          {
            time: '오후',
            title: '타오위안공항 → 타이베이역 (공항 MRT)',
            body: '1터미널과 2터미널 요금이 같고, 급행과 일반 요금도 같아요. 급행은 타이베이역에서 1터미널까지 35분, 2터미널까지 39분이에요.',
            cost: { amount: 160, cur: 'TWD' },
            src: { label: '타오위안 국제공항 공항 MRT 안내', url: 'https://www.taoyuan-airport.com/Airport_MRT?lang=en', official: true },
          },
          {
            time: '오후',
            title: '이지카드 구입',
            body: '카드값은 환불되지 않고 충전 잔액만 돌려받아요. 합계에는 100을 넣었어요.',
            cost: { amount: 100, cur: 'TWD', text: 'NT$100 또는 NT$120' },
            caution: '이지카드사 중문 안내는 NT$120, 영문 안내는 NT$100이에요. 타이베이 메트로는 둘 다 적고 NT$100짜리는 재고 소진 시까지라고 해요',
            src: { label: '타이베이 메트로 승차권 안내 (2026-09-07 갱신)', url: 'https://www.metro.taipei/cp.aspx?n=CEF54168B23F73B4&s=9C19A1790ED1E5B4', official: true },
          },
          {
            time: '17:00',
            title: '룽산쓰 (용산사)',
            body: '시 관광 사이트에 입장료 표기가 없어요.',
            hours: '06:00~22:00 (마지막 입장 21:45)',
            src: { label: '타이베이시 관광 사이트', url: 'https://www.travel.taipei/en/attraction/details/487', official: true },
          },
          {
            time: '19:00',
            title: '닝샤 야시장',
            body: '저녁을 여기서 해결해요. 식비는 위 경비 표의 식비 추정에 들어 있어요.',
            hours: '17:00~23:30',
            src: { label: '타이베이시 관광 사이트 야시장 목록', url: 'https://www.travel.taipei/en/attraction/all-regions/night-markets', official: true },
          },
        ],
      },
      {
        title: '중정기념당 · 타이베이 101 · 샹산 · 스린 야시장',
        stops: [
          {
            time: '09:00',
            title: '중정기념당',
            body: '의장대는 2024년 7월 15일부터 실내 동상 앞이 아니라 건물 앞 민주대도에서 해요. 9시부터 17시까지 매시 정각에 약 15분이고, 비가 오면 취소돼요. 공식 안내에 입장료 표기는 없어요.',
            hours: '기념당 09:00~18:00, 공원 05:00~24:00',
            caution: '음력 섣달그믐·설날, 2월 28일, 정비일 휴관',
            src: { label: '중정기념당 관람 안내 (2026-11-25)', url: 'https://www.cksmh.gov.tw/en/cp.aspx?n=6369', official: true },
          },
          {
            time: '12:00',
            title: '융캉제 점심 (둥먼역)',
            body: '중정기념당에서 가까운 식당 거리예요.',
          },
          {
            time: '14:30',
            title: '타이베이 101 전망대 (89층·88층)',
            body: '매표소와 입구는 쇼핑몰 5층이 아니라 오피스타워 1층이에요. 101층은 1인 NT$380을 더 내요.',
            cost: { amount: 600, cur: 'TWD' },
            hours: '10:00~21:00',
            caution: '2027년 1월 18일부터 NT$800 예정 (91층·5층 재개장에 맞춘 인상)',
            src: { label: '타이베이 101 전망대 티켓 안내', url: 'https://www.taipei-101.com.tw/en/observatory/ticket/information', official: true },
          },
          {
            time: '16:30',
            title: '샹산 (코끼리산) 일몰',
            body: '타이베이 101이 정면으로 보이는 산책로예요. 시 관광 사이트에 요금 표기는 없어요.',
            hours: '24시간 개방',
            src: { label: '타이베이시 관광 사이트', url: 'https://www.travel.taipei/en/attraction/details/564', official: true },
          },
          {
            time: '19:00',
            title: '스린 야시장',
            body: '샹산역에서 MRT 빨간 노선으로 젠탄역까지 갈아타지 않고 가요. 가게마다 여는 시간은 달라요.',
            hours: '16:00~24:00',
            src: { label: '타이베이시 관광 사이트', url: 'https://www.travel.taipei/en/attraction/details/1692', official: true },
          },
        ],
      },
      {
        title: '예류 · 스펀 · 지우펀 근교',
        stops: [
          {
            time: '아침',
            title: '이동 방법 고르기',
            body: '세 곳을 하루에 돌려면 갈아타는 횟수가 많아서 버스 투어를 많이 써요. 투어 가격은 날짜마다 달라 여기에 적지 않았어요. 지우펀만 따로 간다면 965번 버스가 편도 NT$90이에요. 베이먼역 이후로는 서서 갈 수 없어 만석이면 다음 차를 기다려야 해요.',
            cost: { amount: 90, cur: 'TWD', text: '965번 버스 편도 NT$90', counted: false },
            src: { label: '타이완 하오싱 965번 시간표·요금', url: 'https://www.taiwantrip.com.tw/Frontend/Bustime/TimeTable/R0111', official: true },
          },
          {
            time: '오전',
            title: '예류 지질공원',
            body: '성인 요금이에요. 6세 미만은 무료예요.',
            cost: { amount: 120, cur: 'TWD' },
            hours: '08:00~17:00',
            src: { label: '예류 지질공원 요금 안내', url: 'https://www.ylgeopark.org.tw/VisitInformationView/TicketPrice', official: true },
          },
          {
            time: '오후',
            title: '스펀 폭포·천등',
            body: '폭포 공원은 신베이시 관광 사이트에 요금 표기가 없어요. 천등은 단색 NT$150~200, 4색 NT$250 정도로 가게마다 달라요. 상인회 권장가를 전한 비공식 자료라 합계에 넣지 않았어요.',
            cost: { amount: 150, cur: 'TWD', text: '천등 단색 NT$150~200', counted: false },
            hours: '폭포 09:00~17:00 (10~5월, 마지막 입장 16:30)',
            caution: '폭포는 음력 섣달그믐에 쉬어요',
            src: { label: '신베이시 관광 사이트 스펀 폭포 (2026-08-17)', url: 'https://newtaipei.travel/en/attractions/detail/111592', official: true },
          },
          {
            time: '저녁',
            title: '지우펀 라오제',
            body: '신베이시 관광 사이트에 입장권 안내는 없어요. 평일은 일찍 닫으니 월~목에 간다면 순서를 앞당기세요.',
            hours: '월~목 08:00~19:00, 금~일 08:00~22:00',
            src: { label: '신베이시 관광 사이트 지우펀', url: 'https://newtaipei.travel/en/attractions/detail/112939', official: true },
          },
        ],
      },
      {
        title: '고궁박물원 · 귀국',
        stops: [
          {
            time: '09:00',
            title: '국립고궁박물원 (북부원구)',
            body: '오후 늦은 비행기 기준이에요. 넷째 날이 월요일이면 둘째 날 일정과 바꾸세요. 18세 미만은 무료예요.',
            cost: { amount: 350, cur: 'TWD' },
            hours: '화~일 09:00~17:00 (매표 16:30까지)',
            caution: '월요일 휴관. 단 1/18, 2/1, 2/8, 2/22, 3/1은 열어요',
            src: { label: '국립고궁박물원 관람 시간 (2026-10-28 갱신)', url: 'https://www.npm.gov.tw/Articles.aspx?l=2&sno=02007001', official: true },
          },
          {
            time: '오후',
            title: '타이베이역 → 타오위안공항 (공항 MRT)',
            body: '첫날과 같은 요금이에요.',
            cost: { amount: 160, cur: 'TWD' },
            src: { label: '타오위안 국제공항 공항 MRT 안내', url: 'https://www.taoyuan-airport.com/Airport_MRT?lang=en', official: true },
          },
        ],
      },
    ],
    notices: [
      '타이베이 101 전망대는 2027년 1월 18일부터 NT$800으로 오를 예정이에요.',
      '고궁박물원은 월요일에 쉬어요. 1/18, 2/1, 2/8, 2/22, 3/1은 예외로 열어요.',
      '중정기념당 의장대는 비가 오면 취소돼요.',
    ],
    extras: [
      {
        text: '타이베이 MRT는 1회 NT$20~65예요. 타이베이역에서 단수이까지는 NT$50, 40분이에요.',
        src: { label: '타이베이 메트로 운임', url: 'https://english.metro.taipei/cp.aspx?n=BECC2E7AC426F659&s=0EE224E8BA770C16', official: true },
      },
    ],
    notIncluded: ['식비·숙박·쇼핑', '시내 MRT 요금 (1회 NT$20~65)', '근교 투어비 또는 버스비', '스펀 천등'],
  },

  // ───────────────────────── 다낭 ─────────────────────────
  {
    slug: 'danang-3n4d',
    citySlug: 'danang',
    nights: 3,
    cur: 'VND',
    base: '미케비치 주변',
    summary: '미케비치와 용다리 불쇼, 바나힐 하루, 오행산과 호이안 야경, 린응사를 넣은 3박 4일이에요.',
    days: [
      {
        title: '도착 · 미케비치 · 용다리',
        stops: [
          {
            time: '오후',
            title: '다낭공항 → 미케비치 (그랩)',
            body: '공식 요금표가 없어 2026년 10월에 확인됐다고 적힌 비공식 안내의 추정 범위를 옮겼어요. 비가 오거나 붐비는 시간에는 더 나와요. 합계에는 넣지 않았어요.',
            cost: { amount: 90000, cur: 'VND', text: '9만~14만 동 (추정)', counted: false },
            src: { label: 'Da Nang Pointer 공항 이동 안내', url: 'https://danangpointer.com/guides/da-nang-airport-transfer', official: false },
          },
          {
            time: '오후',
            title: '미케비치',
            body: '다낭 관광 포털에 요금 안내는 없어요.',
            hours: '구조요원 근무 04:30~19:00',
            src: { label: '다낭 관광 포털 해변 안내', url: 'https://danangfantasticity.com/en/see-and-do/da-nang-beaches-2', official: true },
          },
          {
            time: '21:00',
            title: '용다리 불·물 쇼',
            body: '금·토·일 밤 9시쯤 해요. 도착일이 주말이 아니면 주말이 낀 날로 옮기세요.',
            hours: '금·토·일 21:00',
            caution: '화·수요일을 추가하는 시범안이 11월에 검토 중이었고, 승인됐는지는 확인하지 못했어요',
            src: { label: '다낭 관광 포털', url: 'https://danangfantasticity.com/en/nhung-dieu-can-biet/nhung-khung-gio-vang-cho-lich-trinh-kham-pha-da-nang', official: true },
          },
        ],
      },
      {
        title: '바나힐 하루',
        stops: [
          {
            time: '08:00',
            title: '시내 → 바나힐 이동',
            body: '이 구간의 그랩·셔틀 요금은 확인하지 못했어요.',
          },
          {
            time: '09:00',
            title: '썬월드 바나힐',
            body: '외지인 성인 요금이에요. 왕복 케이블카와 골든브릿지, 프랑스 마을, 판타지 파크가 들어 있어요. 와인 저장고, 라이트 뮤지엄, 알파인 코스터는 따로 내요. 운영사는 이 금액을 참고가라고 적어 놨어요.',
            cost: { amount: 1000000, cur: 'VND' },
            hours: '08:00~22:00 (변동 가능)',
            caution: '날씨가 나쁘면 케이블카가 멈춰요. 2026년 11월 10일에도 하루 운휴했어요',
            src: { label: '썬월드 바나힐 2026 요금표 (2026-07-24)', url: 'https://sunworld.vn/en/banahills/sunworld-news/price-list-tickets-services-sun-world-ba-na-hills-year-2026-19796', official: true },
          },
        ],
      },
      {
        title: '오행산 · 호이안',
        stops: [
          {
            time: '09:00',
            title: '오행산 (투이선)',
            body: '엘리베이터는 편도 1만 5천 동, 왕복 3만 동을 따로 내요. 암푸 동굴은 별도 입장권 2만 동이에요.',
            cost: { amount: 40000, cur: 'VND' },
            hours: '07:00부터. 마감은 17:00과 17:30으로 자료마다 달라 17시 전 도착을 권해요',
            src: { label: '다낭 관광 포털 오행산', url: 'https://danangfantasticity.com/heritage-landscape/the-marble-mountains', official: true },
          },
          {
            time: '오후',
            title: '호이안으로 이동',
            body: '공항에서 호이안까지 가는 하이반 버스가 1회 12만 동이에요(07:30~16:00). 공항 안내 페이지에 날짜가 없어 합계에 넣지 않았어요. 오행산에서 바로 가는 그랩 요금은 확인하지 못했어요.',
            cost: { amount: 120000, cur: 'VND', text: '공항발 버스 12만 동', counted: false },
            src: { label: '다낭 국제공항 교통 안내', url: 'https://danangairport.vn/airport-guide-transport-from-the-airport', official: true },
          },
          {
            time: '16:00',
            title: '호이안 구시가지',
            body: '입장권 금액이 공식 자료끼리 달라요. 호이안 유산센터 공지(2026년 1월)는 8만 동과 12만 동 두 종류이고, 다낭시 결의(2026년 8월 10일 시행)는 유적 한 곳당 2만 동이에요. 현장에서 어느 쪽으로 안내받을지 몰라 합계에 넣지 않았어요.',
            cost: { amount: 120000, cur: 'VND', text: '8만~12만 동 또는 1곳당 2만 동', counted: false },
            hours: '보행자 거리 운영 겨울 09:00~21:00',
            src: { label: '호이안 유산센터 관람 공지 (2026-01-29)', url: 'https://hoianheritage.danang.gov.vn/en/news/news-events/announcement-of-the-visiting-in-hoi-an-ancient-town-125.html', official: true },
          },
        ],
      },
      {
        title: '린응사 · 한시장 · 귀국',
        stops: [
          {
            time: '09:00',
            title: '린응사 (선짜 반도 해수관음상)',
            body: '무료 표기는 관광 포털의 2016년 페이지에 있어요. 운영 시간은 현재 공식 안내를 찾지 못했어요.',
            cost: { amount: 0, cur: 'VND', text: '무료' },
            caution: '태풍 뒤에는 선짜 반도 도로가 막힐 수 있어요',
            src: { label: '다낭 관광 포털 린응사 (2016)', url: 'https://danangfantasticity.com/en/linh-ung-pagoda', official: true },
          },
          {
            time: '11:00',
            title: '한시장',
            body: '운영 시간과 입장료 없음은 관광 포털을 인용한 2차 자료에서 확인했어요. 가게마다 더 일찍 닫을 수 있어요.',
            hours: '06:00~19:00 (참고)',
            src: { label: 'Danang Plus 한시장 안내 (2026-10-05)', url: 'https://en.danang.plus/han-market-da-nang', official: false },
          },
          {
            time: '오후',
            title: '시내 → 다낭공항',
            body: '첫날과 같은 구간이에요. 요금은 합계에 넣지 않았어요.',
          },
        ],
      },
    ],
    notices: [
      '한국 여권은 입국일부터 45일 무비자예요. 여권 유효기간이 6개월 넘게 남아 있어야 하고 긴급여권은 안 돼요 (주베트남 한국대사관, 2026년 9월).',
      '다낭시 안내로는 8~12월이 우기, 1~7월이 건기예요. 12~2월은 18~23도로 가장 선선하고, 1~2월은 비가 가장 적어요.',
      '바나힐 케이블카는 악천후에 멈추니 날씨가 좋은 날로 옮길 수 있게 둘째 날과 넷째 날을 바꿔 둘 수 있어요.',
    ],
    extras: [
      {
        text: '바나힐 점심 뷔페 포함 콤보는 외지인 성인 130만 동이에요.',
        src: { label: '썬월드 바나힐 2026 요금표 (2026-07-24)', url: 'https://sunworld.vn/en/banahills/sunworld-news/price-list-tickets-services-sun-world-ba-na-hills-year-2026-19796', official: true },
      },
      {
        text: '베트남 무비자 안내 (45일).',
        src: { label: '주베트남 대한민국 대사관', url: 'https://overseas.mofa.go.kr/vn-ko/brd/m_26405/view.do?seq=11', official: true },
      },
    ],
    notIncluded: ['식비·숙박·쇼핑', '그랩·택시비 전부', '호이안 구시가지 입장권', '오행산 엘리베이터'],
  },
];
