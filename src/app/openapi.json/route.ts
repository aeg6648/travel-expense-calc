// OpenAPI 3.1 spec generated from the MCP tool definitions.
// Paste https://www.tripbudget.my/openapi.json into a ChatGPT GPT "Actions" import.

import { TOOLS } from '@/lib/mcp-tools';

export const dynamic = 'force-static';

type Schema = Record<string, unknown>;
const KEEP = ['type', 'enum', 'minimum', 'maximum', 'default', 'format', 'items', 'minItems', 'maxItems'];

const failure = (description: string, extra: Record<string, Schema> = {}) => ({
  description,
  content: { 'application/json': { schema: { type: 'object', properties: { error: { type: 'string' }, ...extra }, required: ['error'] } } },
});

export function GET() {
  const paths: Record<string, unknown> = {};
  for (const t of TOOLS) {
    const input = t.inputSchema as { properties?: Record<string, Schema>; required?: string[] };
    const output = t.outputSchema as { properties: Record<string, Schema>; required: string[] };
    const parameters = Object.entries(input.properties ?? {}).map(([name, s]) => ({
      name,
      in: 'query',
      required: (input.required ?? []).includes(name),
      description: s.description,
      schema: Object.fromEntries(Object.entries(s).filter(([k]) => KEEP.includes(k))),
      ...(s.type === 'array' ? { style: 'form', explode: false } : {}),
    }));
    paths[`/api/v1/${t.name}`] = {
      get: {
        operationId: t.name,
        summary: t.title,
        description: t.description,
        parameters,
        responses: {
          '200': {
            description: 'The answer as data, and as a sentence in `summary`.',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: { summary: { type: 'string', description: 'The answer in one or two sentences, in Korean (English for trips to Korea).' }, ...output.properties },
                  required: ['summary', ...output.required],
                },
              },
            },
          },
          '400': failure('An argument is wrong; `error` says what to change.'),
          '429': failure('Too many calls from one address.', { retryAfter: { type: 'integer', description: 'Seconds' } }),
          '503': failure('The live search cannot be asked right now; `error` says what to show instead.', { retryAfter: { type: 'integer', description: 'Seconds' } }),
        },
      },
    };
  }
  const spec = {
    openapi: '3.1.0',
    info: {
      title: 'TRIP-B Travel Budget API',
      version: '1.1.0',
      description: 'Trip budgets for Korean travelers (where can I go with X won, city cost breakdowns and comparisons, live MyRealTrip flight/hotel prices, the cheapest day to fly, what a date means for a city, monthly picks, celebrity trips) and Korea trip costs for foreign visitors. No auth. Prices in KRW; `basis` or `fetchedAt` says whether a price is an estimate or live. Every operation also accepts POST with the arguments as a JSON object.',
      contact: { url: 'https://www.tripbudget.my/mcp' },
    },
    servers: [{ url: 'https://www.tripbudget.my' }],
    paths,
  };
  return new Response(JSON.stringify(spec, null, 2), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, s-maxage=3600' },
  });
}