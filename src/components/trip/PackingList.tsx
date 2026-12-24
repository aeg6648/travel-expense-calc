'use client';

import { useEffect, useState } from 'react';
import { chipCls, inputCls, linkBtn, Panel, plainBtn } from '@/components/trip/ui';
import { newId } from '@/lib/trips/clean';
import { startingList } from '@/lib/trips/packing';
import type { PackingItem, Trip } from '@/lib/trips/types';
import { track } from '@/lib/usage/client';

const CATEGORIES = ['필수', '의류', '전자기기', '세면', '기타'];

export default function PackingList({ trip, onChange, onClose }: {
  trip: Trip;
  onClose: () => void;
  /** With `said` the change can be taken back. */
  onChange: (change: (list: PackingItem[]) => PackingItem[], said?: string) => void;
}) {
  const [label, setLabel] = useState('');
  const [category, setCategory] = useState('기타');
  const list = trip.packingList ?? [];
  const done = list.filter(i => i.checked).length;
  const groups = [...CATEGORIES, ...new Set(list.map(i => i.category ?? '기타').filter(c => !CATEGORIES.includes(c)))];

  // The first time there is a starting list for the country.
  const fresh = trip.packingList === undefined;
  useEffect(() => {
    if (fresh) onChange(now => (now.length > 0 ? now : startingList(trip.countryCode)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fresh]);

  const add = () => {
    const text = label.trim();
    if (!text) return;
    onChange(now => [...now, { id: newId(), label: text, checked: false, category }]);
    track('pack_use', 'add');
    setLabel('');
  };

  return (
    <Panel title="짐 체크리스트" note={list.length > 0 ? `${list.length}개 가운데 ${done}개 챙겼어요` : undefined} onClose={onClose}>
      {list.length > 0 && (
        <div className="h-1.5 rounded-full bg-slate-700" aria-hidden><div className="h-full rounded-full bg-emerald-400" style={{ width: `${(done / list.length) * 100}%` }} /></div>
      )}
      {list.length === 0 && <p className="text-sm text-slate-300">목록이 비어 있어요. 아래에서 기본 목록을 불러오거나 직접 추가해 주세요.</p>}
      <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
        {groups.map(group => {
          const items = list.filter(i => (i.category ?? '기타') === group);
          return items.length > 0 && (
            <div key={group}>
              <h4 className="mb-1 text-xs font-semibold text-slate-300">{group}</h4>
              <ul>
                {items.map(item => (
                  <li key={item.id} className="flex items-center gap-1">
                    <label className="flex flex-1 min-w-0 items-center gap-2.5 py-1.5 text-sm text-slate-100 cursor-pointer">
                      <input type="checkbox" checked={item.checked} data-u="pack_use" data-v="check" className="w-5 h-5 shrink-0 accent-emerald-500"
                        onChange={e => { const { checked } = e.target; onChange(now => now.map(i => (i.id === item.id ? { ...i, checked } : i))); }} />
                      <span className={`min-w-0 break-keep [overflow-wrap:anywhere] ${item.checked ? 'text-slate-400 line-through' : ''}`}>{item.label}</span>
                    </label>
                    <button type="button" data-u="pack_use" data-v="remove" aria-label={`${item.label} 빼기`} onClick={() => onChange(now => now.filter(i => i.id !== item.id))} className="shrink-0 w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-700">✕</button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
      <form onSubmit={e => { e.preventDefault(); add(); }} className="space-y-2">
        <div className="flex gap-2">
          <input aria-label="추가할 물건" value={label} maxLength={200} onChange={e => setLabel(e.target.value)} placeholder="추가할 물건" className={inputCls} />
          <button type="submit" disabled={!label.trim()} className={`${plainBtn} shrink-0`}>추가</button>
        </div>
        <div role="group" aria-label="분류" className="flex flex-wrap gap-1.5">
          {CATEGORIES.map(c => <button key={c} type="button" aria-pressed={c === category} onClick={() => setCategory(c)} className={chipCls(c === category)}>{c}</button>)}
        </div>
      </form>
      <button type="button" data-u="pack_use" data-v="reset" className={linkBtn}
        onClick={() => onChange(() => startingList(trip.countryCode), list.length > 0 ? '짐 목록을 기본 목록으로 되돌렸어요' : undefined)}>
        {list.length > 0 ? '기본 목록으로 되돌리기' : '기본 목록 불러오기'}
      </button>
    </Panel>
  );
}
