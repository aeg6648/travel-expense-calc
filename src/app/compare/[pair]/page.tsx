import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import CompareTable from '@/components/CompareTable';
import SeoShell from '@/components/SeoShell';
import { COMPARE_PAIRS, compareCities, compareHref, findPair, pairName, pairSlug, pairsOf, verdict, type ComparePair, type ComparedCity } from '@/lib/compare';
import { manwon, roughWon } from '@/lib/estimate';
import { gwawa, iga, eunneun, koMonth, monthsText } from '@/lib/ko';
import { OG_IMAGES } from '@/lib/og';
import { COST_DATA_DATE, NIGHT_VARIANTS, SITE, TITLE_YEAR, nightsLabel } from '@/lib/seo';
import { koreaMonth } from '@/lib/season';
import { planForCity } from '@/lib/trip-plans';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ pair: string }> };

export function generateStaticParams() {
  return COMPARE_PAIRS.map(p => ({ pair: pairSlug(p) }));
}

const rowsOf = (p: ComparePair, nights = p.nights, people = 1) =>
  compareCities({ cities: [p.a, p.b], nights, people }, koreaMonth() - 1);

/** What a day costs without the flight, one person. */
const perDay = (r: ComparedCity, nights: number) => Math.round((r.est.standard.total - r.est.standard.flight) / (nights + 1));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const pair = findPair((await params).pair);
  if (!pair) return {};
  const rows = rowsOf(pair);
  const [a, b] = rows;
  const label = nightsLabel(pair.nights);
  const url = `${SITE}/compare/${pairSlug(pair)}`;
  const title = `${a.city.nameKR} ${b.city.nameKR} 여행 경비 비교 ${TITLE_YEAR} · ${label} ${manwon(a.est.standard.total)} vs ${manwon(b.est.standard.total)} | 트립비`;
  const description = `${verdict(rows, 1)} ${label} 1인 표준 기준이에요. 항공권, 1박 숙소비, 하루 식비, 항공권 싼 달과 가기 좋은 달까지 나란히 비교했어요.`;
  return {
    title,
    description,
    keywords: [`${a.city.nameKR} ${b.city.nameKR} 비교`, `${a.city.nameKR} vs ${b.city.nameKR}`, `${a.city.nameKR} ${b.city.nameKR} 경비`, `${a.city.nameKR} ${b.city.nameKR} 어디가 싼가`],
    alternates: { canonical: url },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
  };
}

export default async function ComparePairPage({ params }: Props) {
  const pair = findPair((await params).pair);
  if (!pair) notFound();
  const n = pair.nights;
  const label = nightsLabel(n);
  const rows = rowsOf(pair);
  const [a, b] = rows;
  const [A, B] = [a.city.nameKR, b.city.nameKR];
  const words = verdict(rows, 1);
  const two = rowsOf(pair, n, 2);
  const lengths = NIGHT_VARIANTS.map(nights => ({ nights, rows: rowsOf(pair, nights) }));
  const name = pairName(pair);
  const plans = [a, b].flatMap(r => { const plan = planForCity(r.city.slug); return plan ? [{ plan, city: r.city }] : []; });
  const more = [...new Set([...pairsOf(pair.a), ...pairsOf(pair.b)])].filter(p => p !== pair);

  const fareEqual = Math.round(a.flight) === Math.round(b.flight);
  const fareWords = fareEqual
    ? `두 곳의 왕복 항공권 추정치는 같아요(1인 알뜰 ${manwon(a.est.budget.flight)}, 표준 ${manwon(a.flight)}).`
    : `왕복 항공권은 1인 표준 기준으로 ${A} ${manwon(a.flight)}, ${B} ${manwon(b.flight)}으로 잡았어요. ${iga(a.flight < b.flight ? A : B)} ${manwon(Math.abs(a.flight - b.flight))} 싸요.`;
  const cheap = [a, b].map(r => monthsText(r.cheapMonths));
  const cheapWords = !cheap[0] || !cheap[1] ? ''
    : cheap[0] === cheap[1]
      ? `두 곳 모두 ${cheap[0]} 출발이 가장 싸요.`
      : `${eunneun(A)} ${cheap[0]}, ${eunneun(B)} ${cheap[1]} 출발이 가장 싸요.`;
  const good = [monthsText(a.goodMonths), monthsText(b.goodMonths)];
  const both = a.goodMonths.filter(m => b.goodMonths.includes(m));
  const goodWords = good[0] && good[1]
    ? good[0] === good[1]
      ? `날씨로 보면 두 곳 모두 ${good[0]}을 추천해요.`
      : `날씨로 보면 ${eunneun(A)} ${good[0]}, ${eunneun(B)} ${good[1]}을 추천해요.${both.length > 0 ? ` 두 곳 모두 좋은 때는 ${monthsText(both)}이에요.` : ' 두 곳이 함께 좋은 달은 없으니 떠날 달부터 정하면 답이 나와요.'}`
    : '';

  const faq = [
    {
      q: `${gwawa(A)} ${B} 중 어디가 더 저렴한가요?`,
      a: `${label} 1인 표준 기준으로 ${A} ${manwon(a.est.standard.total)}, ${B} ${manwon(b.est.standard.total)} 정도예요(왕복 항공권 포함, 트립비 추정). 알뜰하게 다니면 ${A} ${manwon(a.est.budget.total)}, ${B} ${manwon(b.est.budget.total)}이에요.`,
    },
    { q: `${A} 항공권과 ${B} 항공권은 어디가 더 싼가요?`, a: `${fareWords}${cheapWords && ` 지금 파는 요금으로는 ${cheapWords}`}` },
    {
      q: '항공권을 빼면 하루에 얼마나 차이 나나요?',
      a: `숙소·식비·교통·입장료·쇼핑을 합친 1인 하루 경비는 표준 기준 ${A} ${roughWon(perDay(a, n))}, ${B} ${roughWon(perDay(b, n))} 정도예요. 숙소는 1박에 ${A} ${roughWon(a.stayPerNight)}, ${B} ${roughWon(b.stayPerNight)}으로 잡았어요.`,
    },
    {
      q: '둘이 가면 얼마나 드나요?',
      a: `${label} 2인 합계는 표준 기준 ${A} ${manwon(two[0].est.standard.total)}, ${B} ${manwon(two[1].est.standard.total)}이에요. 방을 같이 써서 1인당 ${A} ${manwon(two[0].est.standard.perPerson)}, ${B} ${manwon(two[1].est.standard.perPerson)}으로 줄어요.`,
    },
    ...(goodWords ? [{ q: `${gwawa(A)} ${B}, 언제 가는 게 좋은가요?`, a: goodWords }] : []),
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const chip = 'px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:border-indigo-500';

  return (
    <SeoShell crumbs={[{ href: '/compare', label: '도시 비교' }, { href: `/compare/${pairSlug(pair)}`, label: name }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-10">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{label} · 1인 · 왕복 항공권 포함 · {koMonth(COST_DATA_DATE)} 기준 추정치</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{name} 여행 경비 비교</h1>
          <p className="rounded-2xl border border-indigo-600/60 bg-indigo-950/40 p-4 text-base sm:text-lg font-semibold leading-relaxed text-white break-keep">{words}</p>
        </header>

        <section>
          <h2 className="text-xl font-bold mb-3">{label} 경비 한눈에 비교</h2>
          <CompareTable rows={rows} nights={n} people={1} month={koreaMonth() - 1} />
          <p className="mt-3 text-sm">
            <Link href={compareHref({ cities: [pair.a, pair.b], nights: n })} data-u="compare_open" data-v="tool" className="inline-block rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-3 font-semibold text-white">기간·인원 바꿔서 비교하기 →</Link>
          </p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">기간별로 비교하면 (1인 표준)</h2>
          <div className="rounded-2xl border border-slate-700 overflow-hidden">
            <table className="w-full table-fixed text-[13px] sm:text-sm">
              <thead className="bg-slate-800/60 text-xs text-slate-300">
                <tr>
                  <th scope="col" className="p-3 text-left">기간</th>
                  <th scope="col" className="py-3 px-1 sm:px-3 text-right break-keep">{A}</th>
                  <th scope="col" className="py-3 px-1 sm:px-3 text-right break-keep">{B}</th>
                  <th scope="col" className="py-3 pl-1 pr-3 text-right">차이</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {lengths.map(l => {
                  const [x, y] = l.rows.map(r => r.est.standard.total);
                  return (
                    <tr key={l.nights}>
                      <th scope="row" className="p-3 text-left font-medium text-slate-300">{nightsLabel(l.nights)}</th>
                      <td className="py-3 px-1 sm:px-3 text-right tabular-nums">{manwon(x)}</td>
                      <td className="py-3 px-1 sm:px-3 text-right tabular-nums">{manwon(y)}</td>
                      <td className="py-3 pl-1 pr-3 text-right tabular-nums text-emerald-300">{x === y ? '같음' : manwon(Math.abs(x - y))}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">언제 떠나면 좋을까</h2>
          <div className="space-y-2 text-sm text-slate-300 leading-relaxed break-keep">
            {goodWords && <p>{goodWords}</p>}
            <p>{cheapWords && `항공권은 ${cheapWords} `}설·추석 같은 연휴에는 더 올라요.</p>
          </div>
        </section>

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

        <section className="space-y-4 text-sm">
          <h2 className="text-xl font-bold">이어서 보기</h2>
          <div className="flex flex-wrap gap-2">
            {[a, b].map(r => <Link key={r.city.slug} href={`/cost/${r.city.slug}`} className={chip}>{r.city.nameKR} 여행 경비 총정리</Link>)}
            {[...new Map([a, b].map(r => [r.country.code, r.country])).values()].map(c => <Link key={c.code} href={`/country/${c.code.toLowerCase()}`} className={chip}>{c.flag} {c.nameKR} 여행 경비</Link>)}
            {plans.map(({ plan, city }) => <Link key={plan.slug} href={`/course/${plan.slug}`} className={chip}>🗓️ {city.nameKR} {nightsLabel(plan.nights)} 완성 일정</Link>)}
          </div>
          {more.length > 0 && (
            <div>
              <h3 className="font-bold mb-2">다른 비교</h3>
              <div className="flex flex-wrap gap-2">
                {more.map(p => <Link key={pairSlug(p)} href={`/compare/${pairSlug(p)}`} className={chip}>{pairName(p)}</Link>)}
              </div>
            </div>
          )}
        </section>
      </article>
    </SeoShell>
  );
}
