'use client';

// The 404 page is one prebuilt Korean page for every wrong address. These
// parts run in the browser, where the address is known.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import KoreaShell from '@/components/KoreaShell';
import type { KLang } from '@/lib/korea';
import { guessPlaces, type Place } from '@/lib/place-search';
import { track } from '@/lib/usage/client';

const FOREIGN: Record<KLang, { title: string; body: string; calculator: string; guides: string }> = {
  en: {
    title: 'Page not found',
    body: 'The address may have changed, or it may contain a typo.',
    calculator: 'Korea trip cost calculator',
    guides: 'Cost guides by country',
  },
  ja: {
    title: 'ページが見つかりません',
    body: 'アドレスが変わったか、入力に間違いがあるかもしれません。',
    calculator: '韓国旅行の費用計算',
    guides: '日数別の旅行費用',
  },
  zh: {
    title: '找不到此頁面',
    body: '網址可能已變更，或輸入有誤。',
    calculator: '韓國旅遊花費計算',
    guides: '各天數旅遊花費',
  },
};

// What to offer when only the first part of the address makes sense.
const SECTIONS: Record<string, { href: string; label: string }> = {
  budget: { href: '/budget/100', label: '100만원으로 갈 수 있는 해외여행' },
  course: { href: '/course', label: '완성 일정 목록' },
  guide: { href: '/guides', label: '여행 경비 가이드 목록' },
  guides: { href: '/guides', label: '여행 경비 가이드 목록' },
};

// First parts that are worth telling apart in the usage records.
const KNOWN_ROOTS = ['budget', 'compare', 'cost', 'country', 'course', 'en', 'guides', 'ja', 'season', 'trip', 'zh'];

const rootOf = (path: string) => path.split('/')[1]?.toLowerCase() ?? '';

/** The address as typed. Null in the server HTML and while hydrating. */
function useAddress(): string | null {
  const pathname = usePathname();
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => { setPath(pathname); }, [pathname]);
  return path;
}

/** Shows the page in English, Japanese or Chinese below /en, /ja and /zh. */
export function NotFoundLanguage({ children }: { children: React.ReactNode }) {
  const path = useAddress();
  const root = path === null ? '' : rootOf(path);
  useEffect(() => {
    if (path !== null) track('missing', KNOWN_ROOTS.includes(root) ? root : 'other');
  }, [path, root]);

  if (root !== 'en' && root !== 'ja' && root !== 'zh') return children;
  const t = FOREIGN[root];
  return (
    <KoreaShell lang={root}>
      <div className="max-w-xl mx-auto text-center py-16">
        <h1 className="text-3xl font-black">{t.title}</h1>
        <p className="text-slate-300 mt-3">{t.body}</p>
        <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3 text-sm font-semibold">
          <Link href={`/${root}/korea`} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-3 text-white">{t.calculator}</Link>
          <Link href={root === 'en' ? '/en/korea-trip-cost' : `/${root}/korea#budgets`} className="rounded-xl border border-slate-600 hover:border-indigo-500 px-5 py-3 text-slate-200">{t.guides}</Link>
        </div>
      </div>
    </KoreaShell>
  );
}

/** "혹시 이 페이지를 찾으셨나요?" when the address looks like one we have. */
export function NotFoundGuess({ places }: { places: Place[] }) {
  const path = useAddress();
  if (path === null) return null;
  const links = guessPlaces(places, path).map(p => ({ href: p.href, label: `${p.flag} ${p.name} 여행 경비` }));
  const section = SECTIONS[rootOf(path)];
  if (links.length === 0 && section) links.push(section);
  if (links.length === 0) return null;
  return (
    <div className="rounded-2xl border border-indigo-600/60 bg-indigo-950/40 p-4">
      <p className="text-sm font-semibold text-indigo-200">혹시 이 페이지를 찾으셨나요?</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {links.map(l => (
          <Link key={l.href} href={l.href} className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2.5 text-sm font-bold text-white">{l.label} →</Link>
        ))}
      </div>
    </div>
  );
}