import Link from 'next/link';
import KoreaShell from '@/components/KoreaShell';
import KoreaCalculator from '@/components/KoreaCalculator';
import { KCITIES, ORIGINS, koreaSlug, type KLang } from '@/lib/korea';

export const KOREA_COPY: Record<KLang, { title: string; h1: string; sub: string; desc: string; popular: string }> = {
  en: {
    title: 'Korea Trip Cost Calculator 2026 – Seoul, Busan & Jeju budget with live prices | TRIP-B',
    h1: 'How much does a trip to Korea cost?',
    sub: 'Pick where you fly from. We pull today’s cheapest round-trip flights and hotels, then add food, transport and sightseeing from official Korean price data.',
    desc: 'Free Korea travel budget calculator: live flight and hotel prices from your country to Seoul, Busan or Jeju, daily food and transport costs from official 2026 data, K-ETA and tax-refund tips. Totals in your currency.',
    popular: 'Popular budgets',
  },
  ja: {
    title: '韓国旅行の費用計算 2026｜ソウル・釜山・済州の予算をリアルタイム価格で | TRIP-B',
    h1: '韓国旅行はいくらかかる？',
    sub: '出発国を選ぶと、今日の往復航空券とホテルの最安値を取得し、公式データに基づく食費・交通費・観光費を足して総額を出します。',
    desc: '韓国旅行の予算を無料で計算。日本からソウル・釜山・済州へのリアルタイム航空券とホテル価格、2026年の公式データに基づく食費・交通費、K-ETAと免税の情報まで。日本円で表示。',
    popular: '人気の予算',
  },
  zh: {
    title: '韓國旅遊花費計算 2026｜首爾・釜山・濟州預算與即時價格 | TRIP-B',
    h1: '去韓國玩要花多少錢？',
    sub: '選擇出發地，我們會查詢今天最便宜的來回機票與飯店，再加上依韓國官方資料估算的餐費、交通與景點花費。',
    desc: '免費韓國旅遊預算計算機：從台灣、香港出發到首爾・釜山・濟州的即時機票與飯店價格，2026年官方資料的餐費與交通費，K-ETA與退稅資訊，以台幣・港幣顯示。',
    popular: '熱門預算',
  },
};

export default function KoreaLanding({ lang }: { lang: KLang }) {
  const c = KOREA_COPY[lang];
  const featured = lang === 'ja' ? ['japan'] : lang === 'zh' ? ['taiwan', 'hong-kong'] : ['usa', 'uk', 'australia', 'singapore'];
  return (
    <KoreaShell lang={lang}>
      <div className="space-y-6">
        <div>
          <p className="text-[11px] font-semibold tracking-widest text-indigo-300">KOREA · 2026</p>
          <h1 className="text-3xl sm:text-4xl font-black">{c.h1}</h1>
          <p className="text-sm text-slate-300 mt-2 max-w-3xl">{c.sub}</p>
        </div>
        <KoreaCalculator lang={lang} />
        <section>
          <h2 className="text-base font-bold mb-2">{c.popular}</h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {featured.flatMap(o => KCITIES.map(k => (
              <Link key={o + k.slug} href={`/en/korea-trip-cost/${koreaSlug(k.slug, 5, o)}`} className="px-3 py-1.5 rounded-lg border border-slate-700 hover:border-indigo-500">
                {k.name[lang]} {lang === 'ja' ? '5日間' : lang === 'zh' ? '5天' : '5 days'} · {ORIGINS.find(x => x.slug === o)?.name[lang]}
              </Link>
            )))}
          </div>
        </section>
      </div>
    </KoreaShell>
  );
}
