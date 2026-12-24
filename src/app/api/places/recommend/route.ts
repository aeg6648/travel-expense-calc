import { clean, reply } from '@/lib/api/http';
import { CITIES } from '@/lib/destinations';
import { RECOMMENDED_PLACES } from '@/lib/recommended-places';

export const dynamic = 'force-dynamic';

// Well-known places of a country for the itinerary planner, from the site's
// own list (lib/recommended-places.ts). It used to ask Google Places, which
// answers REQUEST_DENIED since billing was switched off, so visitors waited
// for an empty list.
//   GET ?countryCode=JP&city=Osaka&category=food   200 { places, source: 'tripb' }
// Costs are rough amounts per person, not quotes. The star ratings of the
// list are left out: nobody can say where and when they were taken.

const CATEGORIES = ['food', 'activity', 'accommodation', 'transport'];

/** English names the planner uses for places that are not in lib/destinations. */
const MORE_CITIES: Record<string, string> = {
  nara: '나라', hoian: '호이안', halong: '하롱', hualien: '화련', granada: '그라나다', cairns: '케언즈',
  florence: '피렌체', naples: '나폴리', elnido: '엘니도', coron: '코론', jakarta: '자카르타', yogyakarta: '욕야카르타',
  hochiminhcity: '호찌민', kaohsiung: '고웅', losangeles: '로스앤젤레스', hawaii: '하와이',
};

function koreanCity(name: string): string {
  const key = name.toLowerCase().replace(/[^a-z]/g, '');
  if (!key) return name;
  return (Object.hasOwn(MORE_CITIES, key) ? MORE_CITIES[key] : undefined)
    ?? CITIES.find(c => c.nameEn.toLowerCase().replace(/[^a-z]/g, '') === key)?.nameKR ?? name;
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const code = clean(sp.get('countryCode'), 2).toUpperCase();
  const city = clean(sp.get('city'), 40);
  const category = clean(sp.get('category'), 20);
  const all = Object.hasOwn(RECOMMENDED_PLACES, code) ? RECOMMENDED_PLACES[code] : [];
  const kind = CATEGORIES.includes(category) ? all.filter(p => p.type === category) : all;
  let list = kind;
  if (city) {
    const ko = koreanCity(city);
    const here = kind.filter(p => p.city.includes(ko));
    // Chains and passes that work everywhere help once the city has something of its own.
    list = here.length ? [...here, ...kind.filter(p => p.city === '전국')] : [];
  }
  const places = list.map(p => ({ ...p, rating: undefined }));
  return reply({ places, source: 'tripb' }, { cache: 'public, max-age=3600, s-maxage=86400' });
}