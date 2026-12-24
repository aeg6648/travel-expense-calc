'use client';

import { man } from '@/components/plan/fields';
import { computePlan, fitTotal, type ClassFares, type Part, type PlanState } from '@/lib/plan';
import { savingHints, spendingHints, type Hint, type HintContext } from '@/lib/plan-hints';

interface Props {
  plan: PlanState;
  locked: Part[];
  fares: HintContext['fares'];
  classFares: ClassFares;
  today: string;
  settle: HintContext['settle'];
  onApply: (id: string, next: PlanState) => void;
}

/** What to change next: to get under the budget, or to use what is left of it. */
export default function Hints({ plan, locked, fares, classFares, today, settle, onApply }: Props) {
  const t = computePlan(plan);
  const ctx: HintContext = { fares, classFares, today, settle };
  const over = plan.budget > 0 && t.remaining < 0;
  const saving = savingHints(plan, ctx);
  const spending = spendingHints(plan, ctx);

  const fitted = over ? fitTotal(plan, plan.budget, locked) : null;
  const fit: Hint | null = fitted && {
    id: 'fit', title: '항공권만 두고 골고루 줄여 예산에 맞추기', detail: `총액이 ${man(computePlan(fitted).total)}이 돼요.`,
    save: t.total - computePlan(fitted).total, next: fitted,
  };
  const dates = saving.filter(h => h.id === 'near-date' || h.id === 'date' || h.id === 'first-date');
  const list = over ? [...(fit ? [fit] : []), ...saving.slice(0, 5)]
    : spending.length ? [...dates, ...spending]
      : saving.slice(0, 4);
  if (!list.length) return null;

  return (
    <section aria-label="이렇게 바꿔 보세요" className="space-y-2 rounded-2xl border border-indigo-700/40 bg-indigo-950/40 p-4">
      <h2 className="text-xs font-semibold text-indigo-200">
        💡 {over ? `예산보다 ${man(-t.remaining)} 많아요. 이렇게 줄일 수 있어요` : spending.length ? `${man(t.remaining)} 남아요. 이렇게 쓸 수 있어요` : '이렇게 하면 줄어요'}
      </h2>
      <ul className="space-y-2">
        {list.map(h => (
          <li key={h.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-900/50 px-3 py-2.5">
            <div className="min-w-0">
              <p className="text-xs font-semibold leading-snug text-slate-100">{h.title}</p>
              <p className="text-[11px] leading-snug text-slate-300">
                {h.save !== 0 && <strong className={h.save > 0 ? 'text-emerald-300' : 'text-amber-200'}>{h.save > 0 ? `${man(h.save)} 절약` : `${man(-h.save)} 추가`} </strong>}
                {h.detail}
              </p>
            </div>
            <button
              type="button" data-u="plan_hint" data-v={h.id} aria-label={`${h.title} 적용`} onClick={() => onApply(h.id, h.next)}
              className="shrink-0 rounded-lg border border-indigo-500/70 px-2.5 py-1.5 text-xs font-semibold text-indigo-100 hover:bg-indigo-600/40"
            >
              바꾸기
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
