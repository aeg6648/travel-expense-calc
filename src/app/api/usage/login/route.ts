// Signing the owner in and out of /usage.

import { isOwnerKey, isOwnSite, normalizeKey, ownerCookie } from '@/lib/usage/owner';
import { takePairCode } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';

/** POST { key }: the owner key, or a code made on a device that is signed in. */
export async function POST(req: Request): Promise<Response> {
  if (!isOwnSite(req)) return Response.json({ ok: false }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { key?: unknown } | null;
  const typed = typeof body?.key === 'string' ? body.key.slice(0, 200) : '';
  const ok = isOwnerKey(typed) || (normalizeKey(typed).length === 8 && await takePairCode(normalizeKey(typed)));
  if (!ok) return Response.json({ ok: false }, { status: 401 });
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': ownerCookie(true) } });
}

/** Signs this device out. */
export async function DELETE(req: Request): Promise<Response> {
  if (!isOwnSite(req)) return Response.json({ ok: false }, { status: 403 });
  return Response.json({ ok: true }, { headers: { 'Set-Cookie': ownerCookie(false) } });
}
