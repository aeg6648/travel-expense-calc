// Public REST mirror of the MCP tools, for ChatGPT GPT Actions, Gemini/OpenAI
// function calling and any agent that prefers plain HTTP.
//   GET  /api/v1/{tool}?arg=value       lists as cities=osaka,taipei
//   POST /api/v1/{tool}   { ...args }
//   200 { summary, ...data }   400 { error } wrong arguments   404 unknown tool
//   429 / 503 { error, retryAfter } later
// Spec: /openapi.json

import { after } from 'next/server';
import { clean, readJson, reply, retryLater, tooMany } from '@/lib/api/http';
import { callTool, ToolBusy, ToolError, toolMessage, TOOLS } from '@/lib/mcp-tools';
import { countToolCall } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};
const CALLS_PER_MINUTE = 120;

type Props = { params: Promise<{ tool: string }> };

async function run(req: Request, name: string, args: unknown) {
  const tool = TOOLS.find(t => t.name === name);
  if (!tool) return reply({ error: `Unknown tool "${clean(name, 60)}".`, tools: TOOLS.map(t => t.name) }, { status: 404, headers: CORS });
  const wait = tooMany('v1', req, CALLS_PER_MINUTE, 60);
  if (wait) return retryLater({ error: 'Too many calls from this address.' }, 429, wait, CORS);
  try {
    const { out, text } = await callTool(tool, args);
    console.log(JSON.stringify({ evt: 'api_v1', tool: tool.name }));
    after(() => countToolCall('api', tool.name));
    return reply({ summary: text, ...out }, { cache: 'public, max-age=60, s-maxage=600', headers: CORS });
  } catch (e) {
    if (e instanceof ToolBusy) return retryLater({ error: e.message }, 503, e.retryAfter, CORS);
    if (e instanceof ToolError) return reply({ error: e.message }, { status: 400, headers: CORS });
    console.error('[api/v1]', tool.name, (e as Error)?.message);
    return retryLater({ error: toolMessage(e) }, 503, 60, CORS);
  }
}

export async function GET(req: Request, { params }: Props) {
  const { tool } = await params;
  const args: Record<string, unknown> = {};
  // The first value counts when a name is repeated, except for lists, which take all of them.
  for (const [k, v] of new URL(req.url).searchParams) args[k] = k in args ? args[k] : v;
  const lists = TOOLS.find(t => t.name === tool)?.inputSchema.properties as Record<string, { type?: string }> | undefined;
  for (const k of Object.keys(args)) {
    if (lists && Object.hasOwn(lists, k) && lists[k].type === 'array') args[k] = new URL(req.url).searchParams.getAll(k).join(',');
  }
  return run(req, tool, args);
}

export async function POST(req: Request, { params }: Props) {
  const { tool } = await params;
  // An empty body asks with the defaults.
  const body = req.headers.get('content-length') === '0' || !req.body ? { ok: true as const, value: {} } : await readJson(req, 100_000);
  if (!body.ok) return reply({ error: body.status === 413 ? 'The body is too large.' : 'The body is not JSON.' }, { status: body.status, headers: CORS });
  return run(req, tool, body.value);
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: { ...CORS, 'Access-Control-Max-Age': '86400' } });
}