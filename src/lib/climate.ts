// Average weather of each city by month: 30-year normals published by the
// national weather services. Server only (the data file is 20 KB); pass the
// month a page needs to the browser.
//
// Sources, by `src`
//   ncei  WMO Climatological Standard Normals 1991-2020, NOAA NCEI (doi 10.25921/800j-vn07)
//   wwis  World Weather Information Service, WMO (worldweather.wmo.int)
//   jma   気象庁 平年値 1991-2020 (Kyoto)
//   cwa   交通部中央氣象署 1991-2020 (Taiwan)
// Four cities have no published normals: Phu Quoc, Boracay, Zhangjiajie, Santorini.

import data from '@/data/climate.json';

export interface Climate {
  src: 'ncei' | 'wwis' | 'jma' | 'cwa';
  /** "1991-2020"; empty when the service does not say */
  years: string;
  station: string;
  /** daily rain in mm from which a day counts as wet; null when unknown */
  wetFrom: number | null;
  /** average daily high and low, °C, January first */
  hi: number[];
  lo: number[];
  /** rain (and melted snow) in the month, mm */
  mm: number[];
  /** wet days in the month; null when not published */
  wet: number[] | null;
}

const CLIMATE = data as unknown as Record<string, Climate | undefined>;

export const CLIMATE_SOURCE: Record<Climate['src'], { name: string; url: string }> = {
  ncei: { name: '세계기상기구 평년값(미국 해양대기청 배포)', url: 'https://www.ncei.noaa.gov/products/wmo-climate-normals' },
  wwis: { name: '세계기상기구 세계기상정보서비스', url: 'https://worldweather.wmo.int' },
  jma: { name: '일본 기상청', url: 'https://www.data.jma.go.jp/stats/etrn/' },
  cwa: { name: '대만 중앙기상서', url: 'https://www.cwa.gov.tw/V8/C/C/Statistics/monthlymean.html' },
};

export function climateOf(slug: string): Climate | null {
  return CLIMATE[slug] ?? null;
}

export interface MonthWeather {
  /** 1-12 */
  month: number;
  hi: number;
  lo: number;
  mm: number;
  wet: number | null;
}

/** What one month (0-11) is usually like, in whole degrees and days. */
export function monthWeather(slug: string, month: number): MonthWeather | null {
  const c = CLIMATE[slug];
  if (!c) return null;
  return { month: month + 1, hi: Math.round(c.hi[month]), lo: Math.round(c.lo[month]), mm: Math.round(c.mm[month]), wet: c.wet ? Math.round(c.wet[month]) : null };
}

/** "낮 14° 밤 6° · 비 9일" */
export function weatherText(w: MonthWeather): string {
  const rain = w.wet !== null ? `${w.hi <= 3 ? '눈·비' : '비'} ${w.wet}일` : `비 ${w.mm}mm`;
  return `낮 ${w.hi}° 밤 ${w.lo}° · ${rain}`;
}
