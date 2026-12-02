'use client';

import { useState } from 'react';
import BudgetSimulator from '@/components/BudgetSimulator';
import LiveDeals from '@/components/LiveDeals';
import type { PlanState } from '@/lib/plan';
import type { LiveDealsResponse } from '@/lib/live/types';

export default function PlanWorkspace({ plan, autoLive }: { plan: PlanState; autoLive: boolean }) {
  const [live, setLive] = useState<LiveDealsResponse | null>(null);
  return (
    <div className="space-y-6">
      <BudgetSimulator initial={plan} live={live} autoLive={autoLive} />
      <LiveDeals
        city={plan.city}
        nights={plan.nights}
        adults={plan.adults}
        budget={plan.budget || undefined}
        depart={plan.depart}
        placement="plan"
        onData={setLive}
      />
    </div>
  );
}
