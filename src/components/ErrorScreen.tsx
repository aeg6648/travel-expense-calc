'use client';

import { useEffect, useState } from 'react';
import { track } from '@/lib/usage/client';

type Lang = 'ko' | 'en' | 'ja' | 'zh';

const TEXT: Record<Lang, { title: string; body: string; retry: string; back: string; home: string; code: string }> = {
  ko: { title: '화면을 불러오지 못했어요', body: '잠깐 생긴 문제일 수 있어요. 다시 시도해 주세요. 저장해 둔 여행 일정은 이 기기에 그대로 있어요.', retry: '다시 시도', back: '홈으로', home: '/', code: '오류 번호' },
  en: { title: 'This page did not load', body: 'It may be a short problem. Please try again.', retry: 'Try again', back: 'Korea trip cost calculator', home: '/en/korea', code: 'Error code' },
  ja: { title: 'ページを表示できませんでした', body: '一時的な問題かもしれません。もう一度お試しください。', retry: 'もう一度試す', back: '韓国旅行の費用計算へ', home: '/ja/korea', code: 'エラー番号' },
  zh: { title: '無法顯示此頁面', body: '可能是暫時的問題，請再試一次。', retry: '再試一次', back: '回到韓國旅遊花費計算', home: '/zh/korea', code: '錯誤代碼' },
};

/** Used by app/error.tsx and app/global-error.tsx. */
export default function ErrorScreen({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const [lang, setLang] = useState<Lang>('ko');

  useEffect(() => {
    const root = window.location.pathname.split('/')[1];
    if (root === 'en' || root === 'ja' || root === 'zh') setLang(root);
  }, []);
  useEffect(() => {
    // React hands these errors to us instead of window.onerror, so the usage
    // tracker would not see them.
    track('js_error', (error.name || 'Error').replace(/[^A-Za-z]/g, '').slice(0, 30));
  }, [error]);

  const t = TEXT[lang];
  const tryAgain = () => {
    // After a new version went live, an open tab may ask for files that are gone.
    if (/chunk|dynamically imported module|importing a module/i.test(`${error.name} ${error.message}`)) window.location.reload();
    else retry();
  };

  return (
    <main className="min-h-screen bg-[#0f1117] text-slate-100 flex items-center justify-center px-4">
      <div className="max-w-md text-center py-16">
        <h1 className="text-2xl font-black">{t.title}</h1>
        <p className="mt-3 text-slate-300 leading-relaxed break-keep">{t.body}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-3 text-sm font-semibold">
          <button type="button" onClick={tryAgain} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-6 py-3 text-white">{t.retry}</button>
          {/* A plain link: the page is loaded from scratch, without the state that failed. */}
          <a href={t.home} className="rounded-xl border border-slate-600 hover:border-indigo-500 px-6 py-3 text-slate-200">{t.back}</a>
        </div>
        {error.digest && <p className="mt-8 text-xs text-slate-400">{t.code} {error.digest}</p>}
      </div>
    </main>
  );
}