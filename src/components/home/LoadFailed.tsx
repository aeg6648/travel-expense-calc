'use client';

import type { ComponentType } from 'react';

/**
 * Shown where a part of the page could not be downloaded: the connection broke,
 * or the site was updated while this tab was open and the old file is gone.
 * Without it a failed download takes down the whole page.
 */
function LoadFailed() {
  return (
    <div role="alert" className="rounded-2xl border border-slate-700/60 bg-slate-800 p-5 text-center space-y-3">
      <p className="text-sm text-slate-200">이 부분을 불러오지 못했어요. 연결을 확인하고 새로고침해 주세요.</p>
      <button type="button" onClick={() => window.location.reload()} className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-sm font-semibold text-white">새로고침</button>
    </div>
  );
}

/** The same for something that opens over the page. */
function LayerFailed({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[9998] bg-slate-950/90 flex items-center justify-center p-4">
      <div className="max-w-sm space-y-2">
        <LoadFailed />
        <button type="button" onClick={onClose} className="w-full h-10 text-sm text-slate-300 hover:text-white">닫기</button>
      </div>
    </div>
  );
}

type Part<P> = Promise<{ default: ComponentType<P> }>;

/** Around import() in every next/dynamic of the home page. */
export function orReload<P>(part: Part<P>): Part<P> {
  return part.catch(() => ({ default: LoadFailed as ComponentType<P> }));
}

export function orReloadLayer<P extends { onClose: () => void }>(part: Part<P>): Part<P> {
  return part.catch(() => ({ default: LayerFailed as ComponentType<P> }));
}