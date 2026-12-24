import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import ShareButton from '@/components/ShareButton';
import Countdown from '@/components/trip/Countdown';
import TakeTripButton from '@/components/trip/TakeTripButton';
import { getCountryPhoto } from '@/lib/country-photos';
import { OG_IMAGES } from '@/lib/og';
import { ShareFailure, getPublicTrip, type PublicTrip } from '@/lib/public-trips';
import { getCountryByCode } from '@/lib/travel-data';
import { dateLabel, dateOfDay, lengthLabel, rangeLabel, tripDayCount } from '@/lib/trips/dates';
import { dayRouteUrls, hasPlace, placeUrl } from '@/lib/trips/maps';
import { money, sumIn } from '@/lib/trips/money';
import { activitiesOn, timeLabel } from '@/lib/trips/order';
import { tripBackground } from '@/lib/trips/theme';
import type { Trip } from '@/lib/trips/types';
import { newTripHref } from '@/lib/trips/address';

type PageProps = { params: Promise<{ id: string }> };

// Asked for twice per page view: for the head and for the page.
const load = cache(async (id: string): Promise<PublicTrip | null | 'down'> => {
  try {
    return await getPublicTrip(id);
  } catch (e) {
    if (e instanceof ShareFailure) return 'down';
    throw e;
  }
});

const where = (trip: Trip) => [getCountryByCode(trip.countryCode)?.nameKR, trip.cities?.slice(0, 3).join('·')].filter(Boolean).join(' ');

/** Costs added up per currency. Without exchange rates, so without a date. */
function totals(trip: Trip): string {
  const currencies = [...new Set(trip.activities.filter(a => a.cost > 0).map(a => a.currency))];
  return currencies.slice(0, 3).map(cur => money(sumIn(trip.activities.filter(a => a.currency === cur), cur, undefined).total, cur)).join(' + ');
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const pub = await load(id);
  // Personal pages: people with the link only, never search results.
  const robots = { index: false, follow: false };
  if (!pub || pub === 'down') return { title: { absolute: '공유된 여행 일정 | TRIP-B' }, robots };
  const { trip } = pub;
  const title = `${trip.name} · ${lengthLabel(tripDayCount(trip))}`;
  const description = [where(trip), rangeLabel(trip), `활동 ${trip.activities.length}개`, `${pub.authorName}님의 일정`].filter(Boolean).join(' · ');
  const photo = trip.theme?.kind === 'photo' ? trip.theme.url : getCountryPhoto(trip.countryCode)?.url;
  const images = photo ? [{ url: photo, alt: '' }] : OG_IMAGES;
  return {
    title: { absolute: `${title} | TRIP-B` },
    description,
    robots,
    alternates: { canonical: `/trip/${pub.id}` },
    openGraph: { title, description, type: 'article', locale: 'ko_KR', siteName: 'TRIP-B', url: `/trip/${pub.id}`, images },
    twitter: { card: 'summary_large_image', title, description, images: images.map(i => i.url) },
  };
}

export default async function SharedTripPage({ params }: PageProps) {
  const { id } = await params;
  const pub = await load(id);
  if (!pub) notFound();

  if (pub === 'down') {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center px-4">
        <div className="max-w-md text-center">
          <p className="text-5xl mb-3" aria-hidden>🛠️</p>
          <h1 className="text-2xl font-bold text-slate-100 mb-2">지금은 일정을 불러올 수 없어요</h1>
          <p className="text-sm text-slate-300 mb-6 leading-relaxed break-keep">일정이 지워진 것은 아니에요. 1~2분 뒤에 다시 열어 주세요.</p>
          {/* A plain link: it has to ask the server again. */}
          <a href="" className="inline-block px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold">다시 열기</a>
        </div>
      </div>
    );
  }

  const { trip } = pub;
  const country = getCountryByCode(trip.countryCode);
  const dayCount = tripDayCount(trip);
  const days = [...new Set(trip.activities.map(a => a.day))].sort((a, b) => a - b);
  const total = totals(trip);
  const city = trip.cities?.[0];
  const updated = pub.updatedAt ? new Date(pub.updatedAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' }) : '';

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <header className="sticky top-0 z-40 bg-slate-900/90 backdrop-blur border-b border-slate-800">
        <div className="max-w-3xl mx-auto px-4 py-2.5 flex items-center justify-between gap-3">
          <Link href="/" className="py-2 text-sm font-bold text-slate-200 hover:text-indigo-300">TRIP-B</Link>
          <ShareButton title={`${trip.name} · TRIP-B`} text={`${trip.name} · ${lengthLabel(dayCount)} 일정을 확인해 보세요`} />
        </div>
      </header>

      <section style={tripBackground(trip)}>
        <div className="max-w-3xl mx-auto px-4 pt-10 pb-7">
          <Countdown trip={trip} className="mb-3" />
          <div className="flex items-start gap-3">
            <span className="text-4xl drop-shadow" aria-hidden>{country?.flag ?? '🌍'}</span>
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-black text-white break-keep [overflow-wrap:anywhere]" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.7)' }}>{trip.name}</h1>
              <p className="text-sm text-white mt-1" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>
                {[where(trip), rangeLabel(trip), lengthLabel(dayCount)].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <ul className="flex flex-wrap items-center gap-2 mt-4 text-xs text-white">
            <li className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 border border-white/20">
              {pub.authorPicture
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={pub.authorPicture} alt="" width={16} height={16} className="w-4 h-4 rounded-full" referrerPolicy="no-referrer" />
                : <span aria-hidden>👤</span>}
              {pub.authorName}
            </li>
            <li className="px-2.5 py-1 rounded-full bg-black/45 border border-white/20">활동 {trip.activities.length}개</li>
            {total && <li className="px-2.5 py-1 rounded-full bg-black/45 border border-white/20">적어 둔 비용 {total}</li>}
          </ul>
          <TakeTripButton shareId={pub.id} shared={trip} className="mt-5" />
          <p className="mt-2 text-xs text-white/90" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.8)' }}>로그인 없이 담아서 내 여행에 맞게 고칠 수 있어요.</p>
        </div>
      </section>

      <main className="max-w-3xl mx-auto px-4 py-6 space-y-4">
        {days.length > 4 && (
          <nav aria-label="날짜로 이동" className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4">
            {days.map(d => (
              <a key={d} href={`#day-${d}`} className="shrink-0 min-w-10 text-center text-sm px-3 py-2 rounded-lg border border-slate-700 text-slate-200 hover:bg-slate-800">{d}일</a>
            ))}
          </nav>
        )}

        {days.length === 0 && <p className="text-center text-slate-400 py-16">아직 넣은 활동이 없는 일정이에요.</p>}

        {days.map(d => {
          const list = activitiesOn(trip.activities, d);
          const routes = dayRouteUrls(list, city);
          const date = dateLabel(dateOfDay(trip, d));
          return (
            <section key={d} id={`day-${d}`} className="scroll-mt-20 bg-slate-800/80 border border-slate-700/60 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <h2 className="text-base font-bold text-indigo-200">Day {d}{date && <span className="ml-2 text-sm font-normal text-slate-300">{date}</span>}</h2>
                {routes.map((href, i) => (
                  <a key={href} href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-xs px-3 py-1.5 rounded-full border border-indigo-500/50 text-indigo-200 hover:bg-indigo-900/30 transition-colors">
                    🗺️ 구글 지도 동선{routes.length > 1 ? ` ${i + 1}` : ''} ↗
                  </a>
                ))}
              </div>
              <ol className="space-y-4">
                {list.map((a, i) => (
                  <li key={a.id} className="flex gap-3">
                    <span className="shrink-0 w-6 h-6 rounded-full bg-indigo-600/40 border border-indigo-400/50 text-indigo-100 text-[11px] font-bold flex items-center justify-center mt-0.5" aria-hidden>{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        {timeLabel(a) && <span className="text-xs text-slate-300 tabular-nums">{timeLabel(a)}</span>}
                        <h3 className="text-sm font-semibold text-slate-50 min-w-0 break-keep [overflow-wrap:anywhere]">{a.title}</h3>
                        {a.cost > 0 && <span className="text-xs text-emerald-200">{money(a.cost, a.currency)}</span>}
                      </div>
                      {hasPlace(a) && (
                        <a href={placeUrl(a, city)} target="_blank" rel="noopener noreferrer nofollow" className="inline-block max-w-full text-xs text-slate-300 underline decoration-slate-600 underline-offset-2 hover:text-indigo-200 mt-1 break-keep [overflow-wrap:anywhere]">
                          📍 {a.location && !a.title.includes(a.location) ? a.location : '지도에서 보기'} ↗
                        </a>
                      )}
                      {a.transportMode && <p className="text-xs text-sky-300 mt-1">🚌 {a.transportMode}</p>}
                      {a.menuItems && a.menuItems.length > 0 && <p className="text-xs text-amber-200 mt-1">🍽️ {a.menuItems.join(', ')}</p>}
                      {a.notes && <p className="text-xs text-slate-300 mt-1 leading-relaxed whitespace-pre-wrap break-keep [overflow-wrap:anywhere]">{a.notes}</p>}
                      {a.link && <a href={a.link} target="_blank" rel="noopener noreferrer nofollow" className="inline-block text-xs text-indigo-300 underline underline-offset-2 mt-1">관련 페이지 ↗</a>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}

        {trip.notes && (
          <section className="bg-slate-800/60 border border-slate-700/60 rounded-2xl p-4 sm:p-5">
            <h2 className="text-sm font-bold text-slate-200 mb-2">메모</h2>
            <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap break-keep [overflow-wrap:anywhere]">{trip.notes}</p>
          </section>
        )}

        <footer className="text-center pt-4 pb-12 space-y-3">
          {updated && <p className="text-xs text-slate-400">{updated}에 공유된 일정이에요. 금액과 시간은 만든 사람이 적은 값이에요.</p>}
          <Link href={newTripHref({ country: trip.countryCode, city, nights: dayCount - 1 })} className="inline-flex items-center px-4 py-2.5 rounded-xl border border-slate-600 hover:bg-slate-800 text-slate-100 text-sm font-semibold">나도 일정 만들기</Link>
        </footer>
      </main>
    </div>
  );
}
