import KoreaLanding, { landingMetadata } from '@/components/KoreaLanding';

export const revalidate = 86400;
export const metadata = landingMetadata('zh');

export default function Page() {
  return <KoreaLanding lang="zh" />;
}
