'use client';

import { useEffect, useState } from 'react';
import { chipCls, inputCls, Panel, plainBtn } from '@/components/trip/ui';
import { dateOfDay, shortDate, tripDayCount } from '@/lib/trips/dates';
import type { Spot } from '@/lib/trips/from-plan';
import { money } from '@/lib/trips/money';
import { withoutRepeats } from '@/lib/trips/order';
import type { NewActivity, Trip } from '@/lib/trips/types';

/** Countries that have spots. The spots themselves load when they are needed. */
export const SPOT_COUNTRIES = ['JP', 'TW', 'VN'];

export default function SpotPicker({ trip, onAdd, onClose }: { trip: Trip; onAdd: (a: NewActivity) => void; onClose: () => void }) {
  const [data, setData] = useState<{ spots: Spot[]; checked: string } | 'failed' | null>(null);
  const [city, setCity] = useState('');
  const [day, setDay] = useState(1);
  const days = Array.from({ length: tripDayCount(trip) }, (_, i) => i + 1);

  useEffect(() => {
    let open = true;
    Promise.all([import('@/lib/trips/from-plan'), import('@/lib/trip-plans')]).then(([{ spotsIn }, { PLAN_CHECKED_AT }]) => {
      if (open) setData({ spots: spotsIn(trip.countryCode), checked: PLAN_CHECKED_AT.replaceAll('-', '.') });
    }, () => { if (open) setData('failed'); });
    return () => { open = false; };
  }, [trip.countryCode]);

  const spots = data && data !== 'failed' ? data.spots : [];
  const cities = [...new Set(spots.map(s => s.city))];
  const shownCity = cities.includes(city) ? city : cities.find(c => trip.cities?.includes(c)) ?? cities[0];
  return (
    <Panel title="명소 골라 담기" note="트립비 완성 일정에 들어간 곳이에요. 요금과 운영 시간은 운영사나 관공서 페이지에서 확인했어요." onClose={onClose}>
      {data === null && <p role="status" className="text-sm text-slate-300">불러오는 중…</p>}
      {data === 'failed' && <p role="alert" className="text-sm text-slate-200">불러오지 못했어요. 인터넷 연결을 확인하고 이 창을 다시 열어 주세요.</p>}
      {spots.length > 0 && data && data !== 'failed' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {cities.length > 1 && cities.map(c => <button key={c} type="button" aria-pressed={c === shownCity} onClick={() => setCity(c)} className={chipCls(c === shownCity)}>{c}</button>)}
            <label className="ml-auto flex items-center gap-2 whitespace-nowrap text-xs text-slate-300">넣을 날
              <select value={Math.min(day, days.length)} onChange={e => setDay(Number(e.target.value))} className={`${inputCls} w-auto`}>
                {days.map(d => <option key={d} value={d}>Day {d}{trip.startDate ? ` · ${shortDate(dateOfDay(trip, d))}` : ''}</option>)}
              </select>
            </label>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 max-h-[28rem] overflow-y-auto pr-1">
            {spots.filter(s => s.city === shownCity).map(({ activity: a, hours }) => {
              const at = trip.activities.find(x => withoutRepeats([{ ...x, day: 1 }], [a]).repeats.length > 0);
              return (
                <li key={a.title} className="flex flex-col gap-1 rounded-xl border border-slate-600 bg-slate-900/60 p-3">
                  <p className="text-sm font-semibold text-white">{a.title}</p>
                  <p className="text-xs text-slate-300">{[a.cost > 0 ? money(a.cost, a.currency) : /무료/.test(a.notes) ? '무료' : '', hours].filter(Boolean).join(' · ')}</p>
                  <p className="flex items-center justify-between gap-2 mt-auto pt-1">
                    <a href={a.link} target="_blank" rel="noopener noreferrer" className="py-1.5 text-xs text-indigo-300 underline underline-offset-2">출처 ↗</a>
                    {at
                      ? <span className="text-xs text-emerald-200">✓ Day {at.day}에 있어요</span>
                      : <button type="button" aria-label={`${a.title} Day ${Math.min(day, days.length)}에 담기`} onClick={() => onAdd({ ...a, day: Math.min(day, days.length) })} className={`${plainBtn} min-h-9 py-1`}>+ 담기</button>}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-400">{data.checked} 확인. 1인 요금이에요.</p>
        </>
      )}
    </Panel>
  );
}
