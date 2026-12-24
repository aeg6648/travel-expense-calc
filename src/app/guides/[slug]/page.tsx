import type { Metadata } from 'next';
import { OG_IMAGE_URL, OG_IMAGES } from '@/lib/og';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { GUIDES, getGuideBySlug, type GuideSection } from '@/lib/guides';
import { SITE } from '@/lib/seo';
import { koDate } from '@/lib/ko';
import { getCountryByCode } from '@/lib/travel-data';
import RichText, { plainText } from '@/components/RichText';
import SeoShell from '@/components/SeoShell';
import ShareButton from '@/components/ShareButton';

type PageProps = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map(g => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) return {};
  const url = `${SITE}/guides/${slug}`;
  return {
    title: `${guide.title} | 트립비`,
    description: guide.description,
    keywords: guide.keywords,
    alternates: { canonical: url },
    openGraph: {
      images: OG_IMAGES,
      title: guide.title,
      description: guide.description,
      type: 'article',
      url,
      locale: 'ko_KR',
      siteName: 'TRIP-B',
      publishedTime: guide.publishedAt,
      modifiedTime: guide.updatedAt,
    },
  };
}

const TONE = {
  info: 'bg-indigo-900/30 border-indigo-700/50 text-indigo-200',
  warn: 'bg-amber-900/30 border-amber-700/50 text-amber-200',
  tip: 'bg-emerald-900/30 border-emerald-700/50 text-emerald-200',
};

function Section({ s }: { s: GuideSection }) {
  if (s.type === 'callout') {
    return (
      <section id={s.id} className={`scroll-mt-20 rounded-2xl border px-5 py-4 ${TONE[s.tone]}`}>
        <h2 className="font-bold text-lg mb-1">{s.title}</h2>
        <p className="leading-relaxed text-slate-200 break-keep"><RichText text={s.body} /></p>
      </section>
    );
  }
  const heading = s.heading && <h2 className="text-2xl font-bold mb-3 break-keep">{s.heading}</h2>;
  if (s.type === 'paragraph') {
    return <section id={s.id} className="scroll-mt-20">{heading}<p className="text-slate-300 leading-relaxed break-keep"><RichText text={s.body} /></p></section>;
  }
  if (s.type === 'list') {
    const List = s.ordered ? 'ol' : 'ul';
    return (
      <section id={s.id} className="scroll-mt-20">
        {heading}
        <List className={`${s.ordered ? 'list-decimal' : 'list-disc'} pl-5 space-y-2 text-slate-300 leading-relaxed break-keep`}>
          {s.items.map(item => <li key={item}><RichText text={item} /></li>)}
        </List>
      </section>
    );
  }
  return (
    <section id={s.id} className="scroll-mt-20">
      {heading}
      <div className="rounded-2xl border border-slate-700 overflow-hidden">
        <table className="w-full text-[13px] sm:text-sm">
          <thead className="bg-slate-800/60 text-slate-300">
            <tr>{s.columns.map(col => <th key={col} scope="col" className="text-left px-2 sm:px-4 py-3 font-semibold break-keep">{col}</th>)}</tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {s.rows.map(row => (
              <tr key={row.join()}>
                {row.map((cell, i) => <td key={i} className="px-2 sm:px-4 py-3 tabular-nums break-keep"><RichText text={cell} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {s.note && <p className="mt-2 text-xs text-slate-400 leading-relaxed break-keep">{s.note}</p>}
    </section>
  );
}

export default async function GuidePage({ params }: PageProps) {
  const { slug } = await params;
  const guide = getGuideBySlug(slug);
  if (!guide) notFound();

  const url = `${SITE}/guides/${slug}`;
  const faq = guide.faq ?? [];
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: guide.title,
        description: guide.description,
        image: OG_IMAGE_URL,
        inLanguage: 'ko-KR',
        url,
        datePublished: guide.publishedAt,
        dateModified: guide.updatedAt,
        author: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
        publisher: { '@type': 'Organization', name: 'TRIP-B', url: SITE },
      },
      ...(faq.length > 0 ? [{
        '@type': 'FAQPage',
        mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: plainText(f.a) } })),
      }] : []),
    ],
  };
  const countries = (guide.relatedCountries ?? []).flatMap(code => getCountryByCode(code) ?? []);

  return (
    <SeoShell crumbs={[{ href: '/guides', label: '여행 가이드' }, { href: `/guides/${slug}`, label: guide.short }]}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className="max-w-3xl mx-auto space-y-10">
        <header>
          <div className="text-5xl mb-4" aria-hidden>{guide.hero.emoji}</div>
          <h1 className="text-3xl sm:text-4xl font-black mb-3 leading-tight break-keep">{guide.title}</h1>
          <p className="text-slate-300 mb-3 break-keep">{guide.hero.tagline}</p>
          <p className="text-xs text-slate-400">읽는 데 {guide.readingMinutes}분 · {koDate(guide.updatedAt)} 업데이트</p>
        </header>

        <nav aria-label="목차" className="bg-slate-800/40 border border-slate-700/60 rounded-2xl p-5">
          <p className="text-xs font-semibold text-slate-300 mb-2">목차</p>
          <ol className="list-decimal list-inside text-sm">
            {guide.tableOfContents.map(item => (
              <li key={item.id}><a href={`#${item.id}`} className="inline-block py-1.5 text-indigo-300 hover:text-indigo-200">{item.title}</a></li>
            ))}
          </ol>
        </nav>

        <article className="space-y-10">
          {guide.sections.map((s, i) => <Section key={i} s={s} />)}
        </article>

        {faq.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-2xl font-bold">자주 묻는 질문</h2>
            {faq.map((f, i) => (
              <details key={f.q} open className="bg-slate-800/40 border border-slate-700/60 rounded-xl p-4">
                <summary data-v={i + 1} className="font-semibold cursor-pointer break-keep">{f.q}</summary>
                <p className="mt-2 text-slate-300 leading-relaxed text-sm break-keep"><RichText text={f.a} /></p>
              </details>
            ))}
          </section>
        )}

        {countries.length > 0 && (
          <section>
            <h2 className="text-2xl font-bold mb-4">나라별 경비 자세히 보기</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {countries.map(c => (
                <Link key={c.code} href={`/country/${c.code.toLowerCase()}`} className="bg-slate-800/50 rounded-xl p-4 border border-slate-700/60 hover:border-indigo-500/50 flex items-center gap-3">
                  <span className="text-3xl" aria-hidden>{c.flag}</span>
                  <span className="font-semibold break-keep">{c.nameKR} 여행 경비</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section>
          <h2 className="text-2xl font-bold mb-4">다른 가이드</h2>
          <ul className="space-y-2 text-sm">
            {GUIDES.filter(g => g.slug !== slug).map(g => (
              <li key={g.slug}><Link href={`/guides/${g.slug}`} className="inline-block py-1.5 text-indigo-300 underline hover:text-indigo-200 break-keep">{g.title}</Link></li>
            ))}
          </ul>
        </section>

        <div className="text-center bg-gradient-to-br from-indigo-900/30 to-slate-800/30 rounded-2xl p-8 border border-indigo-700/30">
          <p className="text-slate-300 mb-4">내 예산과 날짜로 직접 계산해 보세요</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link href="/" className="inline-block px-6 py-3 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-white font-medium transition-colors">트립비에서 경비 계산하기 →</Link>
            <ShareButton title={guide.title} text={guide.description} url={url} className="!bg-slate-800 hover:!bg-slate-700 border border-slate-600" />
          </div>
        </div>
      </div>
    </SeoShell>
  );
}
