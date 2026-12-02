import type { Metadata } from 'next';
import Link from 'next/link';
import KoreaShell from '@/components/KoreaShell';
import { KCITIES, ORIGINS, KOREA_DAYS, koreaSlug } from '@/lib/korea';

export const metadata: Metadata = {
  title: 'Korea Trip Cost Guides 2026 – Seoul, Busan, Jeju by country and length | TRIP-B',
  description: 'Per-country Korea travel budgets: 4, 5 and 7-day trips to Seoul, Busan and Jeju from the US, Japan, Taiwan, Hong Kong, Singapore, Australia, Europe and more.',
  alternates: { canonical: 'https://www.tripbudget.my/en/korea-trip-cost' },
};

export default function Hub() {
  return (
    <KoreaShell lang="en">
      <h1 className="text-3xl font-black mb-6">Korea trip cost guides</h1>
      <div className="space-y-6">
        {ORIGINS.map(o => (
          <section key={o.slug}>
            <h2 className="font-bold mb-2">From {o.name.en}</h2>
            <div className="flex flex-wrap gap-2 text-xs">
              {KCITIES.flatMap(c => KOREA_DAYS.map(d => (
                <Link key={c.slug + d} href={`/en/korea-trip-cost/${koreaSlug(c.slug, d, o.slug)}`} className="px-2.5 py-1 rounded-lg border border-slate-700 hover:border-indigo-500">
                  {c.name.en} · {d} days
                </Link>
              )))}
            </div>
          </section>
        ))}
      </div>
    </KoreaShell>
  );
}
