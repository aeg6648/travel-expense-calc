// Takes in what the browser tracker recorded (lib/usage/client.ts). Always
// answers 204: a visitor's page never depends on whether this worked.

import { after } from 'next/server';
import { readJson, tooMany } from '@/lib/api/http';
import { cleanBatch } from '@/lib/usage/clean';
import { isOwnerRequest, isOwnSite } from '@/lib/usage/owner';
import { saveBatch } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';

const MAX_BODY = 8_000;
// A busy visit writes about 1 KB. One address must not be able to use up what
// may be stored per day (lib/usage/store.ts) with made-up visits.
const BYTES_PER_HOUR = 60_000;
const BOT = /(?<!cu)bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|prerender|facebookexternalhit|python|curl|wget|axios|phantom|puppeteer|playwright/i;

// Consent would be needed first in the EU, the EEA and the UK, so nothing from
// there is kept. The browser side already skips them by time zone.
const EUROPE = new Set('AT BE BG CY CZ DE DK EE ES FI FR GB GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK AX GF GP MQ RE YT'.split(' '));

function isWanted(req: Request): boolean {
  const agent = req.headers.get('user-agent') ?? '';
  return isOwnSite(req)
    && agent !== '' && !BOT.test(agent)
    && req.headers.get('dnt') !== '1' && req.headers.get('sec-gpc') !== '1'
    && !EUROPE.has(req.headers.get('x-vercel-ip-country') ?? '');
}

export async function POST(req: Request): Promise<Response> {
  const received = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  if (!isWanted(req)) return received;
  const sent = await readJson(req, MAX_BODY);
  const batch = sent.ok ? cleanBatch(sent.value) : null;
  if (batch && !tooMany('usage', req, BYTES_PER_HOUR, 3_600, JSON.stringify(batch).length)) {
    const t = Math.round(Date.now() / 1000);
    const c = /^[A-Z]{2}$/.exec(req.headers.get('x-vercel-ip-country') ?? '')?.[0] ?? '';
    const o = isOwnerRequest(req) ? 1 : 0;
    after(() => saveBatch({ ...batch, t, c, o }));
  }
  return received;
}
