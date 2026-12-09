'use client';

import { useEffect } from 'react';

// Windows has no flag emoji: "🇯🇵" renders as the letters "JP". This marks the
// page so globals.css puts the flag-only web font first (html.win-flags body).
// The inline "win-flags" script in layout.tsx sets the same class before first
// paint, but React can reset <html>'s class while hydrating, so it is set again
// here once hydration is done.
export default function WinFlags() {
  useEffect(() => {
    if (/Windows/.test(navigator.userAgent)) document.documentElement.classList.add('win-flags');
  }, []);
  return null;
}
