import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import {
  SITE, BUDGET_AMOUNTS, BUDGET_NIGHTS, COST_DATA_DATE, MONTH_KR, NIGHT_VARIANTS, STYLES, STYLE_KR, TITLE_YEAR,
  parseBudgetSlug, allBudgetSlugs, affordable, budgetBaseNights, budgetCities, budgetPath, costSlug, countryFor, estimatesFor, nightsLabel,
  type BudgetMatch,
} from '@/lib/seo';
import { CITIES, getCity } from '@/lib/destinations';
import { manwon } from '@/lib/estimate';
import { goodMonths } from '@/lib/month-facts';
import { koDate, koMonth, monthsText } from '@/lib/ko';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { koreaMonth } from '@/lib/season';
import { simulatorHref } from '@/lib/plan';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allBudgetSlugs().map(slug => ({ slug }));
}

/** The page's facts that do not depend on the current month. */
function resolve(slug: string) {
  const b = parseBudgetSlug(slug);
  if (!b) return null;
  const nights = b.nights ?? budgetBaseNights(b.amount);
  return { amount: b.amount, variant: b.nights, nights, reach: budgetCities(b.amount, nights) };
}

const costHref = (slug: string, nights: number) => `/cost/${NIGHT_VARIANTS.includes(nights) ? costSlug(slug, nights) : slug}`;

/** Cheapest trips there are, for a budget that allows none. */
function nearest(nights: number) {
  return CITIES.map(city => {
    return { city, total: Math.min(...budgetMonths(city.slug, nights)) };
  }).sort((a, b) => a.total - b.total).slice(0, 8);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) return {};
  const { amount, variant, nights, reach } = r;
  const url = `${SITE}${budgetPath(amount, variant)}`;
  // Names people know, the ones that use most of the budget first.
  const top = reach.filter(c => c.city.popular).slice(-5).reverse().map(c => c.city.nameKR).join('·');
  const title = reach.length === 0
    ? `${amount}만원 해외여행 가능할까? 가장 적게 드는 도시와 모자란 금액 ${TITLE_YEAR} | 트립비`
    : variant
      ? `${amount}만원 ${nightsLabel(nights)} 해외여행 추천 ${TITLE_YEAR} · 갈 수 있는 도시 ${reach.length}곳 | 트립비`
      : `${amount}만원 해외여행 추천 ${TITLE_YEAR} · 1인 예산으로 갈 수 있는 곳 ${reach.length}곳 | 트립비`;
  const description = reach.length === 0
    ? `1인 ${amount}만원(왕복 항공 포함)으로 갈 수 있는 해외여행지는 트립비 추정으로 아직 없어요. 가장 적게 드는 도시 순서와 얼마가 더 필요한지, 항공권이 싼 달을 정리했어요.`
    : `1인 ${amount}만원(왕복 항공 포함)으로 ${nightsLabel(nights)} 갈 수 있는 해외여행지 ${reach.length}곳. ${top} 등 도시별 항공·숙소·식비 예상 경비와 달마다 갈 수 있는 곳을 정리했어요.`;
  return { title, description, alternates: { canonical: url }, openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' } };
}

function Card({ m, amount, nights, good }: { m: BudgetMatch; amount: number; nights: number; good: boolean }) {
  const left = amount * 10000 - m.est.total;
  return (
    <li className="rounded-2xl border border-slate-700 bg-slate-800/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <Link href={costHref(m.city.slug, nights)} className="font-bold text-white hover:text-indigo-300">{m.country.flag} {m.city.nameKR}</Link>
          {good && <p className="text-xs text-emerald-300">지금 가기 좋은 때</p>}
        </div>
        <div className="text-right">
          <p className="font-bold">{manwon(m.est.total)}</p>
          <p className="text-xs text-slate-300">{left < 10_000 ? '예산에 딱 맞아요' : `${manwon(left)} 남음`}</p>
        </div>
      </div>
      <p className="text-xs text-slate-300 mt-2 leading-relaxed">항공 {manwon(m.est.flight)} · 숙소 {manwon(m.est.accommodation)} · 식비 {manwon(m.est.food)} · 기타 {manwon(m.est.localTransport + m.est.activities + m.est.shopping)}</p>
      <div className="flex gap-4 mt-1 text-xs">
        <Link href={costHref(m.city.slug, nights)} className="py-2 text-indigo-300 hover:text-indigo-200">상세 경비·실시간 최저가 →</Link>
        <Link href={simulatorHref(m.city.slug, nights, 1, amount * 10000)} className="py-2 text-slate-300 hover:text-white">시뮬레이터</Link>
      </div>
    </li>
  );
}

export default async function BudgetPage({ params }: Props) {
  const { slug } = await params;
  const r = resolve(slug);
  if (!r) notFound();
  const { amount, variant, nights, reach } = r;
  // The base page already shows this length, or the length allows no city at all.
  if (variant && budgetPath(amount, variant) === `/budget/${amount}`) permanentRedirect(`/budget/${amount}`);

  const month = koreaMonth();
  const now = affordable(amount, nights, month - 1);
  const later = reach.filter(c => !now.some(m => m.city.slug === c.city.slug));
  const best = now.filter(m => goodMonths(m.city).includes(month - 1));
  const label = nightsLabel(nights);
  const h1 = reach.length === 0 ? `${amount}만원으로 해외여행, 갈 수 있을까?` : variant ? `${amount}만원으로 ${label} 해외여행 가능한 곳` : `${amount}만원으로 갈 수 있는 해외여행지`;
  const idx = BUDGET_AMOUNTS.indexOf(amount);
  const lower = BUDGET_AMOUNTS[idx - 1];
  const higher = BUDGET_AMOUNTS[idx + 1];
  const lengths = BUDGET_NIGHTS.filter(n => n === nights || budgetCities(amount, n).length > 0);
  const groups = [...STYLES].reverse().map(style => ({ style, list: now.filter(m => m.style === style) })).filter(g => g.list.length > 0);
  const close = reach.length === 0 ? nearest(2) : [];

  // Two questions people ask about any amount, answered from the model.
  const europe = CITIES.filter(c => countryFor(c).region === '유럽')
    .map(city => ({ city, total: Math.min(...budgetMonths(city.slug, 4)) }))
    .sort((a, b) => a.total - b.total);
  const europeFits = europe.filter(e => e.total <= amount * 10000);
  const longest = ['osaka', 'danang', 'bangkok'].map(s => getCity(s)!).map(city => {
    const { budget } = estimatesFor(city, 1, 1);
    return { city, nights: Math.floor((amount * 10000 - budget.flight) / (budget.total - budget.flight)) };
  }).filter(x => x.nights >= 2);
  const faq = variant ? [] : [
    {
      q: `${amount}만원으로 유럽 여행도 갈 수 있나요?`,
      a: europeFits.length > 0
        ? `항공권이 싼 달에 4박 5일로 알뜰하게 다니면 ${europeFits.slice(0, 4).map(e => e.city.nameKR).join(', ')}${europeFits.length > 4 ? ` 등 유럽 ${europeFits.length}개 도시에 갈 수 있어요` : '에 갈 수 있어요'}. 가장 적게 드는 ${europe[0].city.nameKR} 기준으로 약 ${manwon(europe[0].total)}이에요(1인, 왕복 항공 포함).`
        : `아직 어려워요. 유럽에서 가장 적게 드는 ${europe[0].city.nameKR}도 4박 5일 알뜰 기준 약 ${manwon(europe[0].total)}이라 ${manwon(europe[0].total - amount * 10000)}이 더 필요해요(1인, 왕복 항공 포함, 항공권이 싼 달).`,
    },
    ...(longest.length > 0 ? [{
      q: `${amount}만원이면 며칠까지 다녀올 수 있나요?`,
      a: `알뜰 여행 기준으로 ${longest.map(x => `${x.city.nameKR} ${x.nights > 14 ? '2주 이상' : `${x.nights}박 ${x.nights + 1}일`}`).join(', ')}까지 계산돼요. 항공권은 1년의 중간 가격으로 잡았어요.`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      ...(now.length > 0 ? [{
        '@type': 'ItemList',
        name: h1,
        itemListElement: now.slice(0, 20).map((m, i) => ({ '@type': 'ListItem', position: i + 1, name: m.city.nameKR, url: `${SITE}${costHref(m.city.slug, nights)}` })),
      }] : []),
      ...(faq.length > 0 ? [{ '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }] : []),
    ],
  };
  const chip = 'px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500';

  return (
    <SeoShell crumbs={[{ href: `/budget/${amount}`, label: `${amount}만원 해외여행` }, ...(variant ? [{ href: budgetPath(amount, variant), label: nightsLabel(variant) }] : [])]}>
      {jsonLd['@graph'].length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />}
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">1인 · 왕복 항공권 포함 · {koMonth(COST_DATA_DATE)} 기준 추정</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{h1}</h1>
          {reach.length > 0 ? (
            <p className="text-slate-300 leading-relaxed break-keep">
              1인 {amount}만원이면 {label} 기준 <strong className="text-white">{reach.length}개 도시</strong>에 갈 수 있어요.
              {later.length > 0 && now.length > 0 && <> {MONTH_KR[month - 1]}에 떠나면 {now.length}곳이고, 나머지 {later.length}곳은 항공권이 싼 달에 가능해요.</>}
              {now.length === 0 && <> 다만 {MONTH_KR[month - 1]} 항공권은 비싸서, 모두 더 싼 달에 떠나야 가능해요.</>}
              {' '}가장 적게 드는 곳은 {reach[0].city.nameKR}이고, 싼 달에 알뜰하게 다니면 {manwon(reach[0].lowest)}이에요.
              {best.length > 0 && <> 지금 {MONTH_KR[month - 1]}에 날씨까지 좋은 곳은 {best.slice(0, 4).map(m => m.city.nameKR).join(', ')}예요.</>}
            </p>
          ) : (
            <p className="text-slate-300 leading-relaxed break-keep">
              왕복 항공권을 포함하면 1인 {amount}만원으로 갈 수 있는 해외여행지는 트립비 추정으로 아직 없어요.
              가장 적게 드는 곳은 {close[0].city.nameKR} 2박 3일이고, 항공권이 싼 달에 알뜰하게 다녀도 {manwon(close[0].total)}이라 <strong className="text-white">{manwon(close[0].total - amount * 10000)}이 모자라요</strong>.
            </p>
          )}
          {lengths.length > 1 && (
            <nav aria-label="여행 기간" className="flex flex-wrap gap-2 text-sm">
              {lengths.map(n => (
                <Link key={n} href={budgetPath(amount, n)} aria-current={n === nights ? 'page' : undefined} className={`px-3 py-2 rounded-lg border ${n === nights ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>{nightsLabel(n)}</Link>
              ))}
            </nav>
          )}
        </header>

        {close.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-3">가장 적게 드는 해외여행 (2박 3일)</h2>
            <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-700 text-sm">
              {close.map(c => (
                <li key={c.city.slug} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={costHref(c.city.slug, 2)} className="font-semibold text-indigo-300 underline">{countryFor(c.city).flag} {c.city.nameKR}</Link>
                  <span className="text-right"><span className="font-bold">{manwon(c.total)}</span> <span className="text-slate-300">({manwon(c.total - amount * 10000)} 더 필요)</span></span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed break-keep">1인 알뜰 여행, 항공권이 가장 싼 달 기준이에요.</p>
          </section>
        )}

        {groups.map(g => (
          <section key={g.style}>
            <h2 className="text-xl font-bold mb-3">{MONTH_KR[month - 1]}에 {g.style === 'budget' ? '알뜰하게' : `${STYLE_KR[g.style]}으로`} 갈 수 있는 곳 ({g.list.length})</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {g.list.map(m => <Card key={m.city.slug} m={m} amount={amount} nights={nights} good={goodMonths(m.city).includes(month - 1)} />)}
            </ul>
          </section>
        ))}

        {later.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-3">다른 달에 가면 가능한 곳 ({later.length})</h2>
            <ul className="divide-y divide-slate-800 rounded-2xl border border-slate-700 text-sm">
              {later.map(c => (
                <li key={c.city.slug} className="flex items-center justify-between gap-3 px-4 py-3">
                  <Link href={costHref(c.city.slug, nights)} className="shrink-0 font-semibold text-indigo-300 underline">{c.country.flag} {c.city.nameKR}</Link>
                  <span className="text-right text-slate-300 break-keep">{monthsText(c.months)} · 알뜰 <strong className="text-white">{manwon(c.lowest)}</strong>부터</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {faq.length > 0 && (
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
        )}

        <section className="text-sm space-y-3">
          <h2 className="text-xl font-bold">다른 예산으로 보기</h2>
          <div className="flex flex-wrap gap-2">
            {lower && <Link href={budgetPath(lower, variant)} className={chip}>← {lower}만원</Link>}
            {higher && <Link href={budgetPath(higher, variant)} className={chip}>{higher}만원 →</Link>}
            <Link href="/" className="px-3 py-2 rounded-lg border border-indigo-600 text-indigo-200 hover:border-indigo-400">내 예산 직접 입력하기</Link>
          </div>
          <p className="text-xs text-slate-400 leading-relaxed break-keep">1인이 방 하나를 혼자 쓰는 기준이에요. 항공권과 숙소는 {koDate(FARES_CHECKED_AT)}에 조회한 요금, 식비·교통·쇼핑은 각 나라 관광청의 한국인 지출 조사로 계산했어요. 설·추석 같은 연휴에는 항공권이 더 비싸요.</p>
        </section>
      </article>
    </SeoShell>
  );
}

/** Budget-style totals of one city for each month. */
function budgetMonths(slug: string, nights: number): number[] {
  const city = getCity(slug)!;
  return Array.from({ length: 12 }, (_, m) => estimatesFor(city, nights, 1, m).budget.total);
}
