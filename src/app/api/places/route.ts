import { clean, fromOtherSite, reply, retryLater, tooMany, UpstreamError } from '@/lib/api/http';
import { isNoise, OSM_CREDIT, photon, type Hit } from '@/lib/api/geo';
import { findSight } from '@/lib/api/sights';
import { hashed, renewed } from '@/lib/api/store';
import { CITIES, primaryCity } from '@/lib/destinations';
import { COUNTRIES } from '@/lib/travel-data';

export const dynamic = 'force-dynamic';

// Suggestions while somebody types a place into the itinerary form.
//   GET ?q=오사카성 일본   200 { places }   503 { places: [], error, retryAfter } when the search is down
// Photon is made for typing (Nominatim forbids it). It has no Korean names,
// so well-known sights are translated first (lib/api/sights.ts).
//
// placeId starts with "osm:" and is not a Google place id; mapUrl is a link
// that works. There is no rating and no price: OpenStreetMap has neither.

const PER_VISITOR = 90;
const WINDOW_SEC = 600;
const KEEP_SEC = 7 * 86400;

// "도쿄 여행 관광지" asks for ideas, not for a place by that name.
const IDEAS = /(여행|관광지|관광|명소|추천|가볼만한\s?곳|맛집|볼거리)$/;

/** Google's names for the kinds the form knows (it picks an icon and a type by them). */
function kinds(kind: string): string[] {
  const [key, value] = kind.split('/');
  if (['restaurant', 'fast_food', 'food_court'].includes(value)) return ['restaurant', 'food'];
  if (['cafe', 'bar', 'museum', 'zoo', 'aquarium'].includes(value)) return [value];
  if (['hotel', 'hostel', 'guest_house', 'motel', 'resort'].includes(value)) return ['lodging'];
  if (value === 'theme_park') return ['amusement_park'];
  if (key === 'railway') return ['train_station'];
  if (key === 'aeroway') return ['airport'];
  if (value === 'park') return ['park'];
  if (key === 'natural') return ['natural_feature'];
  if (key === 'shop') return ['store'];
  return ['tourist_attraction'];
}

/** "오사카성 일본" → the text and the country. The form adds the country name at the end. */
function splitCountry(q: string): { text: string; code?: string } {
  for (const c of COUNTRIES) {
    for (const name of [c.nameKR, c.nameKR.replace(/\s*\(.*$/, ''), c.name]) {
      if (q.toLowerCase().endsWith(` ${name.toLowerCase()}`)) return { text: q.slice(0, -name.length).trim(), code: c.code };
    }
  }
  return { text: q };
}

export async function GET(req: Request) {
  if (fromOtherSite(req)) return reply({ places: [], error: 'FORBIDDEN' }, { status: 403 });
  const { text, code } = splitCountry(clean(new URL(req.url).searchParams.get('q'), 80));
  // A last letter that is still being typed ("오사ㅋ") would only spoil the search.
  const q = text.replace(/[\u3131-\u318e]+$/, '').trim();
  if (q.length < 2 || IDEAS.test(q) || COUNTRIES.some(c => c.nameKR === q)) return reply({ places: [] }, { cache: 'public, max-age=3600' });
  const wait = tooMany('places', req, PER_VISITOR, WINDOW_SEC);
  if (wait) return retryLater({ places: [], error: 'BUSY' }, 429, wait);

  const sight = findSight(q, code);
  const city = (sight && CITIES.find(c => c.nameKR === sight.city && c.countryCode === sight.country)) ?? (code ? primaryCity(code) : undefined);
  const country = sight?.country ?? code;
  try {
    const { v: hits } = await renewed<Hit[]>(hashed('places', [q.toLowerCase(), country]), KEEP_SEC, KEEP_SEC, async () => {
      const all = await photon(sight?.local ?? q, city && { lat: city.lat, lng: city.lon }, sight ? 'default' : undefined);
      const seen = new Set<string>();
      return all.filter(h => {
        const same = `${h.name}|${h.lat.toFixed(2)}|${h.lng.toFixed(2)}`;
        if (isNoise(h, q) || seen.has(same) || (country && h.country && h.country !== country.toLowerCase())) return false;
        seen.add(same);
        return true;
      }).slice(0, 6);
    });
    const places = hits.map((h, i) => {
      const name = sight && i === 0 ? sight.ko : h.name;
      return {
        placeId: h.placeId ?? `osm:${h.lat},${h.lng}`,
        name,
        address: [sight && i === 0 && h.name !== name ? h.name : '', h.address].filter(Boolean).join(', '),
        types: kinds(h.kind),
        photoRef: null,
        location: { lat: h.lat, lng: h.lng },
        // 0 keeps the form from filling in a made-up middle price.
        priceLevel: 0,
        source: h.source,
        mapUrl: `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`,
      };
    });
    return reply({ places, credit: OSM_CREDIT }, { cache: 'private, max-age=3600' });
  } catch (e) {
    const busy = e instanceof UpstreamError && e.kind === 'busy';
    return retryLater({ places: [], error: busy ? 'BUSY' : 'UNAVAILABLE' }, 503, busy ? 3600 : 20);
  }
}