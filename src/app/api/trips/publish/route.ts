import { NextResponse } from 'next/server';
import { MAX_BODY, STATUS, ShareFailure, sharePublicTrip, type ShareRequest } from '@/lib/public-trips';

export const dynamic = 'force-dynamic';

/**
 * Shares a trip, or updates a shared one.
 *   { trip, authorName?, authorPicture?, anonymous? }  -> { id, url, key, updatedAt }
 *   the same plus { id, key }                          -> { id, url, updatedAt }
 * `key` is given out once and is needed for every later change.
 */
export async function POST(req: Request) {
  try {
    if (Number(req.headers.get('content-length')) > MAX_BODY) throw new ShareFailure('TOO_LARGE');
    const text = await req.text();
    if (Buffer.byteLength(text) > MAX_BODY) throw new ShareFailure('TOO_LARGE');
    let body: unknown;
    try { body = JSON.parse(text); } catch { throw new ShareFailure('INVALID'); }
    if (typeof body !== 'object' || body === null) throw new ShareFailure('INVALID');
    const shared = await sharePublicTrip(body as ShareRequest);
    return NextResponse.json({ ok: true, ...shared, url: `/trip/${shared.id}` });
  } catch (e) {
    const code = e instanceof ShareFailure ? e.code : 'UNAVAILABLE';
    if (!(e instanceof ShareFailure)) console.error('[share]', e);
    return NextResponse.json({ error: code }, { status: STATUS[code] });
  }
}