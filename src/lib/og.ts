// Default share image (public/og-image.png).
//
// Next merges metadata shallowly: a page that sets its own `openGraph` drops
// the root layout's `openGraph.images`, so each such page spreads OG_IMAGES in.
export const OG_IMAGE_URL = 'https://www.tripbudget.my/og-image.png';

export const OG_IMAGES = [
  { url: OG_IMAGE_URL, width: 1200, height: 630, alt: 'TRIP-B 트립비 · 해외여행 경비 계산기, 여행 예산 플래너' },
];
