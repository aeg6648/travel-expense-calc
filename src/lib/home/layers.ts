'use client';

// Shared behaviour of everything that opens on top of a page.

import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

// Open dialogs, oldest first. Only the last one listens to the keyboard.
const open: HTMLElement[] = [];

/**
 * For a dialog that is mounted while it is open: focus moves in, Tab stays
 * inside, Esc closes, the page behind does not scroll, and focus returns to
 * where it was. Put the returned ref on the dialog (tabIndex={-1}).
 */
export function useDialog(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const before = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    open.push(box);
    box.focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (open[open.length - 1] !== box) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        close.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(el => el.getClientRects().length > 0);
      if (items.length === 0) { e.preventDefault(); return; }
      const at = document.activeElement;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && (at === first || at === box || !box.contains(at))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (at === last || !box.contains(at))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      open.splice(open.indexOf(box), 1);
      document.body.style.overflow = overflow;
      // A result card may have left the list meanwhile: the list itself then,
      // so that the keyboard does not start over at the top of the page.
      const back = before instanceof HTMLElement && before.isConnected ? before : document.getElementById('home-pane');
      back?.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}

/**
 * The back button closes this instead of leaving the page: an entry with the
 * same address is added while `isOpen`, and removed again when it is closed in
 * another way.
 */
export function useBackToClose(isOpen: boolean, onClose: () => void): void {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    if (!isOpen) return;
    const mark = `${Date.now()}-${performance.now()}`;
    window.history.pushState({ tripbOver: mark }, '', window.location.href);
    const isTop = () => window.history.state?.tripbOver === mark;
    const onPop = () => { if (!isTop()) close.current(); };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
      // Later, because a link inside may just have moved on to another page.
      window.setTimeout(() => { if (isTop()) window.history.back(); }, 0);
    };
  }, [isOpen]);
}

/**
 * For a small panel that hangs from a button: a press outside closes it, and so
 * does Esc, which also returns to the button. Put the ref around both.
 */
export function usePopover(isOpen: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    if (!isOpen) return;
    const onPress = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      close.current();
      ref.current?.querySelector<HTMLElement>('button[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', onPress);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPress);
      document.removeEventListener('keydown', onKey);
    };
  }, [isOpen]);

  return ref;
}
