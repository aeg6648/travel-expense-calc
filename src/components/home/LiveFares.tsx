'use client';

// Live fares for one city, for the budget search and the country detail.
//
// The fare source allows about five requests a minute for the whole site, so
// the code only loads near the screen, and LiveDeals asks once the conditions
// have stopped changing. Never put it in a list.

import dynamic from 'next/dynamic';
import { orReload } from '@/components/home/LoadFailed';
import { useNear } from '@/lib/home/useNear';
import type { TravelStyle } from '@/types/travel';

const Waiting = () => <div className="h-40 rounded-2xl border border-indigo-700/40 bg-indigo-950/20" aria-hidden />;
const LiveDeals = dynamic(() => orReload(import('@/components/LiveDeals')), { ssr: false, loading: Waiting });

interface Props {
  city: string;
  nights: number;
  people: number;
  style: TravelStyle;
  depart: string;
  /** Budget of the whole party in won. */
  budget?: number;
  placement: string;
}

export default function LiveFares({ city, nights, people, style, depart, budget, placement }: Props) {
  const [box, near] = useNear();
  return (
    <div ref={box}>
      {near
        ? <LiveDeals city={city} nights={nights} adults={people} style={style} depart={depart || undefined} budget={budget || undefined} placement={placement} />
        : <Waiting />}
    </div>
  );
}