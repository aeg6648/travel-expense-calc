// Browsers inside other apps, such as KakaoTalk and Instagram. They keep their
// own storage, Google refuses to sign in there, and saving a file or printing
// often does nothing. All a page can do is offer the way out.

import { useSyncExternalStore } from 'react';
import { inAppBrowser } from '@/lib/usage/values';

export function isInApp(ua: string): boolean {
  return /(kakaotalk|kakao|inapp|naver\(inapp|whale\/inapp|instagram|fb_iab|fbav|fban|line\/|band\/|everytime|twitter|daum|zum|;\s*wv\))/i.test(ua);
}

export const isKakao = (ua: string) => /kakaotalk|kakao/i.test(ua);

/** A link that opens `url` in the phone's own browser, where there is one. */
export function outsideHref(url: string, ua: string): string | null {
  if (isKakao(ua)) return `kakaotalk://web/openExternal?url=${encodeURIComponent(url)}`;
  if (!/android/i.test(ua)) return null;
  try {
    const u = new URL(url);
    return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
  } catch {
    return null;
  }
}

const NAMES: Record<string, string> = { kakao: '카카오톡', naver: '네이버 앱', instagram: '인스타그램', facebook: '페이스북', line: '라인', band: '밴드', daum: '다음 앱' };

const never = () => () => {};

/** "카카오톡" when the page is open inside KakaoTalk; '' in a normal browser. */
export const useInAppName = () => useSyncExternalStore(
  never,
  () => (isInApp(navigator.userAgent) ? NAMES[inAppBrowser(navigator.userAgent)] ?? '다른 앱' : ''),
  () => '',
);
