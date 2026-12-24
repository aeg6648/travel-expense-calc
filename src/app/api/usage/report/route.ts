// Numbers for the owner's page /usage.
//   GET /api/usage/report?days=7&korea=1&owner=1            -> JSON
//   GET /api/usage/report?days=7&format=csv                 -> one line per event

import { reply, retryLater } from '@/lib/api/http';
import { isOwnerRequest } from '@/lib/usage/owner';
import { buildReport, toCsv } from '@/lib/usage/report';
import { KEEP_DAYS, loadDays } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: Request): Promise<Response> {
  if (!isOwnerRequest(req)) return reply({ error: 'owner only' }, { status: 401 });
  const query = new URL(req.url).searchParams;
  const days = Math.min(KEEP_DAYS, Math.max(1, Math.trunc(Number(query.get('days'))) || 7));
  const filter = { koreaOnly: query.get('korea') === '1', withOwner: query.get('owner') === '1' };
  const loaded = await loadDays(days);
  if (!loaded) return retryLater({ error: 'store unavailable' }, 503, 30);

  if (query.get('format') === 'csv') {
    const name = `tripb-usage-${loaded.days[0]}-${loaded.days[loaded.days.length - 1]}.csv`;
    return new Response(toCsv(loaded, filter), {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' },
    });
  }
  return reply(buildReport(loaded, filter));
}
