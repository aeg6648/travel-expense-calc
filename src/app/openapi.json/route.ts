// OpenAPI 3.1 spec generated from the MCP tool definitions.
// Paste https://www.tripbudget.my/openapi.json into a ChatGPT GPT "Actions" import.

import { TOOLS } from '@/lib/mcp-tools';

export const dynamic = 'force-static';

export function GET() {
  const paths: Record<string, unknown> = {};
  for (const t of TOOLS) {
    const schema = t.inputSchema as { properties?: Record<string, Record<string, unknown>>; required?: string[] };
    const props = schema.properties ?? {};
    const parameters = Object.entries(props).map(([name, s]) => ({
      name,
      in: 'query',
      required: (schema.required ?? []).includes(name),
      description: (s.description as string | undefined) ?? undefined,
      schema: Object.fromEntries(Object.entries(s).filter(([k]) => ['type', 'enum', 'minimum', 'maximum', 'default'].includes(k))),
    }));
    paths[`/api/v1/${t.name}`] = {
      get: {
        operationId: t.name,
        summary: t.title,
        description: t.description,
        parameters,
        responses: { '200': { description: 'OK', content: { 'application/json': { schema: { type: 'object', additionalProperties: true } } } } },
      },
    };
  }
  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'TRIP-B Travel Budget API',
      version: '1.0.0',
      description: 'Trip budgets for Korean travelers (where can I go with X won, city cost breakdowns, live MyRealTrip flight/hotel prices, monthly picks, celebrity trips) and Korea trip costs for foreign visitors. No auth. Prices in KRW.',
    },
    servers: [{ url: 'https://www.tripbudget.my' }],
    paths,
  };
  return new Response(JSON.stringify(spec, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=3600' },
  });
}
