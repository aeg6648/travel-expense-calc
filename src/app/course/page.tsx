import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import { SITE, nightsLabel } from '@/lib/seo';
import { getCity } from '@/lib/destinations';
import { won } from '@/lib/estimate';
import { TRIP_PLANS, PLAN_CHECKED_AT, confirmedTotal, formatLocal, toKRW } from '@/lib/trip-plans';

export const revalidate = 86400;

const [Y, M, D] = PLAN_CHECKED_AT.split('-').map(Number);
const CHECKED = `${Y}년 ${M}월 ${D}일`;

export const metadata: Metadata = {
  title: '해외여행 완성 일정 · 오사카·도쿄·타이베이·다낭 3박 4일 코스 (시간표·입장료·교통비) | 트립비',
  description: `그대로 따라갈 수 있게 시간표까지 짠 3박 4일 일정 ${TRIP_PLANS.length}개. 입장료와 교통비는 ${CHECKED}에 공식 요금으로 확인했고 항목마다 출처를 달았어요.`,
  alternates: { canonical: `${SITE}/course` },
};

export default function CourseHub() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: '해외여행 완성 일정',
    itemListElement: TRIP_PLANS.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: `${getCity(p.citySlug)?.nameKR ?? p.citySlug} ${nightsLabel(p.nights)} 완성 일정`,
      url: `${SITE}/course/${p.slug}`,
    })),
  };
  return (
    <SeoShell crumbs={[{ href: '/course', label: '완성 일정' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="space-y-2 mb-8">
        <p className="text-[11px] font-semibold tracking-widest text-indigo-300">READY-MADE TRIPS</p>
        <h1 className="text-3xl sm:text-4xl font-black break-keep">그대로 따라가는 완성 일정</h1>
        <p className="text-sm text-slate-400 break-keep">
          시간표, 입장료, 교통비까지 넣은 일정이에요. 금액은 {CHECKED}에 운영사·관공서 페이지에서 확인했고 항목마다 출처를 달았어요.
        </p>
      </header>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {TRIP_PLANS.map(p => {
          const city = getCity(p.citySlug);
          if (!city) return null;
          const total = confirmedTotal(p);
          return (
            <Link key={p.slug} href={`/course/${p.slug}`} className="block rounded-2xl border border-slate-800 bg-slate-800/40 p-5 hover:border-indigo-500">
              <h2 className="text-xl font-bold">{city.nameKR} {nightsLabel(p.nights)}</h2>
              <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{p.summary}</p>
              <ol className="mt-3 space-y-1 text-xs text-slate-400">
                {p.days.map((d, i) => <li key={d.title}><span className="text-indigo-300">Day {i + 1}</span> {d.title}</li>)}
              </ol>
              <p className="text-xs text-slate-400 mt-3">
                교통·입장료 1인 <strong className="text-emerald-300">{formatLocal(total, p.cur)}</strong> · 약 {won(toKRW(total, p.cur))}
              </p>
            </Link>
          );
        })}
      </div>
    </SeoShell>
  );
}
