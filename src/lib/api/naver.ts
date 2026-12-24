import { clean, fetchJson, record } from './http';
import { citiesOfCountry } from '@/lib/destinations';
import { COUNTRIES } from '@/lib/travel-data';
import type { Country } from '@/types/travel';

/** The country a page asks about, by its Korean name. The blog search is only for the site's own countries and cities. */
export function countryNamed(v: unknown): Country | undefined {
  const name = clean(v, 30);
  return name ? COUNTRIES.find(c => c.nameKR === name) : undefined;
}

export function cityNamed(country: Country, v: unknown): string {
  const name = clean(v, 20);
  return name && (country.cities?.includes(name) || citiesOfCountry(country.code).some(c => c.nameKR === name)) ? name : '';
}

export function naverReady(): boolean {
  return Boolean(process.env.NAVER_CLIENT_ID && process.env.NAVER_CLIENT_SECRET);
}

const ENTITIES: Record<string, string> = { quot: '"', '#39': "'", apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&' };

/** Titles come with <b> tags and HTML entities. */
function plainText(v: unknown, max: number): string {
  return clean(typeof v === 'string' ? v.replace(/<[^>]{0,200}>/g, '').replace(/&(quot|#39|apos|lt|gt|nbsp|amp);/g, (_, e: string) => ENTITIES[e]) : '', max);
}

const listIn = (key: string) => (answer: unknown): unknown[] | null => {
  const list = record(answer)?.[key];
  return Array.isArray(list) ? list : null;
};

export interface BlogPost { title: string; link: string; description: string; bloggerName: string; postDate: string }

/** Naver blog search. Throws an UpstreamError when there is no usable answer. */
export async function searchBlogs(query: string, count: number): Promise<BlogPost[]> {
  const items = await fetchJson('naver', `https://openapi.naver.com/v1/search/blog?query=${encodeURIComponent(query)}&display=${count}&sort=sim`, listIn('items'), {
    timeoutMs: 5000,
    headers: { 'X-Naver-Client-Id': process.env.NAVER_CLIENT_ID ?? '', 'X-Naver-Client-Secret': process.env.NAVER_CLIENT_SECRET ?? '' },
  });
  return items.map(record).filter(x => x !== null).map(x => ({
    title: plainText(x.title, 200),
    link: typeof x.link === 'string' && /^https?:\/\//.test(x.link) ? x.link.slice(0, 500) : '',
    description: plainText(x.description, 300),
    bloggerName: plainText(x.bloggername, 60),
    postDate: /^\d{8}$/.test(String(x.postdate)) ? String(x.postdate) : '',
  })).filter(p => p.title && p.link);
}