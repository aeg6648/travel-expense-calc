'use client';

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore } from 'react';
import { track } from '@/lib/usage/client';

// Signing in with Google happens in the browser only. There is no account on
// our server: the name and picture are kept in this browser, and the account
// number decides which list of trips is shown (lib/trips/store.ts).

export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
  picture: string;
}

interface AuthContextValue {
  user: GoogleUser | null;
  loading: boolean;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signOut: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: object) => void;
          renderButton: (element: HTMLElement, config: object) => void;
          disableAutoSelect: () => void;
          revoke: (hint: string, callback: () => void) => void;
          prompt: (listener?: (notification: unknown) => void) => void;
          cancel: () => void;
        };
      };
    };
    // Called by the GIS script's onload callback below
    __tripb_gsi_ready?: () => void;
  }
}

const STORAGE_KEY = 'trip-b-user';
export const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '';

// ── The person signed in on this browser ──

/**
 * An early version read the UTF-8 name as Latin-1, so Korean names were stored
 * as "ê¹€…". Those bytes are read again here. A name that is not made of UTF-8
 * bytes, such as José or Müller, is left as it is.
 */
export function repairName(name: string): string {
  if (!/[\u0080-\u00ff]/.test(name) || /[^\u0000-\u00ff]/.test(name)) return name;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(name, c => c.charCodeAt(0)));
  } catch {
    return name;
  }
}

function parseUser(text: string | null): GoogleUser | null {
  if (!text) return null;
  try {
    const u = JSON.parse(text) as Partial<GoogleUser> | null;
    if (!u || typeof u.sub !== 'string' || u.sub === '') return null;
    const say = (x: unknown) => (typeof x === 'string' ? x : '');
    return { sub: u.sub, email: say(u.email), name: repairName(say(u.name)) || say(u.email).split('@')[0] || '여행자', picture: say(u.picture) };
  } catch {
    return null;
  }
}

let text: string | null = null;
let current: GoogleUser | null = null;
let storable = true;
const listeners = new Set<() => void>();

function readUser(): GoogleUser | null {
  // When the browser refuses to store anything, signing in lasts for this page.
  if (!storable) return current;
  let stored: string | null;
  try { stored = localStorage.getItem(STORAGE_KEY); } catch { return current; }
  if (stored !== text) {
    text = stored;
    current = parseUser(stored);
  }
  return current;
}

function writeUser(user: GoogleUser | null): void {
  try {
    if (user) localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    else localStorage.removeItem(STORAGE_KEY);
    storable = true;
  } catch {
    storable = false;
    current = user;
  }
  listeners.forEach(tell => tell());
}

function subscribe(tell: () => void): () => void {
  // Signing in or out in one tab counts for all of them.
  const onStorage = (e: StorageEvent) => { if (e.key === null || e.key === STORAGE_KEY) tell(); };
  listeners.add(tell);
  window.addEventListener('storage', onStorage);
  return () => { listeners.delete(tell); window.removeEventListener('storage', onStorage); };
}

const never = () => () => {};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const user = useSyncExternalStore(subscribe, readUser, () => null);
  const loading = useSyncExternalStore(never, () => false, () => true);

  const handleCredential = useCallback((response: { credential: string }) => {
    try {
      // The token's middle part is base64url-encoded UTF-8 JSON. atob() gives
      // one character per byte, so names need decoding as UTF-8 on top.
      const base64 = response.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
      const signedIn = parseUser(new TextDecoder('utf-8').decode(bytes));
      if (!signedIn) throw new Error('no account number');
      writeUser(signedIn);
      track('login_ok');
    } catch (e) {
      console.error('[AuthContext] credential parse failed', e);
    }
  }, []);

  // Initialize GIS once the script is ready
  useEffect(() => {
    if (!CLIENT_ID) return;

    const init = () => {
      window.google?.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: handleCredential,
        auto_select: false,
        cancel_on_tap_outside: false,
        // iOS Safari / mobile Chrome fixes:
        //   itp_support lets GIS work under Intelligent Tracking Prevention
        //   use_fedcm_for_prompt/button enables the native FedCM sign-in dialog
        //   which bypasses a bunch of third-party-cookie issues on mobile.
        itp_support: true,
        use_fedcm_for_prompt: true,
      });
      // Buttons must not render before initialize() (child effects run before
      // this parent effect), so signal readiness explicitly.
      (window as unknown as { __tripbGisReady?: boolean }).__tripbGisReady = true;
      window.dispatchEvent(new Event('tripb-gis-ready'));
    };

    if (window.google?.accounts?.id) {
      init();
    } else {
      // Poll until GIS script loads
      const t = setInterval(() => {
        if (window.google?.accounts?.id) {
          clearInterval(t);
          init();
        }
      }, 150);
      return () => clearInterval(t);
    }
  }, [handleCredential]);

  const signOut = useCallback(() => {
    window.google?.accounts.id.disableAutoSelect();
    const { email } = readUser() ?? { email: '' };
    if (email) window.google?.accounts.id.revoke(email, () => {});
    writeUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
