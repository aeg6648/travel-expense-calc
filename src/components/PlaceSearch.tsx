'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { searchPlaces, type Place } from '@/lib/place-search';

/** A search field for the cost pages. Shows matches while typing; Enter opens the first one. */
export default function PlaceSearch({ places, label, cityCount }: { places: Place[]; label: string; cityCount: number }) {
  const id = useId();
  const router = useRouter();
  const [text, setText] = useState('');
  const found = searchPlaces(places, text);
  const asked = text.trim() !== '';

  return (
    <form
      role="search"
      onSubmit={e => { e.preventDefault(); if (found[0]) router.push(found[0].href); }}
      className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4"
    >
      <label htmlFor={id} className="block text-sm font-semibold text-slate-200 mb-2">{label}</label>
      <input
        id={id}
        type="search"
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="예: 오사카, 다낭, 프랑스"
        autoComplete="off"
        enterKeyHint="go"
        maxLength={40}
        className="w-full rounded-xl border border-slate-600 bg-slate-900 px-4 py-3 text-base text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-400"
      />
      <div aria-live="polite">
        {asked && found.length === 0 && (
          <p className="mt-3 text-sm text-slate-400">
            맞는 곳을 찾지 못했어요. 지금은 {cityCount}개 도시의 경비를 볼 수 있어요. <Link href="/cost" className="text-indigo-300 underline">전체 목록 보기</Link>
          </p>
        )}
        {found.length > 0 && (
          <ul data-u="place_find" className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {found.map(p => (
              <li key={p.href}>
                <Link href={p.href} className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 px-3 py-2.5 text-sm hover:border-indigo-500">
                  <span aria-hidden>{p.flag}</span>
                  <span className="font-semibold text-slate-100">{p.name} 여행 경비</span>
                  <span className="ml-auto text-xs text-slate-400">{p.note}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </form>
  );
}