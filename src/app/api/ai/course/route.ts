import { fromOtherSite, readJson, reply, retryLater, tooMany } from '@/lib/api/http';
import { hashed, keep, recall } from '@/lib/api/store';
import { makeCourse, ownCourse, readWish, wishKey, type Wish } from '@/lib/ai/course';
import { AiError, type AiFailure } from '@/lib/ai/gateway';
import type { CourseOption, CourseResponse } from '@/lib/ai/course-types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Three course ideas for some days of a trip.
//   POST { countryCode, city?, tripName?, request?, dayFrom, dayTo, startDate?, travelers?, pace?, existing?, fresh? }
//   200 { ok, source: 'ai' | 'curated', options, code?, missingDays?, error?, retryAfter? }
//        code PARTIAL: some days are missing
//        code QUOTA | TIMEOUT | UNAVAILABLE: the AI did not answer, options is the basic course (maybe empty)
//        missingDays: days that were asked for and that at least one option does not have (each option lists its own)
//   400 BAD_REQUEST, 403 FORBIDDEN, 413 TOO_LARGE, 429 LIMIT with retryAfter
// Up to 14 days at once. `fresh: true` asks again instead of repeating a
// stored answer for the same wishes.

const KEEP_SEC = 3 * 86400;
const PER_VISITOR = 15;

const CODES: Record<AiFailure, 'QUOTA' | 'TIMEOUT' | 'UNAVAILABLE'> = {
  quota: 'QUOTA', timeout: 'TIMEOUT', none: 'UNAVAILABLE', bad: 'UNAVAILABLE', down: 'UNAVAILABLE',
};
const WHY: Record<AiFailure, string> = {
  none: 'AI 추천을 지금 쓸 수 없어요.',
  quota: '오늘 쓸 수 있는 AI 추천을 다 썼어요.',
  timeout: 'AI 답이 너무 늦어져요.',
  bad: 'AI 답을 읽지 못했어요.',
  down: 'AI가 지금 응답하지 않아요.',
};

const refuse = (error: string, code: string, status: number) => reply({ ok: false, source: 'ai', options: [], error, code }, { status });

/** Notes on every option which days it does not have, and returns them together. */
function gaps(options: CourseOption[], days: number[]): number[] {
  for (const o of options) {
    const own = days.filter(d => !o.days.some(x => x.day === d));
    if (own.length) o.missingDays = own;
  }
  return days.filter(d => options.some(o => o.missingDays?.includes(d)));
}

function instead(w: Wish, e: unknown): CourseResponse {
  const { kind, retryAfter } = e instanceof AiError ? e : new AiError('down');
  const options = ownCourse(w);
  const missingDays = gaps(options, w.days);
  const why = kind === 'quota' && retryAfter > 0 && retryAfter <= 300 ? '지금 AI 추천을 찾는 사람이 많아요.' : WHY[kind];
  return {
    ok: options.length > 0,
    source: 'curated',
    options,
    error: `${why} ${options.length ? '대신 기본 코스를 보여드려요.' : '잠시 후 다시 시도해 주세요.'}`,
    code: CODES[kind],
    ...(missingDays.length ? { missingDays } : {}),
    ...(retryAfter ? { retryAfter } : {}),
  };
}

export async function POST(req: Request) {
  if (fromOtherSite(req)) return refuse('이 사이트에서만 쓸 수 있어요.', 'FORBIDDEN', 403);
  const body = await readJson(req, 20_000);
  if (!body.ok) return refuse('요청을 읽지 못했어요.', body.status === 413 ? 'TOO_LARGE' : 'BAD_REQUEST', body.status);
  const w = readWish(body.value);
  if (!w) return refuse('지원하지 않는 나라예요.', 'BAD_REQUEST', 400);
  const fresh = (body.value as { fresh?: unknown }).fresh === true;

  const key = hashed('course', wishKey(w));
  if (!fresh) {
    const known = await recall<CourseResponse>(key);
    if (known) return reply(known);
  }
  const wait = tooMany('ai', req, PER_VISITOR, 3600);
  if (wait) return retryLater({ ok: false, source: 'ai', options: [], code: 'LIMIT', error: `한 시간에 요청할 수 있는 횟수를 넘었어요. ${Math.ceil(wait / 60)}분 뒤에 다시 시도해 주세요.` }, 429, wait);

  let answer: CourseResponse;
  let used: string | undefined;
  try {
    const { options, model, failed } = await makeCourse(w, Date.now() + 52_000, req);
    used = model;
    const missingDays = gaps(options, w.days);
    if (missingDays.length) {
      answer = {
        ok: true, source: 'ai', options, missingDays, code: 'PARTIAL',
        error: `Day ${missingDays.join(', ')}은 만들지 못했어요. 그 날만 골라 다시 요청해 주세요.`,
        ...(failed?.retryAfter ? { retryAfter: failed.retryAfter } : {}),
      };
    } else {
      answer = { ok: true, source: 'ai', options };
      await keep(key, answer, KEEP_SEC);
    }
  } catch (e) {
    if (!(e instanceof AiError)) console.error('[ai-course]', (e as Error)?.message);
    answer = instead(w, e);
  }
  // Which model answered is for the owner's log, visitors have no use for it.
  console.log(JSON.stringify({ evt: 'ai_course', source: answer.source, code: answer.code, model: used, country: w.country.code, days: w.days.length }));
  return reply(answer);
}