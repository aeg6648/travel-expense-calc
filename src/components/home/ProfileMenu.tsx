'use client';

import { useState } from 'react';
import type { GoogleUser } from '@/context/AuthContext';
import { useLang } from '@/context/LangContext';
import { usePopover } from '@/lib/home/layers';

interface Props {
  user: GoogleUser;
  onTrips: () => void;
  onSignOut: () => void;
}

const ITEM = 'w-full flex items-center gap-2.5 px-3 h-11 text-sm text-slate-200 transition-colors text-left';

export default function ProfileMenu({ user, onTrips, onSignOut }: Props) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const box = usePopover(open, close);
  // The address of the photo that did not load; a new sign-in brings a new one.
  const [broken, setBroken] = useState('');
  const first = user.name.split(' ')[0];

  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        aria-label={`${user.name || '내 계정'} 메뉴`}
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-1.5 pl-1.5 pr-2 h-10 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:border-indigo-500/50 transition-colors"
      >
        {user.picture && broken !== user.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.picture} alt="" className="w-6 h-6 rounded-full shrink-0" referrerPolicy="no-referrer" onError={() => setBroken(user.picture)} />
        ) : (
          <span className="w-6 h-6 rounded-full bg-indigo-600 flex items-center justify-center text-[10px] font-bold text-white shrink-0">
            {(user.name || user.email || '나').charAt(0).toUpperCase()}
          </span>
        )}
        <span className="text-xs text-slate-300 hidden sm:block max-w-[72px] truncate leading-none">{first}</span>
        <svg className={`w-3 h-3 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-52 bg-slate-800 border border-slate-700 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="px-3 py-3 border-b border-slate-700">
            <p className="text-xs font-semibold text-slate-100 truncate">{user.name}</p>
            <p className="text-xs text-slate-400 truncate mt-0.5">{user.email}</p>
          </div>
          <button type="button" data-u="trip_tab" data-v="menu" onClick={() => { close(); onTrips(); }} className={`${ITEM} hover:bg-slate-700`}>
            <span className="text-base" aria-hidden>📅</span>{t.modeItinerary}
          </button>
          <a href="mailto:snusmh@gmail.com?subject=%5BTRIP-B%5D%20%EB%AC%B8%EC%9D%98" onClick={close} className={`${ITEM} hover:bg-slate-700 border-t border-slate-700/60`}>
            <span className="text-base" aria-hidden>✉️</span>문의하기
          </a>
          <button type="button" data-u="logout" onClick={() => { close(); onSignOut(); }} className={`${ITEM} hover:bg-red-900/30 hover:text-red-300`}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
            </svg>
            로그아웃
          </button>
        </div>
      )}
    </div>
  );
}