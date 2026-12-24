import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import { CELEB_TRIPS, CELEB_CHECKED_AT } from '@/lib/celeb-trips';
import { getCity } from '@/lib/destinations';
import { goLink, mrtSearchUrl } from '@/lib/affiliate';
import { koDate } from '@/lib/ko';
import { OG_IMAGES } from '@/lib/og';
import { SITE, costSlug } from '@/lib/seo';

export const revalidate = 86400;

const title = '2026 연예인·예능 여행지 총정리 · 지구마불4·현무로드·사랑의 불시착 촬영지 | 트립비';
const description = '빠니보틀·이석훈 노르웨이, 곽튜브·박성웅 나미비아, 원지·최지수 빅토리아 폭포, 곽튜브 라다크, 전현무 구라시키, 지코 대만까지. 기사로 확인한 2026 연예인 여행지와 따라가는 경비.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE}/trending` },
  openGraph: { images: OG_IMAGES, title, description, url: `${SITE}/trending`, type: 'website', locale: 'ko_KR', siteName: 'TRIP-B' },
};

export default function TrendingPage() {
  const trips = [...CELEB_TRIPS].sort((a, b) => b.aired.localeCompare(a.aired));
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '2026 연예인·예능 여행지',
    itemListElement: trips.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: `${t.who}, ${t.place}`, url: `${SITE}/trending#${t.id}` })),
  };
  return (
    <SeoShell crumbs={[{ href: '/trending', label: '연예인 여행지' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="space-y-2 mb-8">
        <h1 className="text-3xl sm:text-4xl font-black">2026 연예인·예능이 다녀온 여행지</h1>
        <p className="text-sm text-slate-300 break-keep">방송·기사로 확인한 내용만 모았어요. 항목마다 기사 출처를 달았고, {koDate(CELEB_CHECKED_AT)}에 확인했어요.</p>
      </header>
      <div className="space-y-4">
        {trips.map(t => {
          const city = t.citySlug ? getCity(t.citySlug) : undefined;
          return (
            <article key={t.id} id={t.id} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5 scroll-mt-24">
              <p className="text-xs text-pink-300 font-semibold">{t.channel} · {t.show} · {koDate(t.aired)}</p>
              <h2 className="text-xl font-bold mt-1 break-keep">{t.who}, {t.place}</h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{t.note}</p>
              <ul className="flex flex-wrap gap-1.5 mt-3">
                {t.spots.map(s => <li key={s} className="text-xs px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700">📍 {s}</li>)}
              </ul>
              <div className="flex flex-wrap items-center gap-3 mt-4 text-xs">
                {city && <Link href={`/cost/${costSlug(city.slug, 4)}`} className="px-3 py-2 rounded-lg bg-indigo-600 text-white">{city.nameKR}{t.cityLabel && ' 기준'} 4박 5일 경비·실시간 최저가 →</Link>}
                <a href={goLink(mrtSearchUrl(t.searchKeyword), `trending-${t.id}`)} target="_blank" rel="sponsored noopener" className="px-3 py-2 rounded-lg border border-slate-600 text-slate-200">{t.searchKeyword} 투어·숙소 보기</a>
              </div>
              <p className="text-xs text-slate-400 mt-3 leading-relaxed">
                출처: {t.sources.map((s, i) => <span key={s.url}>{i ? ' · ' : ''}<a href={s.url} target="_blank" rel="noopener" className="hover:text-slate-300 underline">{s.label} ({koDate(s.date)})</a></span>)}
              </p>
            </article>
          );
        })}
      </div>
    </SeoShell>
  );
}
