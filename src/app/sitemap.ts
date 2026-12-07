import type { MetadataRoute } from 'next';
import { SITE, allCostSlugs, allBudgetSlugs } from '@/lib/seo';
import { MONTH_GUIDES } from '@/lib/season';
import { COUNTRIES } from '@/lib/travel-data';
import { GUIDES } from '@/lib/guides';
import { allKoreaSlugs } from '@/lib/korea';
import { TRIP_PLANS } from '@/lib/trip-plans';

export const revalidate = 86400;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const u = (path: string, priority: number, changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] = 'weekly') => ({
    url: `${SITE}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });
  return [
    u('', 1, 'daily'),
    u('/plan', 0.8),
    u('/mcp', 0.8, 'monthly'),
    u('/trending', 0.8, 'weekly'),
    u('/app', 0.5, 'monthly'),
    u('/course', 0.8),
    ...TRIP_PLANS.map(p => u(`/course/${p.slug}`, 0.8)),
    u('/en/korea', 0.9, 'daily'),
    u('/ja/korea', 0.9, 'daily'),
    u('/zh/korea', 0.9, 'daily'),
    u('/en/korea-trip-cost', 0.7),
    ...allKoreaSlugs().map(s => u(`/en/korea-trip-cost/${s}`, 0.6)),
    u('/cost', 0.9, 'daily'),
    u('/guides', 0.7),
    u('/privacy', 0.2, 'yearly'),
    ...GUIDES.map(g => u(`/guides/${g.slug}`, 0.7, 'monthly')),
    ...COUNTRIES.map(c => u(`/country/${c.code.toLowerCase()}`, 0.8)),
    ...allCostSlugs().map(s => u(`/cost/${s}`, 0.7, 'daily')),
    ...allBudgetSlugs().filter(s => !s.endsWith('-4n5d')).map(s => u(`/budget/${s}`, 0.7)),
    ...MONTH_GUIDES.map(g => u(`/season/${g.month}`, 0.7, 'monthly')),
  ];
}
