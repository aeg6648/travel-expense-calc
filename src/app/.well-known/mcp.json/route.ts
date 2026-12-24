// MCP server discovery document.
import { TOOLS } from '@/lib/mcp-tools';

export const dynamic = 'force-static';

export function GET() {
  const body = {
    name: 'tripb',
    title: 'TRIP-B 여행 경비',
    description: 'Trip budgets for Korean travelers and Korea trip costs for visitors, with live MyRealTrip prices.',
    version: '1.1.0',
    protocolVersions: ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'],
    transport: { type: 'streamable-http', url: 'https://www.tripbudget.my/api/mcp' },
    authentication: { required: false },
    tools: TOOLS.map(t => ({ name: t.name, title: t.title, description: t.description })),
    documentation: 'https://www.tripbudget.my/mcp',
    openapi: 'https://www.tripbudget.my/openapi.json',
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=3600' },
  });
}
