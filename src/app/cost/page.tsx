import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import { CITIES } from '@/lib/destinations';
import { COUNTRIES } from '@/lib/travel-data';
import { COST_DATA_DATE, NIGHT_VARIANTS, SITE, TITLE_YEAR, costSlug, estimatesFor, nightsLabel } from '@/lib/seo';
import { koMonth } from '@/lib/ko';
import { manwon } from '@/lib/estimate';
import { OG_IMAGES } from '@/lib/og';

export const revalidate = 86400;

const title = `도시별 해외여행 경비 총정리 ${TITLE_YEAR} · 3박4일·4박5일·2인 예산 | 트립비`;
const description = `일본·태국·베트남·유럽 등 ${CITIES.length}개 도시의 기간별(2박3일~6박7일)·2인 여행 경비를 항공·숙소·식비 항목별로 정리했어요. 오늘 기준 실시간 항공권·숙소 최저가도 함께 확인하세요.`;

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: `${SITE}/cost` },
  openGraph: { images: OG_IMAGES, title, description, url: `${SITE}/cost`, type: 'website', locale: 'ko_KR', siteName: 'TRIP-B' },
};

export default function CostHub() {
  const byCountry = COUNTRIES.map(c => ({ country: c, cities: CITIES.filter(x => x.countryCode === c.code) })).filter(g => g.cities.length);
  return (
    <SeoShell crumbs={[{ href: '/cost', label: '도시별 경비' }]}>
      <h1 className="text-3xl font-black mb-2">도시별 해외여행 경비</h1>
      <p className="text-slate-400 mb-8">{CITIES.length}개 도시의 기간별 경비예요. 금액은 1인 3박 4일 표준 여행, 왕복 항공권 포함 추정치({koMonth(COST_DATA_DATE)} 기준)예요. 두세 곳을 두고 고민 중이면 <Link href="/compare" className="text-indigo-300 underline">도시 비교</Link>에서 나란히 볼 수 있어요.</p>
      <div className="space-y-8">
        {byCountry.map(({ country, cities }) => (
          <section key={country.code}>
            <h2 className="text-lg font-bold mb-3">{country.flag} <Link href={`/country/${country.code.toLowerCase()}`} className="hover:text-indigo-300">{country.nameKR} 여행 경비</Link></h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {cities.map(city => {
                const est = estimatesFor(city, 3, 1);
                return (
                  <div key={city.slug} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4">
                    <div className="flex items-baseline justify-between">
                      <Link href={`/cost/${city.slug}`} className="font-semibold hover:text-indigo-300">{city.nameKR} 여행 경비</Link>
                      <span className="text-sm text-slate-300">{manwon(est.standard.total)}</span>
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-[11px]">
                      {NIGHT_VARIANTS.map(n => <Link key={n} href={`/cost/${costSlug(city.slug, n)}`} className="text-slate-400 hover:text-indigo-300">{nightsLabel(n)}</Link>)}
                      <Link href={`/cost/${costSlug(city.slug, undefined, true)}`} className="text-slate-400 hover:text-indigo-300">2인 예산</Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </SeoShell>
  );
}
