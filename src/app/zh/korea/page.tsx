import type { Metadata } from 'next';
import { OG_IMAGES } from '@/lib/og';
import KoreaLanding, { KOREA_COPY } from '@/components/KoreaLanding';

const SITE = 'https://www.tripbudget.my';
const c = KOREA_COPY['zh'];

export const metadata: Metadata = {
  title: c.title,
  description: c.desc,
  alternates: {
    canonical: `${SITE}/zh/korea`,
    languages: { en: `${SITE}/en/korea`, ja: `${SITE}/ja/korea`, 'zh-Hant': `${SITE}/zh/korea`, ko: SITE, 'x-default': `${SITE}/en/korea` },
  },
  openGraph: { images: OG_IMAGES, title: c.title, description: c.desc, url: `${SITE}/zh/korea`, siteName: 'TRIP-B', type: 'website', locale: 'zh_TW' },
};

export default function Page() {
  return <KoreaLanding lang="zh" />;
}
