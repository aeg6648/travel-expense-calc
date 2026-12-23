'use client';

import { useEffect, useState } from 'react';
import { Country } from '@/types/travel';
import { useLang } from '@/context/LangContext';

interface BlogPost {
  title: string;
  link: string;
  description: string;
  bloggerName: string;
  postDate: string;
}

interface GPlace {
  placeId: string;
  name: string;
  address: string;
  rating?: number;
  userRatingsTotal?: number;
  types: string[];
  photoRef?: string | null;
}

interface MentionedPlace {
  name: string;
  count: number;
}

interface Props {
  country: Country;
  duration: number;
  selectedCity?: string | null;
}

export default function BlogPanel({ country, duration, selectedCity }: Props) {
  const { t } = useLang();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [noApi, setNoApi] = useState(false);
  const [gPlaces, setGPlaces] = useState<GPlace[]>([]);
  const [gLoading, setGLoading] = useState(false);
  const [mentioned, setMentioned] = useState<MentionedPlace[]>([]);
  const [mLoading, setMLoading] = useState(false);
  // The search returns up to 16 posts; five keep the panel short on a phone.
  const [showAllPosts, setShowAllPosts] = useState(false);

  useEffect(() => {
    setLoading(true);
    setPosts([]);
    setNoApi(false);
    setShowAllPosts(false);
    fetch(`/api/naver-blogs?country=${encodeURIComponent(country.nameKR)}`)
      .then(r => r.json())
      .then(data => {
        if (data.error === 'NAVER_API_KEY_MISSING') setNoApi(true);
        else setPosts(data.items || []);
      })
      .catch(() => setNoApi(true))
      .finally(() => setLoading(false));
  }, [country.nameKR]);

  useEffect(() => {
    const q = selectedCity ? `${selectedCity} 여행 관광지` : `${country.nameKR} 여행 관광지`;
    setGLoading(true);
    setGPlaces([]);
    fetch(`/api/places?q=${encodeURIComponent(q)}&lang=${typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'ko'}`)
      .then(r => r.json())
      .then(data => setGPlaces(data.places || []))
      .catch(() => {})
      .finally(() => setGLoading(false));
  }, [country.nameKR, selectedCity]);

  useEffect(() => {
    setMLoading(true);
    setMentioned([]);
    const params = new URLSearchParams({ country: country.nameKR });
    if (selectedCity) params.set('city', selectedCity);
    fetch(`/api/places/mentioned?${params.toString()}`)
      .then(r => r.json())
      .then(data => setMentioned(data.places || []))
      .catch(() => {})
      .finally(() => setMLoading(false));
  }, [country.nameKR, selectedCity]);

  return (
    <div className="bg-slate-800 rounded-2xl p-4 border border-slate-700/60 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-100">블로그·장소 (실시간 검색)</h3>
        <p className="text-[11px] text-slate-500">네이버 블로그 검색과 지도 검색 결과를 그대로 보여줘요.</p>
      </div>

      {(mLoading || mentioned.length > 0) && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full bg-emerald-500/80" />
            블로그에서 자주 언급된 장소
          </p>
          {mLoading && (
            <div className="animate-pulse space-y-1.5 p-3 rounded-xl bg-slate-700/30">
              <div className="h-3 bg-slate-700 rounded w-2/3" />
              <div className="h-2 bg-slate-700/50 rounded w-1/2" />
            </div>
          )}
          <div className="flex flex-wrap gap-1.5">
            {mentioned.map(place => {
              const maxCount = mentioned[0]?.count ?? 1;
              const intensity = Math.max(0.4, Math.min(1, place.count / maxCount));
              const q = encodeURIComponent(`${place.name} ${selectedCity || country.nameKR}`);
              return (
                <a
                  key={place.name}
                  data-u="spot_open" data-v="blog"
                  href={`https://www.google.com/maps/search/${q}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs transition-all hover:scale-[1.04]"
                  style={{
                    backgroundColor: `rgba(16,185,129,${0.08 + 0.12 * intensity})`,
                    borderColor: `rgba(16,185,129,${0.25 + 0.25 * intensity})`,
                    color: `rgba(110,231,183,${0.75 + 0.25 * intensity})`,
                  }}
                >
                  <span className="font-medium">{place.name}</span>
                  <span className="text-[10px] opacity-70">×{place.count}</span>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {(gLoading || gPlaces.length > 0) && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-full bg-blue-500/80" />
            {t.googlePlacesHeader}
          </p>
          {gLoading && (
            <div className="animate-pulse space-y-1.5 p-3 rounded-xl bg-slate-700/30">
              <div className="h-3 bg-slate-700 rounded w-2/3" />
              <div className="h-2 bg-slate-700/50 rounded w-1/2" />
            </div>
          )}
          <div className="flex flex-col gap-2">
            {gPlaces.map(place => (
              <a
                key={place.placeId}
                data-u="spot_open" data-v="map"
                href={`https://www.google.com/maps/place/?q=place_id:${place.placeId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block p-3 rounded-xl bg-slate-700/30 hover:bg-slate-700/60 border border-slate-700/40 hover:border-blue-600/40 transition-colors group"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-slate-200 group-hover:text-blue-300 transition-colors leading-tight">
                    {place.name}
                  </p>
                  {place.rating != null && (
                    <span className="shrink-0 text-[11px] font-semibold text-amber-400 flex items-center gap-0.5">
                      ★ {place.rating.toFixed(1)}
                      {place.userRatingsTotal != null && (
                        <span className="text-[10px] text-slate-500 font-normal ml-0.5">
                          ({place.userRatingsTotal.toLocaleString()})
                        </span>
                      )}
                    </span>
                  )}
                </div>
                {place.address && (
                  <p className="text-[10px] text-slate-500 mt-0.5 line-clamp-1">{place.address}</p>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      {!loading && posts.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          <p className="text-[11px] text-slate-400 font-medium">{t.naverBlogsHeader}</p>
          {(showAllPosts ? posts : posts.slice(0, 5)).map((post, i) => (
            <a
              key={i}
              data-u="blog_open"
              href={post.link}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-3 rounded-xl bg-slate-700/30 hover:bg-slate-700/60 border border-slate-700/40 hover:border-slate-600 transition-colors group"
            >
              <p className="text-xs font-medium text-slate-200 group-hover:text-indigo-300 transition-colors line-clamp-2">
                {post.title}
              </p>
              <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{post.description}</p>
              <div className="flex items-center gap-2 mt-1.5">
                <span className="text-[10px] text-slate-500">{post.bloggerName}</span>
                <span className="text-[10px] text-slate-600">·</span>
                <span className="text-[10px] text-slate-500">
                  {post.postDate ? `${post.postDate.slice(0, 4)}.${post.postDate.slice(4, 6)}.${post.postDate.slice(6)}` : ''}
                </span>
              </div>
            </a>
          ))}
          {posts.length > 5 && (
            <button
              type="button"
              data-u={showAllPosts ? undefined : 'blog_more'}
              onClick={() => setShowAllPosts(v => !v)}
              className="w-full py-2.5 rounded-xl border border-slate-700/60 text-xs text-slate-300 hover:text-white hover:border-slate-500 transition-colors"
            >
              {showAllPosts ? '접기' : `블로그 글 ${posts.length - 5}개 더 보기`}
            </button>
          )}
        </div>
      )}

      {loading && (
        <div className="space-y-2 pt-2 border-t border-slate-700/50">
          <p className="text-[11px] text-slate-400">{t.loadingBlogs}</p>
          {[1, 2].map(i => (
            <div key={i} className="animate-pulse space-y-1.5 p-3 rounded-xl bg-slate-700/30">
              <div className="h-3 bg-slate-700 rounded w-3/4" />
              <div className="h-2 bg-slate-700/50 rounded w-full" />
            </div>
          ))}
        </div>
      )}

      {noApi && (
        <p className="text-[10px] text-slate-500 pt-1">
          {t.naverApiHint}
        </p>
      )}
    </div>
  );
}
