import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import TripDates from '@/components/TripDates';
import { YEAR_NIGHTS, bySaving, cityYears, saving } from '@/lib/best-months';
import { MONTH_GUIDES, getMonthGuide } from '@/lib/season';
import { getCity } from '@/lib/destinations';
import { koreaToday } from '@/lib/days';
import { eventsOfMonth } from '@/lib/events';
import { compareHref } from '@/lib/compare';
import { fareMonths } from '@/lib/month-facts';
import { COST_DATA_DATE, SITE, MONTH_KR, TITLE_YEAR, costSlug, estimatesFor, nightsLabel, countryFor } from '@/lib/seo';
import { koMonth, monthsText } from '@/lib/ko';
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
  const title = `${m}월 해외여행 추천 ${TITLE_YEAR} · ${names} | 날씨·경비·피할 곳 | 트립비`;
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
  const events = eventsOfMonth(m, koreaToday());
  const picks = g.picks.map(p => ({ ...p, city: getCity(p.city)! })).filter(p => p.city);
  const low = bySaving(cityYears().filter(y => y.cheapest.includes(m - 1)), m - 1);
  const high = bySaving(cityYears().filter(y => y.priciest.includes(m - 1)), m - 1).reverse();
  const others = COUNTRIES.filter(c => g.inSeason.includes(c.code) && !picks.some(p => p.city.countryCode === c.code));

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${m}월 해외여행 추천`,
    itemListElement: picks.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.city.nameKR, url: `${SITE}/cost/${costSlug(p.city.slug, nights)}` })),
  };

  return (
    <SeoShell crumbs={[{ href: '/season', label: '언제 갈까' }, { href: `/season/${m}`, label: `${m}월 해외여행 추천` }]}>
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
            const fares = fareMonths(country, p.city);
            return (
              <div key={p.city.slug} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
                <p className="text-xs text-slate-400">{i + 1}. {country.flag} {country.nameKR}</p>
                <h2 className="text-xl font-bold mt-1">{p.emoji} {p.city.nameKR}</h2>
                <p className="text-sm text-slate-300 mt-1">{p.reason}</p>
                <p className="text-sm mt-3">{nightsLabel(nights)} 1인 <strong>{manwon(est.budget.total)}</strong> ~ {manwon(est.standard.total)} <span className="text-xs text-slate-400">({m}월 항공 시세 반영)</span></p>
                {fares.cheapest.includes(m - 1) && <p className="text-xs text-emerald-300 mt-1">지금 파는 항공권 중 {m}월이 가장 싼 편이에요</p>}
                {fares.priciest.includes(m - 1) && <p className="text-xs text-amber-300 mt-1">지금 파는 항공권 중 {m}월이 가장 비싼 편이에요</p>}
                <Link href={`/cost/${costSlug(p.city.slug, nights)}`} className="inline-block mt-2 text-xs text-indigo-300 hover:text-indigo-200">경비 상세·실시간 최저가 →</Link>
              </div>
            );
          })}
        </section>
        <p className="text-sm">
          <Link href={compareHref({ cities: picks.slice(0, 3).map(p => p.city.slug), nights })} className="inline-block px-4 py-2.5 rounded-xl border border-indigo-600 text-indigo-200 hover:border-indigo-400">{picks.slice(0, 3).map(p => p.city.nameKR).join('·')} 경비 나란히 비교하기 →</Link>
        </p>

        <section className="rounded-2xl border border-rose-900/50 bg-rose-950/20 p-5">
          <h2 className="text-lg font-bold mb-2">{m}월에 피하면 좋은 것</h2>
          <ul className="space-y-1.5 text-sm text-slate-300">
            {g.avoid.map(a => <li key={a.label}>• <strong>{a.label}</strong>: {a.reason}</li>)}
          </ul>
          <p className="text-sm text-amber-200 mt-3">{g.alert.emoji} {g.alert.title}: {g.alert.body}</p>
        </section>

        {low.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-1">{m}월이 1년 중 가장 싼 도시</h2>
            <p className="text-sm text-slate-400 mb-3">항공권과 숙소를 달마다 조회해 견준 결과예요. 1인 {nightsLabel(YEAR_NIGHTS)} 알뜰 여행, 왕복 항공권 포함이에요.</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-sm">
              {low.map(y => (
                <li key={y.city.slug} className="flex items-baseline justify-between gap-2 rounded-xl border border-slate-800 bg-slate-800/40 px-4 py-2.5">
                  <Link href={`/cost/${y.city.slug}#when`} className="py-0.5 text-indigo-300 underline hover:text-indigo-200">{y.city.nameKR}</Link>
                  <span className="text-right tabular-nums text-slate-200">
                    {manwon(y.totals[m - 1])} <span className="text-xs text-emerald-300">{saving(y, m - 1) > 0 && `평소보다 ${saving(y, m - 1)}%↓`}</span>
                    <span className="block text-xs text-slate-400">{y.good.includes(m - 1) ? '날씨 좋은 달' : y.good.length ? `날씨는 ${monthsText(y.good)}이 좋아요` : ''}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {high.length > 0 && (
          <p className="text-sm text-slate-300 leading-relaxed">
            <strong className="text-rose-300">{m}월이 가장 비싼 도시</strong>: {high.map((y, i) => <span key={y.city.slug}>{i > 0 && ', '}<Link href={`/cost/${y.city.slug}#when`} className="underline hover:text-white">{y.city.nameKR}</Link>(평소보다 {-saving(y, m - 1)}%↑)</span>)}.
            {' '}다른 달과 견주려면 <Link href="/season" className="text-indigo-300 underline">도시별 12달 경비</Link>를 보세요.
          </p>
        )}

        {events.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">{m}월 해외 축제와 현지 연휴</h2>
            <TripDates events={events} places />
          </section>
        )}

        {others.length > 0 && (
          <section>
            <h2 className="text-lg font-bold mb-3">{m}월 날씨가 좋은 다른 나라</h2>
            <div className="flex flex-wrap gap-2 text-sm">
              {others.map(c => (
                <Link key={c.code} href={`/country/${c.code.toLowerCase()}`} className="px-3 py-2 rounded-lg border border-slate-700 hover:border-slate-500">{c.flag} {c.nameKR} 여행 경비</Link>
              ))}
            </div>
          </section>
        )}

        <p className="text-xs text-slate-400 leading-relaxed break-keep">날씨는 예보가 아니라 1991~2020년 평년값이에요(세계기상기구, 일본 기상청, 대만 중앙기상서). 경비는 1인 {nightsLabel(nights)}, 왕복 항공권 포함 추정치({koMonth(COST_DATA_DATE)} 기준)예요. 설·추석 연휴에는 항공권이 더 비싸요.</p>

        <nav aria-label="다른 달" className="flex flex-wrap gap-2 text-sm">
          {MONTH_KR.map((label, i) => (
            <Link key={label} href={`/season/${i + 1}`} aria-current={i + 1 === m ? 'page' : undefined} className={`px-3 py-2 rounded-lg border ${i + 1 === m ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>{label}</Link>
          ))}
        </nav>
      </article>
    </SeoShell>
  );
}
