import Link from 'next/link';
import HtmlLang from '@/components/HtmlLang';
import type { KLang } from '@/lib/korea';

const NAV: Record<KLang, { title: string; guides: string }> = {
  en: { title: 'Korea Trip Cost Calculator', guides: 'Cost guides' },
  ja: { title: '韓国旅行 費用計算', guides: '費用ガイド' },
  zh: { title: '韓國旅遊花費計算', guides: '花費指南' },
};

export default function KoreaShell({ lang, children }: { lang: KLang; children: React.ReactNode }) {
  const n = NAV[lang];
  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-100">
      <HtmlLang lang={lang === 'zh' ? 'zh-Hant' : lang} />
      <header data-u="menu" className="sticky top-0 z-40 bg-[#0f1117]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link href={`/${lang}/korea`} className="text-sm font-black tracking-tight whitespace-nowrap">TRIP-B <span className="text-slate-400 font-medium hidden sm:inline">· {n.title}</span></Link>
          {/* One line: on a 390px phone the long title used to squeeze these links
              into two-character columns ("日本" / "語"). The title shows from sm up. */}
          <nav className="flex gap-3 text-xs text-slate-400 whitespace-nowrap [&>a]:py-2">
            <Link href="/en/korea-trip-cost" className="hover:text-slate-200">{n.guides}</Link>
            <Link href="/en/korea" className={lang === 'en' ? 'text-white' : 'hover:text-slate-200'}>EN</Link>
            <Link href="/ja/korea" className={lang === 'ja' ? 'text-white' : 'hover:text-slate-200'}>日本語</Link>
            <Link href="/zh/korea" className={lang === 'zh' ? 'text-white' : 'hover:text-slate-200'}>中文</Link>
            <Link href="/" className="hover:text-slate-200">한국어</Link>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6">{children}</main>
      <footer className="border-t border-slate-800 mt-10">
        <p className="max-w-6xl mx-auto px-4 py-6 text-[10px] text-slate-500">
          TRIP-B (tripbudget.my). Live prices from MyRealTrip; other costs are estimates from official Korean price data. Some links are affiliate links.
        </p>
      </footer>
    </div>
  );
}
