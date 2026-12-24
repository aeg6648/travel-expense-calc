// Sharing a trip as a read-only page (/trip/<id>), from the browser's side.

import type { Trip, TripShare } from '@/lib/trips/types';

export const ANONYMOUS_NAME = '익명의 여행자';

export type ShareChoice = Pick<TripShare, 'anonymous' | 'name' | 'hideCosts' | 'hideNotes'>;

export interface Sharer { sub?: string; picture?: string }

/** The parts of a trip that go to the server. Budget and packing list never do. */
export function publicCopy(trip: Trip, choice: ShareChoice) {
  return {
    name: trip.name,
    countryCode: trip.countryCode,
    ...(trip.cities ? { cities: trip.cities } : {}),
    startDate: trip.startDate,
    endDate: trip.endDate,
    ...(trip.nights !== undefined ? { nights: trip.nights } : {}),
    currency: trip.currency,
    notes: choice.hideNotes ? '' : trip.notes,
    ...(trip.theme ? { theme: trip.theme } : {}),
    activities: trip.activities.map(a => ({
      ...a,
      cost: choice.hideCosts ? 0 : a.cost,
      notes: choice.hideNotes ? '' : a.notes,
      unverified: undefined,
    })),
  };
}

/** Short fingerprint of what the shared page shows. */
export function shareMark(trip: Trip, choice: ShareChoice): string {
  const s = JSON.stringify([publicCopy(trip, choice), choice.anonymous === true, choice.name ?? '']);
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) {
    a = Math.imul(a ^ s.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ s.charCodeAt(i), 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** True when the trip was changed after its shared page was last updated. */
export const isShareBehind = (trip: Trip): boolean =>
  trip.share !== undefined && trip.share.mark !== undefined && trip.share.mark !== shareMark(trip, trip.share);

export type ShareProblem = 'offline' | 'too-big' | 'limit' | 'gone' | 'not-yours' | 'server';

export const SHARE_PROBLEMS: Record<ShareProblem, string> = {
  offline: '인터넷에 연결되지 않았어요. 연결을 확인하고 다시 눌러 주세요.',
  'too-big': '일정이 너무 커서 공유할 수 없어요. 활동이나 메모를 줄여 주세요.',
  limit: '오늘 새로 만들 수 있는 공유 링크를 모두 썼어요. 내일 다시 시도해 주세요.',
  gone: '공유 페이지가 이미 지워졌어요. 새 링크를 만들어 주세요.',
  'not-yours': '이 기기에서는 이 공유 링크를 바꿀 수 없어요. 처음 공유한 기기에서 해 주세요.',
  server: '지금은 공유 서버가 응답하지 않아요. 잠시 뒤 다시 눌러 주세요.',
};

function problemOf(status: number): ShareProblem {
  if (status === 413) return 'too-big';
  if (status === 429) return 'limit';
  if (status === 404) return 'gone';
  if (status === 403) return 'not-yours';
  return 'server';
}

async function call(path: string, method: string, body: unknown): Promise<{ data: Record<string, unknown> } | { problem: ShareProblem }> {
  try {
    const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return res.ok ? { data: await res.json() } : { problem: problemOf(res.status) };
  } catch {
    return { problem: navigator.onLine ? 'server' : 'offline' };
  }
}

/** Creates the shared page, or updates it when the trip already has one. */
export async function saveShare(trip: Trip, choice: ShareChoice, sharer: Sharer): Promise<{ share: TripShare } | { problem: ShareProblem }> {
  const old = trip.share;
  const answer = await call('/api/trips/publish', 'POST', {
    trip: publicCopy(trip, choice),
    ...(old ? { id: old.id, key: old.key } : {}),
    // Only for pages shared before edit keys existed.
    ...(old && !old.key ? { authorSub: sharer.sub } : {}),
    anonymous: choice.anonymous === true,
    authorName: choice.name,
    authorPicture: choice.anonymous ? undefined : sharer.picture,
  });
  if ('problem' in answer) return answer;
  const { id, key, updatedAt } = answer.data;
  if (typeof id !== 'string' || typeof updatedAt !== 'string') return { problem: 'server' };
  return {
    share: {
      ...choice,
      id,
      key: typeof key === 'string' ? key : old?.key,
      sharedAt: old?.sharedAt || updatedAt,
      updatedAt,
      mark: shareMark(trip, choice),
    },
  };
}

export async function stopShare(share: TripShare, sharer: Sharer): Promise<{ stopped: true } | { problem: ShareProblem }> {
  const answer = await call(`/api/trips/publish/${share.id}`, 'DELETE', { key: share.key, ...(share.key ? {} : { userSub: sharer.sub }) });
  // Already gone is what was asked for.
  if ('problem' in answer && answer.problem !== 'gone') return answer;
  return { stopped: true };
}

/**
 * Until 25 Dec 2026 the browser did not remember that a trip was shared; the
 * page simply had the trip's own id. Looks such a page up for its author.
 */
export async function findOldShare(trip: Trip): Promise<TripShare | null> {
  try {
    const res = await fetch(`/api/trips/publish/${trip.id}`);
    if (!res.ok) return null;
    const { anonymous, authorName, publishedAt, updatedAt } = await res.json() as Record<string, unknown>;
    return {
      id: trip.id,
      sharedAt: String(publishedAt ?? ''),
      updatedAt: String(updatedAt ?? ''),
      ...(anonymous === true ? { anonymous: true } : typeof authorName === 'string' ? { name: authorName } : {}),
    };
  } catch {
    return null;
  }
}

export const mayHaveOldShare = (trip: Trip) =>
  trip.share === undefined && trip.createdAt < '2027-01-01' && /^[0-9a-f]{8}-[0-9a-f-]{27}$/.test(trip.id);
