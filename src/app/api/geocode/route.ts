import { NextResponse } from 'next/server';
import { cacheGet, cacheSet } from '@/lib/live/cache';

export const dynamic = 'force-dynamic';

// Place lookup used to verify AI-suggested places.
// Google Places first (if the key has billing enabled), otherwise the free
// Photon geocoder (OpenStreetMap data).

interface Geo { name: string; address: string; lat: number; lng: number; placeId?: string; rating?: number; source: 'google' | 'osm' }

async function google(q: string): Promise<Geo | null> {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!key) return null;
  try {
    const r = await fetch(`https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(q)}&language=ko&key=${key}`);
    const j = await r.json();
    if (j.status !== 'OK' || !j.results?.length) return null;
    const p = j.results[0];
    return { name: p.name, address: p.formatted_address ?? '', lat: p.geometry.location.lat, lng: p.geometry.location.lng, placeId: p.place_id, rating: p.rating, source: 'google' };
  } catch {
    return null;
  }
}

async function photon(q: string, near?: { lat: number; lng: number }): Promise<Geo | null> {
  try {
    const bias = near ? `&lat=${near.lat}&lon=${near.lng}` : '';
    const r = await fetch(`https://photon.komoot.io/api/?limit=1&q=${encodeURIComponent(q)}${bias}`, {
      headers: { 'User-Agent': 'TRIP-B tripbudget.my (itinerary place check)' },
    });
    if (!r.ok) return null;
    const j = await r.json() as { features?: { geometry: { coordinates: [number, number] }; properties: Record<string, string> }[] };
    const f = j.features?.[0];
    if (!f) return null;
    const p = f.properties;
    const address = [p.street, p.district, p.city, p.state, p.country].filter(Boolean).join(', ');
    return { name: p.name ?? q, address, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], placeId: p.osm_id ? `osm:${p.osm_type ?? ''}${p.osm_id}` : undefined, source: 'osm' };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const q = (sp.get('q') ?? '').trim().slice(0, 160);
  if (!q) return NextResponse.json({ place: null });
  const lat = Number(sp.get('lat'));
  const lng = Number(sp.get('lng'));
  const near = Number.isFinite(lat) && Number.isFinite(lng) && sp.get('lat') ? { lat, lng } : undefined;
  const key = `geo:${q}:${near ? `${lat.toFixed(1)},${lng.toFixed(1)}` : ''}`;
  const hit = await cacheGet<Geo | null>(key);
  if (hit) return NextResponse.json({ place: hit.v, cached: true });
  const place = (await google(q)) ?? (await photon(q, near));
  await cacheSet(key, place, 30 * 86400);
  return NextResponse.json({ place });
}
