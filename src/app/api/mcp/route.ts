// TRIP-B public MCP server (Streamable HTTP, stateless JSON responses).
// Add to any MCP client:  https://www.tripbudget.my/api/mcp

import { after } from 'next/server';
import { TOOLS } from '@/lib/mcp-tools';
import { countToolCall } from '@/lib/usage/store';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const SUPPORTED = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS, DELETE',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Mcp-Session-Id, Mcp-Protocol-Version, Authorization',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

type Rpc = { jsonrpc: '2.0'; id?: string | number | null; method: string; params?: Record<string, unknown> };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...CORS } });

async function handle(msg: Rpc): Promise<unknown | null> {
  const id = msg.id ?? null;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id, result });
  const err = (code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
  const isNotification = msg.id === undefined || msg.id === null;

  switch (msg.method) {
    case 'initialize': {
      const requested = String(msg.params?.protocolVersion ?? '');
      return ok({
        protocolVersion: SUPPORTED.includes(requested) ? requested : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'tripb', title: 'TRIP-B 여행 경비', version: '1.0.0' },
        instructions:
          'TRIP-B (tripbudget.my) helps Korean travelers budget overseas trips and helps foreign visitors budget trips to Korea. '
          + 'Use find_destinations_by_budget for "where can I go with X won", estimate_trip_cost for a city breakdown, '
          + 'get_live_deals for today\'s real flight/hotel prices, get_seasonal_recommendations for "where to go this month", '
          + 'create_budget_plan to give the user a shareable simulator link, and korea_trip_cost for visitors coming to Korea. '
          + 'Always show prices in KRW with the fetched time and include the provided links.',
      });
    }
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({ tools: TOOLS.map(({ run: _run, ...t }) => t) });
    case 'tools/call': {
      const name = String(msg.params?.name ?? '');
      const tool = TOOLS.find(t => t.name === name);
      if (!tool) return err(-32602, `Unknown tool: ${name}`);
      try {
        const out = await tool.run((msg.params?.arguments as Record<string, unknown>) ?? {});
        console.log(JSON.stringify({ evt: 'mcp_call', tool: name }));
        after(() => countToolCall('mcp', name));
        return ok({ content: [{ type: 'text', text: JSON.stringify(out, null, 2) }], structuredContent: out, isError: false });
      } catch (e) {
        return ok({ content: [{ type: 'text', text: `Error: ${(e as Error).message}` }], isError: true });
      }
    }
    case 'resources/list':
      return ok({ resources: [] });
    case 'prompts/list':
      return ok({ prompts: [] });
    default:
      if (isNotification || msg.method.startsWith('notifications/')) return null;
      return err(-32601, `Method not found: ${msg.method}`);
  }
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400);
  }
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(m => handle(m as Rpc)))).filter(x => x !== null);
    return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
  }
  const res = await handle(body as Rpc);
  if (res === null) return new Response(null, { status: 202, headers: CORS });
  return json(res);
}

// No server-initiated stream; clients fall back to plain POST.
export async function GET() {
  return new Response('TRIP-B MCP server. POST JSON-RPC to this URL. Docs: https://www.tripbudget.my/mcp', {
    status: 405,
    headers: { Allow: 'POST, OPTIONS', 'Content-Type': 'text/plain; charset=utf-8', ...CORS },
  });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', ...CORS } });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
