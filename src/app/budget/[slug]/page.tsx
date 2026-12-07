import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import SeoShell from '@/components/SeoShell';
import {
  SITE, BUDGET_AMOUNTS, BUDGET_NIGHTS, STYLE_KR, MONTH_KR,
  parseBudgetSlug, allBudgetSlugs, budgetSlug, affordable, costSlug, nightsLabel,
} from '@/lib/seo';
import { manwon } from '@/lib/estimate';
import { getMonthGuide, koreaMonth } from '@/lib/season';
import { simulatorHref } from '@/lib/plan';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allBudgetSlugs().map(slug => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const b = parseBudgetSlug(slug);
  if (!b) return {};
  const nights = b.nights ?? 4;
  const list = affordable(b.amount, nights);
  const top = list.slice(0, 5).map(m => m.city.nameKR).join('·');
  const title = b.nights
    ? `${b.amount}만원 ${nightsLabel(b.nights)} 해외여행 추천 2026 · 갈 수 있는 도시 ${list.length}곳 | 트립비`
    : `${b.amount}만원 해외여행 추천 2026 · 1인 예산으로 갈 수 있는 곳 ${list.length}곳 | 트립비`;
  const description = `1인 ${b.amount}만원(항공 포함)으로 ${nightsLabel(nights)} 갈 수 있는 해외여행지 ${list.length}곳. ${top} 등 도시별 항공·숙소·식비 예상 경비와 이번 달 추천까지.`;
  // 4박5일 is the default view of the base page → canonicalise to it.
  const url = b.nights === 4 ? `${SITE}/budget/${b.amount}` : `${SITE}/budget/${slug}`;
  return { title, description, alternates: { canonical: url }, openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' } };
}

export default async function BudgetPage({ params }: Props) {
  const { slug } = await params;
  const b = parseBudgetSlug(slug);
  if (!b) notFound();
  const nights = b.nights ?? 4;
  const month = koreaMonth();
  const guide = getMonthGuide(month);
  const list = affordable(b.amount, nights, month - 1);
  const inSeason = list.filter(m => guide.inSeason.includes(m.country.code));
  const h1 = b.nights ? `${b.amount}만원으로 ${nightsLabel(b.nights)} 해외여행 가능한 곳` : `${b.amount}만원으로 갈 수 있는 해외여행지`;
  const idx = BUDGET_AMOUNTS.indexOf(b.amount);
  const lower = BUDGET_AMOUNTS[idx - 1];
  const higher = BUDGET_AMOUNTS[idx + 1];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: h1,
    itemListElement: list.slice(0, 20).map((m, i) => ({
      '@type': 'ListItem', position: i + 1, name: `${m.city.nameKR} ${nightsLabel(nights)}`, url: `${SITE}/cost/${costSlug(m.city.slug, Math.min(6, Math.max(2, nights)))}`,
    })),
  };

  return (
    <SeoShell crumbs={[{ href: `/budget/${b.amount}`, label: `${b.amount}만원 해외여행` }, ...(b.nights ? [{ href: `/budget/${slug}`, label: nightsLabel(b.nights) }] : [])]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">1인 · 항공권 포함 · {MONTH_KR[month - 1]} 출발 기준</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">{h1}</h1>
          <p className="text-slate-300 leading-relaxed">
            1인 {b.amount}만원이면 {nightsLabel(nights)} 기준 <strong className="text-white">{list.length}개 도시</strong>에 갈 수 있어요.
            {list[0] && <> 가장 싼 곳은 {list[0].city.nameKR}({manwon(list[0].est.total)})이고,</>}
            {inSeason.length > 0 ? <> 지금 {MONTH_KR[month - 1]}에 가기 좋은 곳은 {inSeason.slice(0, 4).map(m => m.city.nameKR).join(', ')}이에요.</> : <> 이번 달 추천은 <Link href={`/season/${month}`} className="underline text-indigo-300">{MONTH_KR[month - 1]} 해외여행 추천</Link>을 참고하세요.</>}
          </p>
          <div className="flex flex-wrap gap-2 text-xs">
            {BUDGET_NIGHTS.map(n => (
              <Link key={n} href={`/budget/${budgetSlug(b.amount, n)}`} className={`px-3 py-1.5 rounded-lg border ${b.nights === n ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300 hover:border-slate-500'}`}>{nightsLabel(n)}</Link>
            ))}
          </div>
        </header>

        {list.length === 0 ? (
          <div className="rounded-2xl border border-slate-800 p-6 text-slate-300">
            {b.amount}만원으로 {nightsLabel(nights)}은 빠듯해요. 기간을 줄이거나 {higher ? <Link href={`/budget/${budgetSlug(higher, b.nights)}`} className="underline text-indigo-300">{higher}만원 기준</Link> : '예산을 늘려'} 보세요.
          </div>
        ) : (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {list.map(m => {
              const season = guide.inSeason.includes(m.country.code);
              const left = b.amount * 10000 - m.est.total;
              const cNights = Math.min(6, Math.max(2, nights));
              return (
                <div key={m.city.slug} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link href={`/cost/${costSlug(m.city.slug, cNights)}`} className="font-bold hover:text-indigo-300">{m.country.flag} {m.city.nameKR}</Link>
                      <p className="text-[11px] text-slate-400">{STYLE_KR[m.style]} 여행까지 가능{season ? ' · 지금 제철' : ''}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold">{manwon(m.est.total)}</p>
                      <p className="text-[11px] text-emerald-300">{manwon(left)} 남음</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-2">항공 {manwon(m.est.flight)} · 숙소 {manwon(m.est.accommodation)} · 식비 {manwon(m.est.food)} · 기타 {manwon(m.est.localTransport + m.est.activities + m.est.shopping)}</p>
                  <div className="flex gap-3 mt-2 text-[11px]">
                    <Link href={`/cost/${costSlug(m.city.slug, cNights)}`} className="text-indigo-300 hover:text-indigo-200">상세 경비·실시간 최저가 →</Link>
                    <Link href={simulatorHref(m.city.slug, nights, 1, b.amount * 10000)} className="text-slate-400 hover:text-slate-200">시뮬레이터</Link>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        <section className="text-sm space-y-2">
          <h2 className="text-base font-bold">다른 예산으로 보기</h2>
          <div className="flex flex-wrap gap-2">
            {lower && <Link href={`/budget/${budgetSlug(lower, b.nights)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500">← {lower}만원</Link>}
            {higher && <Link href={`/budget/${budgetSlug(higher, b.nights)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-500">{higher}만원 →</Link>}
            <Link href="/" className="px-3 py-1.5 rounded-lg border border-indigo-600 text-indigo-200">내 예산 직접 입력하기</Link>
          </div>
          <p className="text-[11px] text-slate-500">국가별 여행 경비 추정치에 {MONTH_KR[month - 1]} 출발 항공 시세를 반영한 1인 추정치예요. 설·추석·연말 연휴에는 항공권이 더 비싸요.</p>
        </section>
      </article>
    </SeoShell>
  );
}
