import type { Metadata } from 'next';
import Link from 'next/link';
import KoreaShell from '@/components/KoreaShell';
import { KCITIES, KOREA_DAYS, ORIGINS, estimateKorea, fmtAbout, koreaSlug } from '@/lib/korea';
import { koreaRates } from '@/lib/korea-rates';
import { OG_IMAGES } from '@/lib/og';
import { SITE, TITLE_YEAR } from '@/lib/seo';

export const revalidate = 86400;

const title = `Korea Trip Cost by Country ${TITLE_YEAR}: Seoul, Busan and Jeju in 4, 5 or 7 days | TRIP-B`;
const description = `What a trip to Seoul, Busan or Jeju costs from ${ORIGINS.length} countries, including the US, the UK, Japan, Taiwan, Singapore, Australia and the Philippines. Flight, hotel, food and transport in your own currency.`;
const url = `${SITE}/en/korea-trip-cost`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { images: OG_IMAGES, title, description, url, type: 'website', siteName: 'TRIP-B', locale: 'en_US' },
};

export default async function Hub() {
  const { rates } = await koreaRates();
  const seoul = KCITIES[0];
  return (
    <KoreaShell lang="en">
      <header className="mb-8 max-w-3xl">
        <h1 className="text-3xl sm:text-4xl font-black leading-tight">Korea trip cost by country</h1>
        <p className="mt-2 text-slate-300 leading-relaxed">Pick your country, city and length of trip. Amounts are per person in your own currency and include the round-trip flight. To set your own dates, use the <Link href="/en/korea" className="text-indigo-300 underline hover:text-indigo-200">calculator</Link>.</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ORIGINS.map(o => {
          const total = (style: 'budget' | 'standard') => fmtAbout(estimateKorea({ origin: o, city: seoul, nights: 4, travelers: 1, style }).total, o.currency, rates);
          return (
            <section key={o.slug} className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4">
              <h2 className="font-bold">From {o.from ?? o.name.en}</h2>
              <p className="mt-1 text-sm text-slate-300">5 days in Seoul: about {total('budget')} to {total('standard')}</p>
              <ul className="mt-3 space-y-1 text-sm">
                {KCITIES.map(c => (
                  <li key={c.slug} className="flex items-center gap-1">
                    <span className="w-14 text-slate-300">{c.name.en}</span>
                    {KOREA_DAYS.map(d => (
                      <Link key={d} href={`/en/korea-trip-cost/${koreaSlug(c.slug, d, o.slug)}`} aria-label={`${c.name.en}, ${d} days from ${o.from ?? o.name.en}`} className="px-3 py-2 rounded-lg text-indigo-300 underline hover:text-indigo-200">{d} days</Link>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </KoreaShell>
  );
}
