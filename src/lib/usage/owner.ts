// Who may see /usage. The owner types a key once per device; the browser then
// holds a token made from the key, never the key itself.
//
// The key is the USAGE_OWNER_KEY environment variable. Changing it signs every
// device out.

import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';

export const OWNER_COOKIE = 'tripb_owner';

const ownerKey = () => process.env.USAGE_OWNER_KEY ?? '';

function same(a: string, b: string): boolean {
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(a), hash(b));
}

function ownerToken(): string {
  return createHmac('sha256', ownerKey()).update('tripb usage owner').digest('base64url');
}

/** Set-Cookie value that signs a device in for a year, or out. */
export function ownerCookie(signedIn: boolean): string {
  const [value, seconds] = signedIn ? [ownerToken(), 365 * 86_400] : ['', 0];
  return `${OWNER_COOKIE}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; Secure; SameSite=Lax`;
}

export function isOwnerToken(value: string | undefined): boolean {
  return ownerKey() !== '' && !!value && same(value, ownerToken());
}

export function isOwnerRequest(req: Request): boolean {
  const cookies = req.headers.get('cookie') ?? '';
  return isOwnerToken(new RegExp(`(?:^|;\\s*)${OWNER_COOKIE}=([^;]+)`).exec(cookies)?.[1]);
}

/** Letters and digits only, so spaces and dashes typed for reading do not matter. */
export function normalizeKey(input: string): string {
  return input.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isOwnerKey(input: string): boolean {
  return ownerKey() !== '' && same(normalizeKey(input), normalizeKey(ownerKey()));
}

/** Eight characters without the easily confused 0/O and 1/I/L. */
export function newPairCode(): string {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join('');
}

/** Requests that other websites send on a visitor's behalf are refused. */
export function isOwnSite(req: Request): boolean {
  const site = req.headers.get('sec-fetch-site');
  return site === null || site === 'same-origin';
}
