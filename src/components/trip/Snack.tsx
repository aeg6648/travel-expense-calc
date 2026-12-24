'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface SnackMessage {
  text: string;
  action?: { label: string; run: () => void };
}

const SnackContext = createContext<(message: SnackMessage) => void>(() => {});

/** Shows one short message at the bottom of the screen. */
export const useSnack = () => useContext(SnackContext);

const WITH_ACTION_MS = 9_000;
const PLAIN_MS = 4_500;

export function SnackProvider({ children }: { children: React.ReactNode }) {
  const [message, setMessage] = useState<(SnackMessage & { at: number }) | null>(null);
  // The clock stops while someone is on their way to the button.
  const [held, setHeld] = useState(false);
  const show = useCallback((next: SnackMessage) => { setHeld(false); setMessage({ ...next, at: Date.now() }); }, []);

  useEffect(() => {
    if (!message || held) return;
    const timer = setTimeout(() => setMessage(null), message.action ? WITH_ACTION_MS : PLAIN_MS);
    return () => clearTimeout(timer);
  }, [message, held]);

  return (
    <SnackContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="fixed inset-x-3 sm:inset-x-0 z-50 flex justify-center pointer-events-none" style={{ bottom: 'calc(12px + env(safe-area-inset-bottom, 0px))' }}>
        {message && (
          // data-bottom-bar: the install offer steps aside (globals.css).
          <div
            key={message.at}
            data-bottom-bar
            onMouseEnter={() => setHeld(true)}
            onMouseLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className="pointer-events-auto flex items-center gap-3 max-w-lg rounded-xl border border-slate-600 bg-slate-950 pl-4 pr-2 py-2 text-sm text-slate-100 shadow-2xl shadow-black/60"
          >
            <span className="py-1.5 leading-snug break-keep [overflow-wrap:anywhere]">{message.text}</span>
            {message.action && (
              <button
                type="button"
                onClick={() => { message.action?.run(); setMessage(null); }}
                className="shrink-0 min-h-9 px-3 rounded-lg font-semibold text-indigo-300 hover:bg-slate-800"
              >{message.action.label}</button>
            )}
            <button type="button" onClick={() => setMessage(null)} aria-label="알림 닫기" className="shrink-0 w-9 h-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800">✕</button>
          </div>
        )}
      </div>
    </SnackContext.Provider>
  );
}
