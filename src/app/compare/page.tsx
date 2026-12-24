import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import CompareTool from '@/components/CompareTool';
import SeoShell from '@/components/SeoShell';
import { COMPARE_PAIRS, compareCities, pairName, pairSlug, verdict } from '@/lib/compare';
import { CITIES } from '@/lib/destinations';
import { koMonth } from '@/lib/ko';
import { OG_IMAGES } from '@/lib/og';
import { COST_DATA_DATE, SITE, TITLE_YEAR, nightsLabel } from '@/lib/seo';
import { koreaMonth } from '@/lib/season';

export const revalidate = 86400;

const title = `해외여행 도시 비교 ${TITLE_YEAR} · 2~3곳 총경비·항공권·숙소 한눈에 | 트립비`;
const description = `도시 2~3곳과 기간, 인원을 고르면 총경비, 왕복 항공권, 1박 숙소비, 하루 식비를 나란히 보여드려요. 도쿄와 오사카, 다낭과 나트랑처럼 많이 고민하는 ${COMPARE_PAIRS.length}쌍은 바로 볼 수 있어요.`;
const url = `${SITE}/compare`;

export const metadata: Metadata = {
  title,
  description,
  keywords: ['여행지 비교', '여행 경비 비교', '도쿄 오사카 비교', '다낭 나트랑 비교', '해외여행 어디가 싼가'],
  // One address for the tool, whatever ?c=, n= and p= say.
  alternates: { canonical: url },
  openGraph: { images: OG_IMAGES, title, description, url, type: 'website', locale: 'ko_KR', siteName: 'TRIP-B' },
};

export default function ComparePage() {
  const month = koreaMonth() - 1;
  const pairs = COMPARE_PAIRS.map(p => {
    const rows = compareCities({ cities: [p.a, p.b], nights: p.nights, people: 1 }, month);
    return { ...p, rows, words: verdict(rows, 1) };
  });
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '많이 비교하는 도시',
    itemListElement: pairs.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: pairName(p), url: `${SITE}/compare/${pairSlug(p)}` })),
  };

  return (
    <SeoShell crumbs={[{ href: '/compare', label: '도시 비교' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-10">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">왕복 항공권 포함 · {koMonth(COST_DATA_DATE)} 기준 추정치</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">어디가 더 저렴할까? 도시별 여행 경비 비교</h1>
          <p className="text-slate-300 leading-relaxed break-keep">{CITIES.length}개 도시 가운데 2~3곳을 골라 보세요. 기간과 인원을 바꾸면 금액이 바로 바뀌고, 주소를 복사하면 같은 표를 친구에게 보낼 수 있어요.</p>
        </header>

        {/* The tool reads the address, so it is drawn in the browser. */}
        <Suspense fallback={<div className="min-h-[70rem] sm:min-h-[56rem] rounded-2xl border border-slate-800 bg-slate-800/20" aria-hidden />}>
          <CompareTool />
        </Suspense>

        <section>
          <h2 className="text-xl font-bold mb-3">많이 비교하는 도시</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {pairs.map(p => (
              <li key={pairSlug(p)}>
                <Link href={`/compare/${pairSlug(p)}`} className="block h-full rounded-2xl border border-slate-700 bg-slate-800/40 p-4 hover:border-indigo-500">
                  <span className="block font-bold text-white">{pairName(p)}</span>
                  <span className="block mt-1 text-sm text-slate-300 leading-relaxed break-keep">{p.words}</span>
                  <span className="block mt-1 text-xs text-slate-400">{nightsLabel(p.nights)} · 1인 표준 기준</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="text-sm text-slate-300 leading-relaxed space-y-2 break-keep">
          <h2 className="text-xl font-bold text-white mb-3">어떻게 계산했나요</h2>
          <p>도시별 경비 페이지와 같은 계산이에요. 왕복 항공권은 노선마다, 숙소는 도시와 등급마다 조회한 요금이고, 식비·교통·입장료·쇼핑은 각 나라가 조사한 여행자 지출이에요. 항공권은 한 번, 나머지는 일수에 맞춰 더했어요.</p>
          <p>2명부터는 2인 1실로 계산해요. 연휴에 출발하면 항공권이 더 비싸니, 고른 도시의 경비 페이지에서 오늘 기준 실시간 최저가를 확인하세요.</p>
          <p><Link href="/cost" className="text-indigo-300 underline">도시별 여행 경비 전체 목록</Link></p>
        </section>
      </article>
    </SeoShell>
  );
}
