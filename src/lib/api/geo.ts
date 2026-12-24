// Where is this place? Two free OpenStreetMap services with different talents:
//
//   Photon     finds English and local names, tolerates typing errors, has no
//              Korean names. It always returns something, so its answers are
//              checked here (kind of thing, distance, words in common).
//   Nominatim  knows Korean names and only returns real matches, but the whole
//              site may ask it once per second and never while somebody types.
//
// Korean text therefore goes through lib/api/sights.ts (well-known sights by
// their local name) and then to Nominatim; everything else to Photon first.
// "Nothing there", "could not ask" and "too busy" are three different answers:
// only the first may be shown as "not found", and failures are never stored.

import { CITIES, type City } from '@/lib/destinations';
import { clean, fetchJson, record, UpstreamError } from './http';
import { findSight, plain } from './sights';
import { hashed, keep, recall, spend, takeSlot } from './store';
import { noteFailure } from '@/lib/usage/store';

export interface Geo {
  name: string;
  address: string;
  lat: number;
  lng: number;
  /** "osm:N123". Not a Google place id: it must not go into Google links. */
  placeId?: string;
  source: 'osm';
}

/** A place with what is needed to judge it: "tourism/attraction" and a lower-case ISO country. */
export interface Hit extends Geo { kind: string; country: string }

export interface Near { lat: number; lng: number }

/** Shown wherever results of these lookups appear (their licence asks for it). */
export const OSM_CREDIT = '© OpenStreetMap contributors';

const AGENT = { 'User-Agent': 'TRIP-B/1.0 (+https://www.tripbudget.my/privacy)' };
const PER_DAY = { photon: 2000, nominatim: 1000 };
const FOUND_SEC = 30 * 86400;
const NOTHING_SEC = 3600;

// ── Reading coordinates and distances ───────────────────────────

function onEarth(lat: unknown, lng: unknown): boolean {
  return typeof lat === 'number' && typeof lng === 'number' && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/** Coordinates given by a caller, or undefined when they are missing or not on this planet. */
export function nearFrom(lat: unknown, lng: unknown): Near | undefined {
  const n = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN);
  const p = { lat: n(lat), lng: n(lng) };
  return onEarth(p.lat, p.lng) ? p : undefined;
}

export function km(a: Near, b: Near): number {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

const round = (n: number) => Math.round(n * 1e6) / 1e6;

// ── The two services ────────────────────────────────────────────

// One slow answer must not spoil the other places of an itinerary, so only
// the third failure in a row stops the calls to a service for a moment.
const trouble: Record<string, { n: number; until: number }> = {};

/** Our own limits are reached. Counted like the services' own, so the owner sees when they are too low. */
function full(name: 'photon' | 'nominatim'): UpstreamError {
  noteFailure(name, 'busy');
  return new UpstreamError('busy');
}

async function ask(name: 'photon' | 'nominatim', url: URL, read: (answer: unknown) => unknown, timeoutMs: number): Promise<unknown[]> {
  const t = trouble[name] ??= { n: 0, until: 0 };
  if (Date.now() < t.until) throw new UpstreamError('down');
  if (name === 'nominatim') {
    const asked = Date.now();
    if (!(await takeSlot(name, 1100, Math.min(2200, timeoutMs - 1000)))) throw full(name);
    timeoutMs -= Date.now() - asked;
  }
  if (!(await spend(name, PER_DAY[name]))) throw full(name);
  try {
    const list = await fetchJson(name, url.href, answer => {
      const found = read(answer);
      return Array.isArray(found) ? found as unknown[] : null;
    }, { timeoutMs, headers: AGENT });
    t.n = 0;
    return list;
  } catch (e) {
    t.n += 1;
    if (t.n >= 3 || (e as UpstreamError).kind === 'busy') t.until = Date.now() + 20_000;
    console.warn(`[geo] ${name}: ${(e as Error).message}`);
    throw e;
  }
}

const isAscii = (s: string) => /^[\x20-\x7e]*$/.test(s);

/** `names`: English names for English questions, so the words can be compared; local ones otherwise. */
export async function photon(q: string, near: Near | undefined, names: 'en' | 'default' = isAscii(q) ? 'en' : 'default', timeoutMs = 3500): Promise<Hit[]> {
  const url = new URL('https://photon.komoot.io/api/');
  url.searchParams.set('q', q);
  url.searchParams.set('limit', '10');
  url.searchParams.set('lang', names);
  if (near) { url.searchParams.set('lat', near.lat.toFixed(2)); url.searchParams.set('lon', near.lng.toFixed(2)); }
  const out: Hit[] = [];
  for (const f of await ask('photon', url, answer => record(answer)?.features, timeoutMs)) {
    const p = record(record(f)?.properties);
    const at = record(record(f)?.geometry)?.coordinates;
    if (!p || !Array.isArray(at) || !onEarth(at[1], at[0])) continue;
    const name = clean(p.name, 100);
    if (!name) continue; // a house number, not a place
    const id = clean(p.osm_id, 20);
    out.push({
      name,
      address: [p.street, p.district, p.city, p.state, p.country].map(x => clean(x, 60)).filter((x, i, all) => x && x !== name && all.indexOf(x) === i).join(', '),
      lat: round(at[1]), lng: round(at[0]),
      placeId: id ? `osm:${clean(p.osm_type, 1)}${id}` : undefined,
      source: 'osm',
      kind: `${clean(p.osm_key, 30)}/${clean(p.osm_value, 40)}`,
      country: clean(p.countrycode, 2).toLowerCase(),
    });
  }
  return out;
}

async function nominatim(q: string, near: Near | undefined, timeoutMs: number): Promise<Hit[]> {
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('q', q);
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '5');
  url.searchParams.set('accept-language', 'ko');
  if (near) {
    // About 75 km around the city; anything further away is another place.
    url.searchParams.set('viewbox', [near.lng - 0.7, near.lat - 0.7, near.lng + 0.7, near.lat + 0.7].map(n => n.toFixed(2)).join(','));
    url.searchParams.set('bounded', '1');
  }
  const out: Hit[] = [];
  for (const x of await ask('nominatim', url, answer => answer, timeoutMs)) {
    const p = record(x);
    const at = p && nearFrom(p.lat, p.lon);
    if (!p || !at) continue;
    const parts = clean(p.display_name, 300).split(/\s*,\s*/);
    const name = clean(p.name, 100) || parts[0];
    if (!name) continue;
    const id = clean(p.osm_id, 20);
    out.push({
      name,
      address: parts.filter((s, i) => s && s !== name && parts.indexOf(s) === i && !/^[\d-]+$/.test(s)).slice(0, 5).join(', '),
      lat: round(at.lat), lng: round(at.lng),
      placeId: id ? `osm:${clean(p.osm_type, 1).toUpperCase()}${id}` : undefined,
      source: 'osm',
      kind: `${clean(p.category ?? p.class, 30)}/${clean(p.type, 40)}`,
      country: '',
    });
  }
  return out;
}

// ── Is it the place that was meant? ─────────────────────────────

const NOISE = /^(information|public_transport|railway|emergency|barrier|power|traffic_sign)\/|^tourism\/information|^highway\/(bus_stop|crossing|traffic_signals|street_lamp|steps|elevator)|^amenity\/(parking|parking_space|parking_entrance|toilets|atm|bench|bicycle_parking|vending_machine|post_box|drinking_water|taxi)|^place\/(house|postcode)/;
const STOPS = /^(public_transport|railway|highway\/bus_stop)/;
const ASKS_FOR_STOP = /\b(station|airport|terminal|subway|metro|stop)\b|역(\s|$)|공항|터미널|駅|空港|站|機場|机场/i;
/** One of many branches: right only when the branch is right. */
const BRANCH = /^shop\/|^amenity\/(restaurant|fast_food|cafe|bar|pub|pharmacy|bank)/;

export function isNoise(h: Hit, q: string): boolean {
  return NOISE.test(h.kind) && !(STOPS.test(h.kind) && ASKS_FOR_STOP.test(q));
}

/** Words that say what kind of place it is, not which one. */
const GENERIC = new Set(('the of and de la le les du des di del della el los las da do at in a an to temple shrine market park castle museum tower street st road beach '
  + 'palace church cathedral square bridge garden gardens building observatory center centre area old town city island bay lake mountain mt hill hills '
  + 'station airport international night shopping mall food cafe restaurant hotel river cruise tour ward prefecture').split(' '));

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}+/gu, '').toLowerCase().replace(/đ/g, 'd').replace(/ı/g, 'i').normalize('NFC');
const words = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const latin = (s: string) => /\p{Script=Latin}/u.test(s);
const sameWord = (a: string, b: string) => a === b || (a.length >= 4 && b.length >= 4 && (a.startsWith(b) || b.startsWith(a)));

/**
 * How much of the question the hit answers, 0 to 1, leaving out the city.
 * undefined: the two are written in different scripts, nothing to compare.
 */
export function likeness(q: string, h: Hit, city?: City): number | undefined {
  const cityWords = new Set(city ? words(`${city.nameEn} ${city.nameKR}`) : []);
  if (latin(q)) {
    if (!latin(h.name)) return undefined;
    const all = words(q).filter(w => !cityWords.has(w));
    const own = all.filter(w => !GENERIC.has(w));
    const need = own.length ? own : all;
    const have = words(`${h.name} ${h.address}`);
    if (!need.length) return 1; // only the city was asked for
    return need.filter(w => have.some(x => sameWord(w, x))).length / need.length;
  }
  if (latin(h.name)) return undefined;
  const a = plain(q); const b = plain(h.name);
  if (a.includes(b) || b.includes(a)) return 1;
  const pairs = [...a].slice(1).map((c, i) => [...a][i] + c);
  return pairs.length ? pairs.filter(p => b.includes(p)).length / pairs.length : 0;
}

/** The best hit that can be believed, or undefined. `sure`: the question is a name from our own list, so half of it is enough and another script does not matter. */
function choose(q: string, hits: Hit[], near: Near | undefined, city: City | undefined, sure: boolean): Hit | undefined {
  let best: { h: Hit; score: number } | undefined;
  hits.forEach((h, rank) => {
    if (isNoise(h, q)) return;
    const like = likeness(q, h, city);
    const far = near ? km(near, h) : undefined;
    const enough = sure ? 0.5 : BRANCH.test(h.kind) ? 1 : 0.6;
    if (like === undefined ? !sure && !(rank === 0 && far !== undefined && far <= 30) : like < enough) return;
    // Day trips end within 80 km. Further away only a full match inside the
    // same country counts (the caller may not know the city of the trip).
    if (far !== undefined && far > 80 && !(far <= 400 && like === 1 && !sure)) return;
    if (far === undefined && !sure && like !== 1) return;
    const score = (like ?? 0.5) - rank * 0.01;
    if (!best || score > best.score) best = { h, score };
  });
  return best?.h;
}

/** A city of the site named in the text as a word of its own ("Umeda Sky Building Osaka"). */
export function cityIn(q: string, near?: Near): City | undefined {
  const own = words(q);
  const text = ` ${own.join(' ')} `;
  const named = CITIES.filter(c => {
    // "la" and "nice" are ordinary words too.
    if (own.includes(fold(c.nameKR)) && c.nameKR !== 'LA') return true;
    const en = ` ${words(c.nameEn).join(' ')} `;
    return c.nameEn === 'Nice' ? text.endsWith(en) : text.includes(en);
  });
  if (named.length < 2 || !near) return named.at(-1);
  return named.sort((a, b) => km(near, { lat: a.lat, lng: a.lon }) - km(near, { lat: b.lat, lng: b.lon }))[0];
}

export interface Located { place: Geo | null; cached: boolean }

const HANGUL = /\p{Script=Hangul}/u;
/** Names of nothing in particular: "오사카 공항" needs its city, "오사카 모토무라" does not. */
const ONLY_A_KIND = /^(국제|국립|시립|중앙|전통|역사)?(공항|역|터미널|항구|시장|야시장|벼룩시장|시내|시청|구시가지|올드타운|거리|광장|다리|타워|탑|전망대|야경|성|왕궁|궁전|사원|성당|대성당|교회|공원|정원|동물원|식물원|수족관|박물관|미술관|대학교?|해변|비치|바다|강|호수|산|섬|온천|호텔|숙소|맛집|식당|카페|쇼핑몰|백화점|면세점|아울렛|케이블카|크루즈|투어)$/;

/**
 * "오사카성 오사카" is "오사카성": Nominatim wants every word to match, and the
 * position already says which city is meant.
 */
function withoutCity(q: string, city: City | undefined): string {
  const rest = q.split(/\s+/).filter(w => w !== city?.nameKR);
  return rest.some(w => !ONLY_A_KIND.test(w)) ? rest.join(' ') : q;
}

/**
 * One place for one name, near `near` when the caller knows the city. Throws
 * an UpstreamError when it could not be checked. Never call it while somebody
 * types: it may use Nominatim.
 */
export async function locate(text: string, near: Near | undefined, budgetMs = 8000): Promise<Located> {
  const until = Date.now() + budgetMs;
  const city = cityIn(text, near);
  const korean = HANGUL.test(text);
  const q = korean ? withoutCity(text, city) : text;
  const sight = korean ? findSight(q, city?.countryCode) : undefined;
  const home = city ?? (sight && CITIES.find(c => c.nameKR === sight.city));
  // The city in the text beats the caller's guess, unless both mean the same area.
  const around = home && !(near && km(near, { lat: home.lat, lng: home.lon }) < 60) ? { lat: home.lat, lng: home.lon } : near;
  // 0.1 degree is about 10 km: enough to share the answer between visitors.
  const key = hashed('geo', [q.toLowerCase(), around?.lat.toFixed(1), around?.lng.toFixed(1)]);
  const known = await recall<Geo | null>(key);
  if (known !== undefined) return { place: known, cached: true };

  let hit: Hit | undefined;
  let failed: UpstreamError | undefined;
  if (!korean || sight) {
    try {
      const name = sight?.local ?? q;
      hit = choose(name, await photon(name, around, sight ? 'default' : undefined), around, city, Boolean(sight));
    } catch (e) { failed = e as UpstreamError; }
  }
  if (!hit) {
    try {
      // It only returns what matches all the words. Without a city around it
      // that can still be a namesake, so then the whole name has to be the same.
      hit = (await nominatim(q, around, Math.max(1500, until - Date.now()))).find(h => !isNoise(h, q) && (around || likeness(q, h) === 1));
    } catch (e) { failed = e as UpstreamError; }
  }
  if (!hit && failed) throw failed;
  const place: Geo | null = hit
    ? { name: sight?.ko ?? hit.name, address: hit.address, lat: hit.lat, lng: hit.lng, placeId: hit.placeId, source: 'osm' }
    : null;
  await keep(key, place, place ? FOUND_SEC : NOTHING_SEC);
  return { place, cached: false };
}