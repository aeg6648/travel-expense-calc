import type { Metadata } from 'next';
import Link from 'next/link';
import { decodePlan, defaultPlan, computePlan, encodePlan } from '@/lib/plan';
import { getCity } from '@/lib/destinations';
import PlanWorkspace from '@/components/PlanWorkspace';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SITE = 'https://www.tripbudget.my';

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const plan = decodePlan(sp);
  if (!plan) {
    return {
      title: '여행 예산 시뮬레이터 · 항공·숙소·식비 슬라이더로 조정 | 트립비',
      description: '항공권 등급, 숙소, 하루 식비, 일자별 쇼핑 예산을 슬라이더로 바꾸면 총경비가 실시간으로 바뀌어요. 카카오톡으로 동행자와 공유하고 구글 시트·노션으로 내보내세요.',
      alternates: { canonical: `${SITE}/plan` },
    };
  }
  const city = getCity(plan.city);
  const t = computePlan(plan);
  const title = `${city?.nameKR} ${plan.nights}박 ${plan.nights + 1}일 ${plan.adults}명 여행 예산 ${Math.round(t.total / 10000).toLocaleString('ko-KR')}만원 | 트립비`;
  const description = `1인 ${Math.round(t.perPerson / 10000)}만원 · 항공 ${Math.round(t.flight / 10000)}만 · 숙소 ${Math.round(t.hotel / 10000)}만 · 식비 ${Math.round(t.food / 10000)}만 · 쇼핑 ${Math.round(t.shopping / 10000)}만. 링크를 열어 같이 조정해 보세요.`;
  const og = `${SITE}/api/og/plan?${encodePlan(plan)}`;
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `${SITE}/plan` },
    openGraph: { title, description, url: `${SITE}/plan?${encodePlan(plan)}`, siteName: 'TRIP-B', type: 'website', images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function PlanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const plan = decodePlan(sp) ?? defaultPlan('osaka', { nights: 3, adults: 2 })!;
  const city = getCity(plan.city);

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-700/50">
        <div className="max-w-6xl mx-auto px-4 py-1.5 flex items-center justify-between">
          <Link href="/" className="text-sm font-black tracking-tight text-white py-2">TRIP-B</Link>
          {/* py-2 on the links: a 16px-tall link is too small to tap on a phone. */}
          <nav className="flex gap-4 text-xs text-slate-400 whitespace-nowrap [&>a]:py-2">
            <Link href="/cost" className="hover:text-slate-200">도시별 경비</Link>
            <Link href={`/season/${new Date().getMonth() + 1}`} className="hover:text-slate-200">이번 달 추천</Link>
          </nav>
        </div>
      </header>
      <main className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        <div>
          <p className="text-[11px] font-semibold text-indigo-300 tracking-widest">BUDGET SIMULATOR</p>
          <h1 className="text-2xl sm:text-3xl font-black">{city?.nameKR} {plan.nights}박 {plan.nights + 1}일 예산 시뮬레이터</h1>
          <p className="text-sm text-slate-400 mt-1">항공 등급을 낮추면 식비가 얼마나 늘어날지, Day 1 쇼핑을 줄이면 총액이 얼마가 될지 슬라이더로 바로 확인하세요.</p>
        </div>
        <PlanWorkspace key={encodePlan(plan)} plan={plan} autoLive={!sp.fb} />
      </main>
    </div>
  );
}
