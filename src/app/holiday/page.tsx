import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import { OG_IMAGES } from '@/lib/og';
import { SITE } from '@/lib/seo';
import { ZONE_KR } from '@/lib/fares';
import { HOLIDAYS_UNTIL, weekdayHolidays } from '@/lib/holidays';
import {
  HOLIDAY_TRIPS, ZONES, FARES_CHECKED_AT, dayLabel, holidayBreaks, leavePlans, tripForDay, zoneDays, zoneRange,
  type HolidayTrip,
} from '@/lib/holiday-trips';
import { koreaDay } from '@/lib/usage/values';

export const revalidate = 86400;

const YEAR = 2027;
const url = `${SITE}/holiday`;
const title = `${YEAR} 연휴·연차 달력과 연휴별 항공권 가격 · 설 추석 5월 황금연휴 | 트립비`;
const description = `${YEAR}년 연휴 날짜, 연차를 며칠 쓰면 며칠 쉬는지, 연휴마다 일본·대만·동남아·유럽 항공권이 평소의 몇 배인지 실제 조회한 요금으로 정리했어요. 추석은 연차 2일이면 9일을 쉬어요.`;

export const metadata: Metadata = {
  title,
  description,
  keywords: [`${YEAR} 연휴`, `${YEAR} 황금연휴`, `${YEAR} 연차`, '연차 쓰는 법', '연휴 해외여행', '연휴 항공권', `${YEAR} 공휴일`],
  alternates: { canonical: url },
  openGraph: { images: OG_IMAGES, title, description, url, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B' },
};

const md = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8))}`;

function tone(x: number | null): string {
  if (x === null) return 'text-slate-400';
  if (x <= 1.1) return 'text-emerald-300';
  if (x <= 1.35) return 'text-slate-200';
  if (x <= 1.6) return 'text-amber-300';
  return 'text-rose-300';
}

export default function HolidayHub() {
  const today = koreaDay();
  const trips = HOLIDAY_TRIPS.filter(h => h.to >= today);
  const rows = trips.map(h => {
    const z = zoneDays(h);
    return { h, peak: ZONES.map(k => ({ zone: k, range: zoneRange(z[k]) })) };
  });
  const cells = rows.flatMap(({ h, peak }) => peak.flatMap(p => (p.range ? [{ h, zone: p.zone, high: p.range.high }] : [])));
  const worst = cells.length ? cells.reduce((a, b) => (b.high.factor > a.high.factor ? b : a)) : null;
  const calm = cells.filter(c => c.high.factor <= 1.1);
  const from = today > `${YEAR}-01-01` ? today : `${YEAR}-01-01`;
  const byLeave = [1, 2, 3, 4, 5].map(n => ({ n, plans: leavePlans(n, from).slice(0, 5) })).filter(x => x.plans.length);
  const breaks = holidayBreaks(`${YEAR}-01-01`).filter(b => b.start.startsWith(`${YEAR}`));
  const onWeekdays = weekdayHolidays(YEAR);
  const twoDays = leavePlans(2, `${YEAR}-01-01`)[0];

  const faq = [
    {
      q: `${YEAR}년에 3일 이상 쉬는 연휴는 몇 번인가요?`,
      a: `${breaks.length}번이에요. ${breaks.map(b => `${b.name} ${md(b.start)}~${md(b.end)}(${b.days}일)`).join(', ')}. 평일에 쉬는 공휴일은 모두 ${onWeekdays}일이에요.`,
    },
    ...(twoDays ? [{
      q: '연차를 가장 알뜰하게 쓰는 방법은 무엇인가요?',
      a: `연차 2일로 ${twoDays.days}일을 쉬는 ${twoDays.holidays.join('·')} 연휴예요. ${twoDays.leave.map(dayLabel).join('과 ')}에 연차를 쓰면 ${dayLabel(twoDays.start)}부터 ${dayLabel(twoDays.end)}까지 이어져요.`,
    }] : []),
    ...(worst ? [{
      q: '항공권이 가장 많이 오르는 연휴는 언제인가요?',
      a: `조회한 요금으로는 ${worst.h.name}의 ${ZONE_KR[worst.zone]} 노선이에요. ${dayLabel(worst.high.date)} 출발이 평소의 ${worst.high.factor.toFixed(1)}배예요.`,
    }] : []),
    ...(calm.length ? [{
      q: '연휴인데도 항공권이 안 오르는 곳이 있나요?',
      a: `있어요. ${calm.map(c => `${c.h.name}의 ${ZONE_KR[c.zone]}`).join(', ')} 노선은 가장 비싼 날도 평소의 1.1배를 넘지 않았어요.`,
    }] : []),
  ];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'ItemList', itemListElement: trips.map((h, i) => ({ '@type': 'ListItem', position: i + 1, name: h.name, url: `${SITE}/holiday/${h.slug}` })) },
      { '@type': 'FAQPage', mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    ],
  };

  const planLink = (p: { start: string; end: string }): HolidayTrip | undefined => tripForDay(p.start, p.end);

  return (
    <SeoShell crumbs={[{ href: '/holiday', label: '연휴별 항공권' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <article className="space-y-8">
        <header className="space-y-3">
          <p className="text-xs text-indigo-300 font-semibold">{YEAR}년 월력요항 기준 · 요금 조회 {FARES_CHECKED_AT.replaceAll('-', '.')}</p>
          <h1 className="text-3xl sm:text-4xl font-black leading-tight break-keep">{YEAR} 연휴, 항공권은 얼마나 오르고 연차는 며칠 쓰면 될까?</h1>
          <p className="text-slate-300 leading-relaxed break-keep">
            {YEAR}년에는 3일 이상 쉬는 연휴가 {breaks.length}번 있어요.
            {twoDays && <> {twoDays.holidays.join('·')}은 연차 2일이면 <strong className="text-white">{twoDays.days}일</strong>을 쉬어요.</>}
            {worst && <> 항공권은 {worst.h.name}의 {ZONE_KR[worst.zone]} 노선이 평소의 <strong className="text-rose-300">{worst.high.factor.toFixed(1)}배</strong>로 가장 많이 올라요.</>}
          </p>
        </header>

        <section>
          <h2 className="text-xl font-bold mb-1">연휴별 항공권, 평소의 몇 배?</h2>
          <p className="text-sm text-slate-400 mb-3">연휴 앞뒤에서 가장 비싼 출발일 기준이에요. 연휴를 누르면 도시별 요금과 싼 출발일이 나와요.</p>
          <div className="overflow-x-auto rounded-2xl border border-slate-800">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/60 text-[11px] sm:text-xs text-slate-400">
                <tr>
                  <th scope="col" className="text-left px-2.5 sm:px-3 py-3">연휴</th>
                  {ZONES.map(z => <th key={z} scope="col" className="px-1 sm:px-3 py-3 text-center break-keep">{ZONE_KR[z]}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {rows.map(({ h, peak }) => (
                  <tr key={h.slug}>
                    <th scope="row" className="text-left font-normal px-2.5 sm:px-3 py-3 break-keep">
                      <Link href={`/holiday/${h.slug}`} className="text-indigo-300 underline hover:text-indigo-200">{h.name}</Link>
                      <span className="block text-[11px] text-slate-400">{md(h.start)}~{md(h.end)}</span>
                    </th>
                    {peak.map(p => (
                      <td key={p.zone} className={`px-1 sm:px-3 py-3 text-center tabular-nums ${tone(p.range?.high.factor ?? null)}`}>
                        <span className="whitespace-nowrap">{p.range ? `${p.range.high.factor.toFixed(1)}배` : '-'}</span>
                        {p.range && <span className="block text-[11px] text-slate-400">{md(p.range.high.date)}</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">연차 며칠이면 며칠 쉴까?</h2>
          <div className="space-y-4">
            {byLeave.map(({ n, plans }) => (
              <div key={n}>
                <h3 className="text-sm font-semibold text-slate-200 mb-2">연차 {n}일</h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
                  {plans.map(p => {
                    const trip = planLink(p);
                    return (
                      <li key={p.start} className="rounded-xl border border-slate-800 bg-slate-800/40 px-4 py-3">
                        <strong className="text-slate-100">{p.days}일</strong> <span className="text-slate-300">{dayLabel(p.start)} ~ {dayLabel(p.end)}</span>
                        <span className="block text-[11px] text-slate-400 mt-1">
                          {trip ? <Link href={`/holiday/${trip.slug}`} className="text-indigo-300 underline">{p.holidays.join('·')} 항공권 보기</Link> : p.holidays.join('·')} · 연차 {p.leave.map(md).join(', ')}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold mb-3">자주 묻는 질문</h2>
          <div className="space-y-3">
            {faq.map((f, i) => (
              <details key={f.q} className="rounded-xl border border-slate-800 bg-slate-800/40 p-4" open>
                <summary data-v={i + 1} className="font-semibold cursor-pointer break-keep">{f.q}</summary>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed break-keep">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <p className="text-[11px] text-slate-400 leading-relaxed break-keep">
          공휴일은 우주항공청공고 제2026-0078호 {YEAR}년 월력요항({HOLIDAYS_UNTIL}까지) 기준이고, 임시공휴일이 정해지면 달라져요. 요금 배수는 {FARES_CHECKED_AT.replaceAll('-', '.')} 마이리얼트립 요금 달력에서 조회한 인천 출발 왕복 최저가를, 같은 달 평소 요금과 비교한 노선별 중간값이에요.
          {' '}<Link href="/guides/peak-season-travel-cost" className="text-indigo-300 underline">성수기 피하는 법</Link>
        </p>
      </article>
    </SeoShell>
  );
}