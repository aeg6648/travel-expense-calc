import type { LiveFlight, LiveStay, LiveTour, CalendarFare, LiveWeather } from '@/lib/live/mrt';
import type { TravelStyle } from '@/types/travel';

export type { LiveFlight, LiveStay, LiveTour, CalendarFare, LiveWeather };

export interface LiveDealsResponse {
  ok: boolean;
  fetchedAt: string;
  city: { slug: string; nameKR: string; iata: string; countryCode: string; countryKR: string };
  depart: string;
  ret: string;
  nights: number;
  adults: number;
  style: TravelStyle;
  budget: number | null;
  flights: LiveFlight[];
  flightCandidates: number;
  flightError?: string;
  calendar: CalendarFare[];
  stays: LiveStay[];
  stayError?: string;
  tours: LiveTour[];
  weather: LiveWeather | null;
  local: { food: number; localTransport: number; activities: number; shopping: number; total: number };
  fit: {
    flight: number | null;
    stay: number | null;      // whole stay, tax incl.
    total: number | null;     // flight + stay + local estimate
    remaining: number | null; // budget - total
  };
  links: { flights: string; stays: string; tours: string; klook: string; agoda: string };
  partner: boolean;
}


export interface KoreaLiveResponse {
  ok: boolean;
  fetchedAt: string;
  depart: string;
  ret: string;
  flightAirport: string;
  flights: LiveFlight[];
  stays: LiveStay[];
  rates: Record<string, number> | null;
}
