'use client';

import { useLang } from '@/context/LangContext';
import { man, type PartyCost } from '@/lib/home/cost';
import { STYLES } from '@/lib/home/state';
import { CATEGORY_COLORS, STYLE_COLORS } from '@/lib/utils';
import type { TravelStyle } from '@/types/travel';

interface Props {
  nights: number;
  people: number;
  /** The amounts of the summary above. */
  costs: Record<TravelStyle, PartyCost>;
  /** The same trip in the cheapest and in the dearest month. */
  ranges: Record<TravelStyle, { min: number; max: number }>;
  /** No city is chosen: the ranges also cover the cities of the country. */
  anyCity: boolean;
}

const CATEGORIES = [
  ['flight', '항공'], ['accommodation', '숙박'], ['food', '식비'],
  ['localTransport', '교통'], ['activities', '액티비티'], ['shopping', '쇼핑'],
] as const;

export default function CostBandChart({ nights, people, costs, ranges, anyCity }: Props) {
  const { t } = useLang();
  const widest = Math.max(...STYLES.map(s => costs[s].total));

  const bands = STYLES.map(s => ({ style: s, ...ranges[s], avg: costs[s].total }));
  const top = Math.max(...bands.map(b => b.max));
  const basis = `${nights}박 ${people}명`;

  return (
    <div className="space-y-5">
      <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60">
        <h3 className="text-sm font-semibold text-slate-100 mb-1">무엇에 얼마나 쓰나</h3>
        <p className="text-xs text-slate-400 mb-4">{basis} 기준 예상 금액이에요.</p>
        <div className="space-y-3">
          {STYLES.map(s => (
            <div key={s}>
              <div className="flex justify-between items-center mb-1.5 text-sm">
                <span className="text-slate-200">{t.styleLabels[s]}</span>
                <span className="font-bold text-slate-100">{man(costs[s].total)}</span>
              </div>
              <div className="h-7 w-full bg-slate-700/50 rounded-lg overflow-hidden" aria-hidden>
                <div className="flex h-full" style={{ width: `${(costs[s].total / widest) * 100}%` }}>
                  {CATEGORIES.map(([key]) => (
                    <span key={key} className="h-full" style={{ width: `${(costs[s].breakdown[key] / costs[s].total) * 100}%`, backgroundColor: CATEGORY_COLORS[key] }} />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 pt-3 border-t border-slate-700/50 overflow-x-auto">
          <table className="w-full text-xs text-right tabular-nums">
            <thead className="text-slate-400">
              <tr>
                <th scope="col" className="font-normal text-left py-1">항목</th>
                {STYLES.map(s => <th key={s} scope="col" className="font-normal py-1 pl-2">{t.styleLabels[s]}</th>)}
              </tr>
            </thead>
            <tbody className="text-slate-200">
              {CATEGORIES.map(([key, label]) => (
                <tr key={key}>
                  <th scope="row" className="font-normal text-left py-1 whitespace-nowrap">
                    <span aria-hidden className="inline-block w-2.5 h-2.5 rounded-sm mr-1.5 align-middle" style={{ backgroundColor: CATEGORY_COLORS[key] }} />
                    {label}
                  </th>
                  {STYLES.map(s => <td key={s} className="py-1 pl-2">{man(costs[s].breakdown[key])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60">
        <h3 className="text-sm font-semibold text-slate-100 mb-1">언제{anyCity ? '·어디로' : ''} 가느냐에 따라</h3>
        <p className="text-xs text-slate-400 mb-4">{basis}, {anyCity ? '가장 싼 도시의 가장 싼 달부터 가장 비싼 도시의 가장 비싼 달까지예요.' : '항공권이 가장 싼 달부터 가장 비싼 달까지예요.'} 점은 지금 조건이에요.</p>
        <div className="space-y-4">
          {bands.map(b => (
            <div key={b.style}>
              <div className="flex justify-between items-baseline gap-2 text-sm mb-1.5">
                <span className="text-slate-200">{t.styleLabels[b.style]}</span>
                <span className="text-xs text-slate-300">{man(b.min)} ~ {man(b.max)}</span>
              </div>
              <div className="relative h-4 bg-slate-700/50 rounded-full" aria-hidden>
                <span className="absolute h-full rounded-full opacity-40" style={{ left: `${(b.min / top) * 100}%`, width: `${((b.max - b.min) / top) * 100}%`, backgroundColor: STYLE_COLORS[b.style] }} />
                <span className="absolute w-3.5 h-3.5 rounded-full border-2 border-slate-800 top-1/2 -translate-y-1/2 -translate-x-1/2" style={{ left: `${(b.avg / top) * 100}%`, backgroundColor: STYLE_COLORS[b.style] }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}