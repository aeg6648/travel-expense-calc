import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import UsageDashboard from '@/components/usage/UsageDashboard';
import UsageLogin from '@/components/usage/UsageLogin';
import { isOwnerToken, OWNER_COOKIE } from '@/lib/usage/owner';

// The site owner's page: what visitors use and how. Not linked from anywhere
// and kept out of search results.
export const metadata: Metadata = {
  title: '이용 기록 · TRIP-B',
  robots: { index: false, follow: false },
  alternates: { canonical: '/usage' },
};

export default async function UsagePage() {
  const isOwner = isOwnerToken((await cookies()).get(OWNER_COOKIE)?.value);
  return (
    <main className="min-h-screen bg-[#0f1117] text-slate-100">
      <div className="max-w-5xl mx-auto px-4 py-8">
        {isOwner ? <UsageDashboard /> : <UsageLogin />}
      </div>
    </main>
  );
}
