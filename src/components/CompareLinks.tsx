import Link from 'next/link';
import { compareHref, pairName, pairSlug, pairsOf } from '@/lib/compare';
import type { City } from '@/lib/destinations';

/** Links from a city page to its comparisons and to the tool. */
export default function CompareLinks({ city }: { city: City }) {
  const pairs = pairsOf(city.slug);
  return (
    <div>
      <h2 className="text-base font-bold mb-2">{city.nameKR}, 다른 도시와 비교하면</h2>
      <div className="flex flex-wrap gap-2">
        {pairs.map(p => (
          <Link key={pairSlug(p)} href={`/compare/${pairSlug(p)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">{pairName(p)}</Link>
        ))}
        <Link href={compareHref({ cities: [city.slug] })} className="px-3 py-1.5 rounded-lg border border-indigo-600 text-indigo-200 hover:border-indigo-400">도시 골라서 비교하기 →</Link>
      </div>
    </div>
  );
}
