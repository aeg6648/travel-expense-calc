// localStorage that may be missing: private windows, blocked site data and full
// storage all throw. A preference that cannot be kept is not worth an error page.

export function readKept(key: string): string | null {
  try { return window.localStorage.getItem(key); } catch { return null; }
}

export function keep(key: string, value: string): void {
  try { window.localStorage.setItem(key, value); } catch { /* asked again next time */ }
}
