export type TravelStyle = 'budget' | 'standard' | 'luxury';

export interface CostBreakdown {
  flight: number;
  accommodation: number;
  food: number;
  localTransport: number;
  activities: number;
  shopping: number;
}

export interface HistoricalRate {
  year: number;
  krwPerUsd: number;
  krwPerLocal: number; // KRW per 1 unit of country's currency
  localInflationPct: number; // % change from previous year
}

export interface Country {
  code: string;
  name: string;
  nameKR: string;
  flag: string;
  currency: string;
  currencySymbol: string;
  region: string;
  defaultDuration: number; // nights
  cities?: string[];
  historicalRates: HistoricalRate[];
  tags: string[];
  description: string;
}

export interface ExchangeRates {
  base: string;
  rates: Record<string, number>;
  timestamp: number;
}

export interface HolidayInfo {
  date: string;
  name: string;
  type: 'national' | 'lunar' | 'holiday_season';
  priceMultiplier: number;
}
