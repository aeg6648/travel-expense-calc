'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import OutsideLink from '@/components/trip/OutsideLink';
import { useAuth } from '@/context/AuthContext';
import { useInAppName } from '@/lib/in-app';
import { editTrips, GUEST, readTrips, useTrips } from '@/lib/trips/store';
import { locatePlan } from '@/lib/trips/locate';
import { takenBefore, tripFromShared } from '@/lib/trips/take';
import type { Trip } from '@/lib/trips/types';
import { tripHref } from '@/lib/trips/address';
import { track } from '@/lib/usage/client';

type Source =
  | { shareId: string; shared: Trip }
  | { planSlug: string };

/**
 * Copies a shared trip or a finished plan into the visitor's own list and
 * opens it there. Works without signing in.
 */
export default function TakeTripButton({ className = '', label = '내 일정에 담기', ...source }: Source & { className?: string; label?: string }) {
  const { user } = useAuth();
  const router = useRouter();
  const owner = user?.sub ?? GUEST;
  const { trips } = useTrips(owner);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [problem, setProblem] = useState('');
  const inApp = useInAppName();

  const from = 'planSlug' in source ? `plan:${source.planSlug}` : `trip:${source.shareId}`;
  const mine = takenBefore(trips, from);
  const open = (id: string) => router.push(tripHref(id));

  const take = async () => {
    setBusy(true);
    setProblem('');
    try {
      let trip: Trip | null;
      if ('planSlug' in source) {
        const [{ getPlan }, { tripFromPlan }] = await Promise.all([import('@/lib/trip-plans'), import('@/lib/trips/from-plan')]);
        const plan = getPlan(source.planSlug);
        trip = plan ? tripFromPlan(plan) : null;
      } else {
        trip = tripFromShared(source.shared, source.shareId);
      }
      if (!trip) throw new Error('nothing to copy');
      const copy = trip;
      if (!editTrips(owner, list => [copy, ...list])) {
        editTrips(owner, list => list.filter(t => t.id !== copy.id));
        setProblem('이 브라우저에 저장할 공간이 없거나 저장이 막혀 있어요. 시크릿 창이라면 일반 창에서 열어 주세요.');
        return;
      }
      track('trip_take', 'planSlug' in source ? 'plan' : 'shared');
      if ('planSlug' in source) void locatePlan(owner, copy);
      open(copy.id);
    } catch {
      setProblem('일정을 가져오지 못했어요. 잠시 뒤 다시 눌러 주세요.');
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    // Read again: the trip may have been deleted in another tab.
    if (takenBefore(readTrips(owner), from)) setAsking(true);
    else void take();
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        aria-expanded={mine ? asking : undefined}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold shadow-lg shadow-black/30 transition-colors"
      >
        <span aria-hidden>📥</span> {busy ? '담는 중…' : label}
      </button>
      {asking && mine && (
        <div role="group" aria-label="이미 담은 일정" className="mt-2 max-w-sm rounded-xl border border-slate-600 bg-slate-900/95 p-3 text-left text-sm text-slate-200">
          <p>{mine.share?.id && from === `trip:${mine.share.id}` ? '내가 공유한 일정이에요.' : '이미 담은 일정이에요.'} ‘{mine.name}’</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => open(mine.id)} className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold">담아 둔 일정 열기</button>
            <button type="button" onClick={() => { setAsking(false); void take(); }} className="px-3 py-2 rounded-lg border border-slate-600 hover:bg-slate-700 text-xs">하나 더 담기</button>
            <button type="button" onClick={() => setAsking(false)} className="px-3 py-2 rounded-lg text-slate-400 hover:text-slate-200 text-xs">취소</button>
          </div>
        </div>
      )}
      {inApp && (
        <p className="mt-2 max-w-md rounded-xl bg-black/55 px-3 py-2 text-xs text-white leading-relaxed break-keep">
          {inApp} 안에서 담으면 이 앱 안에만 저장돼요. 크롬이나 사파리에서 쓰려면 먼저 옮겨서 담으세요.{' '}
          <OutsideLink className="inline-block py-1 font-semibold underline underline-offset-2" />
        </p>
      )}
      {problem && <p role="alert" className="mt-2 max-w-sm text-xs text-amber-200 leading-relaxed">{problem}</p>}
    </div>
  );
}
