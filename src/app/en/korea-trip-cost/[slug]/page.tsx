import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import KoreaShell from '@/components/KoreaShell';
import KoreaCalculator from '@/components/KoreaCalculator';
import {
  KCITIES, ORIGINS, KOREA_DAYS, KOREA_SOURCES, allKoreaSlugs, parseKoreaSlug, estimateKorea, fmtMoney, koreaSlug,
  type KStyle,
} from '@/lib/korea';

export const revalidate = 86400;
export const dynamicParams = false;

const SITE = 'https://www.tripbudget.my';
type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allKoreaSlugs().map(slug => ({ slug }));
}

async function fx(): Promise<Record<string, number>> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 86400 } });
    const j = await r.json();
    return j.rates ?? { KRW: 1336, USD: 1 };
  } catch {
    return { KRW: 1336, USD: 1 };
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = parseKoreaSlug(slug);
  if (!p) return {};
  const rates = await fx();
  const nights = p.days - 1;
  const e = estimateKorea({ origin: p.origin, city: p.city, nights, travelers: 1, style: 'budget' });
  const s = estimateKorea({ origin: p.origin, city: p.city, nights, travelers: 1, style: 'standard' });
  const m = (k: number) => fmtMoney(k, p.origin.currency, rates.KRW ?? 1336, rates);
  const title = `${p.city.name.en} ${p.days}-Day Trip Cost from ${p.origin.name.en} (2027): ${m(e.total)}–${m(s.total)}`;
  const description = `A ${p.days}-day ${p.city.name.en} trip from ${p.origin.name.en} costs about ${m(e.total)} (budget) to ${m(s.total)} (comfort) per person with flights, hotel, food and transport. Live fares.`;
  const url = `${SITE}/en/korea-trip-cost/${slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { images: OG_IMAGES, title, description, url, type: 'article', siteName: 'TRIP-B', locale: 'en_US' } };
}

export default async function Page({ params }: Props) {
  const { slug } = await params;
  const p = parseKoreaSlug(slug);
  if (!p) notFound();
  const { city, origin, days } = p;
  const nights = days - 1;
  const rates = await fx();
  const krwPerUsd = rates.KRW ?? 1336;
  const m = (k: number) => fmtMoney(k, origin.currency, krwPerUsd, rates);
  const styles: KStyle[] = ['budget', 'standard', 'luxury'];
  const est = Object.fromEntries(styles.map(s => [s, estimateKorea({ origin, city, nights, travelers: 1, style: s })])) as Record<KStyle, ReturnType<typeof estimateKorea>>;
  const couple = estimateKorea({ origin, city, nights, travelers: 2, style: 'standard' });
  const label: Record<KStyle, string> = { budget: 'Budget', standard: 'Comfort', luxury: 'Luxury' };
  const rows: { k: keyof (typeof est)['budget']; l: string }[] = [
    { k: 'flight', l: `Round-trip flight (${origin.airport} → ${city.airport})` },
    { k: 'hotel', l: `Hotel, ${nights} nights` },
    { k: 'food', l: `Food, ${days} days` },
    { k: 'transport', l: 'Local transport + airport transfer' },
    { k: 'activities', l: 'Sights & activities' },
    { k: 'shopping', l: 'Shopping' },
    { k: 'extras', l: origin.entry === 'keta' ? 'eSIM + K-ETA' : 'eSIM' },
  ];
  const entry = origin.entry === 'keta-exempt'
    ? `${origin.name.en} passport holders are temporarily exempt from K-ETA until 31 December 2027 (Ministry of Justice notice, 23 Nov 2026).`
    : origin.entry === 'keta'
      ? `${origin.name.en} passport holders need a K-ETA (₩10,000) before departure. Apply only on the official site k-eta.go.kr.`
      : `Entry rules for ${origin.name.en} passport holders depend on your purpose of visit; check the Korean embassy or k-eta.go.kr before booking.`;
  const faq = [
    { q: `How much does a ${days}-day trip to ${city.name.en} cost from ${origin.name.en}?`, a: `Per person, about ${m(est.budget.total)} on a budget, ${m(est.standard.total)} in comfort and ${m(est.luxury.total)} for a luxury trip, including the round-trip flight. A couple sharing a room in comfort style spends about ${m(couple.total)} in total.` },
    { q: `How much should I budget per day in ${city.name.en}?`, a: `Excluding flights and hotel, plan about ${m(city.food.budget + city.transport.budget + city.activities.budget)} per day on a budget and ${m(city.food.standard + city.transport.standard + city.activities.standard)} in comfort for food, transport and sightseeing.` },
    { q: 'Do I need a K-ETA?', a: entry },
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  return (
    <KoreaShell lang="en">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-2">
          <p className="text-[11px] font-semibold tracking-widest text-indigo-300">KOREA TRIP COST · {origin.name.en.toUpperCase()} → {city.name.en.toUpperCase()}</p>
          <h1 className="text-3xl sm:text-4xl font-black">{city.name.en} {days}-day trip cost from {origin.name.en} (2027)</h1>
          <p className="text-slate-300">
            A {days}-day ({nights}-night) trip to {city.name.en} from {origin.name.en} costs about <strong className="text-emerald-300">{m(est.budget.total)}</strong> per person on a budget,
            <strong className="text-indigo-300"> {m(est.standard.total)}</strong> in comfort and <strong className="text-amber-300">{m(est.luxury.total)}</strong> for luxury, flights included.
            Prices in {origin.currency} at today’s exchange rate (₩{Math.round(krwPerUsd).toLocaleString('en-US')} = US$1).
          </p>
        </header>

        <section className="overflow-x-auto rounded-2xl border border-slate-800">
          <table className="w-full text-sm">
            <thead className="bg-slate-800/60 text-xs text-slate-400">
              <tr><th className="text-left p-3">Per person</th>{styles.map(s => <th key={s} className="text-right p-3">{label[s]}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {rows.map(r => (
                <tr key={r.k}><td className="p-3 text-slate-300">{r.l}</td>{styles.map(s => <td key={s} className="p-3 text-right tabular-nums">{m(est[s][r.k] as number)}</td>)}</tr>
              ))}
              <tr className="font-bold bg-slate-800/40"><td className="p-3">Total</td>{styles.map(s => <td key={s} className="p-3 text-right tabular-nums">{m(est[s].total)}</td>)}</tr>
            </tbody>
          </table>
          <p className="text-[11px] text-slate-500 p-3">Hotel is one room for a solo traveler (two people sharing pay about half each). Flight is an estimate until live fares load below.</p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">Live prices and your own budget</h2>
          <KoreaCalculator lang="en" initialOrigin={origin.code} initialCity={city.slug} initialNights={nights} />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">FAQ</h2>
          {faq.map((f, i) => (
            <details key={f.q} open className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
              <summary data-v={i + 1} className="font-semibold cursor-pointer">{f.q}</summary>
              <p className="text-sm text-slate-300 mt-2">{f.a}</p>
            </details>
          ))}
        </section>

        <section className="text-sm space-y-3">
          <div className="flex flex-wrap gap-2">
            {KOREA_DAYS.map(d => <Link key={d} href={`/en/korea-trip-cost/${koreaSlug(city.slug, d, origin.slug)}`} className={`px-3 py-1.5 rounded-lg border ${d === days ? 'border-indigo-500' : 'border-slate-700'}`}>{city.name.en} {d} days</Link>)}
            {KCITIES.filter(c => c.slug !== city.slug).map(c => <Link key={c.slug} href={`/en/korea-trip-cost/${koreaSlug(c.slug, days, origin.slug)}`} className="px-3 py-1.5 rounded-lg border border-slate-700">{c.name.en} {days} days</Link>)}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-400">
            {ORIGINS.filter(o => o.slug !== origin.slug).map(o => <Link key={o.slug} href={`/en/korea-trip-cost/${koreaSlug(city.slug, days, o.slug)}`} className="hover:text-slate-200">from {o.name.en}</Link>)}
          </div>
          <div className="text-[11px] text-slate-500">
            Sources: {KOREA_SOURCES.map((s, i) => <span key={s.url}>{i ? ' · ' : ''}<a href={s.url} target="_blank" rel="noopener" className="hover:text-slate-300">{s.label}</a></span>)}
          </div>
        </section>
      </article>
    </KoreaShell>
  );
}
