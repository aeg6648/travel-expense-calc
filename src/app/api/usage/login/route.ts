// Signing the owner in and out of /usage.

import { readJson, record, reply, retryLater, tooMany } from '@/lib/api/http';
import { isOwnerKey, isOwnSite, normalizeKey, ownerCookie } from '@/lib/usage/owner';
import { takePairCode } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';

const WRONG = 10;
const WINDOW_SEC = 600;

/** POST { key }: the owner key, or a code made on a device that is signed in. */
export async function POST(req: Request): Promise<Response> {
  if (!isOwnSite(req)) return reply({ ok: false }, { status: 403 });
  const wait = tooMany('owner', req, WRONG - 1, WINDOW_SEC, 0); // looks without counting
  if (wait) return retryLater({ ok: false }, 429, wait);
  const body = await readJson(req, 2_000);
  const key = body.ok ? record(body.value)?.key : undefined;
  const typed = typeof key === 'string' ? key.slice(0, 200) : '';
  const code = normalizeKey(typed);
  const ok = isOwnerKey(typed) || (code.length === 8 && await takePairCode(code));
  if (ok === null) return retryLater({ ok: false }, 503, 30);
  if (!ok) {
    tooMany('owner', req, WRONG, WINDOW_SEC);
    return reply({ ok: false }, { status: 401 });
  }
  return reply({ ok: true }, { headers: { 'Set-Cookie': ownerCookie(true) } });
}

/** Signs this device out. */
export async function DELETE(req: Request): Promise<Response> {
  if (!isOwnSite(req)) return reply({ ok: false }, { status: 403 });
  return reply({ ok: true }, { headers: { 'Set-Cookie': ownerCookie(false) } });
}
