'use client';

import { outsideHref } from '@/lib/in-app';

/** The way out of an app's own browser. Only shown when the page is in one. */
export default function OutsideLink({ className = '' }: { className?: string }) {
  const href = outsideHref(window.location.href, navigator.userAgent);
  return href
    ? <a data-u="login_escape" data-v="open" href={href} rel="noopener" className={className}>기본 브라우저로 열기 ↗</a>
    : <span>화면 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요.</span>;
}
