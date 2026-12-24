import type { LiveFlight, LiveStay, LiveTour } from '@/lib/live/mrt';
import type { FareDay, FarePack } from '@/lib/fare-calendar';
import type { TravelStyle } from '@/types/travel';

export type { LiveFlight, LiveStay, LiveTour };

/**
 *   ok     there is something to show
 *   none   the service answered: nothing for this trip
 *   busy   too many lookups at the moment, worth another try after retryAfter seconds
 *   down   the service did not answer
 *   early  not on sale yet, the date is too far ahead
 */
export type LiveState = 'ok' | 'none' | 'busy' | 'down' | 'early';

export interface LiveBlock {
  state: LiveState;
  /** when the prices were fetched */
  at: string | null;
  /** an older copy, served because a new one could not be fetched */
  stale: boolean;
  retryAfter: number | null;
}

export interface LiveDealsResponse {
  ok: boolean;
  /** the older of the flight and the hotel lookup */
  fetchedAt: string;
  city: { slug: string; nameKR: string; iata: string; countryCode: string; countryKR: string };
  depart: string;
  ret: string;
  /** the visitor's date had passed, so `depart` is the earliest one that can be searched */
  moved: boolean;
  nights: number;
  adults: number;
  rooms: number;
  style: TravelStyle;
  budget: number | null;
  flights: LiveFlight[];
  flightCandidates: number;
  /** cheapest full-service flight, null when there is none or when it is the cheapest anyway */
  fullService: LiveFlight | null;
  stays: LiveStay[];
  /** lowest price per room and night with tax: guesthouse, 3, 4 and 5 stars */
  stayTiers: (number | null)[];
  tours: LiveTour[];
  blocks: { flights: LiveBlock; stays: LiveBlock; tours: LiveBlock };
  /** cheapest departure of the next six months, when the fare calendar is already stored */
  cheapestDay: FareDay | null;
  /** what the month of the departure is usually like (30-year average), not a forecast */
  weather: { month: number; text: string; source: string; sourceUrl: string } | null;
  local: { food: number; localTransport: number; activities: number; shopping: number; total: number };
  fit: {
    flight: number | null;
    stay: number | null;      // whole stay, tax incl.
    total: number | null;     // flight + stay + local estimate
    remaining: number | null; // budget - total
  };
  links: { flights: string; stays: string; tours: string; klook: string; agoda: string };
  /** the simulator with these prices filled in */
  simHref: string | null;
  partner: boolean;
}

export interface KoreaLiveResponse {
  /** false when neither flights nor hotels could be looked up */
  ok: boolean;
  fetchedAt: string;
  depart: string;
  ret: string;
  flightAirport: string;
  flights: LiveFlight[];
  stays: LiveStay[];
  blocks: { flights: LiveBlock; stays: LiveBlock };
  rates: Record<string, number> | null;
}

export interface FareCalendarResponse extends LiveBlock {
  ok: boolean;
  city: { slug: string; nameKR: string; iata: string };
  nights: number;
  part: 1 | 2;
  fares: FarePack | null;
  /** days off in Korea inside the days covered: { "2027-02-07": "설날" } */
  marks: Record<string, string>;
}

export interface LiveErrorResponse {
  ok: false;
  error: 'unknown_city' | 'unknown_origin' | 'bad_date' | 'robot';
}
