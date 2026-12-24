import KoreaLanding, { landingMetadata } from '@/components/KoreaLanding';

export const revalidate = 86400;
export const metadata = landingMetadata('en');

export default function Page() {
  return <KoreaLanding lang="en" />;
}
