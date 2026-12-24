// Arithmetic for a small map made of 256-pixel tiles.
// https://wiki.openstreetmap.org/wiki/Slippy_map_tilenames

import type { Point } from '@/lib/trips/route';

const TILE = 256;
export const MIN_ZOOM = 2;
export const MAX_ZOOM = 18;

/** Middle of the map; x and y run from 0 to 1 across the whole world. */
export interface Camera { x: number; y: number; zoom: number }

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const scale = (zoom: number) => TILE * 2 ** zoom;

export function toWorld({ lat, lng }: Point): { x: number; y: number } {
  const rad = (clamp(lat, -85, 85) * Math.PI) / 180;
  return { x: (lng + 180) / 360, y: (1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2 };
}

/** The closest view that shows every point with some room around them. */
export function fitCamera(points: Point[], width: number, height: number, room = 40): Camera {
  const at = points.map(toWorld);
  const [xs, ys] = [at.map(p => p.x), at.map(p => p.y)];
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const fits = (size: number, span: number) => (span > 0 ? Math.log2(Math.max(1, size - 2 * room) / (TILE * span)) : Infinity);
  const zoom = Math.floor(Math.min(fits(width, right - left), fits(height, bottom - top)));
  return { x: (left + right) / 2, y: (top + bottom) / 2, zoom: clamp(zoom, MIN_ZOOM, 15) };
}

/** Where a point is drawn, in pixels from the top left corner of the map. */
export function onScreen(p: Point, camera: Camera, width: number, height: number): { left: number; top: number } {
  const { x, y } = toWorld(p);
  return { left: (x - camera.x) * scale(camera.zoom) + width / 2, top: (y - camera.y) * scale(camera.zoom) + height / 2 };
}

/** The camera after the map was dragged by dx, dy pixels. */
export const dragged = (camera: Camera, dx: number, dy: number): Camera =>
  ({ ...camera, x: camera.x - dx / scale(camera.zoom), y: clamp(camera.y - dy / scale(camera.zoom), 0, 1) });

export const zoomed = (camera: Camera, by: number): Camera => ({ ...camera, zoom: clamp(camera.zoom + by, MIN_ZOOM, MAX_ZOOM) });

export interface Tile { z: number; x: number; y: number; left: number; top: number }

/** The tiles that cover the map. */
export function tilesFor(camera: Camera, width: number, height: number): Tile[] {
  const z = camera.zoom;
  const count = 2 ** z;
  const left = camera.x * scale(z) - width / 2;
  const top = camera.y * scale(z) - height / 2;
  const tiles: Tile[] = [];
  for (let y = Math.floor(top / TILE); y * TILE < top + height; y++) {
    if (y < 0 || y >= count) continue;
    for (let x = Math.floor(left / TILE); x * TILE < left + width; x++) {
      // East of the date line the world starts again.
      tiles.push({ z, x: ((x % count) + count) % count, y, left: Math.round(x * TILE - left), top: Math.round(y * TILE - top) });
    }
  }
  return tiles;
}
