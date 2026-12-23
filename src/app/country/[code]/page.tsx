import type { Metadata } from 'next';
import Link from 'next/link';
import { OG_IMAGES } from '@/lib/og';
import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import SeoShell from '@/components/SeoShell';
import ShareButton from '@/components/ShareButton';
import LiveDeals from '@/components/LiveDeals';
import { citiesOfCountry } from '@/lib/destinations';
import { simulatorHref } from '@/lib/plan';
import { manwon } from '@/lib/estimate';

const MONTHS_KR = ['1월','2월','3월','4월','5월','6월','7월','8월','9월','10월','11월','12월'];

// SEO 문구·FAQ는 모두 travel-data.ts 의 모델 값에서 계산한다(외부 수치 없음).
function countrySummary(country: NonNullable<ReturnType<typeof getCountryByCode>>) {
  const n = country.defaultDuration;
  const label = `${n}박${n + 1}일`;
  const b = country.costs.budget.avg;
  const s = country.costs.standard.avg;
  const l = country.costs.luxury.avg;
  // Round-trip flight in the model: the budget and standard breakdowns already
  // hold a round trip. (This page used to double basePriceKRW, which is itself
  // a round-trip figure, and so showed twice the fare.)
  const rt = country.costs.budget.breakdown.flight;
  const rtStd = country.costs.standard.breakdown.flight;
  const mm = country.flight.monthlyMultipliers ?? [];
  let lo = 0, hi = 0;
  mm.forEach((v, i) => { if (v < mm[lo]) lo = i; if (v > mm[hi]) hi = i; });
  const flightShare = Math.round((country.costs.standard.breakdown.flight / s) * 100);
  return { n, label, b, s, l, rt, rtStd, cheapMonth: mm.length ? MONTHS_KR[lo] : null, peakMonth: mm.length ? MONTHS_KR[hi] : null, flightShare };
}

/** Total for `n` nights: the flight is paid once, everything else scales with the nights. */
function totalForNights(costs: { avg: number; breakdown: { flight: number } }, n: number, baseNights: number): number {
  return Math.round(costs.breakdown.flight + (costs.avg - costs.breakdown.flight) * (n / baseNights));
}

const PERIOD_NIGHTS = [2, 3, 4, 5, 6, 7, 10];

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code: rawCode } = await params;
  const country = getCountryByCode(rawCode?.toUpperCase() ?? '');
  if (!country) return { title: '국가를 찾을 수 없습니다 | 트립비' };
  const url = `https://www.tripbudget.my/country/${rawCode.toLowerCase()}`;
  const sm = countrySummary(country);
  return {
    title: `${country.nameKR} 여행 경비·비용 ${sm.label} 1인 ${manwon(sm.b)}~ (2027) | 트립비`,
    description: `${country.nameKR} 여행 비용 얼마? ${sm.label} 1인 알뜰 ${manwon(sm.b)} · 표준 ${manwon(sm.s)} · 프리미엄 ${manwon(sm.l)}(왕복 항공 포함). 왕복 항공권 ${manwon(sm.rt)}~, 2박3일~10박 기간별 표, 숙박·식비·교통비 항목별 표, 도시별 경비, 오늘 기준 실시간 최저가.`,
    keywords: [
      `${country.nameKR} 여행 경비`,
      `${country.nameKR} 여행 비용 2026`,
      `${country.nameKR} 여행 예산`,
      `${country.nameKR} 항공료`,
      `${country.nameKR} 숙박비`,
      `${country.nameKR} ${country.defaultDuration}박 경비`,
      ...country.tags,
    ],
    alternates: {
      canonical: url,
      languages: { ko: url, 'x-default': url },
    },
    openGraph: {
      images: OG_IMAGES,
      title: `${country.nameKR} 여행 경비 가이드 | 트립비`,
      description: `${country.nameKR} ${country.defaultDuration}박 기준 알뜰 ₩${country.costs.budget.avg.toLocaleString()} ~ 프리미엄 ₩${country.costs.luxury.avg.toLocaleString()}`,
      type: 'article',
      url,
      locale: 'ko_KR',
      siteName: 'TRIP-B',
    },
  };
}

export async function generateStaticParams() {
  const countries = ['AU', 'JP', 'TH', 'SG', 'US', 'GB', 'FR', 'DE', 'ES', 'IT', 'TR', 'VN', 'TW', 'HK', 'PH', 'ID'];
  return countries.map((code) => ({ code: code.toLowerCase() }));
}

export default async function CountryPage({ params }: PageProps) {
  const { code: rawCode } = await params;
  const code = rawCode?.toUpperCase();
  const country = code ? getCountryByCode(code) : null;

  if (!country) {
    return (
      <div className="min-h-screen bg-[#0f1117] text-slate-100 py-12 px-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold mb-4">국가를 찾을 수 없습니다</h1>
          <p className="text-slate-400">요청하신 국가의 정보가 없습니다.</p>
        </div>
      </div>
    );
  }

  const nights = country.defaultDuration;
  const bCosts = country.costs.budget;
  const sCosts = country.costs.standard;
  const lCosts = country.costs.luxury;
  const bdk = bCosts.breakdown;
  const sdk = sCosts.breakdown;
  const cities = country.cities?.join(', ') || '';
  const sm = countrySummary(country);
  const faq = [
    {
      q: `${country.nameKR} 여행 경비는 얼마나 드나요?`,
      a: `${sm.label} 1인 기준 알뜰 약 ${manwon(sm.b)}, 표준 약 ${manwon(sm.s)}, 프리미엄 약 ${manwon(sm.l)}입니다(왕복 항공권 포함, 트립비 추정치). 표준 기준 항공권이 전체의 약 ${sm.flightShare}%를 차지해요.`,
    },
    {
      q: `${country.nameKR} 항공권 비용은 얼마인가요?`,
      a: `한국 출발 왕복 기준으로 알뜰(저비용항공) 약 ${manwon(sm.rt)}, 표준(대형항공) 약 ${manwon(sm.rtStd)}으로 잡았습니다(트립비 추정치).${sm.cheapMonth ? ` 트립비 월별 운임 모델 기준으로 ${sm.cheapMonth}이 가장 싸고 ${sm.peakMonth}이 가장 비싸요.` : ''} 오늘 기준 실시간 최저가는 이 페이지의 실시간 최저가에서 확인할 수 있어요.`,
    },
    {
      q: `${country.nameKR} 여행 비용, 기간을 늘리면 얼마나 더 드나요?`,
      a: `표준 기준 3박 약 ${manwon(totalForNights(sCosts, 3, nights))}, 5박 약 ${manwon(totalForNights(sCosts, 5, nights))}, 7박 약 ${manwon(totalForNights(sCosts, 7, nights))}입니다(1인, 항공 포함). 항공권은 한 번만 내고 숙박·식비만 늘어나서, 하루 더 머물 때마다 약 ${manwon(Math.round((sCosts.avg - sCosts.breakdown.flight) / nights))}씩 더 들어요.`,
    },
  ];



  const countryUrl = `https://www.tripbudget.my/country/${code!.toLowerCase()}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '트립비', item: 'https://www.tripbudget.my' },
          { '@type': 'ListItem', position: 2, name: `${country.nameKR} 여행 경비`, item: countryUrl },
        ],
      },
      {
        '@type': 'TravelAction',
        name: `${country.nameKR} 여행 경비 계산`,
        inLanguage: 'ko-KR',
        fromLocation: { '@type': 'Country', name: '대한민국' },
        toLocation: { '@type': 'Country', name: country.nameKR },
        url: countryUrl,
      },
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
      {
        '@type': 'Article',
        headline: `${country.nameKR} 여행 경비·비용 총정리 2026`,
        inLanguage: 'ko-KR',
        url: countryUrl,
        about: { '@type': 'Country', name: country.nameKR },
        publisher: {
          '@type': 'Organization',
          name: 'TRIP-B',
          url: 'https://www.tripbudget.my',
        },
      },
    ],
  };

  return (
    <SeoShell crumbs={[{ href: `/country/${code!.toLowerCase()}`, label: `${country.nameKR} 여행 경비` }]}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="rounded-2xl bg-gradient-to-b from-slate-800/60 to-transparent pt-6 pb-6 px-4">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-5xl">{country.flag}</span>
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold">{country.nameKR} 여행 경비·비용 총정리</h1>
              <p className="text-slate-200 mt-1 font-medium">{sm.label} 1인 알뜰 {manwon(sm.b)} · 표준 {manwon(sm.s)} · 프리미엄 {manwon(sm.l)} <span className="text-slate-500 text-sm">(왕복 항공 포함)</span></p>
              <p className="text-slate-400 mt-1">{country.description}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 mt-4">
            {country.tags.map(tag => (
              <span key={tag} className="px-2.5 py-1 text-xs rounded-full bg-indigo-900/40 border border-indigo-700/40 text-indigo-300">#{tag}</span>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto py-8 space-y-10">

        {/* 스타일별 총 경비 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-sm text-slate-400 mb-1">🎒 알뜰 여행</h3>
            <p className="text-[11px] text-slate-500 mb-2">{nights}박 기준</p>
            <p className="text-2xl font-bold text-emerald-400">₩{bCosts.avg.toLocaleString()}</p>
            <p className="text-xs text-slate-500 mt-1">범위 ₩{bCosts.min.toLocaleString()} ~ ₩{bCosts.max.toLocaleString()}</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-6 border border-indigo-700/40">
            <h3 className="text-sm text-slate-400 mb-1">🏨 표준 여행</h3>
            <p className="text-[11px] text-slate-500 mb-2">{nights}박 기준</p>
            <p className="text-2xl font-bold text-indigo-400">₩{sCosts.avg.toLocaleString()}</p>
            <p className="text-xs text-slate-500 mt-1">범위 ₩{sCosts.min.toLocaleString()} ~ ₩{sCosts.max.toLocaleString()}</p>
          </div>
          <div className="bg-slate-800 rounded-xl p-6 border border-slate-700">
            <h3 className="text-sm text-slate-400 mb-1">💎 프리미엄</h3>
            <p className="text-[11px] text-slate-500 mb-2">{nights}박 기준</p>
            <p className="text-2xl font-bold text-amber-400">₩{lCosts.avg.toLocaleString()}</p>
            <p className="text-xs text-slate-500 mt-1">범위 ₩{lCosts.min.toLocaleString()} ~ ₩{lCosts.max.toLocaleString()}</p>
          </div>
        </div>

        {/* 비용 구성 상세 */}
        <section>
          <h2 className="text-xl font-bold mb-4">비용 구성 상세</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { label: '🎒 알뜰 여행', color: 'text-emerald-400', bk: bdk, total: bCosts.avg },
              { label: '🏨 표준 여행', color: 'text-indigo-400', bk: sdk, total: sCosts.avg },
            ].map(({ label, color, bk, total }) => (
              <div key={label} className="bg-slate-800/50 rounded-xl p-5 border border-slate-700/60">
                <h3 className={`font-semibold ${color} mb-3`}>{label} ({nights}박)</h3>
                <ul className="space-y-2 text-sm">
                  {[
                    { icon: '✈️', name: '항공', val: bk.flight },
                    { icon: '🏨', name: '숙박', val: bk.accommodation },
                    { icon: '🍽️', name: '식비', val: bk.food },
                    { icon: '🚌', name: '교통', val: bk.localTransport },
                    { icon: '🎯', name: '액티비티', val: bk.activities },
                    { icon: '🛍️', name: '쇼핑', val: bk.shopping },
                  ].map(({ icon, name, val }) => (
                    <li key={name} className="flex items-center justify-between">
                      <span className="text-slate-400">{icon} {name}</span>
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-slate-700 rounded-full h-1">
                          <div className="h-full bg-indigo-500/60 rounded-full" style={{ width: `${Math.round((val / total) * 100)}%` }} />
                        </div>
                        <span className="text-slate-200 w-28 text-right">₩{val.toLocaleString()}</span>
                      </div>
                    </li>
                  ))}
                  <li className="flex justify-between border-t border-slate-700 pt-2 font-semibold">
                    <span className="text-slate-300">합계</span>
                    <span className={color}>₩{total.toLocaleString()}</span>
                  </li>
                </ul>
              </div>
            ))}
          </div>
        </section>

        {/* 항공편 */}
        <section>
          <h2 className="text-xl font-bold mb-4">항공편 정보</h2>
          <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700/60 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-700/50 rounded-lg p-3 text-center">
                <p className="text-sm font-medium text-slate-200">알뜰 · 저비용항공</p>
                <p className="text-base text-emerald-300 mt-1 font-semibold">₩{sm.rt.toLocaleString()}</p>
                <p className="text-[10px] text-slate-500">1인 왕복 추정</p>
              </div>
              <div className="bg-slate-700/50 rounded-lg p-3 text-center">
                <p className="text-sm font-medium text-slate-200">표준 · 대형항공</p>
                <p className="text-base text-indigo-300 mt-1 font-semibold">₩{sm.rtStd.toLocaleString()}</p>
                <p className="text-[10px] text-slate-500">1인 왕복 추정</p>
              </div>
            </div>
            <p className="text-slate-400 text-sm leading-relaxed">
              한국 ↔ {country.nameKR} 왕복 항공권의 트립비 추정치예요.
              {sm.cheapMonth && <> 월별 운임 모델로는 {sm.cheapMonth}이 가장 싸고 {sm.peakMonth}이 가장 비싸요.</>}
              {' '}실제 가격은 출발일에 따라 크게 달라지니 아래 실시간 최저가에서 오늘 가격을 확인하세요.
            </p>
          </div>
        </section>

        {/* 기간별 예산 */}
        <section>
          <h2 className="text-xl font-bold mb-4">{country.nameKR} 기간별 여행 경비 (1인, 왕복 항공 포함)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-700">
                  <th className="pb-2 pr-4">기간</th>
                  <th className="pb-2 pr-4 text-emerald-400">알뜰</th>
                  <th className="pb-2 pr-4 text-indigo-400">표준</th>
                  <th className="pb-2 text-amber-400">프리미엄</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {PERIOD_NIGHTS.map(n => (
                  <tr key={n} className="text-slate-300">
                    <td className="py-2.5 pr-4 font-medium">{n}박 {n + 1}일</td>
                    <td className="py-2.5 pr-4 text-emerald-300">₩{totalForNights(bCosts, n, nights).toLocaleString()}</td>
                    <td className="py-2.5 pr-4 text-indigo-300">₩{totalForNights(sCosts, n, nights).toLocaleString()}</td>
                    <td className="py-2.5 text-amber-300">₩{totalForNights(lCosts, n, nights).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500 mt-2">* 트립비 추정치. 항공권은 기간과 상관없이 한 번, 숙박·식비·교통 등은 일수에 비례해 계산했어요. 성수기·환율에 따라 달라져요.</p>
        </section>

        {/* 여행 정보 */}
        <section>
          <h2 className="text-xl font-bold mb-4">{country.nameKR} 기본 여행 정보</h2>
          <div className="bg-slate-800/50 rounded-xl p-6 space-y-4 border border-slate-700/60">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">통화</p>
                <p className="text-slate-200 font-medium">{country.currency} ({country.currencySymbol})</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">추천 여행 기간</p>
                <p className="text-slate-200 font-medium">{nights}박 {nights+1}일</p>
              </div>
              {cities && (
                <div>
                  <p className="text-xs text-slate-500 mb-1">주요 도시</p>
                  <p className="text-slate-200 font-medium text-sm">{cities}</p>
                </div>
              )}
            </div>
            <div className="border-t border-slate-700/60 pt-4 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="font-medium text-slate-300 mb-2">포함 비용</p>
                <ul className="text-slate-400 space-y-1 list-disc list-inside">
                  <li>왕복 국제 항공료</li>
                  <li>숙박료 (호텔, 게스트하우스, 에어비앤비)</li>
                  <li>식사비 (현지 음식점, 카페)</li>
                  <li>지역 교통비 (대중교통, 택시)</li>
                  <li>입장료 및 관광 비용</li>
                </ul>
              </div>
              <div>
                <p className="font-medium text-slate-300 mb-2">미포함 비용</p>
                <ul className="text-slate-400 space-y-1 list-disc list-inside">
                  <li>여행자 보험</li>
                  <li>비자 신청료</li>
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 실시간 최저가 + 도시별 경비 */}
        {citiesOfCountry(country.code).length > 0 && (
          <section className="space-y-4">
            <h2 className="text-xl font-bold">오늘 기준 {citiesOfCountry(country.code)[0].nameKR} 항공권·숙소 실시간 최저가</h2>
            <LiveDeals city={citiesOfCountry(country.code)[0].slug} nights={Math.min(6, nights)} adults={1} budget={sCosts.avg} placement={`country-${code!.toLowerCase()}`} />
            <div className="flex flex-wrap gap-2 text-sm">
              {citiesOfCountry(country.code).map(c => (
                <a key={c.slug} href={`/cost/${c.slug}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-indigo-500">
                  {c.nameKR} 여행 경비
                </a>
              ))}
              <a href={simulatorHref(citiesOfCountry(country.code)[0].slug, nights, 1)} className="px-3 py-1.5 rounded-lg border border-indigo-600 text-indigo-200">🎚️ 예산 시뮬레이터</a>
            </div>
          </section>
        )}
        {/* FAQ */}
        <section>
          <h2 className="text-xl font-bold mb-4">{country.nameKR} 여행 경비 자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/60" open>
                <summary data-v={i + 1} className="font-semibold text-slate-200 cursor-pointer">{f.q}</summary>
                <p className="text-sm text-slate-400 mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 다른 나라 */}
        <section>
          <h2 className="text-xl font-bold mb-4">다른 나라 여행 경비</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {COUNTRIES.filter(c => c.code !== country.code).map(c => (
              <Link key={c.code} href={`/country/${c.code.toLowerCase()}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-indigo-500">
                {c.flag} {c.nameKR} 여행 경비
              </Link>
            ))}
          </div>
        </section>

        {/* CTA + 공유 */}
        <div className="text-center pt-4 pb-8 space-y-4">
          <p className="text-slate-400 text-sm">더 정확한 경비를 계산해보세요</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href="/"
              className="inline-block px-8 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white font-medium transition-colors shadow-lg shadow-indigo-900/40"
            >
              트립비에서 상세 계산하기 →
            </a>
            <ShareButton
              title={`${country.nameKR} 여행 경비 가이드`}
              text={`${country.nameKR} ${nights}박 기준 경비 ${bCosts.avg.toLocaleString()}원~${lCosts.avg.toLocaleString()}원. 트립비에서 계산해봤어요`}
              url={countryUrl}
              className="!bg-slate-800 !hover:bg-slate-700 border border-slate-600"
            />
          </div>
        </div>
      </div>
    </SeoShell>
  );
}
