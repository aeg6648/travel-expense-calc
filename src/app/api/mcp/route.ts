// TRIP-B public MCP server (Streamable HTTP, stateless JSON answers).
// Add to any MCP client:  https://www.tripbudget.my/api/mcp
//
// Two generations of the protocol on one address:
//   2026-07-28 and later   every request names its version in params._meta,
//                          no handshake (server/discover describes the server)
//   2025-11-25 and earlier an `initialize` handshake picks the version
// A request that carries the version in _meta is answered by the new rules,
// everything else by the old ones.
//
// All data here is public and nothing depends on who asks, so every website
// may call it (CORS *, no Origin check).

import { after } from 'next/server';
import { clean, readJson, record, tooMany } from '@/lib/api/http';
import { callTool, toolMessage, TOOLS } from '@/lib/mcp-tools';
import { countToolCall } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MODERN = ['2026-07-28'];
const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const SERVER = { name: 'tripb', title: 'TRIP-B 여행 경비', version: '1.1.0', websiteUrl: 'https://www.tripbudget.my/mcp' };
const INSTRUCTIONS =
  'TRIP-B (tripbudget.my) helps Korean travelers budget overseas trips and helps foreign visitors budget trips to Korea. '
  + 'Use find_destinations_by_budget for "where can I go with X won", estimate_trip_cost for one city, compare_destinations for two to five cities, '
  + 'get_live_deals for today\'s real flight and hotel prices (one city at a time), find_cheapest_dates for "when is the flight cheapest", '
  + 'check_trip_dates for weather, festivals and holidays on exact dates, get_seasonal_recommendations for "where to go this month", '
  + 'create_budget_plan to give the user a shareable simulator link, get_celebrity_trips for Korean TV travel shows, and korea_trip_cost for visitors coming to Korea. '
  + 'Show prices in KRW, say which are estimates and when live prices were fetched, and include the links.';

const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const CAPABILITIES_KEY = 'io.modelcontextprotocol/clientCapabilities';
/** Seconds the tool list may be reused; it only changes with a deployment. */
const LIST_TTL_MS = 3600_000;
const CALLS_PER_MINUTE = 120; // AI companies call from a few shared addresses

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Session-Id, Mcp-Method, Mcp-Name, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...CORS } });
const accepted = () => new Response(null, { status: 202, headers: { 'Cache-Control': 'no-store', ...CORS } });

// ── Messages ────────────────────────────────────────────────────

/** A JSON number too large for JavaScript, kept as it was written. */
type Raw = { readonly rawJSON: string };
type Id = string | number | Raw;

const jsonx = JSON as unknown as {
  rawJSON?: (s: string) => Raw;
  isRawJSON?: (v: unknown) => v is Raw;
  parse: (s: string, f: (key: string, value: unknown, ctx?: { source?: string }) => unknown) => unknown;
};

/** An id must come back exactly as sent, also when it has more digits than a JavaScript number can hold. */
function parseBody(text: string): unknown {
  return jsonx.parse(text, (key, value, ctx) => (
    key === 'id' && typeof value === 'number' && !Number.isSafeInteger(value) && Number.isInteger(value) && ctx?.source && /^-?\d+$/.test(ctx.source) && jsonx.rawJSON
      ? jsonx.rawJSON(ctx.source) : value));
}

const isId = (v: unknown): v is Id => typeof v === 'string' || (typeof v === 'number' && Number.isInteger(v)) || Boolean(jsonx.isRawJSON?.(v));

class RpcError extends Error {
  constructor(readonly code: number, message: string, readonly status = 200, readonly data?: unknown) { super(message); }
}

interface Msg { id?: Id; method: string; params: Record<string, unknown>; notice: boolean }

/** Checks a message; throws an RpcError with the id if there is one. */
function read(value: unknown): Msg {
  const m = record(value);
  if (!m) throw new RpcError(-32600, 'Invalid Request: a JSON-RPC message must be an object');
  const id = isId(m.id) ? m.id : undefined;
  const fail = (code: number, why: string) => Object.assign(new RpcError(code, why), { id });
  if (m.jsonrpc !== '2.0') throw fail(-32600, 'Invalid Request: jsonrpc must be "2.0"');
  // An answer, although this server never asks. An error with its id could be taken for the answer to the client's own question.
  if (m.method === undefined && ('result' in m || 'error' in m)) return { method: '', params: {}, notice: true };
  if (typeof m.method !== 'string') throw fail(-32600, 'Invalid Request: method must be a string');
  const notice = !('id' in m) || m.method.startsWith('notifications/');
  if (!notice && id === undefined) throw fail(-32600, 'Invalid Request: id must be a string or a whole number');
  const params = m.params === undefined ? {} : record(m.params);
  if (!params) throw fail(-32602, 'Invalid params: params must be an object');
  return { id, method: m.method, params, notice };
}

const metaOf = (m: Msg) => record(m.params._meta) ?? {};
const isModern = (m: Msg) => VERSION_KEY in metaOf(m) || m.method === 'server/discover';

// ── Methods ─────────────────────────────────────────────────────

const toolList = () => TOOLS.map(({ name, title, description, inputSchema, outputSchema, annotations }) => ({ name, title, description, inputSchema, outputSchema, annotations }));

async function toolCall(params: Record<string, unknown>, req: Request) {
  if (typeof params.name !== 'string' || !params.name) throw new RpcError(-32602, 'Invalid params: name of the tool is missing', 400);
  const tool = TOOLS.find(t => t.name === params.name);
  if (!tool) throw new RpcError(-32602, `Unknown tool: ${clean(params.name, 80)}. Tools: ${TOOLS.map(t => t.name).join(', ')}`, 400);
  if (params.arguments !== undefined && !record(params.arguments)) throw new RpcError(-32602, 'Invalid params: arguments must be an object', 400);
  const wait = tooMany('mcp', req, CALLS_PER_MINUTE, 60);
  if (wait) return { content: [{ type: 'text', text: `Too many calls from this address. Please try again in ${wait} seconds.` }], isError: true };
  try {
    const { out, text } = await callTool(tool, params.arguments);
    console.log(JSON.stringify({ evt: 'mcp_call', tool: tool.name }));
    after(() => countToolCall('mcp', tool.name));
    // The sentence comes first for clients that only show text, the data after it for those that read it.
    return { content: [{ type: 'text', text }, { type: 'text', text: JSON.stringify(out) }], structuredContent: out, isError: false };
  } catch (e) {
    const text = toolMessage(e);
    if (text !== (e as Error)?.message) console.error('[mcp]', tool.name, (e as Error)?.message);
    return { content: [{ type: 'text', text }], isError: true };
  }
}

/** Methods both generations have; undefined when there is no such method. */
async function common(m: Msg, req: Request): Promise<Record<string, unknown> | undefined> {
  switch (m.method) {
    case 'ping': return {};
    case 'tools/list': return { tools: toolList() };
    case 'tools/call': return toolCall(m.params, req);
    // Not offered, but some clients ask anyway.
    case 'resources/list': return { resources: [] };
    case 'resources/templates/list': return { resourceTemplates: [] };
    case 'prompts/list': return { prompts: [] };
    default: return undefined;
  }
}

async function legacy(m: Msg, req: Request): Promise<Record<string, unknown>> {
  if (m.method === 'initialize') {
    const asked = clean(m.params.protocolVersion, 20);
    return {
      protocolVersion: LEGACY.includes(asked) ? asked : LEGACY[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo: SERVER,
      instructions: INSTRUCTIONS,
    };
  }
  const result = await common(m, req);
  if (!result) throw new RpcError(-32601, `Method not found: ${clean(m.method, 80)}`);
  return result;
}

/** What the headers must repeat from the body (so that proxies can read it), decoded. */
function header(req: Request, name: string): string | null {
  const v = req.headers.get(name);
  const b64 = v && /^=\?base64\?(.*)\?=$/.exec(v);
  if (!b64) return v;
  try { return Buffer.from(b64[1], 'base64').toString('utf8'); } catch { return null; }
}

async function modern(m: Msg, req: Request): Promise<Record<string, unknown>> {
  const meta = metaOf(m);
  const version = meta[VERSION_KEY];
  // server/discover is how a client finds out which versions work, so it is answered without one.
  if (version === undefined && m.method !== 'server/discover') throw new RpcError(-32602, `Invalid params: _meta["${VERSION_KEY}"] is required`, 400);
  if (version !== undefined && (typeof version !== 'string' || !MODERN.includes(version))) {
    throw new RpcError(-32022, 'Unsupported protocol version', 400, { supported: [...MODERN, ...LEGACY], requested: clean(version, 40) });
  }
  if (version !== undefined) {
    const mirrored: [string, string][] = [['MCP-Protocol-Version', String(version)], ['Mcp-Method', m.method]];
    if (m.method === 'tools/call') mirrored.push(['Mcp-Name', clean(m.params.name, 200)]);
    for (const [name, want] of mirrored) {
      const got = header(req, name);
      if (got !== want) throw new RpcError(-32020, got === null ? `Header mismatch: ${name} header is missing` : `Header mismatch: ${name} header value does not match the body`, 400);
    }
    if (!record(meta[CAPABILITIES_KEY])) throw new RpcError(-32602, `Invalid params: _meta["${CAPABILITIES_KEY}"] is required`, 400);
  }
  const cache = { ttlMs: LIST_TTL_MS, cacheScope: 'public' };
  let result: Record<string, unknown> | undefined;
  if (m.method === 'server/discover') {
    result = { supportedVersions: [...MODERN, ...LEGACY], capabilities: { tools: {} }, instructions: INSTRUCTIONS, ...cache };
  } else {
    result = await common(m, req);
    if (result && m.method.endsWith('/list')) Object.assign(result, cache);
  }
  if (!result) throw new RpcError(-32601, `Method not found: ${clean(m.method, 80)}`, 404);
  return { resultType: 'complete', ...result, _meta: { 'io.modelcontextprotocol/serverInfo': SERVER } };
}

// ── The endpoint ────────────────────────────────────────────────

interface Answer { body?: unknown; status: number }

async function handle(value: unknown, req: Request, single: boolean): Promise<Answer | null> {
  let m: Msg | undefined;
  try {
    m = read(value);
    if (m.notice) return null;
    if (isModern(m) && !single) throw new RpcError(-32600, 'Invalid Request: batches ended with protocol version 2025-03-26');
    const result = isModern(m) ? await modern(m, req) : await legacy(m, req);
    return { body: { jsonrpc: '2.0', id: m.id, result }, status: 200 };
  } catch (e) {
    const known = e instanceof RpcError;
    if (!known) console.error('[mcp]', (e as Error)?.message);
    const { code, message, status, data } = known ? e : new RpcError(-32603, 'Internal error');
    const id = m?.id ?? (e as { id?: Id }).id;
    return {
      body: { jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } },
      // Old clients read the error from a normal answer; for the new generation the status says it too.
      status: m && isModern(m) ? status : (single && code === -32600 ? 400 : 200),
    };
  }
}

export async function POST(req: Request) {
  const raw = await readJson(req, 200_000, parseBody);
  if (!raw.ok) {
    const [code, message] = raw.status === 413 ? [-32600, 'Invalid Request: the message is too large'] : [-32700, 'Parse error'];
    return json({ jsonrpc: '2.0', id: null, error: { code, message } }, raw.status);
  }
  if (Array.isArray(raw.value)) {
    if (!raw.value.length || raw.value.length > 20) {
      return json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: `Invalid Request: a batch has 1 to 20 messages` } }, 400);
    }
    const answers = (await Promise.all(raw.value.map(v => handle(v, req, false)))).filter(a => a !== null);
    return answers.length ? json(answers.map(a => a.body)) : accepted();
  }
  const answer = await handle(raw.value, req, true);
  return answer ? json(answer.body, answer.status) : accepted();
}

// No server-initiated stream and no sessions: both are answered with 405, as both generations allow.
export async function GET() {
  return new Response('TRIP-B MCP server. Send JSON-RPC messages with POST. How to connect: https://www.tripbudget.my/mcp', {
    status: 405,
    headers: { Allow: 'POST, OPTIONS', 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...CORS },
  });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
}

export async function OPTIONS(req: Request) {
  // Clients may mirror tool arguments into Mcp-Param-* headers, so whatever is asked for is allowed.
  const asked = req.headers.get('access-control-request-headers');
  const extra = asked && /^[\w\-, ]{1,1000}$/.test(asked) ? { 'Access-Control-Allow-Headers': asked } : {};
  return new Response(null, { status: 204, headers: { ...CORS, ...extra, 'Access-Control-Max-Age': '86400' } });
}