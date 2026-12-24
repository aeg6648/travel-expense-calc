import { NextResponse } from 'next/server';
import { STATUS, ShareFailure, deletePublicTrip, getPublicTrip } from '@/lib/public-trips';
import { isOwnerRequest } from '@/lib/usage/owner';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

function failed(e: unknown) {
  const code = e instanceof ShareFailure ? e.code : 'UNAVAILABLE';
  if (!(e instanceof ShareFailure)) console.error('[share]', e);
  return NextResponse.json({ error: code }, { status: STATUS[code] });
}

export async function GET(_req: Request, { params }: Context) {
  try {
    const { id } = await params;
    const shared = await getPublicTrip(id);
    if (!shared) throw new ShareFailure('NOT_FOUND');
    // Proof of ownership is not for everyone who has the link.
    return NextResponse.json({ ...shared, authorSub: undefined, keyHash: undefined });
  } catch (e) {
    return failed(e);
  }
}

// Stops sharing. Takes the edit key, or for old copies the Google account
// number of the sharer. The site owner (signed in at /usage) may remove any
// copy when someone asks by email.
export async function DELETE(req: Request, { params }: Context) {
  try {
    const { id } = await params;
    const body = await req.json().catch(() => null) as { key?: unknown; userSub?: unknown } | null;
    await deletePublicTrip(id, isOwnerRequest(req) ? 'owner' : { key: body?.key, sub: body?.userSub });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return failed(e);
  }
}