// LLM client (OpenAI-compatible chat completions).
// Providers, in order:
//   1) Google Gemini API      — GEMINI_API_KEY (free tier, used by default)
//   2) Vercel AI Gateway      — AI_GATEWAY_API_KEY or the deployment OIDC token
//                               (needs a card on file in Vercel to unlock credits)
// Each model has its own free quota, so the next one is tried when one is
// used up, broken or silent. Callers only ever see an AiError, never the
// provider's own message.

import { noteFailure, type Failure, type Service } from '@/lib/usage/store';

interface Provider { name: Service & ('gemini' | 'vercel-gateway'); endpoint: string; token: string; models: string[] }

export type AiFailure = 'none' | 'quota' | 'timeout' | 'bad' | 'down';

export class AiError extends Error {
  /** `retryAfter`: seconds the provider asked for, 0 when it did not say. */
  constructor(readonly kind: AiFailure, readonly retryAfter = 0) {
    super(`ai ${kind}`);
  }
}

export function providers(req?: Request): Provider[] {
  const out: Provider[] = [];
  if (process.env.GEMINI_API_KEY) {
    out.push({
      name: 'gemini',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      token: process.env.GEMINI_API_KEY,
      models: (process.env.GEMINI_MODELS || 'gemini-flash-lite-latest,gemini-3.5-flash-lite').split(',').map(s => s.trim()).filter(Boolean),
    });
  }
  const gw = process.env.AI_GATEWAY_API_KEY || req?.headers.get('x-vercel-oidc-token') || process.env.VERCEL_OIDC_TOKEN;
  if (gw) {
    out.push({
      name: 'vercel-gateway',
      endpoint: 'https://ai-gateway.vercel.sh/v1/chat/completions',
      token: gw,
      models: (process.env.AI_COURSE_MODELS || 'google/gemini-3.5-flash-lite').split(',').map(s => s.trim()).filter(Boolean),
    });
  }
  return out;
}

// ── Reading the answer ──────────────────────────────────────────

/** Closes what a cut-off answer left open, after its last complete object or list. */
function closeCut(s: string): { v: unknown; cut: boolean } {
  const open: string[] = [];
  let quoted = false;
  let safe = -1;
  let rest: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '\\') i++;
      else if (c === '"') quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === '{' || c === '[') open.push(c === '{' ? '}' : ']');
    else if (c === '}' || c === ']') {
      if (open.pop() !== c) throw new Error('unbalanced');
      safe = i + 1;
      if (!open.length) return { v: JSON.parse(s.slice(0, safe)), cut: false };
      rest = [...open].reverse();
    }
  }
  if (safe < 0) throw new Error('nothing complete');
  return { v: JSON.parse(s.slice(0, safe) + rest.join('')), cut: true };
}

/** The JSON in a model's answer, whether or not it added words, code fences or stopped halfway. */
export function readAnswer(content: string): { v: unknown; cut: boolean } {
  const start = content.search(/[{[]/);
  if (start < 0) throw new AiError('bad');
  const s = content.slice(start);
  let out: { v: unknown; cut: boolean };
  try {
    out = { v: JSON.parse(s), cut: false };
  } catch {
    try {
      out = closeCut(s);
    } catch {
      try {
        out = closeCut(s.replace(/,(\s*[}\]])/g, '$1'));
      } catch {
        throw new AiError('bad');
      }
    }
  }
  return Array.isArray(out.v) ? { ...out, v: { options: out.v } } : out;
}

// ── Asking ──────────────────────────────────────────────────────

const RANK: Record<AiFailure, number> = { none: 0, down: 1, bad: 2, timeout: 3, quota: 4 };
/** How /usage counts them. */
const COUNTED: Record<AiFailure, Failure> = { none: 'down', down: 'down', bad: 'bad', timeout: 'timeout', quota: 'busy' };

// After a silent provider the next visitors get a shorter wait before the fallback.
let slowUntil = 0;

/**
 * Asks for JSON until `until` (a time in ms). `cut`: the answer was cut off and
 * its complete part is returned. Throws an AiError.
 */
export async function chatJSON<T>(opts: {
  req?: Request;
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
  until?: number;
}): Promise<{ data: T; model: string; cut: boolean }> {
  const list = providers(opts.req);
  if (!list.length) throw new AiError('none');
  const until = opts.until ?? Date.now() + 55_000;
  const each = Math.min(opts.timeoutMs ?? 40_000, Date.now() < slowUntil ? 20_000 : 60_000);
  let failed = null as AiError | null;
  const note = (e: AiError) => { if (!failed || RANK[e.kind] > RANK[failed.kind]) failed = e; };

  for (const p of list) {
    for (const model of p.models) {
      const left = until - Date.now();
      // A second model needs a real chance, otherwise the visitor only waits longer.
      if (left < (failed ? 8000 : 1500)) break;
      try {
        const res = await fetch(p.endpoint, {
          method: 'POST',
          headers: { Authorization: `Bearer ${p.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: opts.system },
              { role: 'user', content: opts.user },
            ],
            temperature: 0.7,
            max_tokens: opts.maxTokens ?? 6000,
            response_format: { type: 'json_object' },
          }),
          cache: 'no-store',
          signal: AbortSignal.timeout(Math.min(each, left)),
        });
        const text = (await res.text()).slice(0, 400_000);
        if (!res.ok) {
          // The log is for the owner; visitors only get the kind.
          console.warn('[ai]', p.name, model, res.status, text.replace(/\s+/g, ' ').slice(0, 160));
          const wait = Number(/"retryDelay":\s*"(\d+)/.exec(text)?.[1] ?? res.headers.get('retry-after') ?? 0);
          throw new AiError(res.status === 429 || res.status === 402 ? 'quota' : 'down', Number.isFinite(wait) ? Math.min(wait, 86_400) : 0);
        }
        let choice: { message?: { content?: unknown }; finish_reason?: unknown } | undefined;
        try {
          choice = (JSON.parse(text) as { choices?: (typeof choice)[] })?.choices?.[0];
        } catch { /* not the API's own answer */ }
        const content = choice?.message?.content;
        if (typeof content !== 'string' || !content.trim()) throw new AiError('bad');
        const { v, cut } = readAnswer(content);
        return { data: v as T, model: `${p.name}/${model}`, cut: cut || choice?.finish_reason === 'length' };
      } catch (e) {
        const err = e instanceof AiError ? e : new AiError((e as Error)?.name === 'TimeoutError' ? 'timeout' : 'down');
        if (err.kind === 'timeout') slowUntil = Date.now() + 2 * 60_000;
        if (!(e instanceof AiError)) console.warn('[ai]', p.name, model, (e as Error)?.name, (e as Error)?.message?.slice(0, 120));
        else if (e.kind === 'bad') console.warn('[ai]', p.name, model, 'unreadable answer');
        note(err);
        noteFailure(p.name, COUNTED[err.kind]);
      }
    }
  }
  throw failed ?? new AiError('timeout');
}