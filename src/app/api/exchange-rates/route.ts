import { reply } from '@/lib/api/http';
import { usdRates } from '@/lib/api/rates';

export const dynamic = 'force-dynamic';

// Units of each currency per US dollar. Always holds usable numbers: `stale`
// means the source is down and these are its last good ones, `fallback` that
// they come from the snapshot in the code. `date` is the day they are from.
export async function GET() {
  const { rates, date, from } = await usdRates();
  return reply(
    { rates, date, source: 'open.er-api.com', cached: from === 'stored', ...(from === 'stored' ? { stale: true } : {}), ...(from === 'builtin' ? { fallback: true } : {}) },
    { cache: from === 'live' ? 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600' : 'public, max-age=30, s-maxage=60' },
  );
}