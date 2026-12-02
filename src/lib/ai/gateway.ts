// LLM client (OpenAI-compatible chat completions).
// Providers, in order:
//   1) Google Gemini API      — GEMINI_API_KEY (free tier, used by default)
//   2) Vercel AI Gateway      — AI_GATEWAY_API_KEY or the deployment OIDC token
//                               (needs a card on file in Vercel to unlock credits)

interface Provider { name: string; endpoint: string; token: string; models: string[] }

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

function parseLoose(content: string): unknown {
  let c = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    const v = JSON.parse(c);
    return Array.isArray(v) ? { options: v } : v;
  } catch { /* fall through */ }
  const s = c.indexOf('{');
  const e = c.lastIndexOf('}');
  const sa = c.indexOf('[');
  const ea = c.lastIndexOf(']');
  if (sa >= 0 && (s < 0 || sa < s) && ea > sa) {
    c = c.slice(sa, ea + 1);
    return { options: JSON.parse(c) };
  }
  if (s < 0 || e < 0) throw new Error('no JSON in model output');
  return JSON.parse(c.slice(s, e + 1));
}

export async function chatJSON<T>(opts: {
  req?: Request;
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<{ data: T; model: string }> {
  const list = providers(opts.req);
  if (!list.length) throw new Error('no AI provider configured');
  let lastErr: unknown = null;
  for (const p of list) {
    for (const model of p.models) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), opts.timeoutMs ?? 40_000);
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
          signal: ctrl.signal,
        });
        const text = await res.text();
        if (!res.ok) throw new Error(`${p.name}/${model} ${res.status}: ${text.slice(0, 200)}`);
        const j = JSON.parse(text) as { choices?: { message?: { content?: string } }[] };
        const content = j.choices?.[0]?.message?.content ?? '';
        return { data: parseLoose(content) as T, model: `${p.name}/${model}` };
      } catch (e) {
        lastErr = e;
        console.warn('[ai] failed', p.name, model, (e as Error).message);
      } finally {
        clearTimeout(timer);
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('AI unavailable');
}
