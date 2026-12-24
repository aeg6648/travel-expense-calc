import { COUNTRIES } from '@/lib/travel-data';
import { GUIDES } from '@/lib/guides';
import { TRIP_PLANS, PLAN_CHECKED_AT } from '@/lib/trip-plans';
import { getCity } from '@/lib/destinations';
import { countryCosts, manwon } from '@/lib/estimate';
import { COST_DATA_DATE, SITE, nightsLabel } from '@/lib/seo';

// Nothing here depends on the request: the feed is built once per deploy, with
// the days the content changed as dates.
export const dynamic = 'force-static';

const SITE_TITLE = 'TRIP-B · 여행 플래너';
const SITE_DESC = '예산으로 여행지를 찾고, 항공권·숙소 실시간 최저가와 도시별 여행 경비를 확인하는 한국 여행자용 플래너';

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

interface Item { path: string; title: string; desc: string; category: string; date: string }

export async function GET() {
  const items: Item[] = [
    ...TRIP_PLANS.map(p => ({
      path: `/course/${p.slug}`,
      title: `${getCity(p.citySlug)?.nameKR ?? p.citySlug} ${nightsLabel(p.nights)} 완성 일정`,
      desc: p.summary, category: '완성 일정', date: PLAN_CHECKED_AT,
    })),
    ...GUIDES.map(g => ({ path: `/guides/${g.slug}`, title: g.title, desc: g.description, category: '여행 가이드', date: g.updatedAt })),
    ...COUNTRIES.map(c => {
      const { budget, standard, luxury } = countryCosts(c);
      return {
        path: `/country/${c.code.toLowerCase()}`,
        title: `${c.nameKR} 여행 경비·비용 총정리`,
        desc: `${c.nameKR} ${nightsLabel(c.defaultDuration)} 1인 기준 알뜰 ${manwon(budget.avg)}, 표준 ${manwon(standard.avg)}, 프리미엄 ${manwon(luxury.avg)}(왕복 항공 포함 추정). 도시별·기간별 경비와 가기 좋은 달.`,
        category: '국가별 경비', date: COST_DATA_DATE,
      };
    }),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE}</link>
    <description>${escapeXml(SITE_DESC)}</description>
    <language>ko-KR</language>
    <lastBuildDate>${new Date(items[0].date).toUTCString()}</lastBuildDate>
    <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
${items.map(i => `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${SITE}${i.path}</link>
      <guid isPermaLink="true">${SITE}${i.path}</guid>
      <description>${escapeXml(i.desc)}</description>
      <category>${escapeXml(i.category)}</category>
      <pubDate>${new Date(i.date).toUTCString()}</pubDate>
    </item>`).join('\n')}
  </channel>
</rss>`;

  return new Response(rss, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
}
