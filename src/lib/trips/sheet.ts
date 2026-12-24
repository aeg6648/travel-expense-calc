// Spreadsheet file and plain text of a trip.

import { dateLabel, dateOfDay, lengthLabel, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { convert, money, type Rates } from '@/lib/trips/money';
import { activitiesOn, timeLabel } from '@/lib/trips/order';
import type { Activity, ActivityType, Trip } from '@/lib/trips/types';

export const TYPE_NAMES: Record<ActivityType, string> = {
  activity: '볼거리·체험', food: '식사', accommodation: '숙소', transport: '교통', flight: '항공', other: '기타',
};

/** Every activity, day by day. Days after the end of the trip come last. */
export function inTripOrder(trip: Trip): Activity[] {
  const days = [...new Set(trip.activities.map(a => a.day))].sort((a, b) => a - b);
  return days.flatMap(day => activitiesOn(trip.activities, day));
}

/**
 * One cell of text. A cell that starts with = + - or @ would be run as a
 * formula, so it gets a quote in front, which makes it text.
 * https://owasp.org/www-community/attacks/CSV_Injection
 */
function cell(s: string): string {
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Costs are plain numbers, so they can be added up in the spreadsheet. */
export function tripToCsv(trip: Trip, rates: Rates): string {
  const rows = inTripOrder(trip).map(a => {
    const won = convert(a.cost, a.currency, 'KRW', rates);
    return [
      `Day ${a.day}`, dateOfDay(trip, a.day), cell(timeLabel(a)), TYPE_NAMES[a.type], cell(a.title), cell(a.location),
      a.cost > 0 ? String(a.cost) : '', a.cost > 0 ? a.currency : '', a.cost > 0 && won !== null ? String(Math.round(won)) : '',
      cell([a.transportMode, a.menuItems?.join(', '), a.notes].filter(Boolean).join(' / ')), cell(a.link ?? ''),
    ].join(',');
  });
  const head = ['일차', '날짜', '시간', '종류', '활동', '장소', '비용', '통화', '원화 환산(참고)', '메모', '링크'].join(',');
  // Excel reads the file as Korean only when it starts with this mark.
  return `\uFEFF${[head, ...rows].join('\r\n')}\r\n`;
}

/** For pasting into a chat. */
export function tripToText(trip: Trip): string {
  const days = tripDayCount(trip);
  const head = [`[${trip.name}]`, [rangeLabel(trip), lengthLabel(days)].filter(Boolean).join(' · ')].join('\n');
  const blocks = [...new Set(trip.activities.map(a => a.day))].sort((a, b) => a - b).map(day => {
    const date = dateLabel(dateOfDay(trip, day));
    return [
      `■ Day ${day}${date ? ` · ${date}` : ''}`,
      ...activitiesOn(trip.activities, day).map(a =>
        `${timeLabel(a) ? `${timeLabel(a)} ` : '· '}${a.title}${a.cost > 0 ? ` (${money(a.cost, a.currency)})` : ''}`),
    ].join('\n');
  });
  return [head, ...blocks].join('\n\n');
}

/** "오사카 여행!" → "오사카-여행.ics" */
export function fileName(name: string, extension: string): string {
  const safe = Array.from(name.normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '')).slice(0, 40).join('');
  return `${safe || 'trip'}.${extension}`;
}
