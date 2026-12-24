'use client';

import { useState, useSyncExternalStore } from 'react';
import { keep, readKept } from '@/lib/home/kept';
import { useBackToClose, usePopover } from '@/lib/home/layers';
import { NOTICES } from '@/lib/notices';

const SEEN_KEY = 'tripb_announcements_seen_v2';

// Without storage the answer lasts for this visit.
let seenNow = false;
const watchers = new Set<() => void>();
const isSeen = () => seenNow || readKept(SEEN_KEY) === NOTICES[0].date;
function watch(changed: () => void) {
  watchers.add(changed);
  return () => { watchers.delete(changed); };
}
function markSeen() {
  seenNow = true;
  keep(SEEN_KEY, NOTICES[0].date);
  watchers.forEach(changed => changed());
}

/** Notices. On phones the list spans the header; from sm up it hangs from the bell. */
export default function NoticeBell() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const box = usePopover(open, close);
  useBackToClose(open, close);
  const seen = useSyncExternalStore(watch, isSeen, () => true);

  return (
    <div className="sm:relative" ref={box}>
      <button
        type="button"
        data-u={open ? undefined : 'notice'}
        aria-label={seen ? '공지사항' : '공지사항, 새 글 있음'}
        aria-expanded={open}
        title="공지사항"
        onClick={() => { setOpen(v => !v); markSeen(); }}
        className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-indigo-500/50 text-slate-300 hover:text-slate-100 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
        </svg>
        {!seen && <span aria-hidden className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-pink-500 animate-pulse shadow-md shadow-pink-500/50" />}
      </button>

      {open && (
        <section aria-label="공지사항" className="absolute inset-x-3 sm:left-auto sm:right-0 sm:w-80 top-full mt-2 bg-slate-800 border border-slate-700 rounded-2xl shadow-2xl z-50 overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-700 flex items-center justify-between">
            <h2 className="text-xs font-semibold text-slate-200">📢 공지사항</h2>
            <span className="text-xs text-slate-400">{NOTICES.length}건</span>
          </div>
          <div tabIndex={0} role="group" aria-label="공지 목록" className="max-h-[70vh] overflow-y-auto overscroll-contain divide-y divide-slate-700">
            {NOTICES.map((notice, i) => (
              <article key={notice.date} className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  {i === 0 && <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-[10px] text-amber-200 font-bold">새 글</span>}
                  <span>{notice.date}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-100 leading-snug">{notice.title}</h3>
                <ul className="text-xs text-slate-300 leading-relaxed list-disc pl-4 space-y-1">
                  {notice.lines.map((line, k) => <li key={k}>{line}</li>)}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}