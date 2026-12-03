import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Analytics } from '@vercel/analytics/next';
import { Playfair_Display, Inter } from 'next/font/google';
import { LangProvider } from '@/context/LangContext';
import { AuthProvider } from '@/context/AuthContext';
import InstallApp from '@/components/InstallApp';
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
  title: 'TRIP-B · 당신의 플랜 B, 여행 플래너',
  description:
    '예산만 넣으면 오늘 기준 실시간 최저가 항공권·숙소와 갈 수 있는 여행지를 찾아드려요. 예산 시뮬레이터, 카톡 공유, 도시별 여행 경비까지.',
  keywords: [
    'TRIP-B',
    '트립비',
    '여행 플래너',
    '여행 일정 관리',
    '여행 커뮤니티',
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
  openGraph: {
    title: 'TRIP-B · 당신의 플랜 B, 여행 플래너',
    description: '일정 · 경험 · 커뮤니티까지 — 플랜 A가 틀어져도 재밌는 플랜 B.',
    type: 'website',
    url: 'https://www.tripbudget.my',
    siteName: 'TRIP-B',
    images: [
      {
        url: 'https://www.tripbudget.my/og-image.png',
        width: 1200,
        height: 630,
        alt: 'TRIP-B · 여행 플래너',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TRIP-B · 여행 플래너',
    description: '일정·경험·커뮤니티까지 — 당신의 플랜 B.',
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
    <html lang="ko" className={`h-full ${playfair.variable} ${inter.variable}`}>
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
        <Script
          id="schema-org"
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
                '다른 여행자와 일정 공유·대화 커뮤니티',
                '무드(미식·예술·힐링·야경…)별 여행지 필터',
                '실시간 환율 · 항공권 성수기 반영',
                '항공 등급·숙소·식비 슬라이더 예산 시뮬레이터',
              ],
            }),
          }}
          strategy="afterInteractive"
        />
        <Script
          id="schema-faq"
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              inLanguage: 'ko-KR',
              mainEntity: [
                {
                  '@type': 'Question',
                  name: "해외여행 경비는 어떻게 계산하나요?",
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: "트립비는 예산·기간·출발일을 넣으면 마이리얼트립에서 오늘 기준 실시간 왕복 항공권과 숙소 최저가를 불러오고, 식비·교통·투어·쇼핑은 물가 기반 추정치로 더해 총경비를 계산합니다. 환율은 매시간 갱신됩니다.",
                  },
                },
                {
                  '@type': 'Question',
                  name: "오사카 4박 5일 여행 경비는 얼마인가요?",
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: "1인 알뜰 여행 기준 약 90만원대부터입니다. 출발일에 따라 항공권이 가장 크게 달라지니 트립비 오사카 4박5일 페이지에서 오늘 기준 실시간 최저가를 확인하세요.",
                  },
                },
                {
                  '@type': 'Question',
                  name: "방콕 5박 6일 여행 경비는 얼마인가요?",
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: "1인 알뜰 여행 기준 약 90만원 안팎입니다. 11월~2월은 건기라 수요가 많아지니 항공권은 실시간 최저가로 먼저 확인하는 게 좋습니다.",
                  },
                },
                {
                  '@type': 'Question',
                  name: "연휴·성수기에는 경비가 얼마나 오르나요?",
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: "설·추석·연말(12월 23일~1월 5일)·여름 성수기(7월 중순~8월 중순) 출발 항공권은 평소보다 크게 오릅니다. 트립비는 출발일을 넣으면 성수기 가중치와 실시간 가격을 함께 보여줍니다.",
                  },
                },
                {
                  '@type': 'Question',
                  name: "일행과 예산을 같이 볼 수 있나요?",
                  acceptedAnswer: {
                    '@type': 'Answer',
                    text: "예산 시뮬레이터에서 조정한 내용을 링크 하나로 카카오톡에 공유할 수 있고, 구글 시트·노션·엑셀로 내보낼 수 있습니다. 받는 사람은 로그인 없이 볼 수 있습니다.",
                  },
                },
              ],
            }),
          }}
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
        <AuthProvider>
          <LangProvider>
            {children}
          </LangProvider>
        </AuthProvider>
        <InstallApp />
        <Analytics />
      </body>
    </html>
  );
}
