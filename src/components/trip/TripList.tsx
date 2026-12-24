'use client';

import { useState } from 'react';
import Countdown, { useToday } from '@/components/trip/Countdown';
import { linkBtn, plainBtn, primaryBtn } from '@/components/trip/ui';
import { getCountryByCode } from '@/lib/travel-data';
import { compareTrips, lengthLabel, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { money, sumIn, type Rates } from '@/lib/trips/money';
import { tripBackground } from '@/lib/trips/theme';
import type { Trip } from '@/lib/trips/types';

const SHADOW = { textShadow: '0 1px 4px rgba(0,0,0,0.8)' };

function TripCard({ trip, rates, onOpen }: { trip: Trip; rates: Rates; onOpen: () => void }) {
  const country = getCountryByCode(trip.countryCode);
  const { total } = sumIn(trip.activities, trip.currency, rates);
  const packed = trip.packingList?.filter(i => i.checked).length ?? 0;
  const over = trip.budget > 0 && total > trip.budget;
  return (
    <button
      type="button"
      data-u="trip_open"
      onClick={onOpen}
      className="relative flex flex-col w-full min-h-[168px] p-4 rounded-2xl border border-slate-700/60 hover:border-indigo-400 text-left overflow-hidden shadow-lg shadow-black/20 transition-colors"
      style={tripBackground(trip)}
    >
      <span className="flex items-start gap-2">
        <span className="text-2xl leading-none drop-shadow" aria-hidden>{country?.flag ?? '🌍'}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-bold text-white line-clamp-2 break-keep [overflow-wrap:anywhere]" style={SHADOW}>{trip.name}</span>
          <span className="block mt-0.5 text-xs text-white truncate" style={SHADOW}>
            {[country?.nameKR, lengthLabel(tripDayCount(trip))].filter(Boolean).join(' · ')}
          </span>
        </span>
        <Countdown trip={trip} className="shrink-0" />
      </span>
      <span className="block mt-2 text-xs text-white" style={SHADOW}>{rangeLabel(trip) || '날짜 미정'}</span>
      <span className="mt-auto pt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-white" style={SHADOW}>
        <span>활동 {trip.activities.length}개{trip.packingList && trip.packingList.length > 0 ? ` · 짐 ${packed}/${trip.packingList.length}` : ''}{trip.share ? ' · 공유 중' : ''}</span>
        {trip.budget > 0
          ? <span className="font-semibold">{money(total, trip.currency)} / {money(trip.budget, trip.currency)}{over ? ' 초과' : ''}</span>
          : total > 0 && <span className="font-semibold">{money(total, trip.currency)}</span>}
      </span>
      {trip.budget > 0 && (
        <span className="block mt-2 w-full bg-black/50 rounded-full h-1.5" aria-hidden>
          <span className={`block h-full rounded-full ${over ? 'bg-red-400' : 'bg-indigo-300'}`} style={{ width: `${Math.min((total / trip.budget) * 100, 100)}%` }} />
        </span>
      )}
    </button>
  );
}

export default function TripList({ trips, rates, onOpen, onNew, onPlans, onBackup, onRestore, onClear }: {
  trips: Trip[];
  rates: Rates;
  onOpen: (id: string) => void;
  onNew: () => void;
  onPlans: () => void;
  onBackup: () => void;
  onRestore: (file: File) => void;
  onClear: () => void;
}) {
  const today = useToday();
  const [tools, setTools] = useState(false);
  const sorted = [...trips].sort((a, b) => compareTrips(a, b, today));
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-bold text-slate-100">내 여행 일정 <span className="ml-1 text-sm font-normal text-slate-300">{trips.length}개</span></h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-u="trip_plans" data-v="list" onClick={onPlans} className={plainBtn}>📥 완성 일정</button>
          <button type="button" data-u="trip_new" onClick={onNew} className={primaryBtn}>+ 새 여행</button>
        </div>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sorted.map(trip => <li key={trip.id}><TripCard trip={trip} rates={rates} onOpen={() => onOpen(trip.id)} /></li>)}
      </ul>
      <div>
        <button type="button" aria-expanded={tools} onClick={() => setTools(v => !v)} className={linkBtn}>백업·복원·전체 삭제 {tools ? '▴' : '▾'}</button>
        {tools && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button type="button" onClick={onBackup} className={plainBtn}>💾 모든 여행 백업 받기</button>
            <RestoreButton onFile={onRestore} />
            <button type="button" onClick={onClear} className={plainBtn}>🧹 이 기기에서 모두 지우기</button>
          </div>
        )}
      </div>
    </section>
  );
}

export function RestoreButton({ onFile, className = plainBtn }: { onFile: (file: File) => void; className?: string }) {
  return (
    <label className={`${className} cursor-pointer focus-within:ring-2 focus-within:ring-indigo-400`}>
      📂 백업 파일에서 복원
      <input
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={e => {
          const file = e.target.files?.[0];
          // Cleared so that picking the same file again counts as a change.
          e.target.value = '';
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
