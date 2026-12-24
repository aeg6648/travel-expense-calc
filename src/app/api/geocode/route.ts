import { clean, fromOtherSite, readJson, record, reply, retryLater, tooMany, UpstreamError } from '@/lib/api/http';
import { locate, nearFrom, OSM_CREDIT, type Geo } from '@/lib/api/geo';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Puts the stops of a course on the map. For an explicit "find this place",
// not for suggestions while typing (that is /api/places).
//
//   GET ?q=Osaka Castle&lat=34.7&lng=135.5
//     200 { place }   place is null when the map has nothing by that name
//     429 / 503 { place: null, error: 'BUSY' | 'UNAVAILABLE', retryAfter }   could not be checked
//   POST { near?: { lat, lng }, q: [up to 10 names] }
//     200 { places: [{ place, error? }] }   same order as q
//
// lat/lng: the city of the trip. A city named in q wins over it.

const PER_VISITOR = 200; // names per window; a 14-day course has about 100
const WINDOW_SEC = 600;
const BATCH = 10;
const BATCH_MS = 12_000;

const why = (e: unknown) => (e instanceof UpstreamError && e.kind === 'busy' ? 'BUSY' as const : 'UNAVAILABLE' as const);

export async function GET(req: Request) {
  if (fromOtherSite(req)) return reply({ place: null, error: 'FORBIDDEN' }, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const q = clean(sp.get('q'), 120);
  if (q.length < 2) return reply({ place: null });
  const wait = tooMany('geo', req, PER_VISITOR, WINDOW_SEC);
  if (wait) return retryLater({ place: null, error: 'BUSY' }, 429, wait);
  try {
    const { place, cached } = await locate(q, nearFrom(sp.get('lat'), sp.get('lng')));
    return reply({ place, credit: OSM_CREDIT, ...(cached ? { cached } : {}) }, { cache: `private, max-age=${place ? 86400 : 600}` });
  } catch (e) {
    return retryLater({ place: null, error: why(e) }, 503, why(e) === 'BUSY' ? 5 : 20);
  }
}

export async function POST(req: Request) {
  if (fromOtherSite(req)) return reply({ places: [], error: 'FORBIDDEN' }, { status: 403 });
  const body = await readJson(req, 10_000);
  const b = body.ok ? record(body.value) : null;
  if (!body.ok && body.status === 413) return reply({ places: [], error: 'TOO_LARGE' }, { status: 413 });
  if (!b || !Array.isArray(b.q) || b.q.length > BATCH) return reply({ places: [], error: 'BAD_REQUEST', max: BATCH }, { status: 400 });
  const names = b.q.map(x => clean(x, 120));
  const wait = tooMany('geo', req, PER_VISITOR, WINDOW_SEC, Math.max(1, new Set(names).size));
  if (wait) return retryLater({ places: [], error: 'BUSY' }, 429, wait);

  const at = record(b.near);
  const near = at ? nearFrom(at.lat, at.lng) : undefined;
  const until = Date.now() + BATCH_MS;
  const found = new Map<string, { place: Geo | null; error?: 'BUSY' | 'UNAVAILABLE' }>();
  const todo = [...new Set(names)].filter(n => n.length >= 2);
  // Three at a time: polite to the free services, and fast enough for ten.
  await Promise.all([0, 1, 2].map(async () => {
    for (let q = todo.shift(); q !== undefined; q = todo.shift()) {
      const left = until - Date.now();
      try {
        found.set(q, left > 1000 ? { place: (await locate(q, near, Math.min(8000, left))).place } : { place: null, error: 'BUSY' });
      } catch (e) {
        found.set(q, { place: null, error: why(e) });
      }
    }
  }));
  return reply({ places: names.map(n => found.get(n) ?? { place: null }), credit: OSM_CREDIT });
}