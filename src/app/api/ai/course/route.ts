import { NextResponse } from 'next/server';
import { getCountryByCode } from '@/lib/travel-data';
import { RECOMMENDED_PLACES } from '@/lib/recommended-places';
import { citiesOfCountry } from '@/lib/destinations';
import { chatJSON, providers } from '@/lib/ai/gateway';
import { cacheGet, cacheSet } from '@/lib/live/cache';
import type { CourseOption, CourseRequest, CourseResponse, CourseItem } from '@/lib/ai/course-types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Light abuse guard per instance.
const hits = new Map<string, number[]>();
function limited(ip: string): boolean {
  const now = Date.now();
  const arr = (hits.get(ip) ?? []).filter(t => now - t < 3600_000);
  arr.push(now);
  hits.set(ip, arr);
  return arr.length > 20;
}

const PACE: Record<string, string> = {
  relaxed: '하루 3~4곳, 이동 적게, 카페·휴식 시간 포함',
  normal: '하루 4~5곳, 식사 2~3번 포함',
  packed: '하루 5~7곳, 아침 일찍 시작해 야경까지',
};

const SYSTEM = `너는 한국인 자유여행자를 위한 여행 코스 플래너다.
반드시 실제로 존재하고 현재 운영 중인 잘 알려진 장소만 추천한다. 확실하지 않은 가게 이름은 지어내지 말고, 그럴 땐 "OO 시장 먹거리"처럼 지역·종류로 쓴다.
같은 날 일정은 서로 가까운 동네끼리 묶고, 시간 순서와 이동 시간이 현실적이어야 한다. 하루 안에 다른 도시로 장거리 이동하지 않는다. 세 코스 모두 같은 도시(지역) 안에서 컨셉만 다르게 짠다.
비용은 1인 기준 현지 통화 숫자(대략)로, 무료면 0.
출력은 JSON 객체 하나만. 설명 문장 금지.`;

function schemaText(days: number[], currency: string) {
  return `{
  "options": [
    {
      "title": "코스 이름 (12자 내외)",
      "concept": "이 코스의 차별점 한 문장",
      "tags": ["미식", "야경"],
      "days": [
        { "day": ${days[0]}, "area": "동네", "theme": "그날 테마",
          "items": [
            { "time": "09:00", "title": "한국어 장소명", "titleLocal": "현지어 또는 영문 공식명", "type": "activity|food|transport|other",
              "area": "동네", "durationMin": 90, "cost": 0, "currency": "${currency}", "tip": "한 줄 팁", "searchQuery": "지도 검색어(영문/현지어 + 도시)" }
          ] }
      ]
    }
  ]
}
- options는 정확히 3개, 서로 컨셉이 확실히 달라야 한다.
- 각 option의 days는 day ${days.join(', ')} 를 모두 포함한다.`;
}

function curatedFallback(req: CourseRequest): CourseOption[] {
  const country = getCountryByCode(req.countryCode);
  const places = RECOMMENDED_PLACES[req.countryCode] ?? [];
  const acts = places.filter(p => p.type === 'activity');
  const foods = places.filter(p => p.type === 'food');
  if (!acts.length && !foods.length) return [];
  const days: number[] = [];
  for (let d = req.dayFrom; d <= req.dayTo; d++) days.push(d);
  const slots = ['10:00', '12:30', '14:30', '18:30'];
  let ai = 0, fi = 0;
  return [{
    id: 'curated',
    title: `${country?.nameKR ?? ''} 트립비 추천 코스`,
    concept: 'AI 연결이 안 될 때 보여주는 트립비 큐레이션 장소 기반 기본 코스예요.',
    tags: ['기본'],
    days: days.map(day => ({
      day,
      items: slots.map((time, i): CourseItem | null => {
        const p = i === 1 || i === 3 ? foods[fi++ % Math.max(1, foods.length)] : acts[ai++ % Math.max(1, acts.length)];
        if (!p) return null;
        return { time, title: p.name, titleLocal: p.nameLocal, type: p.type === 'food' ? 'food' : 'activity', area: p.city, cost: p.costLocal, currency: p.currency, tip: p.description, searchQuery: `${p.nameLocal} ${p.city}` };
      }).filter((x): x is CourseItem => x !== null),
    })),
  }];
}

function sanitize(raw: unknown, req: CourseRequest, currency: string): CourseOption[] {
  const opts = (raw as { options?: unknown[] })?.options;
  if (!Array.isArray(opts)) return [];
  const types = new Set(['food', 'activity', 'transport', 'other']);
  return opts.slice(0, 3).map((o, oi) => {
    const op = o as Record<string, unknown>;
    const days = (Array.isArray(op.days) ? op.days : []).map(d => {
      const dd = d as Record<string, unknown>;
      const day = Math.round(Number(dd.day));
      const items = (Array.isArray(dd.items) ? dd.items : []).map(it => {
        const x = it as Record<string, unknown>;
        const t = String(x.type ?? 'activity');
        return {
          time: /^\d{1,2}:\d{2}$/.test(String(x.time ?? '')) ? String(x.time).padStart(5, '0') : '',
          title: String(x.title ?? '').slice(0, 80),
          titleLocal: x.titleLocal ? String(x.titleLocal).slice(0, 100) : undefined,
          type: (types.has(t) ? t : 'activity') as CourseItem['type'],
          area: x.area ? String(x.area).slice(0, 40) : undefined,
          durationMin: Number(x.durationMin) > 0 ? Math.round(Number(x.durationMin)) : undefined,
          cost: Number(x.cost) >= 0 ? Math.round(Number(x.cost)) : 0,
          currency: currency,
          tip: x.tip ? String(x.tip).slice(0, 140) : undefined,
          searchQuery: x.searchQuery ? String(x.searchQuery).slice(0, 120) : undefined,
        } as CourseItem;
      }).filter(i => i.title);
      return { day, area: dd.area ? String(dd.area) : undefined, theme: dd.theme ? String(dd.theme) : undefined, items };
    }).filter(d => d.day >= req.dayFrom && d.day <= req.dayTo && d.items.length);
    return {
      id: `opt-${oi + 1}`,
      title: String(op.title ?? `코스 ${oi + 1}`).slice(0, 40),
      concept: String(op.concept ?? '').slice(0, 160),
      tags: Array.isArray(op.tags) ? op.tags.map(String).slice(0, 4) : [],
      days,
    };
  }).filter(o => o.days.length);
}

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'anon';
  if (limited(ip)) return NextResponse.json({ ok: false, error: '잠시 후 다시 시도해 주세요 (요청이 너무 많아요).', options: [], source: 'ai' }, { status: 429 });

  let body: CourseRequest;
  try { body = await req.json(); } catch { return NextResponse.json({ ok: false, error: 'bad json', options: [], source: 'ai' }, { status: 400 }); }
  const country = getCountryByCode(String(body.countryCode ?? ''));
  if (!country) return NextResponse.json({ ok: false, error: 'unknown country', options: [], source: 'ai' }, { status: 400 });
  const dayFrom = Math.max(1, Math.round(Number(body.dayFrom) || 1));
  const dayTo = Math.min(dayFrom + 3, Math.max(dayFrom, Math.round(Number(body.dayTo) || dayFrom)));
  const request = String(body.request ?? '').slice(0, 500);
  const r: CourseRequest = { ...body, dayFrom, dayTo, request };
  const days: number[] = [];
  for (let d = dayFrom; d <= dayTo; d++) days.push(d);

  const cacheKey = 'ai-course:' + JSON.stringify([country.code, r.city ?? '', request, dayFrom, dayTo, r.pace ?? 'normal', r.travelers ?? 1, r.startDate ?? '', (r.existing ?? []).slice(0, 20)]);
  const hit = await cacheGet<CourseResponse>(cacheKey);
  if (hit && Date.now() - hit.at < 24 * 3600_000) return NextResponse.json(hit.v);

  const hasAI = providers(req).length > 0;
  const cities = (country.cities ?? citiesOfCountry(country.code).map(c => c.nameKR)).join(', ');
  const curated = (RECOMMENDED_PLACES[country.code] ?? []).filter(p => p.type !== 'transport').map(p => `${p.name}(${p.city})`).join(', ');
  const month = r.startDate ? Number(r.startDate.slice(5, 7)) : null;
  const user = [
    `나라: ${country.nameKR} (${country.name}), 통화: ${country.currency}`,
    r.tripName ? `여행 이름: ${String(r.tripName).slice(0, 60)} (도시·테마 힌트로 사용)` : '',
    r.city ? `도시: ${r.city}` : `도시 미지정 — 여행 이름에 도시가 있으면 그 도시로, 없으면 다음 중 기간에 맞는 한 도시(또는 인접 도시)로: ${cities}`,
    `일정: Day ${dayFrom}~${dayTo}${r.startDate ? ` (여행 시작일 ${r.startDate}${month ? `, ${month}월` : ''})` : ''}`,
    `인원: ${r.travelers ?? 1}명, 페이스: ${PACE[r.pace ?? 'normal']}`,
    `원하는 코스: ${request || '처음 가는 사람에게 좋은 대표 코스'}`,
    r.existing?.length ? `이미 일정에 있는 곳(중복 금지): ${r.existing.slice(0, 20).join(', ')}` : '',
    curated ? `참고할 수 있는 검증된 장소(꼭 쓸 필요는 없음): ${curated}` : '',
    '',
    '출력 형식:',
    schemaText(days, country.currency),
  ].filter(Boolean).join('\n');

  let resp: CourseResponse;
  if (!hasAI) {
    resp = { ok: true, source: 'curated', options: curatedFallback(r), error: 'AI 연결 정보가 없어 기본 코스를 보여줘요.', detail: 'no token' } as CourseResponse;
  } else {
    try {
      const { data, model } = await chatJSON<unknown>({ req, system: SYSTEM, user, maxTokens: 7000 });
      const options = sanitize(data, r, country.currency);
      resp = options.length
        ? { ok: true, source: 'ai', model, options }
        : { ok: true, source: 'curated', options: curatedFallback(r), error: 'AI 결과를 읽지 못해 기본 코스를 보여줘요.' };
    } catch (e) {
      console.warn('[ai-course] failed', (e as Error).message);
      resp = { ok: true, source: 'curated', options: curatedFallback(r), error: 'AI가 지금 응답하지 않아 기본 코스를 보여줘요.', detail: (e as Error).message.split(':')[0].slice(0, 60) } as CourseResponse;
    }
  }
  if (resp.source === 'ai') await cacheSet(cacheKey, resp, 3 * 86400);
  console.log(JSON.stringify({ evt: 'ai_course', source: resp.source, model: resp.model, country: country.code, days: days.length }));
  return NextResponse.json(resp);
}
