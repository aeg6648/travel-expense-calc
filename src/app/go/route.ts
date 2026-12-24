import { NextResponse } from 'next/server';
import { outboundUrl, partnerOf, retag } from '@/lib/affiliate';
import { toMyLink } from '@/lib/live/mrt';

export const dynamic = 'force-dynamic';

function redirect(to: string | URL): NextResponse {
  const res = NextResponse.redirect(to, 302);
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

// Affiliate redirect. /go?u=<https url>&s=<placement>
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const u = outboundUrl(sp.get('u') ?? '');
  // The placement ends up in the partner's statistics and in our log.
  const src = (sp.get('s') ?? '').replace(/[^\w-]/g, '').slice(0, 40) || 'web';
  if (!u) return redirect(new URL('/', req.url));

  // From here on only the parsed address is used, never the text that came in.
  const partner = partnerOf(u.href);
  let dest = u.href;
  switch (partner) {
    case 'myrealtrip':
      if (u.hostname !== 'myrealt.rip') dest = await toMyLink(retag(u.href, src));
      break;
    case 'klook':
      if (process.env.KLOOK_AID) u.searchParams.set('aid', process.env.KLOOK_AID);
      dest = retag(u.href, src);
      break;
    case 'agoda':
      if (process.env.AGODA_CID) u.searchParams.set('cid', process.env.AGODA_CID);
      dest = u.href;
      break;
    case 'tripcom':
      if (process.env.TRIPCOM_ALLIANCE_ID) u.searchParams.set('Allianceid', process.env.TRIPCOM_ALLIANCE_ID);
      if (process.env.TRIPCOM_SID) u.searchParams.set('SID', process.env.TRIPCOM_SID);
      dest = u.href;
      break;
  }

  console.log(JSON.stringify({ evt: 'outbound', partner, src, host: new URL(dest).hostname }));
  return redirect(dest);
}
