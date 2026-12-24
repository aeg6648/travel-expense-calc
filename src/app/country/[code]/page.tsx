import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OG_IMAGES } from '@/lib/og';
import { COUNTRIES, getCountryByCode } from '@/lib/travel-data';
import CostSources from '@/components/CostSources';
import TripDates from '@/components/TripDates';
import SeoShell from '@/components/SeoShell';
import ShareButton from '@/components/ShareButton';
import LiveDeals from '@/components/LiveDeals';
import { TRAVEL_ADVISORIES } from '@/lib/advisories';
import { compareHref, pairName, pairSlug, pairsOf } from '@/lib/compare';
import { citiesOfCountry, getCity } from '@/lib/destinations';
import { simulatorHref } from '@/lib/plan';
import { countryCosts, estimateTrip, manwon } from '@/lib/estimate';
import { FARES_CHECKED_AT, fareKind } from '@/lib/fares';
import { gwawa, iga, koDate, koMonth, monthsText } from '@/lib/ko';
import YearCard, { StripLegend } from '@/components/YearStrip';
import { YEAR_NIGHTS, cityYears } from '@/lib/best-months';
import { avoidNotes, cheapestOf, countryMonths, fareMonths, fareSentence, partlyText, pickNotes } from '@/lib/month-facts';
import { COST_DATA_DATE, MONTH_KR, SITE, STYLES, STYLE_KR, TITLE_YEAR, costSlug, estimatesFor, nightsLabel } from '@/lib/seo';
import { koreaToday } from '@/lib/days';
import { eventsOfCountry } from '@/lib/events';
import { koreaMonth } from '@/lib/season';
import { BASE_RATES_AT, wonPer } from '@/lib/model';
import { planForCity } from '@/lib/trip-plans';
import type { Country, TravelStyle } from '@/types/travel';

// 문구와 FAQ의 금액은 모두 estimate.ts에서 계산한다(따로 적어 둔 수치 없음).
function countrySummary(country: Country) {
  const n = country.defaultDuration;
  const { budget, standard, luxury } = countryCosts(country);
  return {
    label: `${n}박${n + 1}일`,
    b: budget.avg,
    s: standard.avg,
    l: luxury.avg,
    rt: budget.breakdown.flight,
    rtStd: standard.breakdown.flight,
    flightShare: Math.round((standard.breakdown.flight / standard.avg) * 100),
  };
}

/** One traveller, `nights` nights. */
const totalFor = (country: Country, style: TravelStyle, nights: number) => estimateTrip({ country, style, nights }).total;

/** What a day costs once you are there, standard style. */
function dailyCost(c: Country): number {
  const { avg, breakdown } = countryCosts(c).standard;
  return (avg - breakdown.flight) / (c.defaultDuration + 1);
}

const PERIOD_NIGHTS = [2, 3, 4, 5, 6, 7, 10];

/** The city whose live prices stand for the country: the first one listed, except where that would mislead. */
const MAIN_CITY: Record<string, string> = { US: 'newyork' };

const SCHENGEN = ['FR', 'ES', 'IT', 'DE', 'CH', 'CZ', 'GR', 'NL', 'HR'];

/** "100엔 ≈ 827원": small units by the hundred or ten thousand, as banks and price tags show them. */
function rateText(currency: string): string {
  const one = wonPer(currency);
  const [n, label] = one < 1 ? [10_000, '1만'] : one < 100 ? [100, '100'] : [1, '1'];
  return `${label}${CURRENCY_KR[currency] ?? ` ${currency}`} ≈ ${Math.round(one * n).toLocaleString('ko-KR')}원`;
}
const CURRENCY_KR: Record<string, string> = {
  JPY: '엔', THB: '밧', VND: '동', TWD: '대만달러', SGD: '싱가포르달러', PHP: '필리핀페소', IDR: '루피아', HKD: '홍콩달러', EUR: '유로', TRY: '리라',
  USD: '달러', AUD: '호주달러', CNY: '위안', MYR: '링깃', INR: '루피', MNT: '투그릭', NPR: '네팔루피', GBP: '파운드', CHF: '스위스프랑', CZK: '코루나',
  AED: '디르함', EGP: '이집트파운드', MAD: '모로코디르함', CAD: '캐나다달러', MXN: '멕시코페소', NZD: '뉴질랜드달러',
};

type PageProps = { params: Promise<{ code: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { code: rawCode } = await params;
  const country = getCountryByCode(rawCode?.toUpperCase() ?? '');
  if (!country) return {};
  const url = `${SITE}/country/${rawCode.toLowerCase()}`;
  const sm = countrySummary(country);
  const title = `${country.nameKR} 여행 경비·비용 ${sm.label} 1인 ${manwon(sm.b)}~ (${TITLE_YEAR}) | 트립비`;
  const description = `${country.nameKR} 여행 비용 얼마? ${sm.label} 1인 알뜰 ${manwon(sm.b)} · 표준 ${manwon(sm.s)} · 프리미엄 ${manwon(sm.l)}(왕복 항공 포함). 왕복 항공권 ${manwon(sm.rt)}~, 도시별·기간별 경비 표, 항공권 싼 달, 오늘 기준 실시간 최저가.`;
  return {
    title,
    description,
    keywords: [
      `${country.nameKR} 여행 경비`,
      `${country.nameKR} 여행 비용`,
      `${country.nameKR} 여행 예산`,
      `${country.nameKR} 항공료`,
      `${country.nameKR} 숙박비`,
      `${country.nameKR} ${country.defaultDuration}박 경비`,
      ...country.tags,
    ],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, type: 'article', url, locale: 'ko_KR', siteName: 'TRIP-B' },
  };
}

export const revalidate = 86400;
// Any other code answers 404 (app/not-found.tsx).
export const dynamicParams = false;

export function generateStaticParams() {
  return COUNTRIES.map(c => ({ code: c.code.toLowerCase() }));
}

export default async function CountryPage({ params }: PageProps) {
  const { code: rawCode } = await params;
  const country = getCountryByCode(rawCode?.toUpperCase() ?? '');
  if (!country) notFound();

  const name = country.nameKR;
  const code = country.code.toLowerCase();
  const countryUrl = `${SITE}/country/${code}`;
  const nights = country.defaultDuration;
  const sm = countrySummary(country);
  const { budget: bCosts, standard: sCosts, luxury: lCosts } = countryCosts(country);

  // ── Cities ──
  const cities = citiesOfCountry(country.code);
  const longer = Math.min(6, Math.max(4, nights));
  const byCity = cities
    .map(city => ({ city, short: estimatesFor(city, 3, 1), long: estimatesFor(city, longer, 1) }))
    .sort((a, b) => a.short.standard.total - b.short.standard.total);
  const [cheapCity, dearCity] = [byCity[0], byCity[byCity.length - 1]];
  const main = getCity(MAIN_CITY[country.code]) ?? cities[0];
  const plans = cities.flatMap(city => { const plan = planForCity(city.slug); return plan ? [{ city, plan }] : []; });
  const pairs = [...new Set(cities.flatMap(c => pairsOf(c.slug)))];
  // A country with one city of the same name (싱가포르, 홍콩) must not repeat that city page's title.
  const cityState = cities.length === 1 && cities[0].nameKR === name;
  const h1 = cityState ? `${name} 여행 경비와 가기 좋은 달` : `${name} 여행 경비·비용 총정리`;

  // ── Months ──
  const month = koreaMonth() - 1;
  const fares = fareMonths(country);
  const season = countryMonths(country.code);
  const fareWords = fareSentence(fares);
  const goodCheap = cheapestOf(fares, season.good);
  const years = cityYears().filter(y => y.city.countryCode === country.code);
  const picks = pickNotes(country.code);
  const names = [...new Set([...name.split(/[\s()]+/).filter(Boolean), ...cities.map(c => c.nameKR)])];
  const avoid = avoidNotes(names);
  const events = eventsOfCountry(country.code, koreaToday());

  // ── Place among all countries ──
  const daily = dailyCost(country);
  const rank = COUNTRIES.filter(c => dailyCost(c) < daily).length + 1;
  const similar = COUNTRIES.filter(c => c.code !== country.code)
    .map(c => ({ c, total: totalFor(c, 'standard', nights) }))
    .sort((a, b) => Math.abs(a.total - sCosts.avg) - Math.abs(b.total - sCosts.avg))
    .slice(0, 4)
    .sort((a, b) => a.total - b.total);

  const entry = SCHENGEN.includes(country.code) ? TRAVEL_ADVISORIES.filter(a => a.id === 'eu-ees' || a.id === 'eu-etias') : [];

  const faq = [
    {
      q: `${name} 여행 경비는 얼마나 드나요?`,
      a: `${sm.label} 1인 기준 알뜰 약 ${manwon(sm.b)}, 표준 약 ${manwon(sm.s)}, 프리미엄 약 ${manwon(sm.l)}이에요(왕복 항공권 포함, 트립비 추정치). 표준 기준 항공권이 전체의 약 ${sm.flightShare}%를 차지해요.`,
    },
    {
      q: `${name} 항공권 비용은 얼마인가요?`,
      a: `인천 출발 왕복 1인 기준으로 ${fareKind(main.iata, 'budget')} 약 ${manwon(sm.rt)}, ${fareKind(main.iata, 'standard')} 약 ${manwon(sm.rtStd)}이에요(${koDate(FARES_CHECKED_AT)} 조회, 1년의 중간값). ${fareWords ?? ''} 오늘 가격은 이 페이지의 실시간 최저가에서 확인할 수 있어요.`,
    },
    {
      q: `${name} 여행 비용, 기간을 늘리면 얼마나 더 드나요?`,
      a: `표준 기준 3박 약 ${manwon(totalFor(country, 'standard', 3))}, 5박 약 ${manwon(totalFor(country, 'standard', 5))}, 7박 약 ${manwon(totalFor(country, 'standard', 7))}이에요(1인, 항공 포함). 항공권은 한 번만 내고 숙박·식비만 늘어나서, 하루 더 머물 때마다 약 ${manwon(Math.round((sCosts.avg - sCosts.breakdown.flight) / nights))}씩 더 들어요.`,
    },
    ...(byCity.length > 1 ? [{
      q: `${name}에서 여행 경비가 가장 적게 드는 도시는 어디인가요?`,
      a: `트립비가 계산하는 ${byCity.length}개 도시 가운데 ${iga(cheapCity.city.nameKR)} 가장 저렴해요. 1인 3박 4일 표준 기준 약 ${manwon(cheapCity.short.standard.total)}이고, 가장 비싼 ${dearCity.city.nameKR}(약 ${manwon(dearCity.short.standard.total)})보다 ${manwon(dearCity.short.standard.total - cheapCity.short.standard.total)} 적어요.`,
    }] : []),
    ...(goodCheap.length > 0 ? [{
      q: `${name} 여행은 언제 가는 게 좋은가요?`,
      a: `날씨로 보면 ${monthsText(season.good)}을 추천해요. 그중 항공권이 가장 싼 달은 ${monthsText(goodCheap)}로, 왕복 약 ${manwon(fares.fares[goodCheap[0]] ?? 0)} 수준이에요(${koDate(FARES_CHECKED_AT)} 조회).`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'FAQPage',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
      {
        '@type': 'Article',
        headline: h1,
        inLanguage: 'ko-KR',
        url: countryUrl,
        dateModified: COST_DATA_DATE,
        about: { '@type': 'Country', name },
        author: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
        publisher: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
      },
    ],
  };

  const chip = 'px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:border-indigo-500';
  const styleText = { budget: 'text-emerald-300', standard: 'text-indigo-300', luxury: 'text-amber-300' };

  return (
    <SeoShell crumbs={[{ href: '/cost', label: '도시별 경비' }, { href: `/country/${code}`, label: `${name} 여행 경비` }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="max-w-4xl mx-auto space-y-10">
        <header className="rounded-2xl bg-gradient-to-b from-slate-800/60 to-transparent p-4 sm:p-6 space-y-4">
          <p className="text-xs text-indigo-300 font-semibold">{country.flag} {name} · {koMonth(COST_DATA_DATE)} 기준 추정</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{h1}</h1>
          <p className="text-slate-300 leading-relaxed break-keep">
            {name} 여행 비용은 1인 {nightsLabel(nights)} 기준 알뜰하게 <strong className="text-emerald-300">{manwon(sm.b)}</strong>, 보통 <strong className="text-indigo-300">{manwon(sm.s)}</strong>,
            여유 있게 <strong className="text-amber-300">{manwon(sm.l)}</strong> 정도예요. 왕복 항공권을 포함한 금액이에요.
            항공권을 빼면 하루 약 {manwon(daily)}을 써서, 트립비가 계산하는 {COUNTRIES.length}개 나라 가운데 {rank}번째로 적게 들어요.
          </p>
          <p className="text-sm text-slate-400 break-keep">{country.description.replace(' — ', ', ')}</p>
          <ul className="flex flex-wrap gap-2">
            {country.tags.map(tag => (
              <li key={tag} className="px-2.5 py-1 text-xs rounded-full bg-indigo-900/40 border border-indigo-700/40 text-indigo-300">#{tag}</li>
            ))}
          </ul>
        </header>

        {byCity.length > 1 && (
          <section>
            <h2 className="text-xl font-bold mb-3">{name} 도시별 여행 경비 (1인, 왕복 항공 포함)</h2>
            <p className="text-sm text-slate-300 leading-relaxed mb-3 break-keep">
              3박 4일 표준 기준으로 <strong className="text-white">{iga(cheapCity.city.nameKR)} {manwon(cheapCity.short.standard.total)}</strong>으로 가장 저렴하고,
              {' '}{iga(dearCity.city.nameKR)} {manwon(dearCity.short.standard.total)}으로 가장 비싸요. 도시 이름을 누르면 항목별 경비와 실시간 최저가가 나와요.
            </p>
            <div className="rounded-2xl border border-slate-700 overflow-hidden">
              <table className="w-full text-[13px] sm:text-sm">
                <thead className="bg-slate-800/60 text-xs text-slate-300">
                  <tr>
                    <th scope="col" className="p-3 text-left">도시</th>
                    <th scope="col" className="py-3 px-1.5 sm:px-3 text-right break-keep">3박 4일<br />알뜰</th>
                    <th scope="col" className="py-3 px-1.5 sm:px-3 text-right break-keep">3박 4일<br />표준</th>
                    <th scope="col" className="py-3 pl-1.5 pr-3 text-right break-keep">{nightsLabel(longer)}<br />표준</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {byCity.map(({ city, short, long }) => (
                    <tr key={city.slug}>
                      <th scope="row" className="p-3 text-left font-medium"><Link href={`/cost/${city.slug}`} className="text-indigo-300 underline hover:text-indigo-200">{city.nameKR}</Link></th>
                      <td className="py-3 px-1.5 sm:px-3 text-right tabular-nums"><Link href={`/cost/${costSlug(city.slug, 3)}`} className="hover:text-indigo-200">{manwon(short.budget.total)}</Link></td>
                      <td className="py-3 px-1.5 sm:px-3 text-right tabular-nums"><Link href={`/cost/${costSlug(city.slug, 3)}`} className="hover:text-indigo-200">{manwon(short.standard.total)}</Link></td>
                      <td className="py-3 pl-1.5 pr-3 text-right tabular-nums"><Link href={`/cost/${costSlug(city.slug, longer)}`} className="hover:text-indigo-200">{manwon(long.standard.total)}</Link></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex flex-wrap gap-2 text-sm">
              <Link href={compareHref({ cities: byCity.slice(0, 3).map(x => x.city.slug) })} className="px-3 py-2 rounded-lg border border-indigo-600 text-indigo-200 hover:border-indigo-400">{name} 도시끼리 비교하기 →</Link>
              {pairs.map(p => <Link key={pairSlug(p)} href={`/compare/${pairSlug(p)}`} className={chip}>{pairName(p)}</Link>)}
            </div>
          </section>
        )}
        {byCity.length === 1 && (
          <section className="rounded-2xl border border-slate-700 bg-slate-800/40 p-5 text-sm">
            <h2 className="text-lg font-bold mb-2">{cities[0].nameKR} 여행 경비 자세히</h2>
            <p className="text-slate-300 leading-relaxed break-keep">1인 3박 4일이면 알뜰 {manwon(byCity[0].short.budget.total)}, 표준 {manwon(byCity[0].short.standard.total)}이에요. {nightsLabel(longer)}이면 표준 {manwon(byCity[0].long.standard.total)}이에요.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/cost/${cities[0].slug}`} className="px-3 py-2 rounded-lg border border-indigo-600 text-indigo-200 hover:border-indigo-400">{cities[0].nameKR} 기간별·항목별 경비 →</Link>
              {pairs.map(p => <Link key={pairSlug(p)} href={`/compare/${pairSlug(p)}`} className={chip}>{pairName(p)}</Link>)}
            </div>
          </section>
        )}

        {plans.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">그대로 따라가는 {name} 완성 일정</h2>
            {plans.map(({ city, plan }) => (
              <Link key={plan.slug} href={`/course/${plan.slug}`} className="block rounded-2xl border border-indigo-700/50 bg-indigo-950/30 px-5 py-4 text-sm hover:border-indigo-500">
                <strong className="block text-indigo-200">🗓️ {city.nameKR} {nightsLabel(plan.nights)} 완성 일정 →</strong>
                <span className="block mt-1 text-slate-300 leading-relaxed break-keep">{plan.summary}</span>
              </Link>
            ))}
          </section>
        )}

        {/* When to go */}
        <section>
          <h2 className="text-xl font-bold mb-3">{name} 여행, 언제 가면 좋을까</h2>
          <p className="text-sm text-slate-300 leading-relaxed mb-3 break-keep">
            {goodCheap.length > 0 ? (
              <>날씨로 보면 <strong className="text-emerald-300">{monthsText(season.good)}</strong>을 추천해요. 그중 항공권이 가장 싼 달은 <strong className="text-white">{monthsText(goodCheap)}</strong>이에요.</>
            ) : season.good.length > 0 ? (
              <>날씨로 보면 <strong className="text-emerald-300">{monthsText(season.good)}</strong>을 추천해요.</>
            ) : null}
            {season.partly.length > 0 && <> {season.good.length > 0 ? '그 밖에 ' : '도시마다 달라서 '}{partlyText(season.partly)}에{season.good.length > 0 && '도'} 날씨가 좋아요.</>}
            {' '}{fareWords}
          </p>
          <ul className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {MONTH_KR.map((label, i) => {
              const good = season.good.includes(i);
              // Good for a few cities only: the box names the city instead of recommending the month.
              const some = season.partly.find(p => p.month === i)?.cities ?? [];
              const tone = fares.cheapest.includes(i) ? 'text-emerald-300' : fares.priciest.includes(i) ? 'text-rose-300' : 'text-slate-200';
              return (
                <li key={label} className={`rounded-lg border px-1 py-2 text-center ${good ? 'border-emerald-600 bg-emerald-900/20' : some.length ? 'border-emerald-900 bg-slate-800/40' : 'border-slate-700 bg-slate-800/40'} ${i === month ? 'ring-2 ring-indigo-400' : ''}`}>
                  <span className="block text-xs text-slate-300">{label}{i === month && <span className="sr-only"> (이번 달)</span>}</span>
                  <span className={`block text-sm font-semibold tabular-nums ${tone}`}>{fares.fares[i] === null ? <><span aria-hidden>–</span><span className="sr-only">파는 표가 적음</span></> : manwon(fares.fares[i] as number)}</span>
                  <span className={`block text-[11px] [overflow-wrap:anywhere] ${good || some.length ? 'text-emerald-300' : 'text-slate-400'}`}>{good ? '추천' : some.length ? `${some.length > 1 ? '일부 도시' : some[0].nameKR}만` : fares.priciest.includes(i) ? '비싼 달' : fares.cheapest.includes(i) ? '싼 달' : fares.fares[i] === null ? '판매 전' : '보통'}</span>
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed break-keep">금액은 인천 출발 1인 왕복 항공권이에요(보통 날의 중간값, 마이리얼트립 {koDate(FARES_CHECKED_AT)} 조회). ‘추천’은 평년 날씨가 좋은 달, 보라색 테두리는 이번 달이에요. 설·추석 같은 연휴에는 더 올라요.</p>
          {years.length > 0 && (
            <div className="mt-5">
              <h3 className="font-bold mb-1">{cities.length > 1 ? '도시별로 ' : ''}숙소까지 더하면 언제가 쌀까</h3>
              <p className="text-xs text-slate-400 mb-2 leading-relaxed">1인 {nightsLabel(YEAR_NIGHTS)} 알뜰 여행의 총경비예요. 숙소도 달마다 조회해 더해서, 항공권만 볼 때와 싼 달이 다를 수 있어요.</p>
              <div className="mb-3"><StripLegend /></div>
              <ul className={`grid grid-cols-1 gap-2 ${years.length > 1 ? 'lg:grid-cols-2' : ''}`}>{years.map(y => <YearCard key={y.city.slug} year={y} />)}</ul>
              <p className="mt-2 text-sm"><Link href="/season" className="inline-block py-1 text-indigo-300 hover:text-indigo-200">다른 나라 도시의 싼 달과 견주기 →</Link></p>
            </div>
          )}
          {(picks.length > 0 || avoid.length > 0) && (
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              {picks.length > 0 && (
                <div>
                  <h3 className="font-bold mb-2 text-emerald-300">이래서 추천해요</h3>
                  <ul className="space-y-1.5 text-slate-300">
                    {picks.map(p => <li key={`${p.month}-${p.name}`} className="break-keep"><Link href={`/season/${p.month + 1}`} className="text-indigo-300 underline">{p.month + 1}월</Link> {p.name}: {p.reason}</li>)}
                  </ul>
                </div>
              )}
              {avoid.length > 0 && (
                <div>
                  <h3 className="font-bold mb-2 text-amber-300">피하면 좋은 때</h3>
                  <ul className="space-y-1.5 text-slate-300">
                    {avoid.map(p => <li key={`${p.month}-${p.name}`} className="break-keep"><Link href={`/season/${p.month + 1}`} className="text-indigo-300 underline">{p.month + 1}월</Link> {p.name}: {p.reason}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>

        {events.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-3">{name} 축제와 현지 연휴 날짜</h2>
            <TripDates events={events} places={cities.length > 1} />
          </section>
        )}

        {/* By trip length */}
        <section>
          <h2 className="text-xl font-bold mb-3">{name} 기간별 여행 경비 (1인, 왕복 항공 포함)</h2>
          <div className="rounded-2xl border border-slate-700 overflow-hidden">
            <table className="w-full text-[13px] sm:text-sm">
              <thead className="bg-slate-800/60 text-xs">
                <tr>
                  <th scope="col" className="p-3 text-left text-slate-300">기간</th>
                  {STYLES.map(st => <th key={st} scope="col" className={`py-3 px-1.5 sm:px-3 text-right last:pr-3 ${styleText[st]}`}>{STYLE_KR[st]}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {PERIOD_NIGHTS.map(n => (
                  <tr key={n} className={n === nights ? 'bg-slate-800/40 font-semibold' : undefined}>
                    <th scope="row" className="p-3 text-left font-medium text-slate-200">{nightsLabel(n)}</th>
                    {STYLES.map(st => <td key={st} className={`py-3 px-1.5 sm:px-3 text-right tabular-nums last:pr-3 ${styleText[st]}`}>{manwon(totalFor(country, st, n))}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400 mt-2 mb-3 leading-relaxed break-keep">방 하나를 혼자 쓰는 1인 기준이에요. 항공권은 기간과 상관없이 한 번, 숙소와 현지 비용은 밤 수만큼 계산했어요. 떠나는 날과 환율에 따라 달라져요.</p>
          <CostSources country={country.code} />
        </section>

        {/* Breakdown */}
        <section>
          <h2 className="text-xl font-bold mb-3">어디에 얼마나 쓰나 ({nightsLabel(nights)}, 1인)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { label: '🎒 알뜰 여행', color: 'text-emerald-300', costs: bCosts },
              { label: '🏨 표준 여행', color: 'text-indigo-300', costs: sCosts },
            ].map(({ label, color, costs }) => (
              <div key={label} className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700/60">
                <h3 className={`font-semibold ${color} mb-3`}>{label}</h3>
                <ul className="space-y-2 text-sm">
                  {[
                    { name: '✈️ 왕복 항공권', val: costs.breakdown.flight },
                    { name: `🏨 숙소 ${nights}박`, val: costs.breakdown.accommodation },
                    { name: '🍽️ 식비', val: costs.breakdown.food },
                    { name: '🚌 현지 교통', val: costs.breakdown.localTransport },
                    { name: '🎯 투어·입장권', val: costs.breakdown.activities },
                    { name: '🛍️ 쇼핑', val: costs.breakdown.shopping },
                  ].map(row => (
                    <li key={row.name} className="flex items-center justify-between gap-2">
                      <span className="text-slate-300">{row.name}</span>
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="w-20 bg-slate-700 rounded-full h-1"><span className="block h-full bg-indigo-500/60 rounded-full" style={{ width: `${Math.round((row.val / costs.avg) * 100)}%` }} /></span>
                        <span className="text-slate-100 w-16 text-right tabular-nums">{manwon(row.val)}</span>
                      </span>
                    </li>
                  ))}
                  <li className="flex justify-between border-t border-slate-700 pt-2 font-semibold">
                    <span className="text-slate-200">합계</span>
                    <span className={color}>{manwon(costs.avg)}</span>
                  </li>
                </ul>
                <p className="mt-2 text-xs text-slate-400">도시와 떠나는 달에 따라 {manwon(costs.min)}~{manwon(costs.max)} 사이로 달라져요.</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed break-keep">여행자 보험과 비자 신청료는 들어 있지 않아요.</p>
        </section>

        {main && (
          <section className="space-y-3">
            <h2 className="text-xl font-bold">오늘 기준 {main.nameKR} 항공권·숙소 실시간 최저가</h2>
            <p className="text-sm text-slate-300 leading-relaxed break-keep">
              항공권은 떠나는 날에 따라 크게 달라요. 오늘 예약할 수 있는 가격을 불러와요.
            </p>
            <LiveDeals city={main.slug} nights={Math.min(6, nights)} adults={1} budget={estimatesFor(main, Math.min(6, nights), 1).standard.total} placement={`country-${code}`} />
            <p className="text-sm"><Link href={simulatorHref(main.slug, nights, 1)} className="inline-block px-4 py-2.5 rounded-xl border border-indigo-600 text-indigo-200 hover:border-indigo-400">🎚️ {main.nameKR} 예산 시뮬레이터로 조정하기 →</Link></p>
          </section>
        )}

        {/* Facts */}
        <section>
          <h2 className="text-xl font-bold mb-3">{name} 기본 여행 정보</h2>
          <dl className="bg-slate-800/50 rounded-2xl p-5 border border-slate-700/60 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            <div>
              <dt className="text-xs text-slate-400 mb-1">통화</dt>
              <dd className="text-slate-100 font-medium">{country.currency} ({country.currencySymbol})</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400 mb-1">추천 여행 기간</dt>
              <dd className="text-slate-100 font-medium">{nightsLabel(nights)}</dd>
            </div>
            {!!country.cities?.length && (
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs text-slate-400 mb-1">주요 여행지</dt>
                <dd className="text-slate-100 font-medium break-keep">{country.cities.join(', ')}</dd>
              </div>
            )}
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-slate-400 mb-1">환율</dt>
              <dd className="text-slate-100 font-medium">{rateText(country.currency)} <span className="text-xs font-normal text-slate-400">({koDate(BASE_RATES_AT)})</span></dd>
            </div>
          </dl>
          {entry.length > 0 && (
            <div className="mt-4 space-y-3">
              <h3 className="font-bold">입국 전에 알아 둘 것</h3>
              {entry.map(a => (
                <div key={a.id} className="rounded-2xl border border-amber-800/50 bg-amber-950/20 p-4 text-sm">
                  <p className="font-semibold text-amber-200">{a.emoji} {a.title}</p>
                  <p className="mt-1 text-slate-300 leading-relaxed break-keep">{a.body}</p>
                  {a.cta && <p className="mt-1 text-xs text-slate-400">{a.cta}</p>}
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">{name} 여행 경비 자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/60" open>
                <summary data-v={i + 1} className="font-semibold text-slate-100 cursor-pointer break-keep">{f.q}</summary>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">{gwawa(name)} 비슷한 예산으로 갈 수 있는 나라</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {similar.map(({ c, total }) => (
              <li key={c.code}>
                <Link href={`/country/${c.code.toLowerCase()}`} className="flex items-center justify-between gap-2 rounded-xl border border-slate-700 bg-slate-800/40 px-4 py-3 hover:border-indigo-500">
                  <span className="font-semibold text-slate-100">{c.flag} {c.nameKR}</span>
                  <span className="text-slate-300">{nightsLabel(nights)} 표준 {manwon(total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">다른 나라 여행 경비</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {COUNTRIES.filter(c => c.code !== country.code).map(c => (
              <Link key={c.code} href={`/country/${c.code.toLowerCase()}`} className={chip}>{c.flag} {c.nameKR} 여행 경비</Link>
            ))}
          </div>
        </section>

        <div className="text-center pt-2 pb-6 space-y-4">
          <p className="text-slate-300 text-sm">가진 예산으로 갈 수 있는 나라를 한 번에 볼 수도 있어요</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className="inline-block px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white font-medium transition-colors">내 예산으로 찾기 →</Link>
            <ShareButton
              title={`${name} 여행 경비 가이드`}
              text={`${name} ${nights}박 기준 경비 ${manwon(bCosts.avg)}~${manwon(lCosts.avg)}. 트립비에서 계산해봤어요`}
              url={countryUrl}
              className="!bg-slate-800 hover:!bg-slate-700 border border-slate-600"
            />
          </div>
        </div>
      </article>
    </SeoShell>
  );
}
