// Makes a code for signing in on another device. It works once, for 10 minutes.

import { isOwnerRequest, isOwnSite, newPairCode } from '@/lib/usage/owner';
import { savePairCode } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request): Promise<Response> {
  if (!isOwnSite(req) || !isOwnerRequest(req)) return Response.json({ error: 'owner only' }, { status: 401 });
  const code = newPairCode();
  if (!(await savePairCode(code))) return Response.json({ error: 'store unavailable' }, { status: 503 });
  return Response.json({ code }, { headers: { 'Cache-Control': 'no-store' } });
}
