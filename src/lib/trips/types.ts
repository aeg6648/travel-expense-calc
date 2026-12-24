// The shape of a saved trip. Trips live in the visitor's own browser; a trip
// that is shared also has a copy on the server. Both are checked field by field
// in clean.ts, so everything here can be relied on after that.

export const ACTIVITY_TYPES = ['activity', 'food', 'accommodation', 'transport', 'flight', 'other'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

/** Rough time of day, for stops without an exact time. */
export const DAY_PARTS = ['morning', 'lunch', 'afternoon', 'evening', 'night'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

export interface Activity {
  id: string;
  day: number;
  /** HH:MM, or '' when there is no exact time. */
  time: string;
  part?: DayPart;
  title: string;
  location: string;
  locationPlaceId?: string;
  rating?: number;
  cost: number;
  currency: string;
  type: ActivityType;
  notes: string;
  /** Web page about this stop, such as the official price page. */
  link?: string;
  city?: string;
  menuItems?: string[];
  transportMode?: string;
  /** Position within the day, counted from 0. */
  order?: number;
  lat?: number;
  lng?: number;
  /** Suggested by AI and not found on the map. */
  unverified?: boolean;
}

export type NewActivity = Omit<Activity, 'id'>;

export type TripTheme =
  | { kind: 'photo'; url: string }
  | { kind: 'color'; from: string; to: string };

export interface PackingItem {
  id: string;
  label: string;
  checked: boolean;
  category?: string; // '필수' · '의류' · '전자기기' · '세면' · '기타'
}

/** What this browser knows about the shared copy of a trip. */
export interface TripShare {
  id: string;
  /** Proves that the copy may be changed. The server gives it out once. */
  key?: string;
  sharedAt: string;
  updatedAt: string;
  anonymous?: boolean;
  /** Name shown on the shared page. */
  name?: string;
  hideCosts?: boolean;
  hideNotes?: boolean;
  /** Fingerprint of what the page showed after the last update. */
  mark?: string;
}

export interface Trip {
  id: string;
  name: string;
  countryCode: string;
  cities?: string[];
  /** YYYY-MM-DD or ''. */
  startDate: string;
  endDate: string;
  /** Length of a trip that has no dates yet. */
  nights?: number;
  budget: number;
  currency: string;
  notes: string;
  activities: Activity[];
  packingList?: PackingItem[];
  theme?: TripTheme;
  createdAt: string;
  updatedAt?: string;
  share?: TripShare;
  /** What the trip was copied from: "plan:osaka-3n4d" or "trip:<shared id>". */
  from?: string;
}

/** Most days one trip can have. */
export const MAX_DAYS = 90;
