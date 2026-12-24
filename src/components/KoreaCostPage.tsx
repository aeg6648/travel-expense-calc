import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import KoreaCalculator from '@/components/KoreaCalculator';
import KoreaPrices from '@/components/KoreaPrices';
import KoreaShell from '@/components/KoreaShell';
import {
  COST_ORIGINS, KCITIES, KOREA_DAYS, KOREA_SOURCES, ORIGINS,
  costLanguages, estimateKorea, fmtAbout, fmtDate, fmtMoney, fmtPrice, koreaSlug, langTag, parseKoreaSlug,
  type KEstimate, type KLang, type KStyle,
} from '@/lib/korea';
import { koreaRates, type KoreaRates } from '@/lib/korea-rates';
import { OG_IMAGES } from '@/lib/og';
import { SITE, TITLE_YEAR } from '@/lib/seo';

const STYLES: KStyle[] = ['budget', 'standard', 'luxury'];
const COLOR: Record<KStyle, string> = { budget: 'text-emerald-300', standard: 'text-indigo-300', luxury: 'text-amber-300' };
const OG_LOCALE: Record<KLang, string> = { en: 'en_US', ja: 'ja_JP', zh: 'zh_TW' };

const costPath = (lang: KLang, slug: string) => `/${lang}/korea-trip-cost/${slug}`;

/** Every figure the page and its metadata mention, computed once. */
function facts(lang: KLang, slug: string, { rates, date }: KoreaRates) {
  const p = parseKoreaSlug(slug);
  if (!p || !COST_ORIGINS[lang].includes(p.origin.slug)) return null;
  const { city, origin, days } = p;
  const nights = days - 1;
  const at = (n: number, travelers = 1) => Object.fromEntries(STYLES.map(style => [style, estimateKorea({ origin, city, nights: n, travelers, style })])) as Record<KStyle, KEstimate>;
  const est = at(nights);
  const cur = origin.currency;
  const about = (krw: number) => fmtAbout(krw, cur, rates, lang);
  // The next length up, or the one below for the longest trip.
  const other = KOREA_DAYS.find(d => d > days) ?? KOREA_DAYS[KOREA_DAYS.length - 2];
  const otherTotal = at(other - 1).standard.total;
  const local = (s: KStyle) => city.food[s] + city.transport[s] + city.activities[s];
  return {
    city, origin, days, nights, est, cur, about, rates, date,
    exact: (krw: number) => fmtMoney(krw, cur, rates),
    lengths: KOREA_DAYS.map(d => ({ days: d, est: at(d - 1) })),
    couple: at(nights, 2).standard.total,
    perDay: { budget: local('budget'), standard: local('standard') },
    other: { days: other, total: otherTotal, gap: Math.abs(otherTotal - est.standard.total), daily: Math.abs(otherTotal - est.standard.total) / Math.abs(other - days) },
    cityName: city.name[lang],
    originName: lang === 'en' ? origin.from ?? origin.name.en : origin.name[lang],
  };
}
type Facts = NonNullable<ReturnType<typeof facts>>;

interface Copy {
  title: string; description: string; eyebrow: string; h1: string;
  lead: [string, string, string, string]; rate: string;
  perPerson: string; styles: Record<KStyle, string>; total: string; tableNote: string;
  rows: Record<'flight' | 'hotel' | 'food' | 'transport' | 'activities' | 'shopping' | 'extras', string>;
  lengthsTitle: string; length: (days: number) => string;
  calculator: string; faqTitle: string; faq: { q: string; a: string }[];
  more: string; from: (origin: string) => string; sources: string;
}

function copy(lang: KLang, f: Facts): Copy {
  const { cityName: city, originName: from, origin, days, nights, about, est, other } = f;
  const [lo, mid, hi] = STYLES.map(s => about(est[s].total));
  const leg = `${origin.airport} → ${f.city.airport}`;
  const ten = fmtPrice(10_000, f.cur, f.rates);
  const longer = other.days > days;
  if (lang === 'ja') {
    return {
      title: `${from}から韓国旅行の費用 ${TITLE_YEAR}｜${city}${nights}泊${days}日 1人${lo}〜${mid} | TRIP-B`,
      description: `${from}から${city}へ${nights}泊${days}日の旅行費用は、航空券・ホテル・食費・交通費込みで1人約${lo}（節約）〜${mid}（標準）。費用の内訳、現地の物価、今日の航空券とホテルの最安値がわかります。`,
      eyebrow: `韓国旅行の費用 · ${from}発`,
      h1: `${from}から${city} ${nights}泊${days}日の旅行費用はいくら？`,
      lead: [`${from}から${city}へ${nights}泊${days}日で旅行する場合、往復航空券を含めて1人あたり約`, '（節約）、約', '（標準）、約', '（贅沢）が目安です。'],
      rate: `₩10,000＝約${ten}（${fmtDate(f.date, 'ja')}のレート）`,
      perPerson: '1人あたり', styles: { budget: '節約', standard: '標準', luxury: '贅沢' }, total: '合計',
      tableNote: 'ホテルは1人で1室を使う場合の料金です（2人で泊まれば1人あたり約半額）。航空券は推定値で、今日の最安値は下の計算ツールで確認できます。',
      rows: { flight: `往復航空券（${leg}）`, hotel: `ホテル ${nights}泊`, food: `食費 ${days}日分`, transport: '現地交通・空港アクセス', activities: '観光・体験', shopping: '買い物', extras: origin.entry === 'keta' ? 'eSIM・K-ETA' : 'eSIM' },
      lengthsTitle: '日数を変えるといくらになる？', length: d => `${d - 1}泊${d}日`,
      calculator: '今日の価格で計算する',
      faqTitle: 'よくある質問',
      faq: [
        { q: `${from}から${city}旅行、${nights}泊${days}日の費用はいくらですか？`, a: `往復航空券込みで1人あたり、節約なら約${lo}、標準で約${mid}、贅沢なら約${hi}が目安です。標準的な旅行を2人で1室に泊まって楽しむ場合、2人合計で約${about(f.couple)}です。` },
        { q: `${city}では1日いくら使いますか？`, a: `航空券とホテルを除く食費・交通費・観光費は、節約なら1日約${about(f.perDay.budget)}、標準で約${about(f.perDay.standard)}が目安です。` },
        { q: `${other.days - 1}泊${other.days}日に${longer ? '延ばす' : '縮める'}と費用はどう変わりますか？`, a: `標準で1人約${about(other.total)}となり、${nights}泊${days}日より約${about(other.gap)}${longer ? '増えます' : '減ります'}。航空券は一度しかかからないので、1日あたりの差は約${about(other.daily)}です。` },
        { q: '韓国旅行にK-ETAは必要ですか？', a: `${from}のパスポートなら、2027年12月31日までK-ETAの申請は不要です（韓国法務部、2026年11月23日告知）。出発前にk-eta.go.krでもう一度確認してください。` },
      ],
      more: 'ほかの都市・日数の費用', from: o => `${o}から`, sources: '出典',
    };
  }
  if (lang === 'zh') {
    return {
      title: `${from}出發韓國旅遊花費 ${TITLE_YEAR}｜${city}${days}天${nights}夜 每人${lo}–${mid} | TRIP-B`,
      description: `從${from}到${city}玩${days}天${nights}夜，含機票、住宿、餐費與交通，每人約${lo}（省錢）到${mid}（舒適）。附費用明細、當地物價，以及今天的機票與住宿最低價。`,
      eyebrow: `韓國旅遊花費 · ${from}出發`,
      h1: `${from}出發 ${city}${days}天${nights}夜要花多少錢？`,
      lead: [`從${from}到${city}玩${days}天${nights}夜，含來回機票，每人大約 `, '（省錢）、', '（舒適）、', '（奢華）。'],
      rate: `₩10,000 約等於 ${ten}（${fmtDate(f.date, 'zh')}匯率）`,
      perPerson: '每人花費', styles: { budget: '省錢', standard: '舒適', luxury: '奢華' }, total: '合計',
      tableNote: '住宿以一人住一間計算（兩人同住，每人約減半）。機票為估算值，今天的最低價請看下方計算機。',
      rows: { flight: `來回機票（${leg}）`, hotel: `住宿 ${nights}晚`, food: `餐費 ${days}天`, transport: '當地交通與機場來回', activities: '景點與體驗', shopping: '購物', extras: origin.entry === 'keta' ? 'eSIM、K-ETA' : 'eSIM' },
      lengthsTitle: '天數不同，花費差多少？', length: d => `${d}天${d - 1}夜`,
      calculator: '用今天的價格計算',
      faqTitle: '常見問題',
      faq: [
        { q: `從${from}到${city}玩${days}天${nights}夜要多少錢？`, a: `含來回機票，每人省錢玩約${lo}，舒適玩約${mid}，奢華玩約${hi}。兩人同住一間的舒適行程，兩人合計約${about(f.couple)}。` },
        { q: `在${city}一天要花多少錢？`, a: `不含機票與住宿，餐費、交通與景點一天約${about(f.perDay.budget)}（省錢），舒適玩約${about(f.perDay.standard)}。` },
        { q: `${longer ? '多' : '少'}玩幾天，改成${other.days}天${other.days - 1}夜要多少錢？`, a: `舒適玩每人約${about(other.total)}，比${days}天${nights}夜${longer ? '多' : '少'}約${about(other.gap)}。機票只付一次，所以每${longer ? '多' : '少'}一天約${longer ? '多' : '少'}${about(other.daily)}。` },
        { q: '去韓國需要申請K-ETA嗎？', a: `持${from}護照，2027年12月31日前不需申請K-ETA（韓國法務部2026年11月23日公告）。出發前請再到k-eta.go.kr確認一次。` },
      ],
      more: '其他城市與天數', from: o => `${o}出發`, sources: '資料來源',
    };
  }
  const entry = origin.entry === 'keta-exempt'
    ? `Not at the moment. With a passport from ${from} you do not need a K-ETA until 31 December 2027 (Korean Ministry of Justice notice, 23 Nov 2026). Check k-eta.go.kr once more before you fly.`
    : origin.entry === 'keta'
      ? `Yes. With a passport from ${from} you need a K-ETA before you fly. It costs ₩10,000 and is included in the total above. Apply only on the official site, k-eta.go.kr.`
      : `Entry rules for passports from ${from} depend on the purpose of your visit, so check with the Korean embassy before you book. A visa fee, if you need one, is not included in the total above.`;
  return {
    title: `Korea Trip Cost from ${from} ${TITLE_YEAR}: ${city} ${days} Days ${lo}–${mid}`,
    description: `What a ${days}-day ${city} trip from ${from} costs per person: about ${lo} on a budget or ${mid} in comfort, with flight, hotel, food and transport. Full breakdown, meal prices in ${f.cur} and today’s fares.`,
    eyebrow: `Korea trip cost · from ${from}`,
    h1: `Korea trip cost from ${from}: ${days} days in ${city}`,
    lead: [`A ${days}-day (${nights}-night) trip to ${city} from ${from} costs about `, ' per person on a budget, ', ' in comfort and ', ' for luxury, flights included.'],
    rate: `₩10,000 is about ${ten} (rate of ${fmtDate(f.date, 'en')})`,
    perPerson: 'Per person', styles: { budget: 'Budget', standard: 'Comfort', luxury: 'Luxury' }, total: 'Total',
    tableNote: 'Hotel is one room for one person; two people sharing pay about half each. The flight is an estimate. Today’s cheapest fares are in the calculator below.',
    rows: { flight: `Round-trip flight (${leg})`, hotel: `Hotel, ${nights} nights`, food: `Food, ${days} days`, transport: 'Local transport and airport transfer', activities: 'Sights and activities', shopping: 'Shopping', extras: origin.entry === 'keta' ? 'eSIM and K-ETA' : 'eSIM' },
    lengthsTitle: 'What if you stay longer or shorter?', length: d => `${d} days`,
    calculator: 'Calculate it with today’s prices',
    faqTitle: 'Questions people ask',
    faq: [
      { q: `How much does a ${days}-day trip to ${city} cost from ${from}?`, a: `Per person, about ${lo} on a budget, ${mid} in comfort and ${hi} for a luxury trip, including the round-trip flight. Two people sharing a room in comfort style spend about ${about(f.couple)} together.` },
      { q: `How much should I budget per day in ${city}?`, a: `Without flights and hotel, plan about ${about(f.perDay.budget)} a day on a budget or ${about(f.perDay.standard)} in comfort for food, transport and sightseeing.` },
      { q: `How much ${longer ? 'more' : 'less'} is a ${other.days}-day trip?`, a: `In comfort style it costs about ${about(other.total)} per person, ${about(other.gap)} ${longer ? 'more' : 'less'} than ${days} days. You pay for the flight only once, so each day makes a difference of about ${about(other.daily)}.` },
      { q: 'Do I need a K-ETA?', a: entry },
    ],
    more: 'Other cities and lengths', from: o => `from ${o}`, sources: 'Sources',
  };
}

export async function costMetadata(lang: KLang, slug: string): Promise<Metadata> {
  const f = facts(lang, slug, await koreaRates());
  if (!f) return {};
  const { title, description } = copy(lang, f);
  const url = `${SITE}${costPath(lang, slug)}`;
  const versions = costLanguages(f.origin.slug);
  return {
    title,
    description,
    alternates: {
      canonical: url,
      ...(versions.length > 1 && {
        languages: { ...Object.fromEntries(versions.map(l => [langTag(l), `${SITE}${costPath(l, slug)}`])), 'x-default': `${SITE}${costPath('en', slug)}` },
      }),
    },
    openGraph: { images: OG_IMAGES, title, description, url, type: 'article', siteName: 'TRIP-B', locale: OG_LOCALE[lang] },
  };
}

export default async function KoreaCostPage({ lang, slug }: { lang: KLang; slug: string }) {
  const f = facts(lang, slug, await koreaRates());
  if (!f) notFound();
  const { city, origin, days, est, exact, about } = f;
  const t = copy(lang, f);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: langTag(lang),
    mainEntity: t.faq.map(x => ({ '@type': 'Question', name: x.q, acceptedAnswer: { '@type': 'Answer', text: x.a } })),
  };
  const chip = 'px-3 py-2 rounded-lg border hover:border-indigo-500';
  const cell = 'py-3 pl-1.5 pr-1.5 sm:px-3 text-right tabular-nums last:pr-3';

  return (
    <KoreaShell lang={lang} versions={Object.fromEntries(costLanguages(origin.slug).map(l => [l, costPath(l, slug)]))}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-10">
        <header className="space-y-3">
          <p className="text-xs font-semibold text-indigo-300">{t.eyebrow}</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight">{t.h1}</h1>
          <p className="text-slate-300 leading-relaxed max-w-3xl">
            {t.lead[0]}<strong className={COLOR.budget}>{about(est.budget.total)}</strong>{t.lead[1]}<strong className={COLOR.standard}>{about(est.standard.total)}</strong>{t.lead[2]}<strong className={COLOR.luxury}>{about(est.luxury.total)}</strong>{t.lead[3]}
          </p>
          <p className="text-xs text-slate-400">{t.rate}</p>
        </header>

        <section>
          <div className="rounded-2xl border border-slate-700 overflow-hidden">
            <table className="w-full text-[13px] sm:text-sm">
              <thead className="bg-slate-800/60 text-xs">
                <tr><th scope="col" className="text-left p-3 text-slate-300">{t.perPerson}</th>{STYLES.map(s => <th key={s} scope="col" className={`${cell} ${COLOR[s]}`}>{t.styles[s]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {(Object.keys(t.rows) as (keyof Copy['rows'])[]).map(k => (
                  <tr key={k}><th scope="row" className="p-3 text-left font-normal text-slate-300">{t.rows[k]}</th>{STYLES.map(s => <td key={s} className={cell}>{exact(est[s][k])}</td>)}</tr>
                ))}
                <tr className="font-bold bg-slate-800/40"><th scope="row" className="p-3 text-left">{t.total}</th>{STYLES.map(s => <td key={s} className={cell}>{exact(est[s].total)}</td>)}</tr>
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">{t.tableNote}</p>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">{t.lengthsTitle}</h2>
          <div className="rounded-2xl border border-slate-700 overflow-hidden">
            <table className="w-full text-[13px] sm:text-sm">
              <thead className="bg-slate-800/60 text-xs">
                <tr><th scope="col" className="text-left p-3 text-slate-300">{t.perPerson}</th>{STYLES.map(s => <th key={s} scope="col" className={`${cell} ${COLOR[s]}`}>{t.styles[s]}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {f.lengths.map(l => (
                  <tr key={l.days} className={l.days === days ? 'bg-slate-800/40 font-semibold' : undefined}>
                    <th scope="row" className="p-3 text-left font-medium">
                      {l.days === days ? t.length(l.days) : <Link href={costPath(lang, koreaSlug(city.slug, l.days, origin.slug))} className="text-indigo-300 underline hover:text-indigo-200">{t.length(l.days)}</Link>}
                    </th>
                    {STYLES.map(s => <td key={s} className={cell}>{about(l.est[s].total)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <KoreaPrices lang={lang} currency={origin.currency} rates={f.rates} />

        <section>
          <h2 className="text-xl font-bold mb-3">{t.calculator}</h2>
          <KoreaCalculator lang={lang} initialOrigin={origin.code} initialCity={city.slug} initialNights={f.nights} rates={f.rates} />
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.faqTitle}</h2>
          {t.faq.map((x, i) => (
            <details key={x.q} open className="rounded-xl border border-slate-700 bg-slate-800/40 p-4">
              <summary data-v={i + 1} className="font-semibold cursor-pointer">{x.q}</summary>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">{x.a}</p>
            </details>
          ))}
        </section>

        <section className="text-sm space-y-3">
          <h2 className="text-xl font-bold">{t.more}</h2>
          <div className="flex flex-wrap gap-2">
            {KCITIES.flatMap(c => (c.slug === city.slug ? KOREA_DAYS : [days]).map(d => (
              <Link
                key={c.slug + d}
                href={costPath(lang, koreaSlug(c.slug, d, origin.slug))}
                aria-current={c.slug === city.slug && d === days ? 'page' : undefined}
                className={`${chip} ${c.slug === city.slug && d === days ? 'border-indigo-500 text-white' : 'border-slate-700 text-slate-300'}`}
              >
                {c.name[lang]} {t.length(d)}
              </Link>
            )))}
          </div>
          {COST_ORIGINS[lang].length > 1 && (
            <div className="flex flex-wrap gap-2">
              {ORIGINS.filter(o => o.slug !== origin.slug && COST_ORIGINS[lang].includes(o.slug)).map(o => (
                <Link key={o.slug} href={costPath(lang, koreaSlug(city.slug, days, o.slug))} className={`${chip} border-slate-700 text-slate-300`}>{city.name[lang]} {t.from(lang === 'en' ? o.from ?? o.name.en : o.name[lang])}</Link>
              ))}
            </div>
          )}
        </section>

        <section className="text-xs text-slate-400 leading-relaxed">
          <h2 className="font-semibold text-slate-300">{t.sources}</h2>
          <ul className="mt-1 space-y-1">
            {KOREA_SOURCES.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noopener" className="underline hover:text-slate-200">{s.label[lang]}</a></li>)}
          </ul>
        </section>
      </article>
    </KoreaShell>
  );
}
