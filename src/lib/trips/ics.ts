// Calendar file (.ics, RFC 5545). Times are written without a time zone, so
// 09:30 in Osaka stays 09:30 wherever the calendar is opened.

import { addDays, dateOfDay, dayNumber, tripDayCount } from '@/lib/trips/dates';
import { money } from '@/lib/trips/money';
import { activitiesOn, minuteOf, PART_LABELS } from '@/lib/trips/order';
import type { Activity, Trip } from '@/lib/trips/types';

const escape = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/([;,])/g, '\\$1');

/** Lines may be 75 bytes long; a Korean letter takes three. */
function fold(line: string): string {
  const parts: string[] = [];
  let part = '';
  let size = 0;
  for (const ch of line) {
    const bytes = new TextEncoder().encode(ch).length;
    if (size + bytes > 75) {
      parts.push(part);
      part = ' '; // continuation lines start with a space, which counts
      size = 1;
    }
    part += ch;
    size += bytes;
  }
  return [...parts, part].join('\r\n');
}

const compact = (date: string) => date.replaceAll('-', '');

function clock(date: string, minutes: number): string {
  const day = addDays(date, Math.floor(minutes / 1440));
  const m = minutes % 1440;
  const two = (n: number) => String(n).padStart(2, '0');
  return `${compact(day)}T${two(Math.floor(m / 60))}${two(m % 60)}00`;
}

/** An hour, or less when the next stop starts sooner. */
function endOf(start: number, next: Activity | undefined): number {
  const then = next?.time ? minuteOf(next)! : null;
  return then !== null && then > start ? Math.min(start + 60, then) : start + 60;
}

function describe(a: Activity): string {
  return [
    a.cost > 0 ? `비용: ${money(a.cost, a.currency)}` : '',
    a.transportMode ? `교통: ${a.transportMode}` : '',
    a.menuItems?.length ? `메뉴: ${a.menuItems.join(', ')}` : '',
    a.notes,
    a.link ?? '',
  ].filter(Boolean).join('\n');
}

/** Null when the trip has no dates to put on a calendar. */
export function tripToIcs(trip: Trip, now = new Date()): string | null {
  if (dayNumber(trip.startDate) === null) return null;
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const days = tripDayCount(trip);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TRIP-B//tripbudget.my//KO',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escape(trip.name)}`,
    'BEGIN:VEVENT',
    `UID:${trip.id}@tripbudget.my`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(trip.startDate)}`,
    `DTEND;VALUE=DATE:${compact(addDays(trip.startDate, days))}`,
    `SUMMARY:${escape(trip.name)}`,
    ...(trip.notes ? [`DESCRIPTION:${escape(trip.notes)}`] : []),
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ];
  for (let day = 1; day <= days; day++) {
    const date = dateOfDay(trip, day);
    const list = activitiesOn(trip.activities, day);
    list.forEach((a, i) => {
      const at = a.time ? minuteOf(a) : null;
      lines.push(
        'BEGIN:VEVENT',
        `UID:${a.id}@tripbudget.my`,
        `DTSTAMP:${stamp}`,
        ...(at === null
          ? [`DTSTART;VALUE=DATE:${compact(date)}`, `DTEND;VALUE=DATE:${compact(addDays(date, 1))}`, 'TRANSP:TRANSPARENT']
          : [`DTSTART:${clock(date, at)}`, `DTEND:${clock(date, endOf(at, list[i + 1]))}`]),
        `SUMMARY:${escape(a.part && !a.time ? `(${PART_LABELS[a.part]}) ${a.title}` : a.title)}`,
      );
      if (a.location) lines.push(`LOCATION:${escape(a.location)}`);
      if (a.lat !== undefined && a.lng !== undefined) lines.push(`GEO:${a.lat.toFixed(6)};${a.lng.toFixed(6)}`);
      const text = describe(a);
      if (text) lines.push(`DESCRIPTION:${escape(text)}`);
      lines.push('END:VEVENT');
    });
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
