import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import YearCard, { StripLegend } from '@/components/YearStrip';
import { YEAR_NIGHTS, bySaving, cityYears, commonest, saving, type CityYear } from '@/lib/best-months';
import { CITIES } from '@/lib/destinations';
import { manwon } from '@/lib/estimate';
import { FARES_CHECKED_AT } from '@/lib/fares';
import { ieyo, iga, koDate, monthsText } from '@/lib/ko';
import { STAYS_CHECKED_AT } from '@/lib/model';
import { OG_IMAGES } from '@/lib/og';
import { koreaMonth } from '@/lib/season';
import { MONTH_KR, SITE, TITLE_YEAR, countryFor, nightsLabel } from '@/lib/seo';

export const revalidate = 86400;

const url = `${SITE}/season`;
const title = `해외여행 싼 달은 언제? 도시별 월별 여행 경비 ${TITLE_YEAR} · 비수기와 날씨 | 트립비`;
const description = `항공권과 숙소 요금을 달마다 조회해 ${cityYears().length}개 도시의 12달 여행 경비를 계산했어요. 도시별로 가장 싼 달과 비싼 달, 날씨까지 좋은 달을 한눈에 볼 수 있어요.`;

export const metadata: Metadata = {
  title,
  description,
  keywords: ['해외여행 싼 달', '해외여행 비수기', '월별 해외여행', '월별 해외여행 추천', '항공권 싼 달', '일본 여행 비수기', '동남아 여행 비수기', '유럽 여행 비수기'],
  alternates: { canonical: url },
  openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
};

const region = (y: CityYear) => countryFor(y.city).region;
const GROUPS: { id: string; name: string; has: (y: CityYear) => boolean }[] = [
  { id: 'japan', name: '일본', has: y => y.zone === 'jp' },
  { id: 'china', name: '대만·홍콩·중국·몽골', has: y => y.zone === 'cn' },
  { id: 'southeast-asia', name: '동남아·괌', has: y => y.zone === 'sea' },
  { id: 'europe', name: '유럽·중동', has: y => y.zone === 'far' && region(y).startsWith('유럽') },
  { id: 'america-oceania', name: '미주·오세아니아', has: y => y.zone === 'far' && /미주|오세아니아/.test(region(y)) },
  { id: 'south-asia', name: '남아시아', has: y => y.zone === 'far' && region(y) === '아시아' },
];


export default function WhenToGo() {
  const years = cityYears();
  const missing = CITIES.filter(c => !years.some(y => y.city.slug === c.slug));
  const groups = GROUPS.map(g => ({ id: g.id, name: g.name, list: years.filter(g.has) })).filter(g => g.list.length > 0);
  const cheap = commonest(years, y => y.cheapest);
  const dear = commonest(years, y => y.priciest);
  const both = years.filter(y => y.best.some(i => y.cheapest.includes(i)));

  const byRegion = (pick: (y: CityYear) => number[]) => groups.map(g => `${g.name} ${monthsText(commonest(g.list, pick).months)}`).join(', ');

  const now = koreaMonth() - 1;
  const soon = [1, 2, 3].map(n => (now + n) % 12).map(month => ({
    month, picks: bySaving(years.filter(y => y.best.includes(month)), month).slice(0, 5),
  })).filter(s => s.picks.length > 0);

  const faq = [
    {
      q: '해외여행은 몇 월이 가장 싼가요?',
      a: `도시마다 달라요. ${years.length}개 도시 가운데 ${monthsText(cheap.months)}에 가장 싼 곳이 ${cheap.cities}곳으로 가장 많아요. ${ieyo(`지역별로 가장 많은 달은 ${byRegion(y => y.cheapest)}`)}.`,
    },
    {
      q: '가장 비싼 달은 언제인가요?',
      a: `${monthsText(dear.months)}에 가장 비싼 도시가 ${dear.cities}곳으로 가장 많아요. ${ieyo(`지역별로는 ${byRegion(y => y.priciest)}`)}. 설·추석 같은 연휴에 출발하면 이보다 더 비싸요.`,
    },
    ...(both.length ? [{
      q: '날씨도 좋고 값도 싼 달이 있는 도시는 어디인가요?',
      a: `${both.map(y => `${y.city.nameKR}(${monthsText(y.best.filter(i => y.cheapest.includes(i)))})`).join(', ')}. 날씨 좋은 달이 1년 중 가장 싼 달과 겹치는 곳이에요.`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };

  return (
    <SeoShell crumbs={[{ href: '/season', label: '언제 갈까' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-10">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">요금 조회 {FARES_CHECKED_AT.replaceAll('-', '.')} · 도시 {years.length}곳</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">해외여행, 언제 가야 쌀까?</h1>
          <p className="text-slate-300 leading-relaxed">
            항공권과 숙소 요금을 달마다 조회해 도시별 12달 경비를 계산했어요.
            {' '}<strong className="text-emerald-300">{iga(monthsText(cheap.months))}</strong> 가장 싼 도시가 {cheap.cities}곳으로 가장 많고,
            {' '}<strong className="text-rose-300">{iga(monthsText(dear.months))}</strong> 가장 비싼 도시가 {dear.cities}곳이에요.
          </p>
        </header>

        {soon.length > 0 && (
          <section>
            <h2 className="text-xl font-bold mb-1">곧 떠난다면, 날씨 좋고 싼 곳</h2>
            <p className="text-sm text-slate-400 mb-3">날씨 좋은 달 가운데 이때가 가장 싼 도시예요. 1인 {nightsLabel(YEAR_NIGHTS)} 알뜰 여행, 왕복 항공권 포함이에요.</p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {soon.map(({ month, picks }) => (
                <div key={month} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-4">
                  <h3 className="font-bold mb-2">{MONTH_KR[month]}</h3>
                  <ul className="space-y-1 text-sm">
                    {picks.map(y => {
                      const less = saving(y, month);
                      return (
                        <li key={y.city.slug} className="flex items-baseline justify-between gap-2">
                          <Link href={`/cost/${y.city.slug}`} className="py-1 text-indigo-300 underline hover:text-indigo-200">{y.city.nameKR}</Link>
                          <span className="text-right tabular-nums text-slate-200">{manwon(y.totals[month])}{less >= 2 && <span className="ml-1.5 text-xs text-emerald-300">평소보다 {less}% 싸요</span>}</span>
                        </li>
                      );
                    })}
                  </ul>
                  <Link href={`/season/${month + 1}`} className="mt-2 inline-block py-1 text-xs text-indigo-300 hover:text-indigo-200">{MONTH_KR[month]} 여행지 더 보기 →</Link>
                </div>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-xl font-bold mb-1">도시별 12달 경비</h2>
          <p className="text-sm text-slate-400 mb-3">1년의 중간값과 견준 색이에요. 도시를 누르면 달마다 얼마인지 나와요.</p>
          <nav aria-label="지역으로 가기" className="mb-3 flex flex-wrap gap-2 text-sm">
            {groups.map(g => <a key={g.id} href={`#${g.id}`} className="rounded-full border border-slate-700 px-3 py-1.5 text-slate-200 hover:border-indigo-500">{g.name}</a>)}
          </nav>
          <div className="mb-4"><StripLegend /></div>
          <div className="space-y-6">
            {groups.map(g => (
              <div key={g.id} id={g.id} className="scroll-mt-20">
                <h3 className="text-base font-bold mb-2">{g.name}</h3>
                <ul className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  {g.list.map(y => <YearCard key={y.city.slug} year={y} />)}
                </ul>
              </div>
            ))}
          </div>
          {missing.length > 0 && (
            <p className="mt-4 text-xs leading-relaxed text-slate-400">
              {missing.map((c, i) => <span key={c.slug}>{i > 0 && ' · '}<Link href={`/cost/${c.slug}`} className="underline hover:text-slate-200">{c.nameKR}</Link></span>)}
              : 항공권이 나와 있는 달이 절반이 안 돼서 달끼리 견주지 않았어요.
            </p>
          )}
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">몇 월에 가세요?</h2>
          <nav aria-label="달 고르기" className="grid grid-cols-4 sm:grid-cols-6 gap-2 text-sm text-center">
            {MONTH_KR.map((label, i) => (
              <Link key={label} href={`/season/${i + 1}`} className="rounded-xl border border-slate-700 px-3 py-2.5 text-slate-200 hover:border-indigo-500">{label}</Link>
            ))}
          </nav>
        </section>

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

        <p className="text-xs text-slate-400 leading-relaxed">
          1인 {nightsLabel(YEAR_NIGHTS)} 알뜰 여행의 총경비예요. 항공권은 {koDate(FARES_CHECKED_AT)}, 숙소는 {koDate(STAYS_CHECKED_AT)}에 마이리얼트립에서 조회했고, 연휴를 뺀 보통 날의 중간값을 써요.
          식비·교통·입장료·쇼핑은 달과 상관없이 같게 잡았어요. 날씨는 예보가 아니라 1991~2020년 평년값(세계기상기구, 일본 기상청, 대만 중앙기상서)이에요.
          {' '}연휴에 떠난다면 <Link href="/holiday" className="text-indigo-300 underline">연휴별 항공권</Link>을 함께 보세요.
        </p>
      </article>
    </SeoShell>
  );
}