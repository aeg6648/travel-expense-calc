// "이 날짜 괜찮을까?": everything the site knows about one trip's days in one
// place. Each line says where it comes from; nothing here is a forecast.
// Server only (weather normals, events and nature dates together are 40 KB).

import { CLIMATE_SOURCE, climateOf, monthWeather } from '@/lib/climate';
import { getCity } from '@/lib/destinations';
import { eventDates, eventsDuring } from '@/lib/events';
import { natureDuring } from '@/lib/nature';
import { goodWeather } from '@/lib/season';
import { addDays, dayLabel } from '@/lib/days';
import { FARES_CHECKED_AT, routeFares } from '@/lib/fares';
import { getHolidayInfo } from '@/lib/holidays';
import { koDate } from '@/lib/ko';

export interface CheckLine {
  id: string;
  /** good: a reason to go, care: something to plan around, info: neither */
  kind: 'good' | 'care' | 'info';
  emoji: string;
  title: string;
  text: string;
  org: string;
  url: string;
}

export function tripCheck(slug: string, depart: string, nights: number): CheckLine[] {
  const city = getCity(slug);
  if (!city) return [];
  const last = addDays(depart, nights);
  const out: CheckLine[] = [];

  // The month most of the days fall in.
  const count = new Map<number, number>();
  for (let i = 0; i <= nights; i++) { const m = Number(addDays(depart, i).slice(5, 7)) - 1; count.set(m, (count.get(m) ?? 0) + 1); }
  const month = [...count].sort((a, b) => b[1] - a[1])[0][0];
  const w = monthWeather(slug, month);
  const c = climateOf(slug);
  if (w && c) {
    const good = goodWeather(slug)?.includes(month + 1);
    out.push({
      id: 'weather', kind: good ? 'good' : 'info', emoji: '🌡️', title: `${month + 1}월 평년 날씨`,
      text: `낮 ${w.hi}°, 밤 ${w.lo}°예요. ${w.wet === null ? `비는 한 달에 ${w.mm}mm 와요.` : `${w.hi <= 3 ? '눈이나 비가' : '비'} 오는 날은 한 달에 ${w.wet}일이에요.`}${good ? ' 이 도시에서 날씨가 좋은 달이에요.' : ''}`,
      org: CLIMATE_SOURCE[c.src].name, url: CLIMATE_SOURCE[c.src].url,
    });
  }

  // Only for the airport of this city, and only where the day was measured to be dearer.
  const dear = getHolidayInfo(depart, routeFares(city.iata)?.zone);
  if (dear) {
    out.push({
      id: 'fare', kind: 'care', emoji: '✈️', title: `${dear.name} 출발`,
      text: `${dayLabel(depart)} 출발 항공권은 같은 달 보통 날의 ${dear.priceMultiplier.toFixed(1)}배예요(${koDate(FARES_CHECKED_AT)} 조회). 하루 이틀 옮기면 달라지는지 요금 달력에서 볼 수 있어요.`,
      org: '마이리얼트립', url: 'https://flights.myrealtrip.com',
    });
  }

  for (const e of eventsDuring(slug, depart, last)) {
    out.push({
      id: e.id, kind: e.kind === 'fest' || e.kind === 'season' ? 'good' : 'care',
      emoji: { fest: '🎉', season: '🎟️', crowd: '👥', closed: '⛔' }[e.kind],
      title: `${e.name} (${eventDates(e).replace(/^\d{4}년 /, '')})`, text: e.tip, org: e.org, url: e.url,
    });
  }

  out.push(...natureDuring(slug, depart, last, month + 1));
  return out;
}
