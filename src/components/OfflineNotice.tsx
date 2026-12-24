'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';

// The page's side of public/sw.js: asks the worker to keep a copy of the home
// page, and says so when there is no connection or a copy is being shown.

const TRIPS_PREFIX = 'trip-b-itineraries-';
const AFTER_LOAD_MS = 4000;

type Lang = 'ko' | 'en' | 'ja' | 'zh';

const TEXT: Record<Lang, { offline: string; back: string; reload: string }> = {
  ko: { offline: '인터넷 연결이 없어요. 가격과 검색은 다시 연결되면 쓸 수 있어요.', back: '다시 연결됐어요.', reload: '새로 불러오기' },
  en: { offline: 'You are offline. Prices and search come back with the connection.', back: 'You are back online.', reload: 'Reload' },
  ja: { offline: 'オフラインです。料金と検索は、つながるとまた使えます。', back: 'オンラインに戻りました。', reload: '再読み込み' },
  zh: { offline: '目前沒有網路連線。恢復連線後即可查看價格與搜尋。', back: '已恢復連線。', reload: '重新載入' },
};
// Only the Korean home page works without a connection.
const HOME_OFFLINE = '인터넷 연결이 없어요. 저장한 여행 일정은 볼 수 있고, 가격·지도·AI 추천은 다시 연결되면 쓸 수 있어요.';

function langOf(pathname: string): Lang {
  const root = pathname.split('/')[1];
  return root === 'en' || root === 'ja' || root === 'zh' ? root : 'ko';
}

function hasTrips(): boolean {
  try {
    return Object.keys(localStorage).some(key => key.startsWith(TRIPS_PREFIX) && (localStorage.getItem(key)?.length ?? 0) > 2);
  } catch {
    return false; // storage is blocked
  }
}

/** When the worker showed its copy of this page: the time the copy was made. */
function copiedAt(): Date | null {
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  const made = new Date(entry?.serverTiming?.find(t => t.name === 'copy')?.description ?? '');
  return Number.isNaN(made.getTime()) ? null : made;
}

const when = (d: Date) => d.toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Mounted once in the root layout, above the page. */
export default function OfflineNotice() {
  const pathname = usePathname() || '/';
  const [online, setOnline] = useState(true);
  const [copy, setCopy] = useState<Date | null>(null);
  const [startedOffline, setStartedOffline] = useState(false);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    setStartedOffline(!navigator.onLine);
    setCopy(copiedAt());
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  useEffect(() => {
    if (pathname !== '/' || !('serviceWorker' in navigator)) return;
    const timer = window.setTimeout(async () => {
      const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
      const { active } = await navigator.serviceWorker.ready;
      // The planner is only worth the extra download to people who have trips.
      active?.postMessage({ type: 'keep-home', all: hasTrips() && !saving });
    }, AFTER_LOAD_MS);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  const text = TEXT[langOf(pathname)];
  let message = '';
  if (!online) message = pathname === '/' ? HOME_OFFLINE : text.offline;
  else if (startedOffline) message = text.back;
  else if (copy) message = `연결이 고르지 않아서 저장해 둔 화면(${when(copy)})을 보여 드려요.`;

  return (
    <div role="status">
      {message && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-b border-slate-700 bg-slate-800 px-4 py-2 text-center text-sm text-slate-100 break-keep">
          <span>{message}</span>
          {online && (
            <button type="button" onClick={() => window.location.reload()} className="font-semibold text-indigo-300 underline underline-offset-2 hover:text-white">
              {text.reload}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
