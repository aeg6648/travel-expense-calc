import type { Metadata } from 'next';
import Link from 'next/link';
import PlanWorkspace from '@/components/PlanWorkspace';
import { koreaToday } from '@/lib/days';
import { budgetNote, computePlan, decodePlan, defaultPlan, encodePlan, hasUsualRoom, planName, planPath, withUsualRoom } from '@/lib/plan';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const SITE = 'https://www.tripbudget.my';
const manwon = (n: number) => `${Math.round(n / 10_000).toLocaleString('ko-KR')}만원`;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const plan = decodePlan(await searchParams);
  if (!plan) {
    return {
      title: '여행 예산 시뮬레이터 · 날짜별 항공권 최저가부터 숙소·식비까지 | 트립비',
      description: '날짜별 항공권 최저가를 보고 출발일을 고른 뒤 숙소, 식비, 쇼핑을 바꿔 총경비를 맞춰 보세요. 링크 하나로 친구와 같이 보고 구글 시트·노션으로 내보낼 수 있어요.',
      alternates: { canonical: `${SITE}/plan` },
    };
  }
  const t = computePlan(plan);
  const title = `${planName(plan)} 여행 예산 ${manwon(t.total)} | 트립비`;
  const description = [
    `1인 ${manwon(t.perPerson)}`, `항공 ${manwon(t.flight)}`, `숙소 ${manwon(t.hotel)}`, `식비 ${manwon(t.food)}`, `쇼핑 ${manwon(t.shopping)}`, budgetNote(plan),
  ].filter(Boolean).join(' · ') + '. 링크를 열어 같이 조정해 보세요.';
  const og = `${SITE}/api/og/plan?${encodePlan(plan, { memos: false })}`;
  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: `${SITE}/plan` },
    openGraph: { title, description, url: SITE + planPath(plan), siteName: 'TRIP-B', type: 'website', images: [{ url: og, width: 1200, height: 630 }] },
    twitter: { card: 'summary_large_image', title, description, images: [og] },
  };
}

export default async function PlanPage({ searchParams }: Props) {
  const sp = await searchParams;
  const today = koreaToday();
  const asked = decodePlan(sp);
  let plan = asked ?? defaultPlan('osaka', { nights: 3, adults: 2 })!;
  let kept = asked !== null && typeof sp.fb === 'string' && Number(sp.fb) > 0;

  const notes: string[] = [];
  if (!asked && (sp.c ?? sp.city)) notes.push('링크에 있는 도시를 찾지 못해 오사카로 보여드려요.');
  if (plan.depart && plan.depart < today) {
    // A fare of a day that is over cannot be bought any more, and the usual room rate was that of the day, too.
    const undated = { ...plan, depart: undefined };
    plan = hasUsualRoom(plan) ? withUsualRoom(undated) : undated;
    kept = false;
    notes.push('링크에 있던 출발일이 지났어요. 새 날짜를 골라 주세요. 항공권은 추정치로 바꿔 두었어요.');
  } else if (asked && typeof sp.d === 'string' && sp.d !== '' && !plan.depart) {
    notes.push('링크에 있는 출발일이 올바르지 않아 비워 두었어요.');
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-700/50 bg-slate-900/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-1.5">
          <Link href="/" className="py-2 text-sm font-black tracking-tight text-white">TRIP-B</Link>
          {/* py-2 on the links: a 16px-tall link is too small to tap on a phone. */}
          <nav className="flex gap-4 whitespace-nowrap text-xs text-slate-300 [&>a]:py-2">
            <Link href="/cost" className="hover:text-white">도시별 경비</Link>
            <Link href={`/season/${Number(today.slice(5, 7))}`} className="hover:text-white">이번 달 추천</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-5">
        <PlanWorkspace key={encodePlan(plan)} initial={plan} kept={kept} today={today} notes={notes} />
      </main>
    </div>
  );
}
