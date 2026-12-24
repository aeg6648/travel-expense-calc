'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { track, trackOnce } from '@/lib/usage/client';
import { inAppBrowser } from '@/lib/usage/values';

// Install-as-app (PWA) support.
//
// Chrome, Edge and Samsung Internet fire `beforeinstallprompt` when the site
// can be installed. The event can fire before React hydrates, so a tiny inline
// script in the root layout stores it on `window.__tripbInstall` and announces
// it with a `tripb-install-ready` event. iOS Safari has no such event: there
// the only way to install is Share → "Add to Home Screen", so we show the steps.

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
  interface Window {
    __tripbInstall?: InstallPromptEvent | null;
  }
}

const DISMISSED_AT_KEY = 'tripb_install_dismissed_at';
const DISMISS_FOR_MS = 14 * 24 * 60 * 60 * 1000;
const CHIP_DELAY_MS = 4000;

function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

function isIosSafari(): boolean {
  const ua = navigator.userAgent;
  const isIosDevice = /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
  // Browsers inside other apps have no "Add to Home Screen". Most of them leave
  // out "Version/… Safari/…"; the rest are known by name.
  const isSafari = /Version\/[\d.]+.*Safari\//.test(ua);
  const isOther = /CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA\/|DuckDuckGo|Whale|Snapchat|Twitter|Barcelona|Pinterest|TikTok|trill/i.test(ua);
  return isIosDevice && isSafari && !isOther && inAppBrowser(ua) === '';
}

function rememberDismissal() {
  try {
    localStorage.setItem(DISMISSED_AT_KEY, String(Date.now()));
  } catch {
    // Private mode: the chip comes back on the next visit.
  }
}

function trackInstall(action: string) {
  track('install', action);
  const gtag = (window as Window & { gtag?: (...args: unknown[]) => void }).gtag;
  gtag?.('event', 'pwa_install', { action });
}

export function useInstall() {
  const [canPrompt, setCanPrompt] = useState(false);
  const [ios, setIos] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(isIosSafari());
    setCanPrompt(Boolean(window.__tripbInstall));
    setReady(true);

    const onReady = () => setCanPrompt(Boolean(window.__tripbInstall));
    const onInstalled = () => {
      window.__tripbInstall = null;
      setCanPrompt(false);
      setInstalled(true);
      trackInstall('installed');
    };
    window.addEventListener('tripb-install-ready', onReady);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('tripb-install-ready', onReady);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const install = useCallback(async () => {
    const promptEvent = window.__tripbInstall;
    if (!promptEvent) return;
    trackInstall('prompt_shown');
    await promptEvent.prompt();
    const { outcome } = await promptEvent.userChoice;
    trackInstall(outcome);
    // Said no in the browser's own window: do not ask again on the next page.
    if (outcome === 'dismissed') rememberDismissal();
    // The browser allows each prompt event to be used once.
    window.__tripbInstall = null;
    setCanPrompt(false);
  }, []);

  return { canPrompt, ios, installed, ready, install };
}

type ChipLang = 'ko' | 'en' | 'ja' | 'zh';

const CHIP_TEXT: Record<ChipLang, { title: string; sub: string; iosSub: string; install: string; how: string; close: string }> = {
  ko: { title: 'TRIP-B 앱으로 설치', sub: '홈 화면에서 바로 열어요. 무료예요.', iosSub: "공유 버튼 → '홈 화면에 추가'", install: '설치', how: '방법 보기', close: '닫기' },
  en: { title: 'Install TRIP-B', sub: 'Open it from your home screen. Free.', iosSub: 'Share → "Add to Home Screen"', install: 'Install', how: 'How', close: 'Close' },
  ja: { title: 'TRIP-Bをアプリで使う', sub: 'ホーム画面からすぐ開けます。無料です。', iosSub: '共有 →「ホーム画面に追加」', install: 'インストール', how: '方法', close: '閉じる' },
  zh: { title: '安装 TRIP-B 应用', sub: '从主屏幕直接打开，免费。', iosSub: '分享 →“添加到主屏幕”', install: '安装', how: '方法', close: '关闭' },
};

function chipLang(pathname: string): ChipLang {
  if (pathname.startsWith('/en')) return 'en';
  if (pathname.startsWith('/ja')) return 'ja';
  if (pathname.startsWith('/zh')) return 'zh';
  return 'ko';
}

/**
 * Mounted once in the root layout. Registers the service worker and shows a
 * small, dismissible install prompt at the bottom of the screen.
 */
export default function InstallApp() {
  const pathname = usePathname() || '/';
  const { canPrompt, ios, installed, ready, install } = useInstall();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (location.hostname === 'localhost') return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Installing still works without the offline page.
    });
  }, []);

  // Not on the page that already explains installing, nor on the owner's own page.
  const offer = ready && !installed && (canPrompt || ios) && pathname !== '/app' && pathname !== '/usage';

  useEffect(() => {
    if (!offer) {
      setVisible(false);
      return;
    }
    let dismissedAt = 0;
    try {
      dismissedAt = Number(localStorage.getItem(DISMISSED_AT_KEY)) || 0;
    } catch {
      // Private mode: treat as never dismissed.
    }
    if (Date.now() - dismissedAt < DISMISS_FOR_MS) return;
    const timer = window.setTimeout(() => { setVisible(true); trackOnce('install_shown'); }, CHIP_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [offer]);

  if (!visible) return null;

  const text = CHIP_TEXT[chipLang(pathname)];
  const dismiss = () => {
    setVisible(false);
    rememberDismissal();
  };

  return (
    <div
      role="region"
      data-install-offer
      aria-label={text.title}
      className="fixed z-40 inset-x-3 sm:left-auto sm:right-4 sm:w-[340px] flex items-center gap-3 rounded-2xl border border-slate-700 bg-slate-900/95 backdrop-blur px-3 py-2.5 shadow-2xl shadow-black/50"
      style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/icon-192.png" alt="" width={40} height={40} className="w-10 h-10 rounded-xl shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-white truncate">{text.title}</p>
        <p className="text-xs text-slate-400 truncate">{canPrompt ? text.sub : text.iosSub}</p>
      </div>
      {canPrompt ? (
        <button
          type="button"
          onClick={() => { void install().then(() => setVisible(false)); }}
          className="shrink-0 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold"
        >
          {text.install}
        </button>
      ) : (
        <Link href="/app" data-u="install" data-v="how" onClick={dismiss} className="shrink-0 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold">
          {text.how}
        </Link>
      )}
      <button
        type="button"
        data-u="install_close"
        onClick={dismiss}
        aria-label={text.close}
        className="shrink-0 w-8 h-8 -mr-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 text-lg leading-none"
      >
        ×
      </button>
    </div>
  );
}

/** Large install button for the /app page. */
export function InstallButton() {
  const { canPrompt, ios, installed, ready, install } = useInstall();

  if (!ready) {
    return <div className="h-[52px] rounded-2xl bg-slate-800/60 animate-pulse" aria-hidden />;
  }
  if (installed) {
    return <p className="rounded-2xl border border-emerald-700/60 bg-emerald-900/20 px-4 py-3.5 text-sm text-emerald-200">지금 앱으로 열려 있어요. 설치가 끝났어요.</p>;
  }
  if (canPrompt) {
    return (
      <button
        type="button"
        onClick={() => { void install(); }}
        className="w-full rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold px-4 py-3.5"
      >
        지금 설치하기
      </button>
    );
  }
  return (
    <p className="rounded-2xl border border-slate-700 bg-slate-800/40 px-4 py-3.5 text-sm text-slate-300">
      {ios
        ? "아이폰은 버튼으로 설치할 수 없어요. 아래 '아이폰·아이패드' 순서대로 홈 화면에 추가해 주세요."
        : '이 브라우저에서는 설치 버튼이 나오지 않아요. 이미 설치했거나, 아래 순서대로 브라우저 메뉴에서 설치할 수 있어요.'}
    </p>
  );
}
