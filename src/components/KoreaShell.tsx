import Link from 'next/link';
import HtmlLang from '@/components/HtmlLang';
import RateCredit from '@/components/RateCredit';
import { langTag, type KLang } from '@/lib/korea';

const NAV: Record<KLang, { title: string; guides: string; guidesHref: string; footer: string }> = {
  en: {
    title: 'Korea Trip Cost Calculator',
    guides: 'Cost guides',
    guidesHref: '/en/korea-trip-cost',
    footer: 'TRIP-B (tripbudget.my). Live prices come from MyRealTrip; other costs are estimates based on official Korean price data. Some links are affiliate links.',
  },
  ja: {
    title: '韓国旅行 費用計算',
    guides: '日数別の費用',
    guidesHref: '/ja/korea#budgets',
    footer: 'TRIP-B（tripbudget.my）。リアルタイム価格はMyRealTrip、その他の費用は韓国の公式物価データをもとにした推定です。一部のリンクはアフィリエイトリンクです。',
  },
  zh: {
    title: '韓國旅遊花費計算',
    guides: '各天數花費',
    guidesHref: '/zh/korea#budgets',
    footer: 'TRIP-B（tripbudget.my）。即時價格來自 MyRealTrip，其他花費是依韓國官方物價資料推估。部分連結為聯盟行銷連結。',
  },
};

const LANGS: { lang: KLang; label: string }[] = [{ lang: 'en', label: 'English' }, { lang: 'ja', label: '日本語' }, { lang: 'zh', label: '中文' }];

/** `versions`: this page's address in the languages that have it. Others switch to their calculator. */
export default function KoreaShell({ lang, versions = {}, children }: { lang: KLang; versions?: Partial<Record<KLang, string>>; children: React.ReactNode }) {
  const n = NAV[lang];
  const tag = langTag(lang);
  return (
    // The server HTML says <html lang="ko"> on every page, so the language is
    // stated here too: fonts, translators and crawlers read it before any script.
    // Japanese has no spaces: where the browser can, lines end between phrases, not inside a word.
    <div lang={tag} className={`min-h-screen bg-[#0f1117] text-slate-100 ${lang === 'ja' ? '[word-break:auto-phrase]' : ''}`}>
      <HtmlLang lang={tag} />
      <header data-u="menu" className="sticky top-0 z-40 bg-[#0f1117]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link href={`/${lang}/korea`} className="py-2 text-sm font-black tracking-tight whitespace-nowrap">TRIP-B <span className="text-slate-400 font-medium hidden sm:inline">· {n.title}</span></Link>
          {/* One line: on a 390px phone the long title used to squeeze these links
              into two-character columns ("日本" / "語"). The title shows from sm up. */}
          <nav className="flex gap-3 text-xs text-slate-300 whitespace-nowrap [&>a]:py-2">
            <Link href={n.guidesHref} className="hidden min-[360px]:inline hover:text-white">{n.guides}</Link>
            {LANGS.map(l => (
              <Link key={l.lang} href={versions[l.lang] ?? `/${l.lang}/korea`} lang={langTag(l.lang)} aria-current={l.lang === lang ? 'true' : undefined} className={l.lang === lang ? 'text-white font-semibold' : 'hover:text-white'}>{l.label}</Link>
            ))}
            <Link href="/" lang="ko" className="hover:text-white">한국어</Link>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      <footer className="border-t border-slate-800 mt-10">
        <p className="max-w-6xl mx-auto px-4 py-6 text-[11px] leading-relaxed text-slate-400">{n.footer} <RateCredit /></p>
      </footer>
    </div>
  );
}
