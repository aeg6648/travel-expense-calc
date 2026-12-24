import type { MetadataRoute } from 'next';

// Web app manifest. Served at /manifest.webmanifest and linked from every page
// by Next. This is what makes the site installable as an app (PWA) and what
// the Android package (Trusted Web Activity) reads its name, colours and icons
// from. Icons and screenshots live in /public/icons and /public/screenshots.
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'TRIP-B 여행 예산 플래너',
    short_name: 'TRIP-B',
    description:
      '예산만 넣으면 오늘 기준 실시간 최저가 항공권·숙소와 갈 수 있는 여행지를 찾아주는 여행 예산 플래너.',
    // The query lets analytics tell app launches apart from normal visits.
    start_url: '/?source=pwa',
    scope: '/',
    display: 'standalone',
    background_color: '#0f1117',
    theme_color: '#0f1117',
    lang: 'ko',
    dir: 'ltr',
    categories: ['travel', 'finance', 'utilities'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon-monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
    ],
    shortcuts: [
      {
        name: '내 여행 일정',
        short_name: '내 일정',
        url: '/?t=trip&source=pwa-shortcut',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: '예산 시뮬레이터',
        short_name: '시뮬레이터',
        url: '/plan?source=pwa-shortcut',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: '도시별 여행 경비',
        short_name: '도시별 경비',
        url: '/cost?source=pwa-shortcut',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
      {
        name: '연예인 여행지',
        short_name: '연예인 여행지',
        url: '/trending?source=pwa-shortcut',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
      },
    ],
    screenshots: [
      { src: '/screenshots/home-narrow.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: '예산으로 여행지 찾기' },
      { src: '/screenshots/plan-narrow.png', sizes: '390x844', type: 'image/png', form_factor: 'narrow', label: '예산 시뮬레이터' },
      { src: '/screenshots/home-wide.png', sizes: '1280x720', type: 'image/png', form_factor: 'wide', label: 'TRIP-B 홈' },
    ],
  };
}
