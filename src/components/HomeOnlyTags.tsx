'use client';

import Script from 'next/script';
import { usePathname } from 'next/navigation';

/**
 * Head tags that only the home page needs. They used to be on every page, so
 * the information pages people open from a search downloaded Google's sign-in
 * script and opened two connections without using them.
 */
export default function HomeOnlyTags() {
  if (usePathname() !== '/') return null;
  return (
    <>
      {/* Google Identity Services for the login button. "afterInteractive" also
          loads it when the visitor comes here from another page of the site. */}
      <link rel="preconnect" href="https://accounts.google.com" />
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive" />
      {/* The hero photo is picked in the browser from this host, so its address
          is not known yet, but the connection can be opened early. */}
      <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
    </>
  );
}
