import Link from 'next/link';
import RateCredit from '@/components/RateCredit';
import { CITIES } from '@/lib/destinations';
import { HOME_FAQ } from '@/lib/home-faq';
import { COUNTRIES } from '@/lib/travel-data';

const MORE = [
  { href: '/plan', label: '🎚️ 예산 시뮬레이터' },
  { href: '/compare', label: '⚖️ 도시 비교' },
  { href: '/cost', label: '🏙️ 도시별 여행 경비 전체' },
  { href: '/course', label: '🗓️ 3박 4일 완성 일정' },
  { href: '/holiday', label: '🗓️ 2027 연휴별 항공권' },
  { href: '/season', label: '📅 도시별 가장 싼 달' },
  { href: '/trending', label: '📺 연예인·예능 여행지' },
  { href: '/cost/bangkok-3n4d', label: '방콕 3박4일 경비' },
  { href: '/cost/osaka-3n4d', label: '오사카 3박4일 경비' },
  { href: '/cost/tokyo-2people', label: '도쿄 2인 여행 예산' },
  { href: '/cost/danang-4n5d', label: '다낭 4박5일 경비' },
  { href: '/budget/100', label: '100만원 해외여행 추천' },
  { href: '/budget/50', label: '50만원 해외여행 추천' },
];

const GUIDES = [
  { href: '/guides/20s-first-overseas-travel-budget', label: '🎒 20대 첫 해외여행 예산 얼마면 될까?' },
  { href: '/guides/japan-travel-cost-2026', label: '🗼 2027 일본 여행 경비와 환율' },
  { href: '/guides/southeast-asia-budget-ranking', label: '🌴 동남아 도시별 여행 경비 순위' },
  { href: '/guides/peak-season-travel-cost', label: '📈 2027 연휴 출발일별 항공권 배수' },
];

function Links({ title, links, wide }: { title: string; links: { href: string; label: string }[]; wide?: boolean }) {
  return (
    <div>
      <h3 className="text-xs font-semibold text-slate-300 mb-2">{title}</h3>
      <ul className={`grid gap-x-3 text-xs ${wide ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-2 md:grid-cols-4'}`}>
        {links.map(({ href, label }) => (
          <li key={href}><Link href={href} prefetch={false} className="block py-1.5 text-indigo-300 hover:text-indigo-200 transition-colors">{label}</Link></li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Links to the rest of the site and the questions. Part of the server HTML on
 * every tab: search engines only follow links they can see there.
 */
export default function HomeLinks() {
  return (
    <div data-u="footer" className="bg-slate-800/40 border border-slate-700/40 rounded-2xl p-5 sm:p-8 space-y-6 text-sm">
      <div>
        <h2 className="text-lg font-bold text-slate-100 mb-2">여행 경비 계산기</h2>
        <p className="text-slate-300 leading-relaxed">
          예산에 맞는 해외 여행지를 찾고, 항공권·숙박·식비가 얼마씩 드는지 한눈에 확인하세요.
          일본·태국·베트남·유럽 등 주요 여행지의 예상 경비와 오늘 기준 실시간 항공권·숙소 최저가를 함께 보여드려요.
        </p>
      </div>
      <Links title="🗺️ 국가별 경비 가이드" links={COUNTRIES.map(c => ({ href: `/country/${c.code.toLowerCase()}`, label: `${c.flag} ${c.nameKR} 여행 경비` }))} />
      <Links title="🏙️ 도시별 여행 경비" links={CITIES.filter(c => c.popular).map(c => ({ href: `/cost/${c.slug}`, label: `${c.nameKR} 여행 경비` }))} />
      <Links title="💸 일정·예산별 경비" links={MORE} />
      <Links title="📖 여행 예산 가이드" links={GUIDES} wide />
      <div>
        <h2 className="text-base font-bold text-slate-100 mb-3">자주 묻는 질문</h2>
        <div className="space-y-2">
          {HOME_FAQ.map(({ q, a }, i) => (
            <details key={q} className="group rounded-xl border border-slate-700/50 bg-slate-900/40 px-4 py-3">
              <summary data-v={i + 1} className="cursor-pointer list-none text-slate-200 font-medium flex items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
                <h3 className="text-sm font-medium">{q}</h3>
                <span className="text-slate-400 transition-transform group-open:rotate-45" aria-hidden>+</span>
              </summary>
              <p className="mt-2 text-slate-300 leading-relaxed">{a}</p>
            </details>
          ))}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              inLanguage: 'ko-KR',
              mainEntity: HOME_FAQ.map(({ q, a }) => ({
                '@type': 'Question',
                name: q,
                acceptedAnswer: { '@type': 'Answer', text: a },
              })),
            }),
          }}
        />
      </div>
      <div className="text-xs text-slate-400 border-t border-slate-700/60 pt-4 space-y-1 leading-relaxed">
        <p className="break-keep">최저가는 실시간 조회 결과이고, 예상 경비는 조회한 항공권·숙소 요금과 각 나라의 여행자 지출 조사로 계산한 추정치라 실제와 다를 수 있어요. 환율 <RateCredit /></p>
        <p className="flex gap-4">
          <Link href="/guides" prefetch={false} className="py-1 text-indigo-300 hover:text-indigo-200">전체 가이드</Link>
          <Link href="/privacy" prefetch={false} className="py-1 text-indigo-300 hover:text-indigo-200">개인정보처리방침</Link>
        </p>
      </div>
    </div>
  );
}