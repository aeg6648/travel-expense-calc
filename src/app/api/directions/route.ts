import { clean, fetchJson, fromOtherSite, record, reply, retryLater, tooMany } from '@/lib/api/http';
import { hashed, renewed, spend } from '@/lib/api/store';

export const dynamic = 'force-dynamic';

// Travel time between two stops from the Google Directions API.
//   GET ?origin=lat,lng|place_id:…&destination=…&mode=transit|driving|walking|bicycling
//
// Google Maps billing is off for this project and every call answers
// REQUEST_DENIED, so nothing is asked (the planner shows its own estimate)
// until GOOGLE_MAPS_BILLING=on is set. From then on this public route costs
// money per call, hence the daily cap.
const PER_DAY = 200;
const KEEP_SEC = 7 * 86400;

const MODES = ['transit', 'driving', 'walking', 'bicycling'];

function googleKey(): string | null {
  return process.env.GOOGLE_MAPS_BILLING === 'on' ? process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || null : null;
}

/** "34.69,135.5" or "place_id:ChIJ…"; ids of the free search ("osm:…") mean nothing to Google. */
function stop(v: string | null): string | null {
  const s = clean(v, 300);
  const at = /^(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(s);
  if (at) return Math.abs(Number(at[1])) <= 90 && Math.abs(Number(at[2])) <= 180 ? `${Number(at[1]).toFixed(5)},${Number(at[2]).toFixed(5)}` : null;
  return /^place_id:[\w-]{10,250}$/.test(s) ? s : null;
}

export async function GET(req: Request) {
  const key = googleKey();
  if (!key) return reply({ error: 'UNAVAILABLE', routes: [] }, { cache: 'public, max-age=86400' });
  if (fromOtherSite(req)) return reply({ error: 'FORBIDDEN', routes: [] }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const origin = stop(sp.get('origin'));
  const destination = stop(sp.get('destination'));
  const mode = sp.get('mode') ?? 'transit';
  if (!origin || !destination || !MODES.includes(mode)) return reply({ error: 'INVALID_PARAMS', routes: [] }, { status: 400 });
  const wait = tooMany('directions', req, 60, 600);
  if (wait) return retryLater({ error: 'BUSY', routes: [] }, 429, wait);

  try {
    const { v } = await renewed(hashed('directions', [origin, destination, mode]), KEEP_SEC, KEEP_SEC, async () => {
      if (!(await spend('directions', PER_DAY))) throw new Error('daily cap');
      const url = new URL('https://maps.googleapis.com/maps/api/directions/json');
      url.searchParams.set('origin', origin);
      url.searchParams.set('destination', destination);
      url.searchParams.set('mode', mode);
      url.searchParams.set('language', 'ko');
      if (mode === 'transit') url.searchParams.set('transit_routing_preference', 'fewer_transfers');
      url.searchParams.set('key', key);
      // Google reports its own failures with status 200.
      const data = await fetchJson('google', url.href, answer => {
        const a = record(answer);
        return ['OK', 'ZERO_RESULTS', 'NOT_FOUND'].includes(clean(a?.status, 40)) ? a : null;
      }, { timeoutMs: 5000 });
      const route = record(Array.isArray(data.routes) ? data.routes[0] : null);
      const leg = record(Array.isArray(route?.legs) ? route.legs[0] : null);
      if (!route || !leg) return { error: 'NO_ROUTE', routes: [] };
      const duration = record(leg.duration), distance = record(leg.distance);
      const steps = (Array.isArray(leg.steps) ? leg.steps : []).map(record).filter(s => s?.travel_mode === 'TRANSIT');
      return {
        mode,
        durationText: clean(duration?.text, 40) || undefined,
        durationSeconds: Number(duration?.value) || undefined,
        distanceText: clean(distance?.text, 40) || undefined,
        distanceMeters: Number(distance?.value) || undefined,
        fareText: clean(record(route.fare)?.text, 40) || undefined,
        transitModes: steps.map(s => {
          const vehicle = record(record(record(s?.transit_details)?.line)?.vehicle);
          return clean(vehicle?.name, 30) || clean(vehicle?.type, 30);
        }).filter(Boolean),
        summary: clean(route.summary, 120) || undefined,
      };
    });
    return reply(v, { cache: 'private, max-age=3600' });
  } catch (e) {
    console.warn('[directions]', (e as Error).message);
    return retryLater({ error: 'UNAVAILABLE', routes: [] }, 503, 60);
  }
}