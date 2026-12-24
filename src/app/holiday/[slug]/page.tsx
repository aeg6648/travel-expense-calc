import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import { OG_IMAGES } from '@/lib/og';
import { SITE } from '@/lib/seo';
import { manwon } from '@/lib/estimate';
import { simulatorHref } from '@/lib/plan';
import { ZONE_KR } from '@/lib/fares';
import {
  HOLIDAY_TRIPS, WEEKDAY_KR, ZONES, FARES_CHECKED_AT,
  cheapestWithin, cityFares, dayLabel, daysOf, getHolidayTrip, isOff, plansFor, weekdayOf, zoneDays, zoneRange,
  type CityFares, type DepartureFare,
} from '@/lib/holiday-trips';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return HOLIDAY_TRIPS.map(h => ({ slug: h.slug }));
}

/** Long-haul rows shown before "더 보기". */
const FAR_SHOWN = 12;

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;
const times = (x: number) => `${x.toFixed(1)}배`;
const checked = `${Number(FARES_CHECKED_AT.slice(0, 4))}년 ${Number(FARES_CHECKED_AT.slice(5, 7))}월 ${Number(FARES_CHECKED_AT.slice(8))}일`;

/** Colour by how far a fare is above an ordinary day. */
function tone(factor: number | null): string {
  if (factor === null) return 'text-slate-400';
  if (factor <= 1.05) return 'text-emerald-300';
  if (factor <= 1.25) return 'text-slate-200';
  if (factor <= 1.5) return 'text-amber-300';
  return 'text-rose-300';
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const h = getHolidayTrip((await params).slug);
  if (!h) return {};
  const near = cityFares(h).filter(c => c.zone !== 'far').slice(0, 3);
  const title = `${h.year} ${h.name} 해외여행 항공권 가격 · 도시별 싼 출발일 (${md(h.start)}~${md(h.end)}) | 트립비`;
  const description = `${h.year}년 ${h.name} ${dayLabel(h.start)}~${dayLabel(h.end)}. 도시별 왕복 항공권을 출발일마다 비교했어요. ${near.map(c => `${c.label} ${manwon(c.cheapest.fare)}(${md(c.cheapest.date)})`).join(' · ')}. 연차 며칠이면 얼마나 싸지는지까지.`;
  const url = `${SITE}/holiday/${h.slug}`;
  return {
    title,
    description,
    keywords: [`${h.year} ${h.name}`, `${h.name} 해외여행`, `${h.name} 항공권`, `${h.name} 여행지 추천`, `${h.year} ${h.name} 항공권 가격`],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
  };
}

function Cell({ c, d }: { c: CityFares; d: DepartureFare | null }) {
  if (!d) return <td className="px-1.5 sm:px-3 py-2.5 text-right text-slate-400">-</td>;
  const factor = c.ordinary ? d.fare / c.ordinary : null;
  return (
    <td className="px-1.5 sm:px-3 py-2.5 text-right whitespace-nowrap">
      <Link href={simulatorHref(c.city.slug, c.nights, 1, undefined, d.date)} className="block hover:underline">
        <span className={`font-semibold tabular-nums ${tone(factor)}`}>{manwon(d.fare).replace('만원', '만')}</span>
        <span className="block text-[11px] text-slate-400">{md(d.date)} {WEEKDAY_KR[weekdayOf(d.date)]}</span>
      </Link>
    </td>
  );
}

function CityTable({ rows, leaves }: { rows: CityFares[]; leaves: number[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-800">
      <table className="w-full text-sm">
        <thead className="bg-slate-800/60 text-xs text-slate-400">
          <tr>
            <th scope="col" className="text-left px-2.5 sm:px-3 py-3">도시</th>
            {leaves.map(n => <th key={n} scope="col" className="text-right px-1.5 sm:px-3 py-3 whitespace-nowrap">연차 {n}일</th>)}
            <th scope="col" className="text-right px-1.5 sm:px-3 py-3 whitespace-nowrap">평소</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-800">
          {rows.map(c => (
            <tr key={c.city.slug}>
              <th scope="row" className="text-left font-normal px-2.5 sm:px-3 py-2.5 break-keep">
                <Link href={`/cost/${c.city.slug}`} className="text-indigo-300 underline hover:text-indigo-200">{c.label}</Link>
                <span className="block text-[11px] text-slate-400">{c.nights}박{c.direct ? ' 직항' : ''}</span>
              </th>
              {leaves.map(n => <Cell key={n} c={c} d={cheapestWithin(c, n)} />)}
              <td className="px-1.5 sm:px-3 py-2.5 text-right text-slate-400 tabular-nums whitespace-nowrap">{c.ordinary ? manwon(c.ordinary).replace('만원', '만') : '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function HolidayPage({ params }: Props) {
  const h = getHolidayTrip((await params).slug);
  if (!h) notFound();
  const cities = cityFares(h);
  const zones = zoneDays(h);
  const dates = daysOf(h);
  const plans = plansFor(h);
  const label = `${h.year} ${h.name}`;

  const byZone = ZONES.map(z => {
    const rows = cities.filter(c => c.zone === z);
    const min = Math.min(...rows.flatMap(c => c.days.map(d => d.leave)));
    return { z, rows, leaves: [min, min + 1, min + 2], range: zoneRange(zones[z]) };
  }).filter(x => x.rows.length > 0);

  // The answer people come for, one line per region, from the numbers themselves.
  const verdicts = byZone.filter(x => x.range).map(x => {
    const { high, low } = x.range!;
    const text = high.factor < 1.1
      ? '연휴에도 평소와 비슷해요.'
      : `${dayLabel(high.date)} 출발이 평소의 ${times(high.factor)}로 가장 비싸고, ${dayLabel(low.date)}은 ${low.factor <= 1.05 ? '평소 수준이에요' : `${times(low.factor)}로 가장 덜 올라요`}.`;
    return { zone: ZONE_KR[x.z], text };
  });

  // Cheapest cities for each amount of leave, over the routes of up to seven hours.
  const near = cities.filter(c => c.zone !== 'far');
  const best = [0, 1, 2, 3].flatMap(n => {
    const hits = near
      .flatMap(c => { const d = cheapestWithin(c, n); return d && d.leave === n ? [{ c, d }] : []; })
      .sort((a, b) => a.d.fare - b.d.fare);
    return hits.length >= 3 ? [{ n, top: hits.slice(0, 3) }] : [];
  }).slice(0, 3);

  const calm = near.filter(c => c.ordinary && c.cheapest.leave <= 2 && c.cheapest.fare <= c.ordinary * 1.05).slice(0, 6);
  const longest = plans.filter(p => p.leave > 0).reduce<(typeof plans)[number] | null>((a, b) => (!a || b.plan.days / b.leave > a.plan.days / a.leave ? b : a), null);

  const faq = [
    {
      q: `${label}는 언제인가요?`,
      a: `${dayLabel(h.start)}부터 ${dayLabel(h.end)}까지예요. ${h.shape}`,
    },
    {
      q: `${h.name} 항공권은 언제 출발해야 싼가요?`,
      a: `${verdicts.map(v => `${v.zone}: ${v.text}`).join(' ')} ${checked}에 조회한 인천 출발 왕복 최저가 기준이에요.`,
    },
    ...(near.length ? [{
      q: `${h.name}에 가장 싸게 갈 수 있는 해외 도시는 어디인가요?`,
      a: `조회한 가까운 도시 중에서는 ${near.slice(0, 5).map(c => `${c.label} ${manwon(c.cheapest.fare)}(${dayLabel(c.cheapest.date)} 출발, ${c.nights}박)`).join(', ')} 순이에요. 1인 왕복 항공권만의 금액이에요.`,
    }] : []),
    ...(longest ? [{
      q: `${h.name}에 연차를 붙이면 며칠까지 쉴 수 있나요?`,
      a: `${plans.map(p => (p.leave ? `연차 ${p.leave}일이면 ${p.plan.days}일` : `연차 없이 ${p.plan.days}일`)).join(', ')}이에요. 연차 하루당 가장 많이 쉬는 방법은 ${longest.leave}일을 써서 ${dayLabel(longest.plan.start)}부터 ${dayLabel(longest.plan.end)}까지 ${longest.plan.days}일을 쉬는 거예요.`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };

  return (
    <SeoShell crumbs={[{ href: '/holiday', label: '연휴별 항공권' }, { href: `/holiday/${h.slug}`, label }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{dayLabel(h.start)} ~ {dayLabel(h.end)} · 요금 조회 {checked}</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{label} 해외여행, 언제 출발하면 쌀까?</h1>
          <p className="text-slate-300 leading-relaxed break-keep">{h.shape}</p>
          <ul className="text-sm text-slate-300 space-y-1.5">
            {verdicts.map(v => (
              <li key={v.zone} className="break-keep"><strong className="text-slate-100">{v.zone}</strong> {v.text}</li>
            ))}
          </ul>
        </header>

        {best.length > 0 && (
          <section>
            <h2 className="sr-only">연차별 가장 싼 항공권</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {best.map(({ n, top }) => (
                <div key={n} className="rounded-2xl border border-slate-700 bg-slate-800/60 px-4 py-3">
                  <h3 className="text-sm font-bold text-indigo-200">{n ? `연차 ${n}일이면` : '연차 없이'}</h3>
                  <ol className="mt-1 divide-y divide-slate-700/60">
                    {top.map(({ c, d }) => (
                      <li key={c.city.slug}>
                        <Link href={simulatorHref(c.city.slug, c.nights, 1, undefined, d.date)} className="flex items-baseline justify-between gap-3 py-2 hover:text-white">
                          <span className="min-w-0">
                            <span className="font-semibold">{c.label}</span>
                            <span className="block text-[11px] text-slate-400">{md(d.date)} {WEEKDAY_KR[weekdayOf(d.date)]} ~ {md(d.back)} {WEEKDAY_KR[weekdayOf(d.back)]}</span>
                          </span>
                          <span className="text-lg font-black tabular-nums whitespace-nowrap">{manwon(d.fare)}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 mt-2">일본·대만·중국·동남아 도시의 1인 왕복 최저가예요. 누르면 그 날짜로 전체 예산을 짤 수 있어요.</p>
          </section>
        )}

        <section>
          <h2 className="text-xl font-bold mb-1">출발일별 항공권, 평소의 몇 배?</h2>
          <p className="text-sm text-slate-400 mb-3">1.0이면 연휴가 아닌 날과 같은 요금이에요.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-[13px]">
              <thead className="bg-slate-800/60 text-[11px] text-slate-400">
                <tr>
                  <th scope="col" className="text-left px-2 py-2">출발일</th>
                  {dates.map(d => (
                    <th key={d} scope="col" className={`px-1 py-2 text-center font-semibold whitespace-nowrap ${isOff(d) ? 'text-rose-300' : ''}`}>
                      {md(d)}<span className="block font-normal">{WEEKDAY_KR[weekdayOf(d)]}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {byZone.map(x => (
                  <tr key={x.z}>
                    <th scope="row" className="text-left font-normal px-2 py-2.5 text-slate-300 break-keep">{ZONE_KR[x.z]}</th>
                    {zones[x.z].map(d => <td key={d.date} className={`px-1 py-2.5 text-center tabular-nums ${tone(d.factor)}`}>{d.factor === null ? '-' : d.factor.toFixed(1)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">빨간 날짜는 쉬는 날이에요. 권역별 여러 노선의 중간값이에요.</p>
        </section>

        {byZone.map(x => (
          <section key={x.z}>
            <h2 className="text-xl font-bold mb-1">{h.name} {ZONE_KR[x.z]} 항공권: 연차별 가장 싼 출발일</h2>
            <p className="text-sm text-slate-400 mb-3">왕복 1인. 날짜는 출발일이고, 누르면 그 날짜로 예산을 짜요.</p>
            <CityTable rows={x.z === 'far' ? x.rows.slice(0, FAR_SHOWN) : x.rows} leaves={x.leaves} />
            {x.z === 'far' && x.rows.length > FAR_SHOWN && (
              <details className="mt-3">
                <summary className="cursor-pointer text-sm text-indigo-300 py-2">장거리 {x.rows.length - FAR_SHOWN}곳 더 보기</summary>
                <div className="mt-2"><CityTable rows={x.rows.slice(FAR_SHOWN)} leaves={x.leaves} /></div>
              </details>
            )}
          </section>
        ))}

        {calm.length > 0 && (
          <section className="rounded-2xl border border-emerald-800/50 bg-emerald-950/20 p-5">
            <h2 className="text-lg font-bold mb-2">연휴인데 평소 요금인 곳</h2>
            <p className="text-sm text-slate-300 break-keep">연차 2일 안에서 평소 요금으로 다녀올 수 있어요: {calm.map(c => `${c.label}(${dayLabel(c.cheapest.date)} 출발 ${manwon(c.cheapest.fare)})`).join(', ')}.</p>
          </section>
        )}

        {plans.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-3">{h.name}에 연차를 붙이면</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              {plans.map(p => (
                <li key={p.leave} className="rounded-xl border border-slate-800 bg-slate-800/40 px-4 py-3">
                  <strong className="text-slate-100">{p.leave ? `연차 ${p.leave}일 → ${p.plan.days}일` : `연차 없이 ${p.plan.days}일`}</strong>
                  <span className="block text-slate-400 mt-0.5">{dayLabel(p.plan.start)} ~ {dayLabel(p.plan.end)}</span>
                  {p.leave > 0 && <span className="block text-[11px] text-slate-400 mt-0.5">쉬는 날 {p.plan.leave.map(md).join(', ')}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h2 className="text-xl font-bold mb-3">자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4" open>
                <summary data-v={i + 1} className="font-semibold cursor-pointer break-keep">{f.q}</summary>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-base font-bold">다른 연휴 항공권</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {HOLIDAY_TRIPS.filter(o => o.slug !== h.slug).map(o => (
              <Link key={o.slug} href={`/holiday/${o.slug}`} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">{o.name} ({md(o.start)}~{md(o.end)})</Link>
            ))}
            <Link href="/holiday" className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500">연휴·연차 한눈에</Link>
          </div>
        </section>

        <p className="text-[11px] text-slate-400 leading-relaxed break-keep">
          요금은 {checked} 마이리얼트립 요금 달력에서 조회한 인천 출발 일반석 왕복 최저가(성인 1인, 세금과 카드 할인 포함)예요. 표에 적힌 숙박 일수로 다녀오는 일정이고, 연차는 출발일과 귀국일을 포함해 세었어요. 좌석이 팔리면서 계속 바뀌니 예약 전에 다시 확인하세요. 공휴일은 우주항공청 {h.year}년 월력요항 기준이에요.
        </p>
      </article>
    </SeoShell>
  );
}