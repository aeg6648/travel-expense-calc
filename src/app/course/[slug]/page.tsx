import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import LiveDeals from '@/components/LiveDeals';
import { SITE, costSlug, estimatesFor, nightsLabel } from '@/lib/seo';
import { getCity } from '@/lib/destinations';
import { manwon, won } from '@/lib/estimate';
import { simulatorHref } from '@/lib/plan';
import { goLink, mrtStaySearchUrl, mrtTourSearchUrl } from '@/lib/affiliate';
import {
  TRIP_PLANS, PLAN_CHECKED_AT, PLAN_FX,
  getPlan, confirmedTotal, planSources, formatLocal, toKRW,
  type PlanStop,
} from '@/lib/trip-plans';

// Ready-made itineraries. Prices and hours come from src/lib/trip-plans.ts,
// where each one carries the page it was read from. Lodging and food on this
// page come from the cost model and are labelled as estimates.

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return TRIP_PLANS.map(p => ({ slug: p.slug }));
}

function resolve(slug: string) {
  const plan = getPlan(slug);
  if (!plan) return null;
  const city = getCity(plan.citySlug);
  if (!city) return null;
  return { plan, city };
}

function koDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

function costLabel(stop: PlanStop): string | null {
  if (!stop.cost) return null;
  return stop.cost.text ?? formatLocal(stop.cost.amount, stop.cost.cur);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) return {};
  const { plan, city } = r;
  const label = nightsLabel(plan.nights);
  const url = `${SITE}/course/${plan.slug}`;
  const total = confirmedTotal(plan);
  const title = `${city.nameKR} ${label} 일정·코스 완성본 · 시간표·입장료·교통비 | 트립비`;
  const description = `${plan.summary} 입장료와 교통비는 ${koDate(PLAN_CHECKED_AT)}에 공식 요금으로 확인했고, 이 일정의 교통·입장료는 1인 ${formatLocal(total, plan.cur)}(약 ${won(toKRW(total, plan.cur))})이에요.`;
  return {
    title,
    description,
    keywords: [
      `${city.nameKR} ${label} 일정`, `${city.nameKR} ${label} 코스`, `${city.nameKR} ${plan.nights}박${plan.nights + 1}일 일정`,
      `${city.nameKR} 여행 코스`, `${city.nameKR} 자유여행 일정`, `${city.nameKR} 입장료`,
    ],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B', modifiedTime: PLAN_CHECKED_AT },
  };
}

export default async function CoursePage({ params }: Props) {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();
  const { plan, city } = r;
  const label = nightsLabel(plan.nights);
  const days = plan.nights + 1;
  const h1 = `${city.nameKR} ${label} 완성 일정`;
  const total = confirmedTotal(plan);
  const est = estimatesFor(city, plan.nights, 1);
  const sources = planSources(plan);
  const others = TRIP_PLANS.filter(p => p.slug !== plan.slug);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '트립비', item: SITE },
          { '@type': 'ListItem', position: 2, name: '완성 일정', item: `${SITE}/course` },
          { '@type': 'ListItem', position: 3, name: h1, item: `${SITE}/course/${plan.slug}` },
        ],
      },
      {
        '@type': 'Article',
        headline: h1,
        description: plan.summary,
        inLanguage: 'ko-KR',
        datePublished: PLAN_CHECKED_AT,
        dateModified: PLAN_CHECKED_AT,
        mainEntityOfPage: `${SITE}/course/${plan.slug}`,
        author: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
        publisher: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
      },
    ],
  };

  return (
    <SeoShell crumbs={[{ href: '/course', label: '완성 일정' }, { href: `/course/${plan.slug}`, label: h1 }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{city.nameKR} · {label} · {koDate(PLAN_CHECKED_AT)} 확인</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{h1}</h1>
          <p className="text-slate-300 leading-relaxed break-keep">{plan.summary}</p>
          <p className="text-sm text-slate-400 leading-relaxed break-keep">
            입장료와 교통비는 운영사·관공서 페이지에서 직접 읽은 금액이고, 항목마다 출처를 달았어요.
            공식 페이지에 적혀 있지 않은 것은 적혀 있지 않다고 썼어요. 숙소는 {plan.base}에 잡는 것을 기준으로 짰어요.
          </p>
        </header>

        {/* Cost summary */}
        <section className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
          <h2 className="text-lg font-bold mb-3">이 일정에 드는 돈 (1인)</h2>
          <dl className="divide-y divide-slate-800 text-sm">
            <div className="py-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-slate-300">교통·입장료 <span className="text-[11px] text-emerald-300">공식 요금 확인</span></dt>
              <dd className="font-bold text-white">{formatLocal(total, plan.cur)} <span className="font-normal text-slate-400">· 약 {won(toKRW(total, plan.cur))}</span></dd>
            </div>
            <div className="py-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-slate-300">숙소 {plan.nights}박 <span className="text-[11px] text-slate-500">추정</span></dt>
              <dd className="text-slate-200">알뜰 {manwon(est.budget.accommodation)} ~ 표준 {manwon(est.standard.accommodation)}</dd>
            </div>
            <div className="py-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-slate-300">식비 {days}일 <span className="text-[11px] text-slate-500">추정</span></dt>
              <dd className="text-slate-200">알뜰 {manwon(est.budget.food)} ~ 표준 {manwon(est.standard.food)}</dd>
            </div>
            <div className="py-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <dt className="text-slate-300">왕복 항공권</dt>
              <dd><a href="#live" className="text-indigo-300 underline">오늘 기준 실시간 최저가 보기 ↓</a></dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 mt-3 leading-relaxed break-keep">
            교통·입장료 합계에 넣지 않은 것: {plan.notIncluded.join(', ')}.
            환율은 {PLAN_FX.date} open.er-api.com 기준이에요. 숙소와 식비는 트립비 물가 모델 추정치라 실제와 다를 수 있어요.
          </p>
        </section>

        {/* Day by day */}
        {plan.days.map((day, di) => (
          <section key={day.title} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
            <h2 className="text-lg font-bold mb-4"><span className="text-indigo-300">Day {di + 1}</span> · {day.title}</h2>
            <ol className="space-y-5">
              {day.stops.map(stop => {
                const label2 = costLabel(stop);
                const cost = stop.cost;
                const showKRW = cost && cost.amount > 0 && !cost.text;
                return (
                  <li key={`${stop.time}-${stop.title}`} className="grid grid-cols-[3.5rem_1fr] gap-3">
                    <span className="text-xs text-slate-400 tabular-nums pt-0.5">{stop.time}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                        <h3 className="font-semibold text-slate-100 break-keep">{stop.title}</h3>
                        {label2 && (
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${cost?.counted === false ? 'border-slate-700 text-slate-400' : 'border-emerald-700/60 text-emerald-200'}`}>
                            {label2}{showKRW && cost ? ` · 약 ${won(toKRW(cost.amount, cost.cur))}` : ''}{cost?.counted === false ? ' · 합계 제외' : ''}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-300 mt-1 leading-relaxed break-keep">{stop.body}</p>
                      {stop.hours && <p className="text-xs text-slate-400 mt-1">🕘 {stop.hours}</p>}
                      {stop.caution && <p className="text-xs text-amber-300 mt-1 break-keep">⚠️ {stop.caution}</p>}
                      {stop.src && (
                        <p className="text-[11px] text-slate-500 mt-1">
                          출처: <a href={stop.src.url} target="_blank" rel="noopener nofollow" className="underline hover:text-slate-300">{stop.src.label}</a>
                          {!stop.src.official && <span className="ml-1 text-amber-400/80">(비공식)</span>}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}

        {/* Notices */}
        <section className="rounded-2xl border border-amber-800/50 bg-amber-950/20 p-5">
          <h2 className="text-lg font-bold mb-3">가기 전에 확인할 것 (2027년 3월까지)</h2>
          <ul className="space-y-2 text-sm text-slate-200 list-disc list-inside">
            {plan.notices.map(n => <li key={n} className="break-keep">{n}</li>)}
          </ul>
        </section>

        {/* Extras */}
        {plan.extras.length > 0 && (
          <section className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
            <h2 className="text-lg font-bold mb-3">패스·추가 정보</h2>
            <ul className="space-y-3 text-sm text-slate-300">
              {plan.extras.map(e => (
                <li key={e.text} className="break-keep">
                  {e.text}{' '}
                  <a href={e.src.url} target="_blank" rel="noopener nofollow" className="text-[11px] text-slate-500 underline hover:text-slate-300">{e.src.label}</a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Live prices */}
        <section id="live" className="scroll-mt-24 space-y-3">
          <h2 className="text-lg font-bold">{city.nameKR} 항공권·숙소 오늘 최저가</h2>
          <LiveDeals city={city.slug} nights={plan.nights} adults={1} budget={est.standard.total} placement={`course-${plan.slug}`} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            <a href={goLink(mrtStaySearchUrl(city.keyword, undefined, undefined, 1), `course-${plan.slug}-stay`)} rel="sponsored noopener" target="_blank" className="p-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-indigo-500">🏨 {city.nameKR} 숙소 보기</a>
            <a href={goLink(mrtTourSearchUrl(city.keyword), `course-${plan.slug}-tour`)} rel="sponsored noopener" target="_blank" className="p-3 rounded-xl bg-slate-900 border border-slate-700 hover:border-indigo-500">🎟️ {city.nameKR} 투어·입장권 보기</a>
          </div>
        </section>

        {/* Next steps */}
        <section className="flex flex-wrap gap-3 text-sm">
          <Link href={simulatorHref(city.slug, plan.nights, 1)} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">내 예산에 맞춰 조정하기 →</Link>
          <Link href={`/cost/${costSlug(city.slug, plan.nights)}`} className="px-4 py-2 rounded-xl border border-slate-600 text-slate-200">{city.nameKR} {label} 경비 자세히</Link>
          {others.map(p => {
            const c = getCity(p.citySlug);
            return c ? <Link key={p.slug} href={`/course/${p.slug}`} className="px-4 py-2 rounded-xl border border-slate-600 text-slate-200">{c.nameKR} {nightsLabel(p.nights)} 일정</Link> : null;
          })}
        </section>

        {/* Sources */}
        <section>
          <h2 className="text-sm font-bold text-slate-400 mb-2">출처 ({koDate(PLAN_CHECKED_AT)} 확인)</h2>
          <ul className="text-[11px] text-slate-500 space-y-1">
            {sources.map(s => (
              <li key={s.url} className="break-all">
                <a href={s.url} target="_blank" rel="noopener nofollow" className="underline hover:text-slate-300">{s.label}</a>
                {!s.official && <span className="ml-1 text-amber-400/80">(비공식)</span>}
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-slate-600 mt-2 break-keep">요금과 운영 시간은 예고 없이 바뀔 수 있어요. 가기 전에 각 공식 페이지에서 다시 확인하세요.</p>
        </section>
      </article>
    </SeoShell>
  );
}
