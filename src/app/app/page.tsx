import type { Metadata } from 'next';
import Link from 'next/link';
import SeoShell from '@/components/SeoShell';
import { InstallButton } from '@/components/InstallApp';

const SITE = 'https://www.tripbudget.my';

export const metadata: Metadata = {
  title: 'TRIP-B 앱 설치 · 홈 화면에서 바로 여는 여행 예산 플래너 | 트립비',
  description:
    '트립비를 휴대폰 홈 화면과 PC에 앱으로 설치하는 방법. 안드로이드, 아이폰, PC 모두 무료이고 30초면 끝나요. 앱스토어를 거치지 않고 브라우저에서 바로 설치합니다.',
  alternates: { canonical: `${SITE}/app` },
};

const STEPS: { device: string; browser: string; steps: string[] }[] = [
  {
    device: '안드로이드',
    browser: '크롬 · 삼성 인터넷',
    steps: [
      '이 페이지의 "지금 설치하기" 버튼을 눌러요.',
      '버튼이 안 보이면 브라우저 메뉴(⋮ 또는 ≡)에서 "앱 설치" 또는 "홈 화면에 추가"를 눌러요.',
      '홈 화면에 생긴 TRIP-B 아이콘으로 열어요.',
    ],
  },
  {
    device: '아이폰 · 아이패드',
    browser: '사파리',
    steps: [
      '사파리에서 이 페이지를 열어요. 카카오톡이나 네이버 앱 안에서는 설치할 수 없어요.',
      '화면 아래 공유 버튼(네모에서 화살표가 나온 모양)을 눌러요.',
      '"홈 화면에 추가"를 고르고 "추가"를 눌러요.',
    ],
  },
  {
    device: 'PC · 맥',
    browser: '크롬 · 엣지',
    steps: [
      '이 페이지의 "지금 설치하기" 버튼을 눌러요.',
      '또는 주소창 오른쪽 끝의 설치 아이콘을 눌러요.',
      '작업 표시줄이나 독에 고정해 두고 창 하나로 열어요.',
    ],
  },
];

const FAQ: { q: string; a: string }[] = [
  {
    q: '앱스토어나 플레이스토어에 있나요?',
    a: '아니요. 스토어에 올린 앱이 아니라 브라우저에서 바로 설치하는 웹앱이에요. 그래서 스토어에서 검색해도 나오지 않아요.',
  },
  {
    q: '웹사이트와 무엇이 다른가요?',
    a: '기능과 가격 정보는 똑같아요. 홈 화면 아이콘으로 바로 열리고, 주소창 없이 전체 화면으로 보여요. 아이콘을 길게 누르면 내 여행 일정과 예산 시뮬레이터로 바로 갈 수 있어요.',
  },
  {
    q: '용량을 많이 차지하나요?',
    a: '몇 MB 정도예요. 인터넷이 없어도 열 수 있게 홈 화면에 필요한 파일만 저장해요.',
  },
  {
    q: '인터넷 없이도 쓸 수 있나요?',
    a: '저장한 여행 일정은 비행기 안에서도 볼 수 있어요. 떠나기 전에 연결된 상태로 앱을 한 번 열어 두세요. 항공권·숙소 가격과 지도, AI 추천은 연결이 있어야 나와요.',
  },
  {
    q: '지우려면 어떻게 하나요?',
    a: '다른 앱처럼 아이콘을 길게 눌러 삭제하면 돼요. 삭제해도 웹사이트는 그대로 쓸 수 있어요.',
  },
];

export default function AppInstallPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: 'ko-KR',
    mainEntity: FAQ.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return (
    <SeoShell crumbs={[{ href: '/app', label: '앱 설치' }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="flex items-start gap-4 mb-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="TRIP-B 앱 아이콘" width={72} height={72} className="w-[72px] h-[72px] rounded-2xl shrink-0" />
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold tracking-widest text-indigo-300">TRIP-B APP</p>
          <h1 className="text-2xl sm:text-4xl font-black break-keep">트립비를 앱으로 설치</h1>
          <p className="text-sm text-slate-400 break-keep">홈 화면에서 바로 여는 여행 예산 플래너. 무료이고 30초면 끝나요.</p>
        </div>
      </header>

      <div className="mb-10">
        <InstallButton />
      </div>

      <section className="space-y-4 mb-10">
        <h2 className="text-xl font-bold">기기별 설치 방법</h2>
        {STEPS.map(({ device, browser, steps }) => (
          <article key={device} className="rounded-2xl border border-slate-800 bg-slate-800/40 p-5">
            <h3 className="font-bold">
              {device} <span className="text-xs font-normal text-slate-400">· {browser}</span>
            </h3>
            <ol className="mt-3 space-y-2 text-sm text-slate-300 list-decimal list-inside">
              {steps.map(step => <li key={step}>{step}</li>)}
            </ol>
          </article>
        ))}
      </section>

      <section className="space-y-3 mb-10">
        <h2 className="text-xl font-bold">자주 묻는 질문</h2>
        {FAQ.map(({ q, a }, i) => (
          <details key={q} className="rounded-2xl border border-slate-800 bg-slate-800/40 px-5 py-4">
            <summary data-v={i + 1} className="font-semibold cursor-pointer">{q}</summary>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">{a}</p>
          </details>
        ))}
      </section>

      <div className="flex flex-wrap gap-3 text-sm">
        <Link href="/" className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-semibold">예산으로 여행지 찾기 →</Link>
        <Link href="/plan" className="px-4 py-2 rounded-xl border border-slate-600 text-slate-200">예산 시뮬레이터</Link>
        <Link href="/cost" className="px-4 py-2 rounded-xl border border-slate-600 text-slate-200">도시별 여행 경비</Link>
      </div>
    </SeoShell>
  );
}
