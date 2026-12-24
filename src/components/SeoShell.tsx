import Link from 'next/link';
import RateCredit from '@/components/RateCredit';
import { BUDGET_AMOUNTS, MONTH_KR, SITE } from '@/lib/seo';
import { CITIES } from '@/lib/destinations';

export default function SeoShell({ children, crumbs }: { children: React.ReactNode; crumbs?: { href: string; label: string }[] }) {
  const popular = CITIES.filter(c => c.popular).slice(0, 16);
  // The same trail for search engines, so the two can never differ.
  const trail = crumbs?.length ? {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ href: '', label: '트립비' }, ...crumbs].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: `${SITE}${c.href}` })),
  } : null;
  return (
    <div className="min-h-screen bg-[#0f1117] text-slate-100">
      {trail && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(trail) }} />}
      <header data-u="menu" className="sticky top-0 z-40 bg-[#0f1117]/95 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0 py-2 text-sm font-black tracking-tight text-white">TRIP-B <span className="text-slate-400 font-medium">트립비</span></Link>
          {/* One line that scrolls sideways on narrow screens instead of wrapping. */}
          <nav className="flex gap-4 text-xs text-slate-400 whitespace-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden [&>a]:py-2">
            <Link href="/cost" className="hover:text-slate-200">도시별 경비</Link>
            <Link href="/compare" className="hover:text-slate-200">도시 비교</Link>
            <Link href="/course" className="hover:text-slate-200">완성 일정</Link>
            <Link href="/holiday" className="hover:text-slate-200">연휴 항공권</Link>
            <Link href="/budget/100" className="hover:text-slate-200">예산별 추천</Link>
            <Link href="/trending" className="hover:text-slate-200">연예인 여행지</Link>
            <Link href="/season" className="hover:text-slate-200">언제 갈까</Link>
            <Link href="/plan" className="hover:text-slate-200 text-indigo-300">시뮬레이터</Link>
            <Link href="/mcp" className="hover:text-slate-200 hidden sm:inline">AI 연결(MCP)</Link>
            <Link href="/en/korea" className="hover:text-slate-200 hidden sm:inline">Visit Korea</Link>
          </nav>
        </div>
      </header>
      {crumbs && crumbs.length > 0 && (
        <nav aria-label="breadcrumb" className="max-w-5xl mx-auto px-4 pt-4 text-[11px] text-slate-400 flex flex-wrap gap-1">
          <Link href="/" className="hover:text-slate-300">홈</Link>
          {crumbs.map(c => (
            <span key={c.href} className="flex gap-1"><span>›</span><Link href={c.href} className="hover:text-slate-300">{c.label}</Link></span>
          ))}
        </nav>
      )}
      <main className="max-w-5xl mx-auto px-4 py-6">{children}</main>
      <footer data-u="footer" className="border-t border-slate-800 mt-12">
        <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <p className="font-semibold text-slate-300 mb-2">인기 도시 여행 경비</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {popular.map(c => <Link key={c.slug} href={`/cost/${c.slug}`} className="text-slate-400 hover:text-indigo-300">{c.nameKR} 여행 경비</Link>)}
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-300 mb-2">예산으로 찾기</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {BUDGET_AMOUNTS.map(a => <Link key={a} href={`/budget/${a}`} className="text-slate-400 hover:text-indigo-300">{a}만원 해외여행</Link>)}
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-300 mb-2"><Link href="/season" className="hover:text-white">해외여행 싼 달</Link>과 월별 추천</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {MONTH_KR.map((m, i) => <Link key={m} href={`/season/${i + 1}`} className="text-slate-400 hover:text-indigo-300">{m} 해외여행</Link>)}
            </div>
          </div>
        </div>
        <p className="max-w-5xl mx-auto px-4 pb-8 text-[11px] leading-relaxed text-slate-400">
          예상 경비는 조회한 항공권·숙소 요금과 각 나라의 여행자 지출 조사로 계산한 추정치라 실제와 다를 수 있어요. 일부 링크는 제휴 링크로 예약 시 트립비가 수수료를 받을 수 있어요.
          · <Link href="/guides" className="underline hover:text-slate-200">여행 가이드</Link>
          {' '}· <Link href="/app" className="underline hover:text-slate-200">앱 설치</Link>
          {' '}· <Link href="/privacy" className="underline hover:text-slate-200">개인정보처리방침</Link>
          {' '}· 환율 <RateCredit />
        </p>
      </footer>
    </div>
  );
}
