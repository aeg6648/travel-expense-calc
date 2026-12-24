'use client';

import { useId, useState } from 'react';
import { NumberField, Range, man, won } from '@/components/plan/fields';
import { PARTS, computePlan, fitTotal, planName, totalRange, type Part, type PlanState } from '@/lib/plan';

const ROWS = [
  { key: 'flight', label: '항공', colour: '#6366f1' },
  { key: 'hotel', label: '숙소', colour: '#8b5cf6' },
  { key: 'food', label: '식비', colour: '#f59e0b' },
  { key: 'transport', label: '현지교통', colour: '#10b981' },
  { key: 'activities', label: '투어·입장권', colour: '#ef4444' },
  { key: 'shopping', label: '쇼핑', colour: '#ec4899' },
] as const;

interface Props {
  plan: PlanState;
  each: boolean;
  onEach: (each: boolean) => void;
  locked: Part[];
  onLock: (locked: Part[]) => void;
  /** `next` is the whole plan with the new total */
  onTotal: (next: PlanState) => void;
}

/** The total, where it goes, and a way to move it. Used in the side panel and in the bar on phones. */
export default function Breakdown({ plan, each, onEach, locked, onLock, onTotal }: Props) {
  const id = useId();
  const t = computePlan(plan);
  const show = (n: number) => won(each ? n / plan.adults : n);
  const percent = (n: number) => (t.total > 0 ? (n / t.total) * 100 : 0);

  // While the slider moves, everything is measured from the plan it started
  // with. Otherwise rounding would add up and the ends of the slider would run away.
  const [start, setStart] = useState<{ plan: PlanState; range: [number, number] } | null>(null);
  const from = start ?? { plan, range: totalRange(plan, locked) };
  const [lo, hi] = [Math.floor(from.range[0] / 10_000) * 10_000, Math.ceil(from.range[1] / 10_000) * 10_000];
  const drop = () => setStart(null);

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-300">{planName(plan)} {each ? '1인' : '총경비'}</p>
          <p className="text-3xl font-black tabular-nums text-white">{show(t.total)}</p>
          {plan.adults > 1 && <p className="text-xs text-slate-300">{each ? `${plan.adults}명 총 ${won(t.total)}` : `1인 ${won(t.perPerson)}`}</p>}
        </div>
        {plan.adults > 1 && (
          <div role="group" aria-label="금액 기준" className="flex shrink-0 rounded-lg border border-slate-600 p-0.5">
            {([['all', '전체'], ['each', '1인당']] as const).map(([id, label]) => (
              <button
                key={id} type="button" aria-pressed={each === (id === 'each')} data-u="plan_set" data-v={`view:${id}`} onClick={() => onEach(id === 'each')}
                className={`rounded-md px-2 py-1.5 text-[11px] font-semibold ${each === (id === 'each') ? 'bg-indigo-600 text-white' : 'text-slate-300'}`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {plan.budget > 0 && (
        <div>
          <div className="mb-1 flex justify-between text-[11px] text-slate-300">
            <span>예산 {man(plan.budget)}</span>
            <span className={t.remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{t.remaining >= 0 ? `${man(t.remaining)} 남음` : `${man(-t.remaining)} 초과`}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-700">
            <div className={`h-full ${t.remaining >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`} style={{ width: `${Math.min(100, (t.total / plan.budget) * 100)}%` }} />
          </div>
        </div>
      )}

      <div aria-hidden className="flex h-3 overflow-hidden rounded-full">
        {ROWS.map(r => <div key={r.key} style={{ width: `${percent(t[r.key])}%`, backgroundColor: r.colour }} />)}
      </div>
      <ul className="text-xs">
        {ROWS.map(r => {
          const part = PARTS.find(x => x === r.key);
          const on = part !== undefined && locked.includes(part);
          return (
            <li key={r.key} className="flex h-9 items-center gap-2">
              <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.colour }} />
              <span className="flex-1 text-slate-200">{r.label}</span>
              <span className="tabular-nums text-slate-100">{show(t[r.key])}</span>
              <span className="w-8 text-right tabular-nums text-slate-400">{Math.round(percent(t[r.key]))}%</span>
              {part ? (
                <button
                  type="button" aria-pressed={on} aria-label={`${r.label} 고정`} title="고정하면 총액을 움직여도 그대로예요"
                  data-u="plan_set" data-v={`lock:${part}`} onClick={() => { drop(); onLock(on ? locked.filter(x => x !== part) : [...locked, part]); }}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border text-xs ${on ? 'border-indigo-400 bg-indigo-600/30' : 'border-transparent opacity-60 hover:border-slate-600 hover:opacity-100'}`}
                >
                  <span aria-hidden>{on ? '🔒' : '🔓'}</span>
                </button>
              ) : <span className="w-9" />}
            </li>
          );
        })}
      </ul>

      {hi > lo && (
        <div className="border-t border-slate-700/70 pt-3">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={id} className="text-xs font-medium text-slate-200">총액 움직이기</label>
            <NumberField
              label="총액 직접 입력" value={Math.round(t.total / 10_000)} max={Math.round(hi / 10_000)} unit="만원" record="total" className="w-28 shrink-0"
              onChange={v => { const next = fitTotal(from.plan, v * 10_000, locked); if (!start) setStart(from); if (next) onTotal(next); }}
              onDone={drop}
            />
          </div>
          <Range
            id={id} min={lo} max={hi} step={10_000} value={Math.min(hi, Math.max(lo, t.total))} aria-valuetext={won(t.total)}
            data-u="plan_set" data-v="total"
            onChange={e => {
              const next = fitTotal(from.plan, Math.max(from.range[0], Number(e.target.value)), locked);
              if (!start) setStart(from);
              if (next) onTotal(next);
            }}
            onPointerUp={drop} onPointerCancel={drop} onKeyUp={drop} onBlur={drop}
          />
          <p className="text-[11px] leading-relaxed text-slate-400">항공권과 고정한 항목은 두고 나머지를 같은 비율로 바꿔요. {man(lo)}까지 줄일 수 있어요.</p>
        </div>
      )}
    </div>
  );
}
