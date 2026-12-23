import { NextRequest, NextResponse } from 'next/server';
import { deletePublicTrip, getPublicTrip, isKvConfigured } from '@/lib/public-trips';
import { isOwnerRequest } from '@/lib/usage/owner';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isKvConfigured()) {
    return NextResponse.json({ error: 'KV_NOT_CONFIGURED' }, { status: 503 });
  }
  const { id } = await params;
  const trip = await getPublicTrip(id);
  if (!trip) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  // The sharer's Google account number is not for everyone who has the link.
  return NextResponse.json({ ...trip, authorSub: undefined });
}

// DELETE unpublishes the trip. Only its author may do this, or the site owner
// (signed in at /usage) when someone asks by email to have a trip removed.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isKvConfigured()) {
    return NextResponse.json({ error: 'KV_NOT_CONFIGURED' }, { status: 503 });
  }
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({} as { userSub?: string }));
    const existing = await getPublicTrip(id);
    if (!existing) return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    const isAuthor = !!body.userSub && body.userSub === existing.authorSub;
    if (!isAuthor && !isOwnerRequest(req)) {
      return NextResponse.json({ error: 'FORBIDDEN' }, { status: 403 });
    }
    await deletePublicTrip(id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: 'SERVER_ERROR', message: (e as Error).message }, { status: 500 });
  }
}
