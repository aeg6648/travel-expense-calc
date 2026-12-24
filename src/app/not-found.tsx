import type { Metadata } from 'next';
import Link from 'next/link';
import { NotFoundGuess, NotFoundLanguage } from '@/components/NotFoundHelp';
import PlaceSearch from '@/components/PlaceSearch';
import SeoShell from '@/components/SeoShell';
import { CITIES } from '@/lib/destinations';
import { allPlaces } from '@/lib/seo';

// Shown for every address that does not exist, with status 404. Next adds the
// "noindex" tag itself. No canonical: the address is not a page.
export const metadata: Metadata = {
  title: '없는 페이지예요 | 트립비',
  description: '주소가 바뀌었거나 글자가 빠졌을 수 있어요. 도시나 나라 이름으로 여행 경비 페이지를 찾아보세요.',
  alternates: {},
};

const WAYS = [
  { href: '/cost', icon: '🗺️', title: '도시별 경비 목록', body: `${CITIES.length}개 도시의 기간별 1인·2인 경비` },
  { href: '/plan', icon: '🎚️', title: '예산 시뮬레이터', body: '항공·숙소·식비를 바꿔 가며 총액 계산' },
  { href: '/', icon: '🏠', title: '트립비 홈', body: '가진 예산으로 갈 수 있는 나라 찾기' },
];

export default function NotFound() {
  const places = allPlaces();
  return (
    <NotFoundLanguage>
      <SeoShell>
        <div className="max-w-2xl mx-auto py-6 space-y-6">
          <header>
            <h1 className="text-3xl font-black">없는 페이지예요</h1>
            <p className="text-slate-300 mt-2 leading-relaxed break-keep">주소가 바뀌었거나 글자가 빠졌을 수 있어요. 찾던 도시를 검색하거나 아래에서 골라 주세요.</p>
          </header>
          <NotFoundGuess places={places} />
          <PlaceSearch places={places} label="도시나 나라 이름으로 찾기" cityCount={CITIES.length} />
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {WAYS.map(w => (
              <li key={w.href}>
                <Link href={w.href} className="block h-full rounded-2xl border border-slate-700 bg-slate-800/40 p-4 hover:border-indigo-500">
                  <span aria-hidden className="text-xl">{w.icon}</span>
                  <span className="block mt-1 font-bold text-white">{w.title}</span>
                  <span className="block mt-1 text-xs text-slate-400 leading-relaxed break-keep">{w.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </SeoShell>
    </NotFoundLanguage>
  );
}