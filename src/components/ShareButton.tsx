'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useBackToClose, useDialog } from '@/lib/home/layers';
import { track } from '@/lib/usage/client';

interface Props {
  title: string;
  text: string;
  /** Address to share, "/…" for this site. Without it: the page being looked at. */
  url?: string;
  label?: string;
  className?: string;
  /** Outlined instead of filled, for a row of controls. */
  quiet?: boolean;
}

export default function ShareButton({ title, text, url, label = '친구에게 공유', className = '', quiet = false }: Props) {
  // The address is worked out on the press: it may have changed since rendering.
  const [link, setLink] = useState<string | null>(null);
  const close = () => setLink(null);
  useBackToClose(link !== null, close);

  const share = async () => {
    const address = new URL(url ?? window.location.href, window.location.origin).href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: address });
        track('share', 'sent');
        return;
      } catch (e) {
        // Closed without sharing, or pressed twice while the sheet was opening.
        if (e instanceof DOMException && (e.name === 'AbortError' || e.name === 'InvalidStateError')) return;
      }
    }
    setLink(address);
  };

  return (
    <>
      <button
        type="button"
        data-u="share" data-v="open"
        onClick={() => { void share(); }}
        className={`inline-flex items-center justify-center rounded-xl font-medium transition-colors ${
          quiet
            ? 'gap-1.5 h-9 px-3 text-xs border border-slate-600 bg-slate-800/60 text-slate-200 hover:border-slate-500 hover:text-white'
            : 'gap-2 px-4 py-2 text-sm bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-900/30'
        } ${className}`}
      >
        <svg className={quiet ? 'w-3.5 h-3.5' : 'w-4 h-4'} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
        </svg>
        {label}
      </button>
      {link !== null && createPortal(<ShareDialog text={text} link={link} onClose={close} />, document.body)}
    </>
  );
}

type Note = 'link' | 'talk' | 'blocked';
const NOTES: Record<Note, string> = {
  link: '글과 링크를 복사했어요.',
  talk: '복사했어요. 카카오톡 대화방에 붙여넣으세요.',
  blocked: '이 브라우저에서는 자동 복사가 막혀 있어요. 위의 주소를 길게 눌러 복사해 주세요.',
};

/** For browsers without a share sheet of their own. */
function ShareDialog({ text, link, onClose }: { text: string; link: string; onClose: () => void }) {
  const box = useDialog(onClose);
  const field = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState<Note | null>(null);

  const copy = async (done: Note) => {
    try {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      setNote(done);
    } catch {
      // Blocked, or not a secure page. The older way still works in many apps.
      field.current?.select();
      let copied = false;
      try { copied = document.execCommand('copy'); } catch { /* not available either */ }
      setNote(copied ? done : 'blocked');
    }
  };

  const openWindow = (address: string) => {
    window.open(address, '_blank', 'noopener,noreferrer,width=600,height=600');
  };

  const OTHER = 'flex flex-col items-center gap-1.5 p-3 rounded-xl transition-colors';
  return (
    <div className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        ref={box}
        role="dialog" aria-modal="true" aria-label="공유하기" tabIndex={-1}
        className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-sm w-full focus:outline-none"
        onClick={e => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold text-slate-100 mb-4">공유하기</h2>
        <div className="grid grid-cols-3 gap-3 mb-4">
          <button type="button" data-u="share" data-v="kakao" onClick={() => { void copy('talk'); }} className={`${OTHER} bg-yellow-400 hover:bg-yellow-300 text-[#3c1e1e]`}>
            <span className="text-xl" aria-hidden>💬</span>
            <span className="text-xs font-semibold">카카오톡</span>
          </button>
          <button type="button" data-u="share" data-v="x" onClick={() => openWindow(`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link)}`)} className={`${OTHER} bg-slate-900 hover:bg-slate-700 text-white border border-slate-600`}>
            <span className="text-xl" aria-hidden>𝕏</span>
            <span className="text-xs font-semibold">X(트위터)</span>
          </button>
          <button type="button" data-u="share" data-v="facebook" onClick={() => openWindow(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`)} className={`${OTHER} bg-blue-700 hover:bg-blue-600 text-white`}>
            <span className="text-xl" aria-hidden>f</span>
            <span className="text-xs font-semibold">페이스북</span>
          </button>
        </div>
        <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900 border border-slate-700">
          <input ref={field} readOnly aria-label="공유할 주소" value={link} onFocus={e => e.currentTarget.select()} className="flex-1 min-w-0 bg-transparent px-2 text-xs text-slate-300 focus:outline-none" />
          <button type="button" data-u="share" data-v="copy" onClick={() => { void copy('link'); }} className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors">
            {note === 'link' ? '복사됨 ✓' : '복사'}
          </button>
        </div>
        <p role="status" className={`mt-2 min-h-5 text-xs ${note === 'blocked' ? 'text-amber-300' : 'text-emerald-300'}`}>{note && NOTES[note]}</p>
        <button type="button" onClick={onClose} className="w-full mt-2 py-2.5 rounded-xl text-sm text-slate-300 hover:text-white transition-colors">닫기</button>
      </div>
    </div>
  );
}