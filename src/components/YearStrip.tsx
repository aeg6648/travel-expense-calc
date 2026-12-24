import Link from 'next/link';
import { saving, type CityYear } from '@/lib/best-months';
import { manwon } from '@/lib/estimate';
import { monthsText } from '@/lib/ko';

/** Months this many percent away from the middle of the year get a colour. */
const FAR = 4;

function tone(y: CityYear, month: number): string {
  if (y.level[month] === null) return 'bg-slate-900 text-slate-400';
  const less = saving(y, month);
  if (less >= FAR) return 'bg-emerald-900 text-emerald-100';
  if (less <= -FAR) return 'bg-rose-900 text-rose-100';
  return 'bg-slate-700 text-slate-100';
}

const words = (y: CityYear) => [
  `싼 달 ${monthsText(y.cheapest)}`,
  `비싼 달 ${monthsText(y.priciest)}`,
  ...(y.good.length ? [`날씨 좋은 달 ${monthsText(y.good)}`] : []),
  ...(y.unknown.length ? [`항공권 판매 전 ${monthsText(y.unknown)}`] : []),
].join(', ');

/** The twelve months of one city in one line. Green costs less than usual, red more; a yellow foot marks good weather. */
function YearStrip({ year }: { year: CityYear }) {
  return (
    <div role="img" aria-label={`${year.city.nameKR}: ${words(year)}`} className="grid grid-cols-12 gap-0.5 text-center text-[11px] leading-5 tabular-nums">
      {year.totals.map((_, i) => (
        <span key={i} className={`rounded-sm border-b-[3px] ${year.good.includes(i) ? 'border-amber-300' : 'border-transparent'} ${tone(year, i)}`}>{i + 1}</span>
      ))}
    </div>
  );
}

const lowest = (y: CityYear, months: number[]) => Math.min(...months.map(i => y.totals[i]));

/** One city: its cheapest and dearest months in words and amounts, and the year as a strip. */
export default function YearCard({ year }: { year: CityYear }) {
  const { city, totals, cheapest, priciest, best } = year;
  return (
    <li className="rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2.5 sm:px-4">
      <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3">
        <Link href={`/cost/${city.slug}#when`} className="py-1 text-sm font-semibold text-indigo-300 underline hover:text-indigo-200">{city.nameKR}</Link>
        <span className="text-xs text-slate-300 tabular-nums">
          <strong className="font-semibold text-emerald-300">{monthsText(cheapest)} {manwon(lowest(year, cheapest))}</strong>
          {' ~ '}<span className="text-rose-300">{monthsText(priciest)} {manwon(Math.max(...priciest.map(i => totals[i])))}</span>
        </span>
      </div>
      <YearStrip year={year} />
      {best.length > 0 && <p className="mt-1.5 text-xs text-slate-300">날씨 좋은 달 중에는 <strong className="text-amber-200">{monthsText(best)}</strong>이 가장 싸요({manwon(lowest(year, best))})</p>}
    </li>
  );
}

/** What the colours mean, next to the first strip of a page. */
export function StripLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
      <li><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-emerald-700 align-[-1px]" />평소보다 {FAR}% 넘게 싼 달</li>
      <li><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-sm bg-rose-700 align-[-1px]" />{FAR}% 넘게 비싼 달</li>
      <li><span aria-hidden className="mr-1.5 inline-block h-[3px] w-4 bg-amber-300 align-[3px]" />날씨 좋은 달</li>
      <li><span aria-hidden className="mr-1.5 inline-block h-3 w-3 rounded-sm border border-slate-600 bg-slate-900 align-[-1px]" />항공권 판매 전</li>
    </ul>
  );
}