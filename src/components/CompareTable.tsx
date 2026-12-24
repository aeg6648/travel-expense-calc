import { Fragment } from 'react';
import Link from 'next/link';
import type { ComparedCity } from '@/lib/compare';
import { manwon, roughWon } from '@/lib/estimate';
import { monthsText } from '@/lib/ko';
import { STYLES, STYLE_KR, costSlug, NIGHT_VARIANTS } from '@/lib/seo';
import { simulatorHref } from '@/lib/plan';

/** The address of the cost page closest to this trip. */
const costHref = (slug: string, nights: number) => `/cost/${NIGHT_VARIANTS.includes(nights) ? costSlug(slug, nights) : slug}`;

const cell = 'py-2.5 px-1 sm:px-3 last:pr-3 text-right';

/** "3~4월·10~1월" may only break after the dot. */
const monthsCell = (list: number[]) => monthsText(list).split('·').map((part, i) => <Fragment key={part}>{i > 0 && <>·<wbr /></>}<span className="whitespace-nowrap">{part}</span></Fragment>);

/**
 * Two or three cities side by side. Used by the /compare tool in the browser
 * and by the fixed pair pages on the server.
 */
export default function CompareTable({ rows, nights, people, month }: { rows: ComparedCity[]; nights: number; people: number; month: number }) {
  // Amounts get the lowest one marked. Two that read the same are a tie, which marks none.
  const amounts = (label: string, values: number[], format = manwon, strong = false) => {
    const shown = values.map(v => format(Math.round(v)));
    const low = values.indexOf(Math.min(...values));
    const best = (i: number) => i === low && shown.filter(s => s === shown[low]).length === 1;
    return (
      <tr key={label} className={strong ? 'bg-slate-800/40' : undefined}>
        <th scope="row" className="py-2.5 pl-3 pr-1 text-left font-medium text-slate-300 break-keep">{label}</th>
        {shown.map((amount, i) => (
          <td key={rows[i].city.slug} className={`${cell} tabular-nums ${strong ? 'font-bold' : ''} ${best(i) ? 'text-emerald-300 font-bold' : 'text-slate-100'}`}>
            {amount}
            {best(i) && <span className="sr-only"> (가장 저렴)</span>}
          </td>
        ))}
      </tr>
    );
  };
  const words = (label: string, cells: React.ReactNode[]) => (
    <tr key={label}>
      <th scope="row" className="py-2.5 pl-3 pr-1 text-left font-medium text-slate-300 break-keep">{label}</th>
      {cells.map((c, i) => <td key={rows[i].city.slug} className={`${cell} text-slate-100 break-keep`}>{c}</td>)}
    </tr>
  );

  return (
    <div>
      <div className="rounded-2xl border border-slate-700 overflow-hidden">
        <table className="w-full table-fixed text-[13px] sm:text-sm">
          <caption className="sr-only">{rows.map(r => r.city.nameKR).join(', ')} {nights}박 {nights + 1}일 1인 경비 비교</caption>
          <colgroup><col className="w-[24%]" />{rows.map(r => <col key={r.city.slug} />)}</colgroup>
          <thead className="bg-slate-800/60">
            <tr>
              <td className="py-3 pl-3 text-xs text-slate-400">1인 기준</td>
              {rows.map(r => (
                <th key={r.city.slug} scope="col" className="py-3 px-1 sm:px-3 last:pr-3 text-right font-bold text-white break-keep">
                  <span aria-hidden className="block text-base">{r.country.flag}</span>{r.city.nameKR}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {STYLES.map(st => amounts(`총액 ${STYLE_KR[st]}`, rows.map(r => r.est[st].total / people), manwon, st === 'standard'))}
            {people > 1 && amounts(`${people}명 합계 표준`, rows.map(r => r.est.standard.total))}
            {amounts('왕복 항공권', rows.map(r => r.flight))}
            {amounts('숙소 1박', rows.map(r => r.stayPerNight), roughWon)}
            {amounts('식비 하루', rows.map(r => r.foodPerDay), roughWon)}
            {amounts('교통 하루', rows.map(r => r.transportPerDay), roughWon)}
            {words('항공권 싼 달', rows.map(r => (r.cheapMonths.length > 0 ? monthsCell(r.cheapMonths) : <span key={r.city.slug} className="text-slate-400">자료 없음</span>)))}
            {words('가기 좋은 달', rows.map(r => (r.goodMonths.length > 0 ? monthsCell(r.goodMonths) : <span key={r.city.slug} className="text-slate-400">자료 없음</span>)))}
            {words(`지금(${month + 1}월)`, rows.map(r => (
              <span key={r.city.slug} className={r.now.kind === 'avoid' ? 'text-amber-300' : r.now.kind === 'good' ? 'text-emerald-300' : 'text-slate-400'}>
                {r.now.kind === 'avoid' ? '피하면 좋아요' : r.now.kind === 'good' ? '추천 시기' : '보통'}
              </span>
            )))}
            {words('자세히', rows.map(r => (
              <span key={r.city.slug} className="flex flex-col items-end gap-2">
                <Link href={costHref(r.city.slug, nights)} data-u="compare_open" data-v="cost" className="text-indigo-300 underline hover:text-indigo-200">경비 상세</Link>
                <Link href={simulatorHref(r.city.slug, nights, people)} data-u="compare_open" data-v="plan" className="text-indigo-300 underline hover:text-indigo-200">시뮬레이터</Link>
              </span>
            )))}
          </tbody>
        </table>
      </div>
      {rows.filter(r => r.now.kind === 'avoid').map(r => (
        <p key={r.city.slug} className="mt-2 text-xs text-amber-300 leading-relaxed break-keep">{month + 1}월 {r.city.nameKR}: {r.now.reason}</p>
      ))}
      <p className="mt-2 text-[11px] text-slate-400 leading-relaxed break-keep">
        항공권·숙소·식비·교통은 표준 여행 기준이에요. 초록색이 가장 저렴한 곳이에요. 가기 좋은 달은 날씨를 보고 고른 트립비 월별 추천이에요.
      </p>
    </div>
  );
}
