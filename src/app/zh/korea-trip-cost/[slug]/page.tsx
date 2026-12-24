import type { Metadata } from 'next';
import KoreaCostPage, { costMetadata } from '@/components/KoreaCostPage';
import { allKoreaSlugs } from '@/lib/korea';

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return allKoreaSlugs('zh').map(slug => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return costMetadata('zh', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <KoreaCostPage lang="zh" slug={(await params).slug} />;
}
