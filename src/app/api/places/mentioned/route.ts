import { reply, retryLater, UpstreamError } from '@/lib/api/http';
import { cityNamed, countryNamed, naverReady, searchBlogs } from '@/lib/api/naver';
import { renewed } from '@/lib/api/store';

export const dynamic = 'force-dynamic';

// Place names that come up again and again in blog posts about a destination.
//   GET ?country=일본&city=오사카   200 { places: [{ name, count }] }

// Common Korean place-name suffixes that blog posts use.
// Matches 2-12-char prefix followed by one of these suffixes.
const PLACE_SUFFIX = [
  '궁', '성', '타워', '공원', '박물관', '미술관', '사원', '사찰',
  '신사', '역', '거리', '골목', '시장', '광장', '섬', '해변',
  '호수', '산', '폭포', '전망대', '카페거리', '리조트',
  '테마파크', '놀이공원', '정원', '마을', '항', '포구', '대교',
  '다리', '성당', '교회', '궁전', '요새', '유적', '동굴', '온천',
  '해수욕장', '해안', '고원', '마켓', '드림', '월드',
];

// A place name is ONE word that ends in a place suffix ("도쿄타워", "긴잔온천").
// The earlier pattern allowed spaces inside the match and glued whole phrases
// together ("행 오사카 가볼만한곳 코스모 전망대" -> "행오사카가볼만한곳코스모전망대").
const SUFFIX_RE = new RegExp(`^[가-힣A-Za-z][가-힣A-Za-z0-9]{0,9}(?:${PLACE_SUFFIX.join('|')})$`);

// Particles that follow a noun ("후지산이", "오사카성에서").
const JOSA_RE = /(에서는|에서도|에서|으로|까지|부터|에는|에도|이나|이랑|하고|은|는|이|가|을|를|에|의|도|와|과|로|만)$/;

// Blog filler that survives the suffix test when written without spaces.
const FILLER_RE = /(여행|가볼만한|추천|일정|코스|맛집|호텔|숙소|명소|후기|총정리|박\d|\d박|\d일|꿀팁|준비|경비|비용|환전|항공|자유|패키지|근처|주변|위치|가는법|근교)/;

// Everyday nouns that happen to end in a one-syllable place suffix
// (성 castle / 산 mountain / 역 station / 항 port).
const COMMON_NOUNS = new Set([
  '예산', '계산', '정산', '자산', '재산', '생산', '확산', '분산', '결산', '등산', '하산', '우산', '화산', '출산', '부산',
  '지역', '구역', '영역', '번역', '통역', '광역', '전역', '권역',
  '사항', '공항', '국제공항', '운항', '저항', '출항', '입항',
  '구성', '특성', '완성', '작성', '여성', '남성', '감성', '인성', '속성', '개성', '이성', '성격',
  '가능성', '효율성', '중요성', '필요성', '안정성', '편의성', '접근성', '다양성', '합리성', '경제성', '실용성', '활용성', '편리성', '전문성', '대중성', '정확성', '신뢰성', '효과성', '현실성', '안전성', '접근성', '확장성', '가성',
  '마을', '공원', '시장', '거리', '골목', '광장', '해변', '호수', '정원', '온천', '전망대', '박물관', '미술관',
]);
const ABSTRACT_SEONG_RE = /(능|율|요|정|의|근|양|리|제|용|문|중|확|뢰|과|실|전|적|당|향|계|체|관|질|품|현|수|공|유|소|주|기|일|동|통|특|속|개|감|인|이|가|구|완|작|여|남)성$/;

// Ignore uninformative hits ("맛집거리" = "tasty street", "상가거리", etc.)
const STOP_TOKENS = new Set([
  '호텔', '리조트', '맛집거리', '먹거리', '쇼핑거리', '관광거리',
  '번화가', '명동거리', '관광', '여행', '숙박', '호텔이',
  // "Paid with my own money": says who paid, not where. It ends in 산 (mountain).
  '내돈내산',
]);

interface MentionedPlace {
  name: string;
  count: number;
}

const FRESH_SEC = 12 * 3600;
const KEEP_SEC = 3 * 86400;

/**
 * "공중정원" and "우메다공중정원" are one place, under the fuller name. Only when
 * a single fuller name fits: "중앙시장" of two towns belongs to neither.
 */
function fullerName(names: string[]): (name: string) => string {
  return name => {
    const fuller = name.length < 4 ? [] : names.filter(x => x !== name && x.endsWith(name));
    return fuller.length === 1 ? fuller[0] : name;
  };
}

/** Names in at least two of the texts, most frequent first. */
function mostMentioned(texts: string[], country: string, city: string): MentionedPlace[] {
  const posts: Set<string>[] = [];
  for (const text of texts) {
    // One count per post, so a single post repeating a name does not decide it.
    const seen = new Set<string>();
    for (const word of text.split(/[^가-힣A-Za-z0-9]+/)) {
      if (word.length < 3) continue;
      let raw = word;
      if (!SUFFIX_RE.test(raw)) {
        const bare = raw.replace(JOSA_RE, '');
        if (bare === raw || !SUFFIX_RE.test(bare)) continue;
        raw = bare;
      }
      if (raw.length < 3 || raw.length > 10) continue;
      if (STOP_TOKENS.has(raw) || COMMON_NOUNS.has(raw) || PLACE_SUFFIX.includes(raw)) continue;
      if (FILLER_RE.test(raw)) continue;
      // "주의사항", "손계산", "유럽경제지역", "길거리", "총무성" ...
      if (/(계산|예산|사항|지역|구역|길거리|먹거리|볼거리|놀거리|즐길거리|무성|부성)$/.test(raw)) continue;
      if (/성$/.test(raw) && raw.length <= 4 && ABSTRACT_SEONG_RE.test(raw)) continue;
      if (/^\d|^[A-Za-z]+$/.test(raw)) continue;
      // The country or city name itself plus a suffix says nothing ("일본온천").
      if ((country && raw.startsWith(country) && raw.length <= country.length + 2) ||
          (city && raw.startsWith(city) && raw.length <= city.length + 1 && !/(타워|역|성|돔|항)$/.test(raw))) continue;
      seen.add(raw);
    }
    posts.push(seen);
  }

  const count = (nameOf: (name: string) => string) => {
    const counts = new Map<string, number>();
    for (const seen of posts) for (const name of new Set([...seen].map(nameOf))) counts.set(name, (counts.get(name) ?? 0) + 1);
    return counts;
  };
  const often = [...count(name => name)].filter(([, c]) => c >= 2).map(([name]) => name);

  return [...count(fullerName(often))]
    .filter(([, c]) => c >= 2)
    .map(([name, c]) => ({ name, count: c }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);
}

export async function GET(req: Request) {
  if (!naverReady()) return reply({ places: [], error: 'NAVER_API_KEY_MISSING' });
  const sp = new URL(req.url).searchParams;
  const country = countryNamed(sp.get('country'));
  if (!country) return reply({ places: [] }, { cache: 'public, max-age=3600' });
  const city = cityNamed(country, sp.get('city'));
  const about = city || country.nameKR;
  try {
    const { v: places, stale } = await renewed(`mentioned2:${country.code}:${city}`, FRESH_SEC, KEEP_SEC, async () => {
      const answers = await Promise.allSettled(['여행 명소 추천', '가볼만한곳', '여행 코스'].map(what => searchBlogs(`${about} ${what}`, 30)));
      const posts = answers.flatMap(a => (a.status === 'fulfilled' ? a.value : []));
      // Kept only when the search worked; a failure is not "nobody mentions anything".
      if (answers.every(a => a.status === 'rejected')) throw new UpstreamError('down');
      return mostMentioned(posts.map(p => `${p.title} ${p.description}`), country.nameKR, city);
    });
    return reply({ places }, { cache: stale ? 'public, max-age=60' : 'public, max-age=600, s-maxage=21600, stale-while-revalidate=86400' });
  } catch {
    return retryLater({ places: [], error: 'FETCH_FAILED' }, 503, 30);
  }
}