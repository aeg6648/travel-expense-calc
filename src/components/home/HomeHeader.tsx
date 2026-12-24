'use client';

import Link from 'next/link';
import type { MouseEvent } from 'react';
import GoogleSignInButton from '@/components/GoogleSignInButton';
import TripBLogo from '@/components/TripBLogo';
import NoticeBell from '@/components/home/NoticeBell';
import ProfileMenu from '@/components/home/ProfileMenu';
import { useAuth } from '@/context/AuthContext';

interface Props {
  /** The logo: the page as it opens for this visitor. */
  onHome: () => void;
  onTrips: () => void;
}

export default function HomeHeader({ onHome, onTrips }: Props) {
  const { user, signOut } = useAuth();

  const goHome = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a new tab or window
    e.preventDefault();
    onHome();
    window.scrollTo({ top: 0 });
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-700/50">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
        <Link href="/" onClick={goHome} className="flex items-center group">
          <TripBLogo size={34} className="transition-transform group-hover:scale-[1.03]" />
        </Link>
        <div className="flex items-center gap-2">
          <NoticeBell />
          {user
            ? <ProfileMenu user={user} onTrips={onTrips} onSignOut={signOut} />
            : <GoogleSignInButton size="medium" text="signin_with" theme="filled_black" compactOnMobile />}
        </div>
      </div>
    </header>
  );
}