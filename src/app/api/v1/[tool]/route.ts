// Public REST mirror of the MCP tools, for ChatGPT GPT Actions, Gemini/OpenAI
// function calling and any agent that prefers plain HTTP.
//   GET  /api/v1/{tool}?arg=value
//   POST /api/v1/{tool}   { ...args }
// Spec: /openapi.json

import { after } from 'next/server';
import { TOOLS } from '@/lib/mcp-tools';
import { countToolCall } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

type Props = { params: Promise<{ tool: string }> };

function coerce(schema: Record<string, unknown> | undefined, raw: Record<string, string>): Record<string, unknown> {
  const props = (schema?.properties ?? {}) as Record<string, { type?: string }>;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    const t = props[k]?.type;
    if (t === 'integer' || t === 'number') out[k] = Number(v);
    else if (t === 'boolean') out[k] = v === 'true' || v === '1';
    else out[k] = v;
  }
  return out;
}

async function run(tool: string, args: Record<string, unknown>) {
  const def = TOOLS.find(t => t.name === tool);
  if (!def) {
    return new Response(JSON.stringify({ error: `unknown tool "${tool}"`, tools: TOOLS.map(t => t.name) }), { status: 404, headers: { 'Content-Type': 'application/json', ...CORS } });
  }
  try {
    const out = await def.run(args);
    console.log(JSON.stringify({ evt: 'api_v1', tool }));
    after(() => countToolCall('api', tool));
    return new Response(JSON.stringify(out), { status: 200, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, s-maxage=600', ...CORS } });
  } catch (e) {
    return new Response(JSON.stringify({ error: (e as Error).message }), { status: 400, headers: { 'Content-Type': 'application/json', ...CORS } });
  }
}

export async function GET(req: Request, { params }: Props) {
  const { tool } = await params;
  const raw = Object.fromEntries(new URL(req.url).searchParams.entries());
  const def = TOOLS.find(t => t.name === tool);
  return run(tool, coerce(def?.inputSchema as Record<string, unknown>, raw));
}

export async function POST(req: Request, { params }: Props) {
  const { tool } = await params;
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* empty body is fine */ }
  return run(tool, body);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
