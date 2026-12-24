'use client';

import { useId, useState } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLang } from '@/context/LangContext';
import { flightMonths } from '@/lib/estimate';
import { man, type PartyCost } from '@/lib/home/cost';
import { STYLES } from '@/lib/home/state';
import { track } from '@/lib/usage/client';
import { STYLE_COLORS } from '@/lib/utils';
import type { City } from '@/lib/destinations';
import type { Country, TravelStyle } from '@/types/travel';

interface Props {
  country: Country;
  city?: City;
  nights: number;
  people: number;
  style: TravelStyle;
  /** The amounts of the summary. They are the end point of the lines. */
  costs: Record<TravelStyle, PartyCost>;
  krwPerUsd: number;
  allRates: Record<string, number>;
  /** Today in Korea. */
  today: string;
}

type Point = { id: string; label: string } & Record<TravelStyle, number>;

const FIRST_YEAR = 2022;

/**
 * The same trip in every quarter since 2022: today's cost carried back with the
 * exchange rate and inflation of that year (country data) and with the fares of
 * those months as they are now. An estimate, not recorded prices.
 */
function history(country: Country, city: City | undefined, costs: Props['costs'], krwPerUsd: number, krwPerLocal: number, today: string): Point[] {
  const [year, month] = today.split('-').map(Number);
  const fares = flightMonths(country, city);
  const known = fares.filter((f): f is number => f !== null).sort((a, b) => a - b);
  const usual = known[known.length >> 1];
  const quarter = (q: number) => {
    const own = [0, 1, 2].flatMap(i => fares[q * 3 + i] ?? []);
    return usual && own.length ? own.reduce((a, b) => a + b, 0) / own.length / usual : 1;
  };
  const points: Point[] = [];
  for (let y = FIRST_YEAR; y <= year; y++) {
    const rate = country.historicalRates.find(r => r.year === y);
    const money = rate ? rate.krwPerLocal / krwPerLocal : 1;
    const dollar = rate ? rate.krwPerUsd / krwPerUsd : 1;
    // Price rises between that year and now, taken back out.
    const rises = country.historicalRates.filter(r => r.year > y).reduce((p, r) => p * (1 + r.localInflationPct / 100), 1);
    for (let q = 0; q < 4; q++) {
      if (y === year && q > Math.floor((month - 1) / 3)) break;
      const season = quarter(q);
      const at = (s: TravelStyle) => {
        const { total, breakdown, fareLevel } = costs[s];
        return (breakdown.flight / fareLevel) * season * dollar + ((total - breakdown.flight) * money) / rises;
      };
      points.push({ id: `${y}-${q + 1}`, label: `${y}년 ${q + 1}분기`, budget: at('budget'), standard: at('standard'), luxury: at('luxury') });
    }
  }
  return points;
}

export default function HistoricalChart({ country, city, nights, people, style, costs, krwPerUsd, allRates, today }: Props) {
  const id = useId();
  const { t } = useLang();
  const [chosen, setChosen] = useState('');

  // Our stand-in rates miss some currencies; then the last known year is used.
  const perUsd = allRates[country.currency];
  const liveRate = country.currency === 'USD' ? krwPerUsd : perUsd ? krwPerUsd / perUsd : null;
  const krwPerLocal = liveRate ?? country.historicalRates[country.historicalRates.length - 1]?.krwPerLocal ?? 1;

  const points = history(country, city, costs, krwPerUsd, krwPerLocal, today);
  const base = points.find(p => p.id === chosen);
  const baseRate = base && country.historicalRates.find(r => base.id.startsWith(String(r.year)));
  const { total, breakdown, fareLevel } = costs[style];
  const since = (now: number) => (base ? Math.round((now / base[style] - 1) * 100) : 0);
  const change = since(total);
  // The quarters have ordinary fares. On a holiday most of the difference comes
  // from the day, not from the years, so the like-for-like figure is said too.
  const special = Math.abs(fareLevel - 1) >= 0.1;
  const plainChange = since(total - breakdown.flight + breakdown.flight / fareLevel);
  const dearer = (n: number) => (n === 0 ? '비슷해요' : `${Math.abs(n)}% ${n > 0 ? '비싸요' : '싸요'}`);
  const rateChange = baseRate ? Math.round((krwPerLocal / baseRate.krwPerLocal - 1) * 100) : 0;
  // Korean banks quote small units (yen, dong, rupiah) by the hundred.
  const units = krwPerLocal < 10 ? 100 : 1;
  const rateText = (krwPerLocal * units).toLocaleString('ko-KR', { maximumFractionDigits: krwPerLocal * units < 100 ? 1 : 0 });

  const pick = (point: string) => {
    if (point && point !== chosen) track('chart_base');
    setChosen(point);
  };

  return (
    <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">예전에는 얼마였을까</h3>
        <p className="text-xs text-slate-400">같은 여행({nights}박 {people}명)을 그때의 환율·현지 물가와 지금의 월별 항공권 요금으로 다시 계산한 추정이에요. 연도별 환율과 물가 상승률은 <a href="https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG" target="_blank" rel="noopener" className="underline hover:text-slate-200">세계은행</a>·IMF 자료예요.</p>
      </div>

      <div aria-hidden>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart
            data={points}
            margin={{ top: 12, right: 8, left: 0, bottom: 0 }}
            onClick={(at: { activeLabel?: string | number }) => { const p = String(at?.activeLabel ?? ''); if (p) pick(p === chosen ? '' : p); }}
            style={{ cursor: 'pointer' }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis
              dataKey="id"
              ticks={points.filter(p => p.id.endsWith('-1')).map(p => p.id)}
              tickFormatter={(p: string) => `${p.slice(2, 4)}년`}
              tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false}
            />
            <YAxis tickFormatter={(v: number) => (v ? `${Math.round(v / 10_000).toLocaleString('ko-KR')}만` : '0')} tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} width={46} />
            <Tooltip content={<PointCard points={points} />} />
            <ReferenceLine y={total} stroke="#e2e8f0" strokeDasharray="4 3" strokeOpacity={0.7} />
            {base && <ReferenceLine x={base.id} stroke="#a5b4fc" strokeDasharray="4 2" />}
            {STYLES.map(s => (
              <Line key={s} type="monotone" dataKey={s} stroke={STYLE_COLORS[s]} strokeWidth={s === style ? 3 : 1.5} strokeOpacity={s === style ? 1 : 0.55} dot={false} activeDot={{ r: 5 }} isAnimationActive={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      <ul className="flex flex-wrap gap-3 justify-center text-xs text-slate-300">
        {STYLES.map(s => (
          <li key={s} className="flex items-center gap-1.5">
            <span aria-hidden className="w-3 h-0.5 rounded-full" style={{ background: STYLE_COLORS[s] }} />
            {t.styleLabels[s]}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="w-4 border-t border-dashed border-slate-200" />
          지금 {man(total)}
        </li>
      </ul>

      <div className="border-t border-slate-700/50 pt-3 space-y-2">
        <div className="flex items-center gap-2">
          <label htmlFor={id} className="text-xs text-slate-300 shrink-0">비교할 때</label>
          <select id={id} value={chosen} onChange={e => pick(e.target.value)} className="flex-1 min-w-0 h-9 bg-slate-700/60 border border-slate-600 rounded-lg px-2 text-base sm:text-xs text-slate-100">
            <option value="">고르거나 그래프를 눌러 보세요</option>
            {[...points].reverse().map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </div>
        <p role="status" className="text-xs text-slate-200 leading-relaxed">
          {base && (
            <>
              {base.label}에는 약 {man(base[style])}.{' '}
              {change === 0 ? '지금도 비슷해요' : <>지금은 그때보다 <strong className={change > 0 ? 'text-rose-300' : 'text-emerald-300'}>{dearer(change)}</strong></>}
              {special && `(평소 항공료로 치면 ${dearer(plainChange)})`}.
              {baseRate && ` ${country.currency} 환율은 ${rateChange === 0 ? '비슷해요' : `${Math.abs(rateChange)}% ${rateChange > 0 ? '올랐어요' : '내렸어요'}`}.`}
            </>
          )}
        </p>
        {liveRate !== null && <p className="text-xs text-slate-400">계산에 쓴 환율 {units}{country.currencySymbol} = {rateText}원</p>}
      </div>
    </div>
  );
}

function PointCard({ active, label, points }: { active?: boolean; label?: string | number; points: Point[] }) {
  const { t } = useLang();
  const point = points.find(p => p.id === label);
  if (!active || !point) return null;
  return (
    <div className="bg-slate-900 border border-slate-600 rounded-xl p-3 text-xs space-y-1 shadow-xl">
      <p className="font-semibold text-slate-200">{point.label}</p>
      {STYLES.map(s => (
        <p key={s} className="flex items-center gap-2 text-slate-300">
          <span className="w-2 h-2 rounded-full" style={{ background: STYLE_COLORS[s] }} />
          {t.styleLabels[s]} <span className="text-slate-100 font-medium">{man(point[s])}</span>
        </p>
      ))}
    </div>
  );
}