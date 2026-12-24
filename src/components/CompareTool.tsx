'use client';

import { useSearchParams } from 'next/navigation';
import CompareTable from '@/components/CompareTable';
import ShareButton from '@/components/ShareButton';
import { MAX_CITIES, MAX_NIGHTS, MAX_PEOPLE, compareCities, compareHref, parseCompare, verdict, type CompareQuery } from '@/lib/compare';
import { CITIES } from '@/lib/destinations';
import { COUNTRIES } from '@/lib/travel-data';
import { koreaMonth } from '@/lib/season';

const SITE = 'https://www.tripbudget.my';
const GROUPS = COUNTRIES.map(c => ({ country: c, cities: CITIES.filter(x => x.countryCode === c.code) })).filter(g => g.cities.length > 0);
const field = 'mt-1 w-full rounded-xl border border-slate-600 bg-slate-900 px-3 py-3 text-base text-white focus:outline-none focus:ring-2 focus:ring-indigo-400';

function CitySelect({ label, value, optional, onPick }: { label: string; value: string; optional?: boolean; onPick: (slug: string) => void }) {
  return (
    <label className="block text-xs font-semibold text-slate-300">
      {label}
      <select value={value} onChange={e => onPick(e.target.value)} data-u="compare_set" data-v="city:{value}" className={field}>
        {optional && <option value="">없음 (2곳만 비교)</option>}
        {GROUPS.map(g => (
          <optgroup key={g.country.code} label={g.country.nameKR}>
            {g.cities.map(c => <option key={c.slug} value={c.slug}>{c.nameKR}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

/** The comparison itself. Its whole state is the address, so a copied link shows the same table. */
export default function CompareTool() {
  const q = parseCompare(useSearchParams());
  const month = koreaMonth() - 1;
  const rows = compareCities(q, month);
  const words = verdict(rows, q.people);
  const names = rows.map(r => r.city.nameKR).join(' · ');

  const go = (next: Partial<CompareQuery>) => {
    // No navigation: Next keeps useSearchParams in step with the address.
    window.history.replaceState(null, '', compareHref({ ...q, ...next }));
  };
  const setCity = (at: number, slug: string) => {
    const cities = [...q.cities];
    if (slug === '') cities.splice(at, 1);
    else {
      // Picking a city that is already there swaps the two places.
      const other = cities.indexOf(slug);
      if (other >= 0 && at < cities.length) cities[other] = cities[at];
      if (other < 0 || at < cities.length) cities[at] = slug;
    }
    go({ cities });
  };

  return (
    <section aria-label="도시 비교" className="space-y-5">
      <div className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Array.from({ length: MAX_CITIES }, (_, i) => (
          <CitySelect key={i} label={i < 2 ? `도시 ${i + 1}` : '도시 3 (선택)'} value={q.cities[i] ?? ''} optional={i === 2} onPick={slug => setCity(i, slug)} />
        ))}
        <label className="block text-xs font-semibold text-slate-300">
          기간
          <select value={q.nights} onChange={e => go({ nights: Number(e.target.value) })} data-u="compare_set" data-v="nights:{value}" className={field}>
            {Array.from({ length: MAX_NIGHTS }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}박 {n + 1}일</option>)}
          </select>
        </label>
        <label className="block text-xs font-semibold text-slate-300">
          인원
          <select value={q.people} onChange={e => go({ people: Number(e.target.value) })} data-u="compare_set" data-v="adults:{value}" className={field}>
            {Array.from({ length: MAX_PEOPLE }, (_, i) => i + 1).map(n => <option key={n} value={n}>{n}명</option>)}
          </select>
        </label>
      </div>
      {q.dropped && <p className="text-sm text-amber-300">주소에 있던 도시 가운데 트립비에 없는 곳은 빼고 비교했어요.</p>}
      <div className="rounded-2xl border border-indigo-600/60 bg-indigo-950/40 p-4">
        <p aria-live="polite" className="text-base sm:text-lg font-semibold leading-relaxed text-white break-keep">{words}</p>
        <p className="mt-1 text-xs text-slate-300">{q.nights}박 {q.nights + 1}일 · 표준 여행 기준 추정치 · 왕복 항공권 포함</p>
      </div>
      <CompareTable rows={rows} nights={q.nights} people={q.people} month={month} />
      <ShareButton
        title={`${names} 여행 경비 비교`}
        text={`${names} ${q.nights}박 ${q.nights + 1}일 여행 경비 비교. ${words}`}
        url={`${SITE}${compareHref(q)}`}
      />
    </section>
  );
}
