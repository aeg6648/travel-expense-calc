// Outbound booking links. Every partner click goes through /go so that
//  1) MyRealTrip URLs can be swapped for the partner's MyLink (when
//     MYREALTRIP_API_KEY is configured) — commission is tracked by MRT;
//  2) Klook / Agoda / Trip.com get the affiliate id appended from env;
//  3) clicks are counted in one place.

export type Partner = 'myrealtrip' | 'klook' | 'agoda' | 'tripcom' | 'skyscanner';

const ALLOWED_HOSTS = [
  'myrealtrip.com',
  'myrealt.rip',
  'klook.com',
  'agoda.com',
  'trip.com',
  'skyscanner.co.kr',
  'skyscanner.net',
];

const MAX_URL = 2000;

/**
 * The partner page behind an address, or null for anything else, so that /go
 * cannot be used to send people to a site we do not know.
 */
export function outboundUrl(url: string): URL | null {
  // Browsers read "\" as "/" and drop line breaks: an address with either is
  // not where it seems to lead.
  if (url.length > MAX_URL || /[\\\s\u0000-\u001f]/.test(url)) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return null;
  return ALLOWED_HOSTS.some(h => u.hostname === h || u.hostname.endsWith(`.${h}`)) ? u : null;
}

export function partnerOf(url: string): Partner | null {
  try {
    const h = new URL(url).hostname;
    if (h.endsWith('myrealtrip.com') || h === 'myrealt.rip') return 'myrealtrip';
    if (h.endsWith('klook.com')) return 'klook';
    if (h.endsWith('agoda.com')) return 'agoda';
    if (h.endsWith('trip.com')) return 'tripcom';
    if (h.includes('skyscanner')) return 'skyscanner';
  } catch { /* ignore */ }
  return null;
}

/** Replace third-party utm tags with ours. */
export function retag(url: string, campaign = 'live'): string {
  try {
    const u = new URL(url);
    u.searchParams.set('utm_source', 'tripbudget');
    u.searchParams.set('utm_medium', 'referral');
    u.searchParams.set('utm_campaign', campaign);
    return u.toString();
  } catch {
    return url;
  }
}

/** Link that routes through our /go redirect. */
export function goLink(url: string, src = 'web'): string {
  return `/go?u=${encodeURIComponent(url)}&s=${encodeURIComponent(src)}`;
}

// ── Deep links (search pages) used when we only know the city ──

export function mrtFlightSearchUrl(opts: { origin?: string; dest: string; depart: string; ret: string; adults?: number }): string {
  const { origin = 'ICN', dest, depart, ret, adults = 1 } = opts;
  const trip = `A.${origin}.A.${dest}.${depart}/A.${dest}.A.${origin}.${ret}`;
  return `https://air-web.myrealtrip.com/results?trip=${encodeURIComponent(trip)}&adult=${adults}&cabins=ECONOMY&tripType=ROUND_TRIP`;
}

export function mrtStaySearchUrl(keyword: string, checkIn?: string, checkOut?: string, adults = 2): string {
  const p = new URLSearchParams({ keyword, isDomestic: 'false' });
  if (checkIn) p.set('checkIn', checkIn);
  if (checkOut) p.set('checkOut', checkOut);
  p.set('adultCount', String(adults));
  return `https://accommodation.myrealtrip.com/union/products?${p.toString()}`;
}

export function mrtTourSearchUrl(keyword: string): string {
  return `https://www.myrealtrip.com/search?tab=tour&q=${encodeURIComponent(keyword)}`;
}

export function mrtSearchUrl(keyword: string): string {
  return `https://www.myrealtrip.com/search?q=${encodeURIComponent(keyword)}`;
}

export function klookSearchUrl(keyword: string): string {
  return `https://www.klook.com/ko/search/result/?query=${encodeURIComponent(keyword)}`;
}

export function agodaSearchUrl(cityEn: string, checkIn?: string, checkOut?: string, adults = 2): string {
  const p = new URLSearchParams({ textToSearch: cityEn, adults: String(adults), rooms: '1' });
  if (checkIn) p.set('checkIn', checkIn);
  if (checkOut) p.set('checkOut', checkOut);
  return `https://www.agoda.com/ko-kr/search?${p.toString()}`;
}
