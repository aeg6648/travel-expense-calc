import type { Metadata } from 'next';
import Link from 'next/link';
import KoreaCalculator from '@/components/KoreaCalculator';
import KoreaPrices from '@/components/KoreaPrices';
import KoreaShell from '@/components/KoreaShell';
import {
  COST_ORIGINS, KCITIES, KOREA_DAYS, SUBWAY_KRW,
  estimateKorea, fmtAbout, fmtDate, fmtMoney, fmtPrice, getKCity, getOrigin, koreaSlug, langTag, won,
  type KCity, type KLang, type KStyle,
} from '@/lib/korea';
import { koreaRates } from '@/lib/korea-rates';
import { OG_IMAGES } from '@/lib/og';
import { SITE, TITLE_YEAR } from '@/lib/seo';

const STYLES: KStyle[] = ['budget', 'standard', 'luxury'];
const COLOR: Record<KStyle, string> = { budget: 'text-emerald-300', standard: 'text-indigo-300', luxury: 'text-amber-300' };
/** The country whose money and fares the page talks about before the visitor picks one. */
const HOME: Record<KLang, string> = { en: 'usa', ja: 'japan', zh: 'taiwan' };
/** English has pages for 16 countries; these get a link here, the rest are on the list page. */
const EN_FEATURED = ['usa', 'philippines', 'singapore', 'malaysia', 'australia', 'uk'];
const FEATURED_DAYS = 5;

const META: Record<KLang, { title: string; desc: string; locale: string }> = {
  en: {
    title: `Korea Trip Cost Calculator ${TITLE_YEAR}: Seoul, Busan & Jeju budget with live prices | TRIP-B`,
    desc: 'Free Korea travel budget calculator. Today’s flight and hotel prices from your country to Seoul, Busan or Jeju, plus food and transport costs from official Korean data. Totals in your currency.',
    locale: 'en_US',
  },
  ja: {
    title: `韓国旅行の費用計算 ${TITLE_YEAR}｜ソウル・釜山・済州の物価と予算を日本円で | TRIP-B`,
    desc: '韓国旅行の費用を無料で計算。日本からソウル・釜山・済州への今日の航空券とホテル価格に、公式データに基づく物価（食費・交通費）を足して日本円で表示します。',
    locale: 'ja_JP',
  },
  zh: {
    title: `韓國旅遊花費計算 ${TITLE_YEAR}｜首爾・釜山・濟州物價、交通費與即時機票 | TRIP-B`,
    desc: '免費計算韓國旅遊預算。從台灣、香港到首爾、釜山、濟州的今日機票與住宿價格，加上依官方資料估算的餐費與交通費，以台幣、港幣顯示。',
    locale: 'zh_TW',
  },
};

export function landingMetadata(lang: KLang): Metadata {
  const { title, desc, locale } = META[lang];
  const url = `${SITE}/${lang}/korea`;
  return {
    title,
    description: desc,
    alternates: {
      canonical: url,
      languages: { en: `${SITE}/en/korea`, ja: `${SITE}/ja/korea`, 'zh-Hant': `${SITE}/zh/korea`, 'x-default': `${SITE}/en/korea` },
    },
    openGraph: { images: OG_IMAGES, title, description: desc, url, siteName: 'TRIP-B', type: 'website', locale },
  };
}

interface Text {
  eyebrow: string; h1: string; sub: string;
  daily: string; dailyIntro: string; cityTitle: (city: string) => string; styles: Record<KStyle, string>; head: string;
  hotel: string; food: string; transport: string; sights: string; airport: string;
  transportTitle: string; transportText: string;
  budgets: string; length: (days: number) => string; from: (origin: string) => string; all: string;
  faqTitle: string; faq: { q: string; a: string }[]; rate: string;
}

export default async function KoreaLanding({ lang }: { lang: KLang }) {
  const { rates, date } = await koreaRates();
  const home = getOrigin(HOME[lang])!;
  const cur = home.currency;
  const about = (krw: number) => fmtAbout(krw, cur, rates, lang);
  const [seoul, busan, jeju] = ['seoul', 'busan', 'jeju'].map(s => getKCity(s)!);

  // One person's day in comfort, sharing a hotel room.
  const day = (c: KCity) => c.hotel.standard / 2 + c.food.standard + c.transport.standard + c.activities.standard;
  const saved = Math.round((1 - day(busan) / day(seoul)) * 100);
  const trip = (style: KStyle) => about(estimateKorea({ origin: home, city: seoul, nights: FEATURED_DAYS - 1, travelers: 1, style }).total);
  const ride = `${won(SUBWAY_KRW.card)}`;
  const rideIn = fmtPrice(SUBWAY_KRW.card, cur, rates);

  const TEXT: Record<KLang, Text> = {
    en: {
      eyebrow: 'Korea trip cost calculator',
      h1: 'How much does a trip to Korea cost?',
      sub: 'Pick where you fly from. We look up today’s cheapest round-trip flights and hotels, then add food, transport and sightseeing based on official Korean price data.',
      daily: 'Daily costs in Seoul, Busan and Jeju',
      dailyIntro: `With two people sharing a hotel room, a day in comfort costs about ${about(day(seoul))} per person in Seoul, ${about(day(busan))} in Busan and ${about(day(jeju))} in Jeju. Busan is about ${saved}% cheaper than Seoul.`,
      cityTitle: c => `${c}: cost per day`, styles: { budget: 'Budget', standard: 'Comfort', luxury: 'Luxury' }, head: 'Estimate',
      hotel: 'Hotel, one room', food: 'Food', transport: 'Local transport', sights: 'Sights', airport: 'Airport, both ways (once per trip)',
      transportTitle: 'Transport costs in Korea',
      transportText: `One subway ride in Seoul costs ${ride} (${rideIn}) with a transit card such as T-money, or ${won(SUBWAY_KRW.single)} with a single ticket. For a whole day of getting around, plan about ${about(seoul.transport.budget)} to ${about(seoul.transport.standard)} in Seoul and Busan, and ${about(jeju.transport.budget)} to ${about(jeju.transport.standard)} in Jeju, where distances are longer.`,
      budgets: 'Trip budgets by country', length: d => `${d} days`, from: o => `from ${o}`, all: 'All countries and trip lengths',
      faqTitle: 'Questions people ask',
      faq: [
        { q: 'How much money do I need for 5 days in Seoul?', a: `From the US, about ${trip('budget')} per person on a budget or ${trip('standard')} in comfort, including the round-trip flight and four hotel nights. Choose your own country above to see it in your currency.` },
        { q: 'Is Busan cheaper than Seoul?', a: `Yes. In comfort style a day in Busan costs about ${about(day(busan))} per person, and about ${about(day(seoul))} in Seoul, with two people sharing a room. Most of the difference is the hotel.` },
        { q: 'How much is the subway in Korea?', a: `In Seoul one ride costs ${ride} (${rideIn}) with a transit card and ${won(SUBWAY_KRW.single)} with a single ticket.` },
      ],
      rate: `Amounts in US dollars at the rate of ${fmtDate(date, 'en')}.`,
    },
    ja: {
      eyebrow: '韓国旅行 費用計算',
      h1: '韓国旅行はいくらかかる？',
      sub: '出発国を選ぶと、今日の往復航空券とホテルの最安値を調べ、公式データに基づく食費・交通費・観光費を足して総額を出します。',
      daily: 'ソウル・釜山・済州の物価と1日の費用',
      dailyIntro: `ホテルの1室を2人で使う標準的な旅行なら、1人1日あたりソウルは約${about(day(seoul))}、釜山は約${about(day(busan))}、済州は約${about(day(jeju))}が目安です。釜山はソウルより約${saved}%安く過ごせます。`,
      cityTitle: c => `${c}の物価：1日の費用`, styles: { budget: '節約', standard: '標準', luxury: '贅沢' }, head: '目安',
      hotel: 'ホテル（1室1泊）', food: '食費', transport: '交通費', sights: '観光', airport: '空港往復（滞在中1回）',
      transportTitle: '韓国の交通費',
      transportText: `ソウルの地下鉄は、T-moneyなどの交通カードを使うと1回${ride}（約${about(SUBWAY_KRW.card)}）、1回券は${won(SUBWAY_KRW.single)}です。1日の交通費の目安は、ソウルと釜山で約${about(seoul.transport.budget)}〜${about(seoul.transport.standard)}、移動距離の長い済州で約${about(jeju.transport.budget)}〜${about(jeju.transport.standard)}です。`,
      budgets: '日本からの旅行費用（日数別）', length: d => `${d - 1}泊${d}日`, from: o => `${o}から`, all: '',
      faqTitle: 'よくある質問',
      faq: [
        { q: '日本からソウル4泊5日の費用はいくらですか？', a: `往復航空券とホテル4泊を含めて、1人あたり節約で約${trip('budget')}、標準で約${trip('standard')}が目安です。` },
        { q: '釜山の物価はソウルより安いですか？', a: `はい。ホテルの1室を2人で使う標準的な旅行の場合、1人1日あたり釜山は約${about(day(busan))}、ソウルは約${about(day(seoul))}です。差のほとんどはホテル代です。` },
        { q: '韓国の地下鉄はいくらですか？', a: `ソウルでは交通カードを使うと1回${ride}（約${about(SUBWAY_KRW.card)}）、1回券は${won(SUBWAY_KRW.single)}です。` },
      ],
      rate: `日本円は${fmtDate(date, 'ja')}のレートで計算しています。`,
    },
    zh: {
      eyebrow: '韓國旅遊花費計算',
      h1: '去韓國玩要花多少錢？',
      sub: '選擇出發地，我們會查詢今天最便宜的來回機票與住宿，再加上依韓國官方資料估算的餐費、交通與景點花費。',
      daily: '首爾、釜山、濟州的物價與每日花費',
      dailyIntro: `兩人同住一間的舒適行程，每人每天在首爾約${about(day(seoul))}，釜山約${about(day(busan))}，濟州約${about(day(jeju))}。釜山比首爾便宜約${saved}%。`,
      cityTitle: c => `${c}物價：每日花費`, styles: { budget: '省錢', standard: '舒適', luxury: '奢華' }, head: '估算',
      hotel: '住宿（一間一晚）', food: '餐費', transport: '交通', sights: '景點', airport: '機場來回（整趟一次）',
      transportTitle: '韓國交通費',
      transportText: `首爾地鐵用T-money等交通卡，每趟${ride}（約${about(SUBWAY_KRW.card)}），單程票為${won(SUBWAY_KRW.single)}。一天的交通費，首爾和釜山大約${about(seoul.transport.budget)}到${about(seoul.transport.standard)}，移動距離較長的濟州大約${about(jeju.transport.budget)}到${about(jeju.transport.standard)}。`,
      budgets: '台灣、香港出發的旅遊花費（依天數）', length: d => `${d}天${d - 1}夜`, from: o => `${o}出發`, all: '',
      faqTitle: '常見問題',
      faq: [
        { q: '從台灣到首爾玩5天4夜要多少錢？', a: `含來回機票與4晚住宿，每人省錢玩約${trip('budget')}，舒適玩約${trip('standard')}。從香港出發的金額請看下方各天數花費。` },
        { q: '釜山的物價比首爾便宜嗎？', a: `是的。兩人同住一間的舒適行程，每人每天在釜山約${about(day(busan))}，在首爾約${about(day(seoul))}，差別主要在住宿。` },
        { q: '韓國地鐵多少錢？', a: `首爾用交通卡每趟${ride}（約${about(SUBWAY_KRW.card)}），單程票為${won(SUBWAY_KRW.single)}。` },
      ],
      rate: `台幣依${fmtDate(date, 'zh')}匯率換算。`,
    },
  };
  const t = TEXT[lang];

  const links = lang === 'en'
    ? EN_FEATURED.flatMap(o => KCITIES.map(c => ({ o, c, d: FEATURED_DAYS })))
    : COST_ORIGINS[lang].flatMap(o => KCITIES.flatMap(c => KOREA_DAYS.map(d => ({ o, c, d }))));
  const rows: { label: string; of: (c: KCity) => Record<KStyle, number> }[] = [
    { label: t.hotel, of: c => c.hotel },
    { label: t.food, of: c => c.food },
    { label: t.transport, of: c => c.transport },
    { label: t.sights, of: c => c.activities },
    { label: t.airport, of: c => c.airportTransfer },
  ];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: langTag(lang),
    mainEntity: t.faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
  const cell = 'py-2.5 px-1.5 sm:px-3 text-right tabular-nums last:pr-3';

  return (
    <KoreaShell lang={lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="space-y-10">
        <div>
          <p className="text-xs font-semibold text-indigo-300">{t.eyebrow}</p>
          <h1 className="mt-1 text-3xl sm:text-4xl font-black leading-tight">{t.h1}</h1>
          <p className="text-sm text-slate-300 mt-2 max-w-3xl leading-relaxed">{t.sub}</p>
        </div>

        <KoreaCalculator lang={lang} rates={rates} />

        <section id="daily" className="scroll-mt-20">
          <h2 className="text-xl font-bold">{t.daily}</h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-3xl">{t.dailyIntro}</p>
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
            {KCITIES.map(c => (
              <div key={c.slug} className="rounded-2xl border border-slate-700 bg-slate-800/40 overflow-hidden">
                <h3 className="px-3 pt-3 pb-2 font-bold">{t.cityTitle(c.name[lang])}</h3>
                <table className="w-full text-[13px]">
                  <thead className="text-xs">
                    <tr><th scope="col" className="px-3 py-1 text-left font-medium text-slate-300">{t.head}</th>{STYLES.map(s => <th key={s} scope="col" className={`px-1.5 sm:px-3 py-1 text-right font-medium last:pr-3 ${COLOR[s]}`}>{t.styles[s]}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60">
                    {rows.map(r => (
                      <tr key={r.label}><th scope="row" className="px-3 py-2.5 text-left font-normal text-slate-300">{r.label}</th>{STYLES.map(s => <td key={s} className={cell}>{fmtMoney(r.of(c)[s], cur, rates)}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-2 leading-relaxed">{t.rate}</p>
        </section>

        <section>
          <h2 className="text-xl font-bold">{t.transportTitle}</h2>
          <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-3xl">{t.transportText}</p>
        </section>

        <KoreaPrices lang={lang} currency={cur} rates={rates} />

        <section id="budgets" className="scroll-mt-20">
          <h2 className="text-xl font-bold mb-3">{t.budgets}</h2>
          <div className="flex flex-wrap gap-2 text-sm">
            {links.map(({ o, c, d }) => {
              const origin = getOrigin(o)!;
              return (
                <Link key={o + c.slug + d} href={`/${lang}/korea-trip-cost/${koreaSlug(c.slug, d, o)}`} className="px-3 py-2 rounded-lg border border-slate-700 text-slate-300 hover:border-indigo-500">
                  {c.name[lang]} {t.length(d)} {lang === 'ja' ? '' : t.from(lang === 'en' ? origin.from ?? origin.name.en : origin.name[lang])}
                </Link>
              );
            })}
            {t.all && <Link href="/en/korea-trip-cost" className="px-3 py-2 rounded-lg border border-indigo-600 text-indigo-200 hover:border-indigo-400">{t.all} →</Link>}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">{t.faqTitle}</h2>
          {t.faq.map((f, i) => (
            <details key={f.q} open className="rounded-xl border border-slate-700 bg-slate-800/40 p-4">
              <summary data-v={i + 1} className="font-semibold cursor-pointer">{f.q}</summary>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed">{f.a}</p>
            </details>
          ))}
        </section>
      </div>
    </KoreaShell>
  );
}
