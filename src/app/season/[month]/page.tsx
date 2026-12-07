import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import { MONTH_GUIDES, getMonthGuide } from '@/lib/season';
import { getCity, CITIES } from '@/lib/destinations';
import { SITE, MONTH_KR, costSlug, estimatesFor, nightsLabel, countryFor } from '@/lib/seo';
import { manwon } from '@/lib/estimate';
import { COUNTRIES } from '@/lib/travel-data';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ month: string }> };

export function generateStaticParams() {
  return MONTH_GUIDES.map(g => ({ month: String(g.month) }));
}

function parse(m: string) {
  const n = Number(m);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { month } = await params;
  const m = parse(month);
  if (!m) return {};
  const g = getMonthGuide(m);
  const names = g.picks.map(p => getCity(p.city)?.nameKR).filter(Boolean).join('·');
  const title = `${m}월 해외여행 추천 2026 · ${names} | 날씨·경비·피할 곳 | 트립비`;
  const description = `${g.label}. ${g.sub} ${m}월에 가기 좋은 ${names}의 4박 5일 예상 경비와 이 달에 피해야 할 지역까지 정리했어요.`;
  const url = `${SITE}/season/${m}`;
  return { title, description, alternates: { canonical: url }, openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' } };
}

export default async function SeasonPage({ params }: Props) {
  const { month } = await params;
  const m = parse(month);
  if (!m) notFound();
  const g = getMonthGuide(m);
  const nights = 4;
  const picks = g.picks.map(p => ({ ...p, city: getCity(p.city)! })).filter(p => p.city);
  const others = COUNTRIES.filter(c => g.inSeason.includes(c.code) && !picks.some(p => p.city.countryCode === c.code));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${m}월 해외여행 추천`,
    itemListElement: picks.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.city.nameKR, url: `${SITE}/cost/${costSlug(p.city.slug, nights)}` })),
  };

  return (
    <SeoShell crumbs={[{ href: `/season/${m}`, label: `${m}월 해외여행 추천` }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{g.label}</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">{m}월 해외여행 추천: {g.headline}</h1>
          <p className="text-slate-300">{g.sub}</p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {picks.map((p, i) => {
            const est = estimatesFor(p.city, nights, 1, m - 1);
            const country = countryFor(p.city);
            return (
              <div key={p.city.slug} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
                <p className="text-xs text-slate-400">{i + 1}. {country.flag} {country.nameKR}</p>
                <h2 className="text-xl font-bold mt-1">{p.emoji} {p.city.nameKR}</h2>
                <p className="text-sm text-slate-300 mt-1">{p.reason}</p>
                <p className="text-sm mt-3">{nightsLabel(nights)} 1인 <strong>{manwon(est.budget.total)}</strong> ~ {manwon(est.standard.total)} <span className="text-[11px] text-slate-500">({m}월 항공 시세 반영)</span></p>
                <Link href={`/cost/${costSlug(p.city.slug, nights)}`} className="inline-block mt-2 text-xs text-indigo-300 hover:text-indigo-200">경비 상세·실시간 최저가 →</Link>
              </div>
            );
          })}
        </section>

        <section className="rounded-2xl border border-rose-900/50 bg-rose-950/20 p-5">
          <h2 className="text-lg font-bold mb-2">{m}월에 피하면 좋은 것</h2>
          <ul className="space-y-1.5 text-sm text-slate-300">
            {g.avoid.map(a => <li key={a.label}>• <strong>{a.label}</strong>: {a.reason}</li>)}
          </ul>
          <p className="text-sm text-amber-200 mt-3">{g.alert.emoji} {g.alert.title}: {g.alert.body}</p>
        </section>

        {others.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">{m}월에 같이 가기 좋은 나라</h2>
            <div className="flex flex-wrap gap-2 text-sm">
              {others.map(c => {
                const city = CITIES.find(x => x.countryCode === c.code);
                return city ? (
                  <Link key={c.code} href={`/cost/${costSlug(city.slug, nights)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500">{c.flag} {c.nameKR}</Link>
                ) : null;
              })}
            </div>
          </section>
        )}

        <nav className="flex flex-wrap gap-2 text-xs">
          {MONTH_KR.map((label, i) => (
            <Link key={label} href={`/season/${i + 1}`} className={`px-2.5 py-1 rounded-lg border ${i + 1 === m ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-400 hover:border-slate-500'}`}>{label}</Link>
          ))}
        </nav>
      </article>
    </SeoShell>
  );
}
