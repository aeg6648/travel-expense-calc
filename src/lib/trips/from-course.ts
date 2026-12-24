// Reads the answer of /api/ai/course and turns the chosen stops into
// activities. The answer goes back to what a language model wrote, so nothing
// in it is taken for granted.

import type { CourseDay, CourseItem, CourseOption } from '@/lib/ai/course-types';
import type { NewActivity } from '@/lib/trips/types';

type Raw = Record<string, unknown>;
const isObject = (x: unknown): x is Raw => typeof x === 'object' && x !== null;
const text = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '');
const list = (x: unknown): Raw[] => (Array.isArray(x) ? x.filter(isObject) : []);

function itemOf(raw: Raw): CourseItem | null {
  const title = text(raw.title, 80);
  if (!title) return null;
  const time = /^([01]?\d|2[0-3]):[0-5]\d$/.test(text(raw.time, 5)) ? text(raw.time, 5).padStart(5, '0') : '';
  const cost = Number(raw.cost);
  const minutes = Number(raw.durationMin);
  const type = raw.type === 'food' || raw.type === 'activity' || raw.type === 'transport' ? raw.type : 'other';
  return {
    time,
    title,
    type,
    titleLocal: text(raw.titleLocal, 100) || undefined,
    area: text(raw.area, 40) || undefined,
    durationMin: minutes > 0 && minutes <= 1440 ? Math.round(minutes) : undefined,
    cost: cost > 0 && cost < 1e10 ? cost : undefined,
    currency: /^[A-Z]{3}$/.test(text(raw.currency, 3)) ? text(raw.currency, 3) : undefined,
    costChecked: /^\d{4}-\d{2}-\d{2}$/.test(text(raw.costChecked, 10)) ? text(raw.costChecked, 10) : undefined,
    tip: text(raw.tip, 200) || undefined,
    searchQuery: text(raw.searchQuery, 120) || undefined,
  };
}

export interface CourseAnswer {
  options: CourseOption[];
  /** False when the server filled in its basic course instead. */
  fromAI: boolean;
  /** What the server says about it, in Korean. */
  message: string;
}

/** The courses in an answer that can be shown, for the days that were asked. */
export function readCourse(raw: unknown, dayFrom: number, dayTo: number): CourseAnswer {
  if (!isObject(raw)) return { options: [], fromAI: false, message: '' };
  const options = list(raw.options).flatMap((o, i): CourseOption[] => {
    const days = list(o.days).flatMap((d): CourseDay[] => {
      const day = Number(d.day);
      const items = list(d.items).map(itemOf).filter((x): x is CourseItem => x !== null);
      return Number.isInteger(day) && day >= dayFrom && day <= dayTo && items.length > 0
        ? [{ day, items, area: text(d.area, 40) || undefined, theme: text(d.theme, 80) || undefined }]
        : [];
    });
    if (days.length === 0) return [];
    return [{
      id: `option-${i}`,
      title: text(o.title, 40) || `코스 ${i + 1}`,
      concept: text(o.concept, 160),
      tags: Array.isArray(o.tags) ? o.tags.map(t => text(t, 20)).filter(Boolean).slice(0, 4) : [],
      days: days.sort((a, b) => a.day - b.day),
    }];
  });
  // The server's own messages are Korean; anything else is for developers.
  const message = text(raw.error, 200);
  return { options, fromAI: raw.source === 'ai', message: /[가-힣]/.test(message) ? message : '' };
}

/** "2026-12-06" → "12월 6일" */
export const feeDay = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;

export function activityOf(item: CourseItem, day: number, currency: string, fromAI: boolean): NewActivity {
  const moving = item.type === 'transport';
  const notes = [
    item.tip,
    [item.durationMin ? `약 ${item.durationMin}분` : '', fromAI ? 'AI 추천' : '기본 코스', item.costChecked ? `입장료는 ${feeDay(item.costChecked)} 공식 안내 기준이에요` : item.cost ? `비용은 ${fromAI ? 'AI ' : ''}추정이에요` : ''].filter(Boolean).join(' · '),
  ].filter(Boolean).join('\n');
  return {
    day,
    time: item.time,
    title: item.title,
    // The local name is what maps and taxi drivers understand best.
    location: moving ? '' : item.titleLocal || item.title,
    cost: item.cost ?? 0,
    currency: item.currency ?? currency,
    type: item.type,
    notes,
    ...(item.area ? { city: item.area } : {}),
    ...(moving ? {} : { unverified: true }),
  };
}

/** What to look for on the map to find this stop. */
export const searchFor = (item: CourseItem) =>
  item.searchQuery ?? [item.titleLocal ?? item.title, item.area].filter(Boolean).join(' ');
