'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Panel, plainBtn, primaryBtn } from '@/components/trip/ui';
import type { Trip } from '@/lib/trips/types';

interface Choice { slug: string; name: string; summary: string; price: string; make: () => Trip }

// The plans are a long file with every price and source, so it is loaded only
// when someone wants to see it.
async function loadChoices(): Promise<{ choices: Choice[]; checked: string }> {
  const [plans, { tripFromPlan }, { won }] = await Promise.all([
    import('@/lib/trip-plans'), import('@/lib/trips/from-plan'), import('@/lib/estimate'),
  ]);
  const [y, m, d] = plans.PLAN_CHECKED_AT.split('-').map(Number);
  return {
    checked: `${y}년 ${m}월 ${d}일`,
    choices: plans.TRIP_PLANS.map(plan => {
      const total = plans.confirmedTotal(plan);
      return {
        slug: plan.slug,
        name: tripFromPlan(plan).name,
        summary: plan.summary,
        price: `${plans.formatLocal(total, plan.cur)} (약 ${won(plans.toKRW(total, plan.cur))})`,
        make: () => tripFromPlan(plan),
      };
    }),
  };
}

export default function PlanPicker({ taken, onTake, onClose }: {
  /** Where the trips on the list were copied from. */
  taken: (string | undefined)[];
  onTake: (trip: Trip) => void;
  onClose: () => void;
}) {
  const [plans, setPlans] = useState<Awaited<ReturnType<typeof loadChoices>> | 'failed' | null>(null);
  const [tries, setTries] = useState(0);

  useEffect(() => {
    let open = true;
    loadChoices().then(p => { if (open) setPlans(p); }, () => { if (open) setPlans('failed'); });
    return () => { open = false; };
  }, [tries]);

  return (
    <Panel title="완성 일정 가져오기" note="트립비가 시간표와 요금까지 짜 둔 일정이에요. 가져온 뒤에 날짜와 활동을 마음대로 고칠 수 있어요." onClose={onClose}>
      {plans === null && <p role="status" className="text-sm text-slate-300">불러오는 중…</p>}
      {plans === 'failed' && (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-slate-200">일정을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>
          <button type="button" className={plainBtn} onClick={() => { setPlans(null); setTries(n => n + 1); }}>다시 불러오기</button>
        </div>
      )}
      {plans && plans !== 'failed' && (
        <>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {plans.choices.map(p => (
              <li key={p.slug} className="flex flex-col gap-2 rounded-xl border border-slate-600 bg-slate-900/50 p-4">
                <p className="text-base font-bold text-white">{p.name}</p>
                <p className="text-xs text-slate-300 leading-relaxed break-keep">{p.summary}</p>
                <p className="text-xs text-slate-300">교통·입장료 1인 <b className="text-emerald-200">{p.price}</b></p>
                <div className="mt-auto pt-1 flex flex-wrap gap-2">
                  <button type="button" onClick={() => onTake(p.make())} className={primaryBtn} aria-label={`${p.name} 일정 가져오기`}>{taken.includes(`plan:${p.slug}`) ? '하나 더 가져오기' : '가져오기'}</button>
                  <Link href={`/course/${p.slug}`} className={plainBtn}>자세히 보기</Link>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-slate-400">요금은 {plans.checked}에 운영사·관공서 페이지에서 확인했어요. 항공권, 숙소, 식비는 들어 있지 않아요.</p>
        </>
      )}
    </Panel>
  );
}
