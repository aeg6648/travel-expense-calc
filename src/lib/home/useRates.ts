'use client';

import { useEffect, useState } from 'react';

import { BASE_RATES } from '@/lib/model';

/** Units per US dollar. The rates the prices were worked out with stand in until today's arrive. */
export function useRates(): { krwPerUsd: number; allRates: Record<string, number> } {
  const [rates, setRates] = useState(BASE_RATES);
  useEffect(() => {
    let gone = false;
    fetch('/api/exchange-rates')
      .then(r => r.json())
      .then((answer: { rates?: Record<string, number> } | null) => {
        // Every price goes through the won: without a usable one keep ours.
        if (!gone && answer?.rates && Number(answer.rates.KRW) > 0) setRates(answer.rates);
      })
      .catch(() => {});
    return () => { gone = true; };
  }, []);
  return { krwPerUsd: Math.round(rates.KRW), allRates: rates };
}