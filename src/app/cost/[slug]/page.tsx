import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import LiveDeals from '@/components/LiveDeals';
import CompareLinks from '@/components/CompareLinks';
import CostSources from '@/components/CostSources';
import {
  SITE, NIGHT_VARIANTS, STYLES, STYLE_KR, MONTH_KR, BUDGET_AMOUNTS, COST_DATA_DATE, TITLE_YEAR,
  parseCostSlug, allCostSlugs, costSlug, estimatesFor, countryFor, nightsLabel, budgetPath,
} from '@/lib/seo';
import { citiesOfCountry } from '@/lib/destinations';
import { manwon, roughWon } from '@/lib/estimate';
import { cityAvoidNotes, fareMonths, fareSentence, goodMonths } from '@/lib/month-facts';
import { koDate, koMonth } from '@/lib/ko';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { getMonthGuide, koreaMonth } from '@/lib/season';
import { simulatorHref } from '@/lib/plan';
import { goLink, klookSearchUrl, mrtStaySearchUrl, mrtTourSearchUrl } from '@/lib/affiliate';
import { planForCity } from '@/lib/trip-plans';
import CityCostOverview, { cityOverviewMetadata } from '@/components/CityCostOverview';
import WhenToFly from '@/components/WhenToFly';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allCostSlugs().map(slug => ({ slug }));
}

function resolve(slug: string) {
  const parsed = parseCostSlug(slug);
  if (!parsed) return null;
  const { city } = parsed;
  const country = countryFor(city);
  const nights = parsed.kind === 'nights' ? parsed.nights : Math.min(5, Math.max(3, country.defaultDuration - 1));
  const adults = parsed.kind === 'couple' ? 2 : 1;
  return { parsed, city, country, nights, adults };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) return {};
  const { city, nights, adults, parsed } = r;
  if (parsed.kind === 'city') return cityOverviewMetadata(city);
  const est = estimatesFor(city, nights, adults);
  const url = `${SITE}/cost/${slug}`;
  const title = parsed.kind === 'couple'
    ? `${city.nameKR} 2인 여행 예산 ${TITLE_YEAR} · ${nightsLabel(nights)} 커플·친구 경비 총정리 | 트립비`
    : `${city.nameKR} 여행 경비·비용 ${nightsLabel(nights)} 1인 ${manwon(est.budget.total)}~ (${TITLE_YEAR}) | 트립비`;
  const description = parsed.kind === 'couple'
    ? `${city.nameKR} ${nightsLabel(nights)} 2인 기준 알뜰 ${manwon(est.budget.total)} · 표준 ${manwon(est.standard.total)} · 프리미엄 ${manwon(est.luxury.total)}. 1인당 금액, 항목별 비용, 오늘 기준 실시간 항공권·숙소 최저가까지.`
    : `${city.nameKR} 여행 비용 얼마? ${nightsLabel(nights)} 1인 알뜰 ${manwon(est.budget.total)} · 표준 ${manwon(est.standard.total)} · 프리미엄 ${manwon(est.luxury.total)}(왕복 항공 포함). 항공권·숙소·식비·교통 항목별 경비와 오늘 기준 실시간 최저가, 가장 싼 달까지.`;
  return {
    title,
    description,
    keywords: [
      `${city.nameKR} ${nightsLabel(nights)} 경비`, `${city.nameKR} 여행 경비`, `${city.nameKR} 여행 비용`, `${city.nameKR} 여행 예산`,
      `${city.nameKR} ${nights}박${nights + 1}일`, `${city.nameKR} 2인 경비`, `${city.nameKR} 항공권 최저가`, `${city.nameKR} 숙소 가격`,
    ],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
  };
}

export default async function CostPage({ params }: Props) {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();
  const { parsed, city, country, nights, adults } = r;
  // /cost/{city}: overview across trip lengths.
  if (parsed.kind === 'city') return <CityCostOverview city={city} />;
  const est = estimatesFor(city, nights, adults);
  const days = nights + 1;
  const ranking = fareMonths(country, city);
  const fareWords = fareSentence(ranking);
  const month = koreaMonth();
  const guide = getMonthGuide(month);
  const inSeasonNow = goodMonths(city).includes(month - 1);
  const warningNow = cityAvoidNotes(city, country).find(n => n.month === month - 1);
  const siblings = citiesOfCountry(country.code).filter(c => c.slug !== city.slug);
  const s = est.standard;
  const flightShare = Math.round((s.flight / s.total) * 100);
  const isCouple = parsed.kind === 'couple';
  const h1 = isCouple ? `${city.nameKR} 2인 여행 예산 (${nightsLabel(nights)})` : `${city.nameKR} ${nightsLabel(nights)} 여행 경비·비용`;
  const fitBudget = BUDGET_AMOUNTS.find(a => a * 10000 >= est.budget.perPerson);
  const readyPlan = planForCity(city.slug);

  const faq = [
    {
      q: `${city.nameKR} ${nightsLabel(nights)} ${isCouple ? '2인 ' : ''}경비는 얼마인가요?`,
      a: `${isCouple ? '2인 합계 ' : '1인 '}알뜰 여행 ${manwon(est.budget.total)}, 표준 ${manwon(est.standard.total)}, 프리미엄 ${manwon(est.luxury.total)} 정도예요. 표준 기준 항공권이 전체의 약 ${flightShare}%를 차지해요.`,
    },
    ...(fareWords ? [{
      q: `${city.nameKR} 항공권은 언제가 가장 싼가요?`,
      a: `${fareWords} 인천 출발 1인 왕복, ${koDate(FARES_CHECKED_AT)} 조회 기준이고 설·추석 같은 연휴 출발은 더 비싸요.`,
    }] : []),
    {
      q: `${city.nameKR} 숙소비는 1박에 얼마 잡아야 하나요?`,
      a: `${isCouple ? '2인 1실' : '혼자 쓰는 방'} 기준 알뜰 ${roughWon(est.budget.accommodation / nights)}, 표준 ${roughWon(est.standard.accommodation / nights)}, 프리미엄 ${roughWon(est.luxury.accommodation / nights)} 안팎이에요. 오늘 기준 실제 최저가는 이 페이지의 실시간 목록에서 확인하세요.`,
    },
    {
      q: `${city.nameKR} 하루 식비는 얼마인가요?`,
      a: `1인 하루 식비는 알뜰 ${roughWon(est.budget.food / adults / days)}, 표준 ${roughWon(est.standard.food / adults / days)} 정도로 잡으면 돼요.`,
    },
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  const rows: { key: keyof typeof s; label: string; icon: string }[] = [
    { key: 'flight', label: '왕복 항공권', icon: '✈️' },
    { key: 'accommodation', label: `숙소 ${nights}박`, icon: '🏨' },
    { key: 'food', label: '식비', icon: '🍜' },
    { key: 'localTransport', label: '현지 교통', icon: '🚇' },
    { key: 'activities', label: '투어·입장권', icon: '🎟️' },
    { key: 'shopping', label: '쇼핑', icon: '🛍️' },
  ];
  // Fares lead on short trips, rooms on longer ones and in dear cities.
  const largest = rows.reduce((a, b) => (Number(s[b.key]) > Number(s[a.key]) ? b : a));
  const largestName = largest.label.replace(/^왕복 | \d+박$/g, '');
  const largestShare = Math.round((Number(s[largest.key]) / s.total) * 100);

  return (
    <SeoShell crumbs={[{ href: '/cost', label: '도시별 경비' }, { href: `/cost/${city.slug}`, label: `${city.nameKR} 여행 경비` }, { href: `/cost/${slug}`, label: h1 }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{country.flag} {country.nameKR} · {city.nameKR} · {koMonth(COST_DATA_DATE)} 기준 추정</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">{h1}</h1>
          <p className="text-slate-300 leading-relaxed">
            {city.nameKR} {nightsLabel(nights)}{isCouple ? ' 2인' : ' 1인'} 여행 경비는 알뜰하게 <strong className="text-emerald-300">{manwon(est.budget.total)}</strong>,
            보통 <strong className="text-indigo-300">{manwon(est.standard.total)}</strong>, 여유 있게 <strong className="text-amber-300">{manwon(est.luxury.total)}</strong> 정도예요.
            {isCouple && <> 1인으로 나누면 표준 {manwon(est.standard.perPerson)}이에요.</>}
            {' '}{largest.key === 'flight'
              ? <>가장 큰 몫은 항공권(약 {flightShare}%)이라 출발일부터 정하는 게 좋아요.</>
              : largestShare === flightShare
                ? <>가장 큰 몫은 {largestName}와 항공권이고, 각각 약 {flightShare}%예요.</>
                : <>가장 큰 몫은 {largestName}(약 {largestShare}%)이고, 항공권은 약 {flightShare}%예요.</>}
          </p>
          {warningNow ? (
            <p className="text-sm text-amber-300">🗓️ {MONTH_KR[month - 1]}에는 주의하세요. {warningNow.name}: {warningNow.reason}.</p>
          ) : inSeasonNow ? (
            <p className="text-sm text-emerald-300">🗓️ 지금({MONTH_KR[month - 1]})은 {city.nameKR} 여행하기 좋은 시기예요. {guide.picks.find(p => p.city === city.slug)?.reason ?? ''}</p>
          ) : (
            <p className="text-sm text-slate-400">🗓️ {MONTH_KR[month - 1]} 추천 여행지는 <Link href={`/season/${month}`} className="text-indigo-300 underline">{MONTH_KR[month - 1]} 해외여행 추천</Link>에서 볼 수 있어요.</p>
          )}
        </header>

        {readyPlan && (
          <Link href={`/course/${readyPlan.slug}`} className="block rounded-2xl border border-indigo-700/50 bg-indigo-950/30 px-5 py-4 text-sm hover:border-indigo-500">
            🗓️ <strong className="text-indigo-200">{city.nameKR} {nightsLabel(readyPlan.nights)} 완성 일정</strong>
            <span className="text-slate-300"> · 시간표, 입장료, 교통비를 공식 요금으로 확인해 넣었어요 →</span>
          </Link>
        )}

        {/* Style cards */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {STYLES.map(st => (
            <div key={st} className={`rounded-2xl p-5 border ${st === 'standard' ? 'border-indigo-600/60 bg-indigo-950/30' : 'border-slate-700 bg-slate-800/60'}`}>
              <p className="text-xs text-slate-400">{STYLE_KR[st]} · {isCouple ? '2인 합계' : '1인'}</p>
              <p className="text-2xl font-black mt-1">{manwon(est[st].total)}</p>
              {isCouple && <p className="text-xs text-slate-400">1인 {manwon(est[st].perPerson)}</p>}
              <Link href={simulatorHref(city.slug, nights, adults, Math.round(est[st].total / 10000) * 10000)} className="inline-block mt-3 text-[11px] text-indigo-300 hover:text-indigo-200">이 예산으로 조정해 보기 →</Link>
            </div>
          ))}
        </section>

        {/* Breakdown table */}
        <section>
          <h2 className="text-xl font-bold mb-3">항목별 {city.nameKR} 여행 경비 ({nightsLabel(nights)}{isCouple ? ', 2인' : ', 1인'})</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/60 text-xs text-slate-400">
                <tr><th className="text-left p-3">항목</th>{STYLES.map(st => <th key={st} className="text-right px-2 sm:px-3 py-3 whitespace-nowrap">{STYLE_KR[st]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map(row => (
                  <tr key={row.key}>
                    <td className="p-3 text-slate-300">{row.icon} {row.label}</td>
                    {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(est[st][row.key] as number)}</td>)}
                  </tr>
                ))}
                <tr className="font-bold bg-slate-800/40">
                  <td className="p-3">합계</td>
                  {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(est[st].total)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400 mt-2 mb-3">{isCouple ? '방 하나를 둘이 쓰는' : '방 하나를 혼자 쓰는'} 기준이에요. 떠나는 날과 환율에 따라 달라져요.</p>
          <CostSources country={country.code} city={city} />
        </section>

        {/* Live */}
        <section className="space-y-2 break-keep">
          <h2 className="text-xl font-bold">오늘 기준 {city.nameKR} 항공권·숙소 실시간 최저가</h2>
          <p className="text-sm text-slate-400">3주 뒤 출발, {nightsLabel(nights)}{isCouple ? ' 2인' : ''} 기준으로 마이리얼트립에서 조회한 최저가예요.</p>
          <LiveDeals city={city.slug} nights={nights} adults={adults} budget={est.standard.total} placement={`seo-${slug}`} calendar={false} />
        </section>

        {/* When */}
        <section>
          <h2 className="text-xl font-bold mb-3">{city.nameKR} 항공권 싼 달 · 비싼 달</h2>
          <WhenToFly
            city={city} nights={nights} adults={adults} placement={`seo-${slug}`}
            months={ranking}
          />
        </section>

        {/* Book */}
        <section className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
          <h2 className="text-lg font-bold mb-3">{city.nameKR} 예약 바로가기</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
            <a href={goLink(mrtStaySearchUrl(city.keyword, undefined, undefined, adults), `seo-${slug}-stay`)} rel="sponsored noopener" target="_blank" className="p-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-indigo-500">🏨 {city.nameKR} 숙소 최저가</a>
            <a href={goLink(mrtTourSearchUrl(city.keyword), `seo-${slug}-tour`)} rel="sponsored noopener" target="_blank" className="p-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-indigo-500">🎟️ {city.nameKR} 투어·입장권</a>
            <a href={goLink(klookSearchUrl(city.nameKR), `seo-${slug}-klook`)} rel="sponsored noopener" target="_blank" className="p-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-orange-500">🧡 클룩에서 {city.nameKR} 액티비티</a>
          </div>
        </section>

        {/* FAQ */}
        <section>
          <h2 className="text-xl font-bold mb-3">자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4" open>
                <summary data-v={i + 1} className="font-semibold cursor-pointer">{f.q}</summary>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Internal links */}
        <section className="space-y-4 text-sm">
          <div>
            <h2 className="text-base font-bold mb-2">{city.nameKR} 기간별 경비</h2>
            <div className="flex flex-wrap gap-2">
              <Link href={`/cost/${city.slug}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">{city.nameKR} 여행 경비 총정리</Link>
              {NIGHT_VARIANTS.map(n => (
                <Link key={n} href={`/cost/${costSlug(city.slug, n)}`} className={`px-3 py-1.5 rounded-lg border ${!isCouple && n === nights ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>{nightsLabel(n)}</Link>
              ))}
              <Link href={`/cost/${costSlug(city.slug, undefined, true)}`} className={`px-3 py-1.5 rounded-lg border ${isCouple ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>2인 예산</Link>
            </div>
          </div>
          <CompareLinks city={city} />
          {siblings.length > 0 && (
            <div>
              <h2 className="text-base font-bold mb-2">{country.nameKR} 다른 도시</h2>
              <div className="flex flex-wrap gap-2">
                {siblings.map(c => (
                  <Link key={c.slug} href={`/cost/${costSlug(c.slug, nights)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">{c.nameKR} {nightsLabel(nights)}</Link>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 text-xs">
            <Link href={`/country/${country.code.toLowerCase()}`} className="text-indigo-300 hover:text-indigo-200">{country.nameKR} 여행 경비 가이드 →</Link>
            {fitBudget && <Link href={budgetPath(fitBudget)} className="text-indigo-300 hover:text-indigo-200">{fitBudget}만원으로 갈 수 있는 해외여행 →</Link>}
            <Link href={`/season/${month}`} className="text-indigo-300 hover:text-indigo-200">{MONTH_KR[month - 1]} 해외여행 추천 →</Link>
          </div>
        </section>
      </article>
    </SeoShell>
  );
}
