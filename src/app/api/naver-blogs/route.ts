import { reply, retryLater } from '@/lib/api/http';
import { cityNamed, countryNamed, naverReady, searchBlogs } from '@/lib/api/naver';
import { renewed } from '@/lib/api/store';

export const dynamic = 'force-dynamic';

const FRESH_SEC = 6 * 3600;
const KEEP_SEC = 3 * 86400;

// Blog posts about what a trip really cost.
//   GET ?country=일본&city=오사카   200 { items, about }   503 { items: [], about, error: 'FETCH_FAILED' }
// `about` is what was searched for: the city, or the country when the city is
// missing or not one of its cities (visitor text never goes to Naver).
export async function GET(req: Request) {
  if (!naverReady()) return reply({ items: [], error: 'NAVER_API_KEY_MISSING' });
  const sp = new URL(req.url).searchParams;
  const country = countryNamed(sp.get('country'));
  if (!country) return reply({ items: [] }, { cache: 'public, max-age=3600' });
  const city = cityNamed(country, sp.get('city'));
  const about = city || country.nameKR;
  try {
    const { v: items, stale } = await renewed(`blogs:${country.code}:${city}`, FRESH_SEC, KEEP_SEC, () => searchBlogs(`${about} 여행 경비 실제`, 16));
    return reply({ items, about }, { cache: stale ? 'public, max-age=60' : 'public, max-age=600, s-maxage=3600, stale-while-revalidate=86400' });
  } catch {
    return retryLater({ items: [], about, error: 'FETCH_FAILED' }, 503, 30);
  }
}