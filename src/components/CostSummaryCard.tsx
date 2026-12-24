'use client';

import { useLang } from '@/context/LangContext';
import { man, type PartyCost } from '@/lib/home/cost';
import { STYLES } from '@/lib/home/state';
import { manwon } from '@/lib/estimate';
import { CATEGORY_COLORS } from '@/lib/utils';
import type { Country, TravelStyle } from '@/types/travel';

interface Props {
  country: Country;
  /** Chosen city, by its Korean name. */
  cityName?: string;
  /** Set when a city is chosen: what the country costs on average, or that the city has no prices of its own. */
  note?: string;
  style: TravelStyle;
  nights: number;
  people: number;
  costs: Record<TravelStyle, PartyCost>;
  onStyle: (style: TravelStyle) => void;
}

const ON: Record<TravelStyle, string> = {
  budget: 'border-emerald-500/60 bg-emerald-900/25 text-emerald-200',
  standard: 'border-indigo-400/70 bg-indigo-900/30 text-indigo-100',
  luxury: 'border-amber-500/60 bg-amber-900/25 text-amber-200',
};

export default function CostSummaryCard({ country, cityName, note, style, nights, people, costs, onStyle }: Props) {
  const { t } = useLang();
  const { breakdown, total, perPerson } = costs[style];

  return (
    <div className="bg-slate-800 rounded-2xl p-4 sm:p-5 border border-slate-700/60 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="text-3xl leading-none shrink-0" aria-hidden>{country.flag}</span>
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-100">{cityName ?? country.nameKR}</h2>
            <p className="text-xs text-slate-300">{cityName ? `${country.nameKR} · ${country.description}` : country.description}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-slate-300 whitespace-nowrap">{t.nightsDay(nights)} · {people}명</p>
          <p className="text-2xl font-bold text-slate-100 mt-0.5 whitespace-nowrap">{man(total)}</p>
          <p className="text-xs text-slate-400 mt-0.5 whitespace-nowrap">{people > 1 ? `1인 ${man(perPerson)}` : t.estimated}</p>
        </div>
      </div>
      {note && <p className="text-xs text-slate-300 -mt-1">{note}</p>}

      <div role="group" aria-label={t.travelStyle} className="flex gap-2">
        {STYLES.map(s => (
          <button
            key={s} type="button" aria-pressed={s === style}
            data-u="country_set" data-v={`style:${s}`}
            onClick={() => onStyle(s)}
            className={`flex-1 rounded-xl p-2.5 text-center border transition-colors ${s === style ? ON[s] : 'border-slate-700 bg-slate-800/40 text-slate-300 hover:border-slate-500'}`}
          >
            <span className="block text-xs font-medium mb-0.5">{t.styleLabels[s]}</span>
            <span className="block text-sm font-bold">{man(costs[s].total)}</span>
          </button>
        ))}
      </div>

      <ul className="space-y-2.5">
        {Object.entries(breakdown).map(([key, value]) => {
          const share = Math.round((value / total) * 100);
          return (
            <li key={key} className="text-xs">
              <div className="flex items-center mb-1">
                <span aria-hidden className="w-2 h-2 mr-1.5 rounded-full" style={{ background: CATEGORY_COLORS[key] }} />
                <span className="flex-1 text-slate-300">{t.categoryLabels[key as keyof typeof t.categoryLabels] ?? key}</span>
                <span className="text-slate-400">{share}%</span>
                <span className="text-slate-100 font-medium w-20 ml-2 text-right">{manwon(value)}</span>
              </div>
              <div className="w-full bg-slate-700/50 rounded-full h-1.5" aria-hidden>
                <div className="h-full rounded-full transition-[width]" style={{ width: `${share}%`, background: CATEGORY_COLORS[key] }} />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}