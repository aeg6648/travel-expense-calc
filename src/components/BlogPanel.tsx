'use client';

import { useEffect, useState } from 'react';
import { useNear } from '@/lib/home/useNear';

interface BlogPost {
  title: string;
  link: string;
  description: string;
  bloggerName: string;
  postDate: string;
}
interface MentionedPlace { name: string; count: number }
interface Found { key: string; posts: BlogPost[] | null; about: string; places: MentionedPlace[] }

interface Props {
  countryName: string;
  /** Chosen city, by its Korean name. */
  cityName?: string;
}

const SHOWN = 5;

async function ask(url: string, signal: AbortSignal): Promise<Record<string, unknown> | null> {
  try {
    const answer = (await (await fetch(url, { signal })).json()) as Record<string, unknown> | null;
    return answer?.error ? null : answer;
  } catch {
    return null;
  }
}
const listIn = <T,>(answer: Record<string, unknown> | null, field: string) => (Array.isArray(answer?.[field]) ? (answer[field] as T[]) : null);

/**
 * Naver blog posts about the cost of a trip, and the places those posts name.
 *
 * There used to be a list of Google places here as well. Google answers every
 * request with REQUEST_DENIED since billing is off, so it could never show
 * anything but its loading animation (removed 2026-12-24).
 */
export default function BlogPanel({ countryName, cityName }: Props) {
  const [box, near] = useNear();
  const [found, setFound] = useState<Found | null>(null);
  const [tries, setTries] = useState(0);
  const [openFor, setOpenFor] = useState('');
  const place = cityName ?? countryName;
  const key = `${place}|${tries}`;
  const ready = found?.key === key ? found : null;

  useEffect(() => {
    if (!near) return;
    const stop = new AbortController();
    const query = new URLSearchParams({ country: countryName });
    if (cityName) query.set('city', cityName);
    void Promise.all([
      ask(`/api/naver-blogs?${query}`, stop.signal),
      ask(`/api/places/mentioned?${query}`, stop.signal),
    ]).then(([blogs, mentioned]) => {
      if (stop.signal.aborted) return;
      setFound({
        key,
        posts: listIn<BlogPost>(blogs, 'items'),
        // The route says which place it searched for when it is not the country.
        about: typeof blogs?.about === 'string' ? blogs.about : countryName,
        places: listIn<MentionedPlace>(mentioned, 'places') ?? [],
      });
    });
    return () => stop.abort();
  }, [near, key, countryName, cityName]);

  const posts = ready?.posts ?? [];
  const failed = ready !== null && ready.posts === null;
  const open = openFor === place;

  return (
    <section ref={box} aria-label={`${place} 여행 블로그`} className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">다녀온 사람들은 얼마 썼을까</h3>
        <p className="text-xs text-slate-400">네이버 블로그에서 “{ready?.about ?? place} 여행 경비”로 찾은 글이에요.</p>
      </div>

      {!ready && (
        <div role="status" className="space-y-2">
          <span className="sr-only">블로그 글을 찾고 있어요</span>
          {[1, 2, 3].map(i => (
            <div key={i} aria-hidden className="animate-pulse space-y-2 p-3 rounded-xl bg-slate-700/30">
              <div className="h-3 bg-slate-700 rounded w-3/4" />
              <div className="h-2 bg-slate-700/50 rounded w-full" />
            </div>
          ))}
        </div>
      )}

      {ready && posts.length > 0 && (
        <div className="space-y-2">
          {(open ? posts : posts.slice(0, SHOWN)).map(post => (
            <a
              key={post.link}
              data-u="blog_open"
              href={post.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-3 rounded-xl bg-slate-700/30 hover:bg-slate-700/60 border border-slate-700/40 hover:border-slate-600 transition-colors group"
            >
              <span className="block text-sm font-medium text-slate-100 group-hover:text-indigo-300 transition-colors line-clamp-2">{post.title}</span>
              <span className="block text-xs text-slate-300 mt-1 line-clamp-2">{post.description}</span>
              <span className="block text-xs text-slate-400 mt-1.5">
                {post.bloggerName}{post.postDate?.length === 8 && ` · ${post.postDate.slice(0, 4)}.${post.postDate.slice(4, 6)}.${post.postDate.slice(6)}`}
              </span>
            </a>
          ))}
          {posts.length > SHOWN && (
            <button
              type="button"
              data-u={open ? undefined : 'blog_more'}
              aria-expanded={open}
              onClick={() => setOpenFor(open ? '' : place)}
              className="w-full h-11 rounded-xl border border-slate-700/60 text-xs text-slate-200 hover:text-white hover:border-slate-500 transition-colors"
            >
              {open ? '접기' : `블로그 글 ${posts.length - SHOWN}개 더 보기`}
            </button>
          )}
        </div>
      )}

      {ready && posts.length === 0 && (
        <p className="text-xs text-slate-300 leading-relaxed">
          {failed ? '지금은 블로그 글을 불러오지 못했어요. ' : '맞는 글을 찾지 못했어요. '}
          {failed && <button type="button" onClick={() => setTries(n => n + 1)} className="py-1 mr-2 text-indigo-300 underline underline-offset-2">다시 불러오기</button>}
          <a href={`https://search.naver.com/search.naver?where=blog&query=${encodeURIComponent(`${place} 여행 경비`)}`} target="_blank" rel="noopener noreferrer" className="inline-block py-1 text-indigo-300 underline underline-offset-2">네이버에서 찾기</a>
        </p>
      )}

      {ready && ready.places.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-slate-700/50">
          <p className="text-xs text-slate-300">{place} 여행 글에 자주 나온 장소 <span className="text-slate-400">(숫자는 글 수, 누르면 지도)</span></p>
          <div className="flex flex-wrap gap-1.5">
            {ready.places.map(spot => (
              <a
                key={spot.name}
                data-u="spot_open" data-v="blog"
                href={`https://www.google.com/maps/search/${encodeURIComponent(`${spot.name} ${place}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 h-8 rounded-full border border-emerald-600/50 bg-emerald-900/20 text-xs text-emerald-200 hover:border-emerald-400"
              >
                {spot.name} <span className="text-emerald-300/90">{spot.count}</span>
              </a>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}