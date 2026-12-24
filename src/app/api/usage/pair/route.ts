// Makes a code for signing in on another device. It works once, for 10 minutes.

import { reply } from '@/lib/api/http';
import { isOwnerRequest, isOwnSite, newPairCode } from '@/lib/usage/owner';
import { savePairCode } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';

export async function POST(req: Request): Promise<Response> {
  if (!isOwnSite(req) || !isOwnerRequest(req)) return reply({ error: 'owner only' }, { status: 401 });
  const code = newPairCode();
  if (!(await savePairCode(code))) return reply({ error: 'store unavailable' }, { status: 503 });
  return reply({ code });
}
