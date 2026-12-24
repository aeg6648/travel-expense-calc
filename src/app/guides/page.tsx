import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { GUIDES } from '@/lib/guides';
import { koDate } from '@/lib/ko';
import { SITE, TITLE_YEAR } from '@/lib/seo';
import SeoShell from '@/components/SeoShell';

const title = `해외여행 경비 가이드 ${TITLE_YEAR} · 첫 해외여행·일본·동남아·연휴 달력 | 트립비`;
const description = '첫 해외여행 예산, 일본 여행 경비와 환율, 동남아 경비 순위, 2027년 연휴와 성수기 달력까지. 트립비 경비 계산과 조회한 가격으로 정리한 해외여행 경비 가이드예요.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE}/guides` },
  openGraph: { images: OG_IMAGES, title, description, type: 'website', url: `${SITE}/guides`, locale: 'ko_KR', siteName: 'TRIP-B' },
};

export default function GuidesIndexPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: '해외여행 경비 가이드',
    inLanguage: 'ko-KR',
    url: `${SITE}/guides`,
    hasPart: GUIDES.map(g => ({ '@type': 'Article', headline: g.title, url: `${SITE}/guides/${g.slug}`, datePublished: g.publishedAt, dateModified: g.updatedAt, inLanguage: 'ko-KR' })),
  };
  return (
    <SeoShell crumbs={[{ href: '/guides', label: '여행 가이드' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="mb-8">
        <h1 className="text-3xl sm:text-4xl font-black">해외여행 경비 가이드</h1>
        <p className="mt-2 text-slate-300 text-sm break-keep">여행 전에 가장 많이 헷갈리는 돈 이야기를 숫자로 정리했어요.</p>
      </header>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {GUIDES.map(g => (
          <Link key={g.slug} href={`/guides/${g.slug}`} className="group bg-slate-800/50 rounded-2xl p-6 border border-slate-700/60 hover:border-indigo-500/50 transition-all">
            <div className="text-4xl mb-3" aria-hidden>{g.hero.emoji}</div>
            <h2 className="text-lg font-bold mb-2 group-hover:text-indigo-300 transition-colors break-keep">{g.title}</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-4 break-keep">{g.description}</p>
            <p className="text-xs text-slate-400">읽는 데 {g.readingMinutes}분 · {koDate(g.updatedAt)} 업데이트</p>
          </Link>
        ))}
      </div>
    </SeoShell>
  );
}
