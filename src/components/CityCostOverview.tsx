import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import LiveDeals from '@/components/LiveDeals';
import CompareLinks from '@/components/CompareLinks';
import CostSources from '@/components/CostSources';
import MonthTable from '@/components/MonthTable';
import TripDates from '@/components/TripDates';
import {
  SITE, NIGHT_VARIANTS, STYLES, STYLE_KR, MONTH_KR, BUDGET_AMOUNTS, COST_DATA_DATE, TITLE_YEAR,
  costSlug, estimatesFor, countryFor, nightsLabel, budgetPath,
} from '@/lib/seo';
import { citiesOfCountry, type City } from '@/lib/destinations';
import { manwon, won } from '@/lib/estimate';
import { cityAvoidNotes, fareMonths, fareSentence, goodMonths, noteText, tripMonths, tripSentence } from '@/lib/month-facts';
import { koDate, koMonth, monthsText } from '@/lib/ko';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { koreaToday } from '@/lib/days';
import { eventsOfCity } from '@/lib/events';
import { natureOfYear } from '@/lib/nature';
import { koreaMonth } from '@/lib/season';
import { simulatorHref } from '@/lib/plan';
import { planForCity } from '@/lib/trip-plans';

// City overview at /cost/{city}: "{도시} 여행 경비·비용" without a trip length.
// One row per length, each linking to its detailed page. All amounts are the
// same model estimates the length pages show (src/lib/estimate.ts).

/** Trip length used for the breakdown, the live prices and the 2-person line. */
const BASE_NIGHTS = 3;

function perLength(city: City) {
  return NIGHT_VARIANTS.map(nights => ({ nights, est: estimatesFor(city, nights, 1) }));
}

export function cityOverviewMetadata(city: City): Metadata {
  const rows = perLength(city);
  const url = `${SITE}/cost/${city.slug}`;
  const first = rows[0];
  const last = rows[rows.length - 1];
  const title = `${city.nameKR} 여행 경비·비용 총정리 · ${first.nights}박${first.nights + 1}일~${last.nights}박${last.nights + 1}일 1인 ${manwon(first.est.budget.total)}~ (${TITLE_YEAR}) | 트립비`;
  const description = `${city.nameKR} 여행 비용 얼마? 1인 알뜰 기준 ${rows.slice(0, 3).map(r => `${nightsLabel(r.nights)} ${manwon(r.est.budget.total)}`).join(' · ')}(왕복 항공 포함). 기간별·항목별 경비 표, 월별 경비와 날씨, 오늘 기준 실시간 항공권·숙소 최저가.`;
  return {
    title,
    description,
    keywords: [
      `${city.nameKR} 여행 경비`, `${city.nameKR} 여행 비용`, `${city.nameKR}여행비용`, `${city.nameKR}여행경비`,
      `${city.nameKR} 여행 예산`, `${city.nameKR} 물가`, `${city.nameKR} 하루 경비`,
    ],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
  };
}

export default function CityCostOverview({ city }: { city: City }) {
  const country = countryFor(city);
  const rows = perLength(city);
  const base = rows.find(r => r.nights === BASE_NIGHTS) ?? rows[0];
  const baseDays = base.nights + 1;
  const couple = estimatesFor(city, base.nights, 2);
  const ranking = fareMonths(country, city);
  const fareWords = fareSentence(ranking);
  const yearRound = tripMonths(country, city, base.nights);
  const tripWords = tripSentence(yearRound);
  const good = goodMonths(city);
  const avoid = cityAvoidNotes(city, country);
  const month = koreaMonth();
  const events = eventsOfCity(city.slug, koreaToday());
  const nature = natureOfYear(city.slug);
  const siblings = citiesOfCountry(country.code).filter(c => c.slug !== city.slug);
  const readyPlan = planForCity(city.slug);
  const fitBudget = BUDGET_AMOUNTS.find(a => a * 10000 >= base.est.budget.perPerson);
  const h1 = `${city.nameKR} 여행 경비·비용 총정리`;

  // What a day costs once you are there: everything except the flight.
  const perDay = (style: 'budget' | 'standard') =>
    Math.round((base.est[style].total - base.est[style].flight) / baseDays);
  const flightShare = Math.round((base.est.standard.flight / base.est.standard.total) * 100);

  const faq = [
    {
      q: `${city.nameKR}여행 경비는 얼마나 잡아야 하나요?`,
      a: `1인 알뜰 기준 ${rows.map(r => `${nightsLabel(r.nights)} ${manwon(r.est.budget.total)}`).join(', ')} 정도예요. 표준으로 다니면 ${nightsLabel(base.nights)}에 ${manwon(base.est.standard.total)}쯤 들어요. 모두 왕복 항공권을 포함한 트립비 추정치예요.`,
    },
    {
      q: `${city.nameKR} 여행 비용에서 항공권을 빼면 하루에 얼마 드나요?`,
      a: `${nightsLabel(base.nights)} 기준으로 숙소·식비·교통·입장료·쇼핑을 합쳐 1인 하루 알뜰 ${won(perDay('budget'))}, 표준 ${won(perDay('standard'))} 정도예요. 표준 기준 전체 경비의 약 ${flightShare}%가 항공권이에요.`,
    },
    ...(fareWords ? [{
      q: `${city.nameKR} 항공권은 언제가 가장 싼가요?`,
      a: `${fareWords} 인천 출발 1인 왕복, ${koDate(FARES_CHECKED_AT)} 조회 기준이고 설·추석 같은 연휴 출발은 더 비싸요. 오늘 가격은 이 페이지의 실시간 최저가에서 확인하세요.`,
    }] : []),
    {
      q: `${city.nameKR} 2인 여행 경비는 얼마인가요?`,
      a: `${nightsLabel(base.nights)} 2인 합계로 알뜰 ${manwon(couple.budget.total)}, 표준 ${manwon(couple.standard.total)} 정도예요. 방을 같이 써서 1인당 표준 ${manwon(couple.standard.perPerson)}으로, 혼자 갈 때(${manwon(base.est.standard.total)})보다 적게 들어요.`,
    },
    ...(good.length > 0 ? [{
      q: `${city.nameKR} 여행은 언제 가는 게 좋은가요?`,
      a: `날씨로 보면 ${monthsText(good)}을 추천해요.${avoid.length > 0 ? ` 피하면 좋은 때도 있어요. ${avoid.map(n => `${n.month + 1}월: ${noteText(n)}.`).join(' ')}` : ''}`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  const breakdown: { key: 'flight' | 'accommodation' | 'food' | 'localTransport' | 'activities' | 'shopping'; label: string }[] = [
    { key: 'flight', label: '✈️ 왕복 항공권' },
    { key: 'accommodation', label: `🏨 숙소 ${base.nights}박` },
    { key: 'food', label: '🍜 식비' },
    { key: 'localTransport', label: '🚇 현지 교통' },
    { key: 'activities', label: '🎟️ 투어·입장권' },
    { key: 'shopping', label: '🛍️ 쇼핑' },
  ];

  return (
    <SeoShell crumbs={[{ href: '/cost', label: '도시별 경비' }, { href: `/cost/${city.slug}`, label: `${city.nameKR} 여행 경비` }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{country.flag} {country.nameKR} · {city.nameKR} · {koMonth(COST_DATA_DATE)} 기준 추정</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{h1}</h1>
          <p className="text-slate-300 leading-relaxed break-keep">
            {city.nameKR} 여행 비용은 1인 {nightsLabel(base.nights)} 기준 알뜰하게 <strong className="text-emerald-300">{manwon(base.est.budget.total)}</strong>,
            보통 <strong className="text-indigo-300">{manwon(base.est.standard.total)}</strong>, 여유 있게 <strong className="text-amber-300">{manwon(base.est.luxury.total)}</strong> 정도예요.
            왕복 항공권을 포함한 금액이고, 항공권을 빼면 하루 {manwon(perDay('budget'))}~{manwon(perDay('standard'))}쯤 써요.
            {' '}둘이 가면 방을 나눠 써서 1인당 표준 <strong className="text-white">{manwon(couple.standard.perPerson)}</strong>으로 줄어요.
          </p>
        </header>

        {/* By trip length */}
        <section>
          <h2 className="text-xl font-bold mb-3">{city.nameKR} 기간별 여행 경비 (1인, 왕복 항공 포함)</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/60 text-xs text-slate-400">
                <tr><th className="text-left p-3">기간</th>{STYLES.map(st => <th key={st} className="text-right px-2 sm:px-3 py-3 whitespace-nowrap">{STYLE_KR[st]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map(r => (
                  <tr key={r.nights}>
                    <td className="p-3 break-keep">
                      <Link href={`/cost/${costSlug(city.slug, r.nights)}`} className="text-indigo-300 underline hover:text-indigo-200">{city.nameKR} {nightsLabel(r.nights)} 경비</Link>
                    </td>
                    {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(r.est[st].total)}</td>)}
                  </tr>
                ))}
                <tr>
                  <td className="p-3 break-keep">
                    <Link href={`/cost/${costSlug(city.slug, undefined, true)}`} className="text-indigo-300 underline hover:text-indigo-200">{city.nameKR} 2인 예산</Link>
                    <span className="text-[11px] text-slate-400"> · {nightsLabel(base.nights)} 2인 합계</span>
                  </td>
                  {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(couple[st].total)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400 mt-2 break-keep">
            1인은 방 하나를 혼자 쓰는 기준이에요. 항공권은 기간과 상관없이 한 번, 숙소와 현지 비용은 밤 수만큼 계산했어요.
          </p>
          <div className="mt-3"><CostSources country={country.code} city={city} /></div>
        </section>

        {readyPlan && (
          <Link href={`/course/${readyPlan.slug}`} className="block rounded-2xl border border-indigo-700/50 bg-indigo-950/30 px-5 py-4 text-sm hover:border-indigo-500">
            🗓️ <strong className="text-indigo-200">{city.nameKR} {nightsLabel(readyPlan.nights)} 완성 일정</strong>
            <span className="text-slate-300"> · 시간표, 입장료, 교통비를 공식 요금으로 확인해 넣었어요 →</span>
          </Link>
        )}

        {/* Breakdown for the base length */}
        <section>
          <h2 className="text-xl font-bold mb-3">{city.nameKR} 여행 경비 항목별 ({nightsLabel(base.nights)}, 1인)</h2>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/60 text-xs text-slate-400">
                <tr><th className="text-left p-3">항목</th>{STYLES.map(st => <th key={st} className="text-right px-2 sm:px-3 py-3 whitespace-nowrap">{STYLE_KR[st]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {breakdown.map(row => (
                  <tr key={row.key}>
                    <td className="p-3 text-slate-300">{row.label}</td>
                    {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(base.est[st][row.key])}</td>)}
                  </tr>
                ))}
                <tr className="font-bold bg-slate-800/40">
                  <td className="p-3 break-keep">합계</td>
                  {STYLES.map(st => <td key={st} className="px-2 sm:px-3 py-3 text-right tabular-nums whitespace-nowrap">{manwon(base.est[st].total)}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="text-sm text-slate-400 mt-3">
            <Link href={simulatorHref(city.slug, base.nights, 1, Math.round(base.est.standard.total / 10000) * 10000)} className="text-indigo-300 underline">예산 시뮬레이터</Link>에서 항공 등급·숙소·식비를 직접 바꿔 볼 수 있어요.
          </p>
        </section>

        {/* Live */}
        <section className="space-y-2">
          <h2 className="text-xl font-bold">오늘 기준 {city.nameKR} 항공권·숙소 실시간 최저가</h2>
          <p className="text-sm text-slate-400">3주 뒤 출발, {nightsLabel(base.nights)} 기준으로 마이리얼트립에서 조회한 최저가예요.</p>
          <LiveDeals city={city.slug} nights={base.nights} adults={1} budget={base.est.standard.total} placement={`seo-${city.slug}`} />
        </section>

        {/* When */}
        <section id="when" className="scroll-mt-20">
          <h2 className="text-xl font-bold mb-3">{city.nameKR} 월별 여행 경비와 날씨</h2>
          <p className="text-sm text-slate-300 mb-3 leading-relaxed break-keep">
            {good.length > 0 && <>날씨로 보면 <strong className="text-emerald-300">{monthsText(good)}</strong>이 좋아요. </>}{fareWords}{tripWords && ` ${tripWords}`}
          </p>
          <MonthTable city={city} fares={ranking} trip={yearRound} month={month - 1} />
          <p className="mt-2 text-sm"><Link href="/season" className="inline-block py-1 text-indigo-300 hover:text-indigo-200">다른 도시의 싼 달과 견주기 →</Link></p>
        </section>

        {(events.length > 0 || nature.length > 0) && (
          <section>
            <h2 className="text-xl font-bold mb-3">{city.nameKR} 여행 전에 알아 둘 날짜</h2>
            <TripDates events={events} nature={nature} />
          </section>
        )}

        {/* FAQ */}
        <section>
          <h2 className="text-xl font-bold mb-3">{city.nameKR} 여행 경비 자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4" open>
                <summary data-v={i + 1} className="font-semibold cursor-pointer">{f.q}</summary>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Internal links */}
        <section className="space-y-4 text-sm">
          <CompareLinks city={city} />
          {siblings.length > 0 && (
            <div>
              <h2 className="text-base font-bold mb-2">{country.nameKR} 다른 도시 여행 경비</h2>
              <div className="flex flex-wrap gap-2">
                {siblings.map(c => (
                  <Link key={c.slug} href={`/cost/${c.slug}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">{c.nameKR} 여행 경비</Link>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-3 text-xs">
            <Link href={`/country/${country.code.toLowerCase()}`} className="text-indigo-300 hover:text-indigo-200">{country.nameKR} 여행 경비 →</Link>
            {fitBudget && <Link href={budgetPath(fitBudget)} className="text-indigo-300 hover:text-indigo-200">{fitBudget}만원으로 갈 수 있는 해외여행 →</Link>}
            <Link href={`/season/${month}`} className="text-indigo-300 hover:text-indigo-200">{MONTH_KR[month - 1]} 해외여행 추천 →</Link>
          </div>
        </section>
      </article>
    </SeoShell>
  );
}
