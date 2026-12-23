'use client';

import { useEffect, useRef, useState } from 'react';
import { track, trackOnce } from '@/lib/usage/client';
import { inAppBrowser } from '@/lib/usage/values';

interface Props {
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'continue_with';
  width?: number;
  shape?: 'rectangular' | 'pill';
  // On narrow phones (<420px) render Google's square icon button so the
  // header doesn't overflow horizontally (Google's text button is >=200px).
  compactOnMobile?: boolean;
}

// Google Identity Services refuses to sign in inside these in-app webviews
// (KakaoTalk, Instagram, Facebook, Naver, Line, Band, etc.). There is no
// client-side workaround — we can only help the user escape into the real
// system browser.
function isBlockedWebview(ua: string): boolean {
  return /(kakaotalk|kakao|inapp|naver\(inapp|whale\/inapp|instagram|fb_iab|fbav|fban|line\/|band\/|everytime|twitter|daum|zum|;\s*wv\))/i.test(ua);
}
function isKakaoWebview(ua: string): boolean {
  return /kakaotalk|kakao/i.test(ua);
}
function isAndroid(ua: string): boolean {
  return /android/i.test(ua);
}

// Build a deep link that opens the current URL in the device's real browser.
function externalBrowserHref(url: string, ua: string): string | null {
  if (isKakaoWebview(ua)) {
    return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  }
  if (isAndroid(ua)) {
    try {
      const u = new URL(url);
      const tail = `${u.pathname}${u.search}${u.hash}`;
      return `intent://${u.host}${tail}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    } catch {
      return null;
    }
  }
  return null;
}

function GoogleG({ className = '' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" aria-hidden>
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

export default function GoogleSignInButton({
  theme = 'filled_black',
  size = 'medium',
  text = 'signin_with',
  width,
  shape: _shape = 'rectangular',
  compactOnMobile = false,
}: Props) {
  const [ua, setUa] = useState('');
  const [narrow, setNarrow] = useState(false);

  useEffect(() => {
    if (!compactOnMobile || typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(max-width: 419px)');
    const apply = () => setNarrow(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, [compactOnMobile]);
  const iconOnly = compactOnMobile && narrow;
  const [webview, setWebview] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const u = navigator.userAgent || '';
    setUa(u);
    setWebview(isBlockedWebview(u));
    if (isBlockedWebview(u)) trackOnce('login_blocked', inAppBrowser(u) || 'other');
  }, []);

  // Google's renderButton clamps width to [200, 400].
  const targetWidth = iconOnly ? 40 : (width ?? (size === 'large' ? 240 : 200));

  // Render Google's official sign-in button directly — no overlay. The
  // button's own iframe handles the click, which is the only reliable way
  // to cover Safari/ITP, Samsung Internet, and FedCM cooldown cases.
  useEffect(() => {
    if (webview) return;
    let cancelled = false;
    const tryRender = () => {
      if (cancelled) return true;
      if (!googleBtnRef.current || !window.google?.accounts?.id) return false;
      if (!(window as unknown as { __tripbGisReady?: boolean }).__tripbGisReady) return false;
      if (googleBtnRef.current.childElementCount > 0) googleBtnRef.current.innerHTML = '';
      // The button is Google's iframe, so its clicks never reach the page.
      const click_listener = () => track('login_click');
      try {
        window.google.accounts.id.renderButton(googleBtnRef.current, iconOnly ? {
          click_listener,
          type: 'icon',
          theme,
          size: 'large',
          shape: 'square',
        } : {
          click_listener,
          type: 'standard',
          theme,
          size: size === 'small' ? 'medium' : size,
          text,
          shape: 'rectangular',
          width: targetWidth,
          logo_alignment: 'left',
        });
      } catch {}
      return true;
    };
    if (tryRender()) return;
    const i = setInterval(() => {
      if (tryRender()) clearInterval(i);
    }, 150);
    return () => {
      cancelled = true;
      clearInterval(i);
    };
  }, [webview, size, text, theme, targetWidth, iconOnly]);

  if (webview) {
    const href = typeof window !== 'undefined' ? window.location.href : 'https://www.tripbudget.my';
    const deepLink = externalBrowserHref(href, ua);
    const copyUrl = () => {
      try {
        navigator.clipboard?.writeText(href);
      } catch {
        /* ignore */
      }
    };
    return (
      <div className="flex flex-col gap-2 max-w-xs">
        <div className="px-3 py-2 rounded-xl bg-amber-900/30 border border-amber-700/50 text-[11px] text-amber-200 leading-relaxed">
          🚫 카톡·인스타 등 앱 내 브라우저에서는 Google 로그인이 차단돼요.
          <span className="block mt-1 text-amber-100/80">Chrome / Safari 에서 열어주세요.</span>
        </div>
        {deepLink ? (
          <a
            data-u="login_escape" data-v="open"
            href={deepLink}
            rel="noopener"
            className="text-[12px] text-center px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold"
          >
            ↗ {isKakaoWebview(ua) ? '기본 브라우저로 열기' : 'Chrome 으로 열기'}
          </a>
        ) : (
          <p className="text-[10px] text-slate-400 leading-relaxed px-1">
            우측 상단 <b>···</b> → <b>다른 브라우저에서 열기</b> 를 눌러주세요.
          </p>
        )}
        <button
          data-u="login_escape" data-v="copy"
          onClick={copyUrl}
          className="text-[11px] px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100"
        >
          주소 복사하기
        </button>
      </div>
    );
  }

  // Skeleton is layered BEHIND Google's iframe so the button slot looks
  // populated from the very first paint. GIS takes 200–800ms (script
  // download + iframe document load) and toggling the skeleton off at
  // renderButton-time leaves a perceptible blank window — keeping it
  // permanently behind the iframe means the placeholder is visible
  // until Google's button actually paints over it.
  const skeletonHeight = iconOnly ? 40 : size === 'large' ? 44 : 38;
  const skeletonClass =
    theme === 'outline'
      ? 'bg-white text-slate-700 border-slate-300'
      : 'bg-[#131314] text-white border-[#131314]';

  return (
    <div
      className="relative inline-block align-middle"
      style={{ width: targetWidth, height: skeletonHeight }}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 flex items-center justify-center gap-2 rounded border font-semibold shadow-sm text-[13px] pointer-events-none ${skeletonClass}`}
      >
        <span className="inline-flex w-4 h-4 rounded-full bg-white p-[2px] shrink-0">
          <GoogleG className="w-full h-full" />
        </span>
        {!iconOnly && <span>Google 로그인</span>}
      </div>
      <div
        ref={googleBtnRef}
        className="absolute inset-0"
        style={{ colorScheme: 'light' }}
      />
    </div>
  );
}
