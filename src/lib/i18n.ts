export type Lang = 'ko';

export type T = typeof translations.ko;

const translations = {
  ko: {
    heroTitle: '어디로 떠나볼까?',
    heroSubtitle: '예산만 넣으면 갈 수 있는 곳을 찾아드려요',

    modeBudget: '예산으로 찾기',
    modeCountry: '국가로 찾기',
    modeItinerary: '내 여행 일정',

    // Trip conditions
    totalBudget: '총 여행 예산',
    duration: '여행 기간',
    people: '인원',
    travelStyle: '여행 스타일',
    departureDate: '출발 예정일',
    citySelect: '도시 선택',
    allCitiesLabel: '전체',
    nightUnit: '박',
    nightsDay: (n: number) => `${n}박 ${n + 1}일`,
    holidayWarning: (name: string) => `${name}: 항공료가 평소보다 비싼 때예요.`,
    monthLabels: ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'],

    styleLabels: { budget: '알뜰', standard: '표준', luxury: '프리미엄' },
    regionLabels: {
      '전체': '전체',
      '아시아': '아시아',
      '동남아': '동남아',
      '유럽': '유럽',
      '유럽/중동': '유럽/중동',
      '미주': '미주',
      '오세아니아': '오세아니아',
    },
    categoryLabels: {
      flight: '항공',
      accommodation: '숙박',
      food: '식비',
      localTransport: '교통',
      activities: '액티비티',
      shopping: '쇼핑',
    },

    // Country list and detail
    searchPlaceholder: '나라나 도시 이름 (예: 오사카)',
    backToList: '← 국가 목록으로',
    estimated: '추정값',
    flightPriceTitle: '항공권 예상 가격',
    // ItineraryManager
    itineraryTitle: '내 여행 일정',
    newTrip: '+ 새 여행',
    noTrips: '저장된 여행이 없습니다',
    noTripsHint: '새 여행을 만들어 일정을 계획해보세요',
    createTrip: '새 여행 만들기',
    editTrip: '수정',
    deleteTrip: '삭제',
    confirmDelete: '정말 삭제하시겠습니까?',
    tripName: '여행 이름',
    tripCountry: '여행 국가',
    startDate: '시작일',
    endDate: '종료일',
    budget: '예산',
    currency: '통화',
    notes: '메모',
    save: '저장',
    cancel: '취소',
    back: '← 뒤로',
    addActivity: '+ 활동 추가',
    activityType: '유형',
    activityTitle: '활동명',
    activityLocation: '장소',
    activityCost: '비용',
    activityTime: '시간',
    activityDay: '일차',
    activityNotes: '메모',
    locationSearch: '장소 검색 (Google)',
    searchingPlaces: '검색 중...',
    budgetUsed: '예산 사용',
    totalActivities: '활동',
    days: '일',
    activityTypes: {
      flight: '✈️ 항공',
      accommodation: '🏨 숙박',
      food: '🍽️ 식사',
      activity: '🎯 액티비티',
      transport: '🚌 교통',
      other: '📌 기타',
    },
    selectCountry: '국가 선택',
    tripNamePlaceholder: '예: 도쿄 벚꽃 여행',
    notesPlaceholder: '여행에 대한 메모...',
    activityTitlePlaceholder: '활동명 입력',
    locationPlaceholder: '장소 이름',
    activityNotesPlaceholder: '메모',
    reviewCount: (n: number) => `${n}건 평균`,
    dayLabel: (d: number) => `${d}일차`,
    loginRequired: '로그인이 필요합니다',
    loginDesc: '내 여행 일정을 저장하고 관리하려면 Google 계정으로 로그인하세요.',
    loginWithGoogle: 'Google로 로그인',
  },
} as const;

export function getT(): T {
  return translations.ko as unknown as T;
}
