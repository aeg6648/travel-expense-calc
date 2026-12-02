import { NextResponse } from 'next/server';
import { isAllowedOutbound, partnerOf, retag } from '@/lib/affiliate';
import { toMyLink } from '@/lib/live/mrt';

export const dynamic = 'force-dynamic';

// Affiliate redirect. /go?u=<https url>&s=<placement>
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const target = sp.get('u') ?? '';
  const src = (sp.get('s') ?? 'web').slice(0, 40);
  if (!isAllowedOutbound(target)) {
    return NextResponse.redirect(new URL('/', req.url), 302);
  }

  let dest = target;
  const partner = partnerOf(target);
  try {
    const u = new URL(target);
    switch (partner) {
      case 'myrealtrip':
        if (u.hostname !== 'myrealt.rip') dest = await toMyLink(retag(target, src));
        break;
      case 'klook':
        if (process.env.KLOOK_AID) u.searchParams.set('aid', process.env.KLOOK_AID);
        dest = retag(u.toString(), src);
        break;
      case 'agoda':
        if (process.env.AGODA_CID) u.searchParams.set('cid', process.env.AGODA_CID);
        dest = u.toString();
        break;
      case 'tripcom':
        if (process.env.TRIPCOM_ALLIANCE_ID) u.searchParams.set('Allianceid', process.env.TRIPCOM_ALLIANCE_ID);
        if (process.env.TRIPCOM_SID) u.searchParams.set('SID', process.env.TRIPCOM_SID);
        dest = u.toString();
        break;
      default:
        dest = target;
    }
  } catch {
    dest = target;
  }

  console.log(JSON.stringify({ evt: 'outbound', partner, src, host: new URL(dest).hostname }));
  const res = NextResponse.redirect(dest, 302);
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Cache-Control', 'no-store');
  return res;
}
