import { COUNTRIES } from '@/lib/travel-data';
import { GUIDES } from '@/lib/guides';
import { TRIP_PLANS, PLAN_CHECKED_AT } from '@/lib/trip-plans';
import { getCity } from '@/lib/destinations';

const SITE_URL = 'https://www.tripbudget.my';
const SITE_TITLE = 'TRIP-B · 여행 플래너';
const SITE_DESC = '예산 기반 여행지 추천·실시간 최저가 항공권·숙소·예산 시뮬레이터를 담은 한국 여행자용 플래너';

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function GET() {
  const now = new Date().toUTCString();

  const guideItems = GUIDES.map((g) => {
    const url = `${SITE_URL}/guides/${g.slug}`;
    const pub = new Date(g.publishedAt).toUTCString();
    return `    <item>
      <title>${escapeXml(g.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(g.description)}</description>
      <category>여행 가이드</category>
      <pubDate>${pub}</pubDate>
    </item>`;
  }).join('\n');

  const countryItems = COUNTRIES.map((c) => {
    const url = `${SITE_URL}/country/${c.code.toLowerCase()}`;
    const title = `${c.nameKR} 여행 경비 완전 가이드 2026`;
    const desc = `${c.nameKR} ${c.defaultDuration}박 기준 알뜰 ₩${c.costs.budget.avg.toLocaleString()} ~ 프리미엄 ₩${c.costs.luxury.avg.toLocaleString()}. 항공권 ₩${c.flight.basePriceKRW.toLocaleString()}~, 숙박·식비·교통비 상세 분석.`;
    return `    <item>
      <title>${escapeXml(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(desc)}</description>
      <category>국가별 경비</category>
      <pubDate>${now}</pubDate>
    </item>`;
  }).join('\n');

  const planItems = TRIP_PLANS.map((p) => {
    const url = `${SITE_URL}/course/${p.slug}`;
    const cityName = getCity(p.citySlug)?.nameKR ?? p.citySlug;
    return `    <item>
      <title>${escapeXml(`${cityName} ${p.nights}박 ${p.nights + 1}일 완성 일정`)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapeXml(p.summary)}</description>
      <category>완성 일정</category>
      <pubDate>${new Date(PLAN_CHECKED_AT).toUTCString()}</pubDate>
    </item>`;
  }).join('\n');

  const items = [planItems, guideItems, countryItems].filter(Boolean).join('\n');

  const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(SITE_TITLE)}</title>
    <link>${SITE_URL}</link>
    <description>${escapeXml(SITE_DESC)}</description>
    <language>ko-KR</language>
    <lastBuildDate>${now}</lastBuildDate>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml"/>
${items}
  </channel>
</rss>`;

  return new Response(rss, {
    headers: {
      'Content-Type': 'application/rss+xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  });
}
