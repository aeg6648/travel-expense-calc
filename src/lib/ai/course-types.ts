export type CourseItemType = 'food' | 'activity' | 'transport' | 'other';

export interface CourseItem {
  time: string;          // "09:30"
  title: string;         // 한국어 장소/활동명
  titleLocal?: string;   // 현지어/영문 공식명 (검색용)
  type: CourseItemType;
  area?: string;         // 동네
  durationMin?: number;
  cost?: number;         // 1인, 현지통화
  currency?: string;
  /** The day the fee was read on the operator's page. Without it the cost is the model's estimate. */
  costChecked?: string;
  tip?: string;
  searchQuery?: string;  // 지도 검색어
}

export interface CourseDay {
  day: number;
  area?: string;
  theme?: string;
  items: CourseItem[];
}

export interface CourseOption {
  id: string;
  title: string;
  concept: string;
  tags: string[];
  days: CourseDay[];
  /** Days that were asked for and are not in `days`. */
  missingDays?: number[];
}

export interface CourseResponse {
  ok: boolean;
  source: 'ai' | 'curated';
  model?: string;
  options: CourseOption[];
  error?: string;
  detail?: string;
  /** PARTIAL: some days are missing. QUOTA, TIMEOUT, UNAVAILABLE: no AI, `options` is the basic course. LIMIT: this visitor asks too often. */
  code?: 'PARTIAL' | 'QUOTA' | 'TIMEOUT' | 'UNAVAILABLE' | 'LIMIT' | 'BAD_REQUEST' | 'TOO_LARGE' | 'FORBIDDEN';
  /** Days that at least one option does not have. */
  missingDays?: number[];
  /** Seconds. */
  retryAfter?: number;
}

export interface CourseRequest {
  countryCode: string;
  city?: string;
  tripName?: string;
  request: string;
  dayFrom: number;
  dayTo: number;
  startDate?: string;
  travelers?: number;
  pace?: 'relaxed' | 'normal' | 'packed';
  existing?: string[]; // already planned titles
}
