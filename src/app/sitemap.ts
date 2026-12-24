import type { MetadataRoute } from 'next';
import { SITE, COST_DATA_DATE, allBudgetSlugs, allCostSlugs, budgetPath, parseBudgetSlug } from '@/lib/seo';
import { CELEB_CHECKED_AT } from '@/lib/celeb-trips';
import { COMPARE_PAIRS, pairSlug } from '@/lib/compare';
import { MONTH_GUIDES } from '@/lib/season';
import { COUNTRIES } from '@/lib/travel-data';
import { GUIDES } from '@/lib/guides';
import { KOREA_UPDATED_AT, allKoreaSlugs, type KLang } from '@/lib/korea';
import { TRIP_PLANS, PLAN_CHECKED_AT } from '@/lib/trip-plans';
import { HOLIDAY_TRIPS } from '@/lib/holiday-trips';
import { FARES_CHECKED_AT } from '@/lib/fares';

export const revalidate = 86400;

type Entry = MetadataRoute.Sitemap[number];

/**
 * `updated` is the day the content of the page last changed, never "now": a date
 * that is always today makes search engines ignore every date in the file.
 * Pages without such a day (tools, terms) go without one.
 */
const page = (path: string, updated: string | null, priority: number, changeFrequency: Entry['changeFrequency'] = 'weekly'): Entry => ({
  url: `${SITE}${path}`,
  ...(updated && { lastModified: updated }),
  changeFrequency,
  priority,
});

/** One address per budget page: lengths that repeat the base page or allow no city redirect to it. */
const budgetPages = () => [...new Set(allBudgetSlugs().map(slug => {
  const b = parseBudgetSlug(slug)!;
  return budgetPath(b.amount, b.nights);
}))];

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    page('', null, 1, 'daily'),
    page('/plan', null, 0.8),
    page('/compare', COST_DATA_DATE, 0.8),
    ...COMPARE_PAIRS.map(p => page(`/compare/${pairSlug(p)}`, COST_DATA_DATE, 0.7)),
    page('/cost', COST_DATA_DATE, 0.9),
    ...allCostSlugs().map(s => page(`/cost/${s}`, COST_DATA_DATE, 0.7)),
    ...COUNTRIES.map(c => page(`/country/${c.code.toLowerCase()}`, COST_DATA_DATE, 0.8)),
    ...budgetPages().map(path => page(path, COST_DATA_DATE, 0.7)),
    page('/season', FARES_CHECKED_AT, 0.9),
    ...MONTH_GUIDES.map(g => page(`/season/${g.month}`, COST_DATA_DATE, 0.7, 'monthly')),
    page('/holiday', FARES_CHECKED_AT, 0.9),
    ...HOLIDAY_TRIPS.map(h => page(`/holiday/${h.slug}`, FARES_CHECKED_AT, 0.8)),
    page('/course', PLAN_CHECKED_AT, 0.8),
    ...TRIP_PLANS.map(p => page(`/course/${p.slug}`, PLAN_CHECKED_AT, 0.8)),
    page('/guides', GUIDES.map(g => g.updatedAt).sort().at(-1)!, 0.7),
    ...GUIDES.map(g => page(`/guides/${g.slug}`, g.updatedAt, 0.7, 'monthly')),
    page('/trending', CELEB_CHECKED_AT, 0.8),
    ...(['en', 'ja', 'zh'] as KLang[]).flatMap(lang => [
      page(`/${lang}/korea`, KOREA_UPDATED_AT, 0.9),
      ...allKoreaSlugs(lang).map(s => page(`/${lang}/korea-trip-cost/${s}`, KOREA_UPDATED_AT, 0.6)),
    ]),
    page('/en/korea-trip-cost', KOREA_UPDATED_AT, 0.7),
    page('/mcp', null, 0.8, 'monthly'),
    page('/app', null, 0.5, 'monthly'),
    page('/privacy', null, 0.2, 'yearly'),
  ];
}
