'use client';

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import BudgetSimulator from '@/components/BudgetSimulator';
import CostSources from '@/components/CostSources';
import FareCalendar, { type FareNews } from '@/components/FareCalendar';
import LiveDeals from '@/components/LiveDeals';
import PlanShare from '@/components/PlanShare';
import Breakdown from '@/components/plan/Breakdown';
import Hints from '@/components/plan/Hints';
import TripCheck from '@/components/plan/TripCheck';
import { man, won } from '@/components/plan/fields';
import { dayLabel } from '@/lib/days';
import { getCity } from '@/lib/destinations';
import type { LiveDealsResponse } from '@/lib/live/types';
import { computePlan, planName, planPath, type Part, type PlanState } from '@/lib/plan';
import { draftOf, edit, foundFor, leaveOn, priced, startEditor, takeOver, withPlan, type Draft, type Pick } from '@/lib/plan-editor';

interface Props {
  initial: PlanState;
  /** the address came with a flight price */
  kept: boolean;
  /** today in Korea; from the server, so that both render the same page */
  today: string;
  /** what could not be taken from the address */
  notes: string[];
}

/** The budget simulator: holds the plan and connects the inputs, the fares and the total. */
export default function PlanWorkspace({ initial, kept, today, notes }: Props) {
  const [start] = useState<Draft>(() => draftOf(initial, kept));
  const [editor, send] = useReducer(edit, start, startEditor);
  const [calendar, setCalendar] = useState<FareNews | null>(null);
  const [live, setLive] = useState<LiveDealsResponse | null>(null);
  const [locked, setLocked] = useState<Part[]>([]);
  const [each, setEach] = useState(false);
  const [open, setOpen] = useState(false);

  const { draft } = editor;
  const found = useMemo(() => foundFor(draft.plan, calendar, live), [draft.plan, calendar, live]);
  const { plan, source, fares } = useMemo(() => priced(draft, found), [draft, found]);
  const change = useCallback((tag: string, to: (d: Draft) => Draft) => send({ do: 'change', tag, at: Date.now(), to }), []);

  // The address always holds the plan, so it can be shared, saved and reloaded.
  const touched = editor.past.length + editor.future.length > 0;
  const path = planPath(plan);
  const title = `${planName(plan)} 여행 예산 ${Math.round(computePlan(plan).total / 10_000).toLocaleString('ko-KR')}만원`;
  useEffect(() => {
    if (!touched) return;
    const id = window.setTimeout(() => {
      window.history.replaceState(null, '', path);
      document.title = `${title} | 트립비`;
    }, 250);
    return () => window.clearTimeout(id);
  }, [touched, path, title]);

  const city = getCity(plan.city)!;
  const openFares = calendar?.city === plan.city && calendar.nights === plan.nights
    ? calendar.fares.filter(f => !calendar.closed.includes(f.date.slice(0, 7))) : [];
  const t = computePlan(plan);
  const pickDay = useCallback((day: string) => change('depart', d => leaveOn(d, day)), [change]);
  const use = (pick: Pick) => change('live', d => takeOver(d, pick));
  const now = (d: Draft) => priced(d, foundFor(d.plan, calendar, live)).plan;
  const breakdown = <Breakdown plan={plan} each={each} onEach={setEach} locked={locked} onLock={setLocked} onTotal={next => change('total', d => withPlan(d, next))} />;
  const history = (
    <div className="flex items-center gap-1.5">
      <Step label="되돌리기" value="undo" off={!editor.past.length} onClick={() => send({ do: 'undo' })}>↶</Step>
      <Step label="다시 실행" value="redo" off={!editor.future.length} onClick={() => send({ do: 'redo' })}>↷</Step>
      <button
        type="button" data-u="plan_undo" data-v="reset" disabled={!touched || draft === start} onClick={() => change('reset', () => start)}
        className="h-9 rounded-lg border border-slate-600 px-2.5 text-xs text-slate-100 hover:border-indigo-400 disabled:opacity-40"
      >
        처음으로
      </button>
      <a href="#plan-share" className="ml-auto py-2 text-xs text-indigo-300 hover:text-indigo-200">공유·내보내기 ↓</a>
    </div>
  );

  return (
    <div className="space-y-5 break-keep">
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">{city.nameKR} {plan.nights}박 {plan.nights + 1}일 여행 예산</h1>
        <p className="mt-1 text-sm text-slate-300">
          {plan.depart ? `${dayLabel(plan.depart, today)} 출발, ` : ''}{plan.adults}명 기준이에요. 값을 바꾸면 총액이 바로 바뀌고, 링크를 보내면 친구도 같은 계획을 봐요.
        </p>
        {notes.map(n => <p key={n} role="status" className="mt-2 rounded-xl border border-amber-600/50 bg-amber-900/20 px-3 py-2 text-xs text-amber-100">{n}</p>)}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          {/* On phones the summary is below all inputs, so the total stays in sight here. */}
          <div className="sticky top-[45px] z-30 -mx-4 mb-4 border-b border-slate-700/50 bg-slate-900/95 px-4 py-2 backdrop-blur-md lg:hidden">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-[11px] text-slate-300">{plan.adults > 1 ? `${plan.adults}명 총경비 · 1인 ${man(t.perPerson)}` : '1인 총경비'}</p>
                <p className="text-lg font-black leading-tight tabular-nums text-white">
                  {won(t.total)}
                  {plan.budget > 0 && (
                    <span className={`ml-2 text-[11px] font-semibold ${t.remaining >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                      {t.remaining >= 0 ? `${man(t.remaining)} 남음` : `${man(-t.remaining)} 초과`}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <Step label="되돌리기" value="undo" off={!editor.past.length} onClick={() => send({ do: 'undo' })}>↶</Step>
                <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)} className="h-9 rounded-lg bg-indigo-600 px-3 text-xs font-semibold text-white">{open ? '접기' : '내역'}</button>
              </div>
            </div>
            {open && (
              <div className="max-h-[70vh] space-y-3 overflow-y-auto pb-2 pt-3">
                {breakdown}
                <a href="#plan-summary" onClick={() => setOpen(false)} className="block rounded-xl border border-slate-600 py-2.5 text-center text-xs font-semibold text-slate-100">
                  {plan.budget > 0 && t.remaining < 0 ? '줄일 방법·공유 보기' : '아끼는 방법·공유 보기'}
                </a>
              </div>
            )}
          </div>

          <BudgetSimulator draft={draft} plan={plan} source={source} fares={fares} found={found} today={today} change={change}>
            <FareCalendar city={city} nights={plan.nights} adults={plan.adults} placement="plan" value={plan.depart} onPick={pickDay} onFares={setCalendar} />
          </BudgetSimulator>
          <div className="mt-4"><TripCheck city={plan.city} cityName={city.nameKR} depart={plan.depart} nights={plan.nights} /></div>
        </div>

        <aside id="plan-summary" aria-label="총경비" className="scroll-mt-28 space-y-4 self-start lg:sticky lg:top-16 lg:max-h-[calc(100vh-5rem)] lg:overflow-y-auto lg:pr-1">
          <div className="space-y-4 rounded-2xl border border-slate-700/60 bg-slate-800 p-4 sm:p-5">
            {breakdown}
            {history}
          </div>
          <Hints
            plan={plan} locked={locked} fares={openFares} classFares={fares} today={today}
            settle={next => now(withPlan(draft, next))}
            onApply={(id, next) => change(`hint:${id}`, d => withPlan(d, next))}
          />
          <PlanShare plan={plan} />
        </aside>
      </div>

      <LiveDeals
        city={plan.city} nights={plan.nights} adults={plan.adults} budget={plan.budget || undefined} depart={plan.depart} placement="plan"
        onData={setLive} onUse={use} totalWith={pick => computePlan(now(takeOver(draft, pick))).total}
      />
      <CostSources country={city.countryCode} city={city} title="처음에 채워 둔 금액은 이렇게 계산했어요" />
    </div>
  );
}

function Step({ label, value, off, onClick, children }: { label: string; value: string; off: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button" aria-label={label} title={label} data-u="plan_undo" data-v={value} disabled={off} onClick={onClick}
      className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-600 text-base text-slate-100 hover:border-indigo-400 disabled:opacity-40"
    >
      <span aria-hidden>{children}</span>
    </button>
  );
}
