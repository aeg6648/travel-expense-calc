import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';
import { Playfair_Display, Inter } from 'next/font/google';
import { LangProvider } from '@/context/LangContext';
import { AuthProvider } from '@/context/AuthContext';
import InstallApp from '@/components/InstallApp';
import UsageTracker from '@/components/UsageTracker';
import WinFlags from '@/components/WinFlags';
import { OG_IMAGES } from '@/lib/og';
import './globals.css';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['900'],
  style: ['italic'],
  variable: '--font-playfair',
  display: 'swap',
});
const inter = Inter({
  subsets: ['latin'],
  weight: ['600', '800'],
  variable: '--font-inter',
  display: 'swap',
});

// The site is dark-only. Declaring it stops browsers from applying their own
// forced dark transformation on top of our colours.
export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#0f1117' };

export const metadata: Metadata = {
  metadataBase: new URL('https://www.tripbudget.my'),
  title: '해외여행 경비 계산기 · 여행 예산 플래너 | TRIP-B 트립비',
  description:
    '예산만 넣으면 오늘 기준 실시간 최저가 항공권·숙소와 갈 수 있는 여행지를 찾아드려요. 예산 시뮬레이터, 카톡 공유, 도시별 여행 경비까지.',
  keywords: [
    'TRIP-B',
    '트립비',
    '여행 플래너',
    '여행 일정 관리',
    '해외여행 경비 계산기',
    '항공권 최저가',
    '여행 예산 시뮬레이터',
    '여행 코스 추천',
    '이번 달 해외여행 추천',
    '유럽 여행 코스',
    '일본 여행 일정',
    '동남아 여행 추천',
    '여행 동선 짜기',
    '여행 체크리스트',
    '여행 팁',
    '해외여행 앱',
    '여행 가심비',
    '100만원 해외여행',
    '힙한 여행지',
    '감성 여행지',
  ],
  applicationName: 'TRIP-B',
  // iOS "Add to Home Screen": open full screen with our name and icon.
  appleWebApp: {
    capable: true,
    title: 'TRIP-B',
    statusBarStyle: 'black',
  },
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    shortcut: '/favicon.svg',
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  other: {
    'format-detection': 'telephone=no',
  },
  // Site-wide share-card defaults. Title, description and twitter:image are
  // deliberately left out: Next fills them from each page's own title,
  // description and og:image, so a page without its own `openGraph` no longer
  // shares under the home page's title.
  openGraph: {
    type: 'website',
    locale: 'ko_KR',
    siteName: 'TRIP-B',
    images: OG_IMAGES,
  },
  twitter: {
    card: 'summary_large_image',
  },
  alternates: {
    canonical: 'https://www.tripbudget.my',
    languages: {
      'ko': 'https://www.tripbudget.my',
      'x-default': 'https://www.tripbudget.my',
    },
  },
};

// TODO: Replace ca-pub-XXXXXXXXXX with your actual AdSense publisher ID
const ADSENSE_CLIENT = 'ca-pub-8900217994673939';

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the "win-flags" script below adds a class to
    // <html> before React hydrates (same pattern as theme switchers).
    <html lang="ko" className={`h-full ${playfair.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="TRIP-B RSS 피드"
          href="https://www.tripbudget.my/rss.xml"
        />
        {/* Google Analytics */}
        <Script
          async
          src="https://www.googletagmanager.com/gtag/js?id=G-BZXEXBE0GC"
          strategy="afterInteractive"
        />
        <Script
          id="google-analytics"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', 'G-BZXEXBE0GC');
            `,
          }}
          strategy="afterInteractive"
        />

        {/* Google AdSense */}
        <Script
          async
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
          crossOrigin="anonymous"
          strategy="afterInteractive"
        />
        <meta name="naver-site-verification" content="ab9c7b64d1277578ef377f6c41bcf88c94b0f479" />
        {/* Google Identity Services — preconnect + load with high priority so
            the login button is ready within the first paint. */}
        <link rel="preconnect" href="https://accounts.google.com" />
        <link rel="dns-prefetch" href="https://accounts.google.com" />
        {/* Unsplash — the hero photo is picked client-side from this host so
            we can't preload a specific URL, but warming the connection cuts
            the first-paint hero delay by a round-trip. */}
        <link rel="preconnect" href="https://images.unsplash.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://images.unsplash.com" />
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="beforeInteractive"
        />
        {/* Windows has no flag emoji ("🇯🇵" renders as "JP"). Mark Windows so
            globals.css can put the flag-only web font first. Other systems
            keep their own flags and never download the font. */}
        <Script
          id="win-flags"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `if(/Windows/.test(navigator.userAgent))document.documentElement.classList.add('win-flags');`,
          }}
        />
        {/* The browser's "can install" event may fire before React hydrates.
            Keep it so InstallApp can offer installation later. */}
        <Script
          id="pwa-install-capture"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__tripbInstall=e;window.dispatchEvent(new Event('tripb-install-ready'));});`,
          }}
        />
      </head>
      <body className="min-h-full bg-[#0f1117] text-white antialiased">
        {/* Site-wide structured data. A plain <script>, not next/script, so it
            is in the server HTML (next/script injects it only after hydration).
            Wrapped in a <div> on purpose: when React recovers from a hydration
            mismatch it keeps <script> tags that sit directly in <head>/<body>
            and inserts new ones, which left this schema on the page twice. */}
        <div>
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'WebApplication',
                name: 'TRIP-B · 여행 플래너',
                description: '예산 기반 여행지 추천 · 실시간 최저가 항공권·숙소 · 예산 시뮬레이터 · 일정 관리까지 담은 한국 여행자용 플래너',
                url: 'https://www.tripbudget.my',
                inLanguage: 'ko-KR',
                applicationCategory: 'TravelApplication',
                audience: {
                  '@type': 'Audience',
                  geographicArea: {
                    '@type': 'Country',
                    name: 'South Korea',
                  },
                },
                offers: {
                  '@type': 'Offer',
                  price: '0',
                  priceCurrency: 'KRW',
                },
                featureList: [
                  '드래그로 순서 바꾸는 여행 일정 관리',
                  '예산에 맞는 실시간 최저가 항공권·숙소 조회',
                  '무드(미식·예술·힐링·야경…)별 여행지 필터',
                  '실시간 환율 · 항공권 성수기 반영',
                  '항공 등급·숙소·식비 슬라이더 예산 시뮬레이터',
                ],
              }),
            }}
          />
        </div>
        <AuthProvider>
          <LangProvider>
            {children}
          </LangProvider>
        </AuthProvider>
        <InstallApp />
        <UsageTracker />
        <WinFlags />
        <Analytics />
      </body>
    </html>
  );
}
