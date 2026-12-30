import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { makeServer } from "@/lib/mcp";
import { permit, readJSON } from "@/lib/intake";
export const runtime = "nodejs";
export const maxDuration = 120;
export async function POST(req: Request) {
  const status = permit(req);
  if (status) return Response.json({ error: "request refused" }, { status });
  const parsedBody = await readJSON(req, 32768);
  if (
    !parsedBody ||
    Array.isArray(parsedBody) ||
    typeof parsedBody !== "object"
  )
    return Response.json(
      {
        jsonrpc: "2.0",
        error: { code: -32600, message: "Invalid request" },
        id: null,
      },
      { status: 400 },
    );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  const server = makeServer();
  try {
    await server.connect(transport);
    return await transport.handleRequest(req, { parsedBody });
  } finally {
    await server.close();
  }
}
export const GET = () =>
  new Response(null, { status: 405, headers: { Allow: "POST" } });
export const DELETE = GET;
