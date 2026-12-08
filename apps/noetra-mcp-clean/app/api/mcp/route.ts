import { challenge, config, principal } from "../../../lib/auth";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const capabilities = {
  protocolVersion: "2025-03-26",
  capabilities: { tools: { listChanged: false } },
  serverInfo: { name: "noetra-mcp-clean-rc112", version: "0.1.0" },
  instructions: "Isolated MCP/OAuth diagnostic. No production or research data.",
};
const tool = {
  name: "research_capabilities",
  description: "Reports the isolated diagnostic connector state without reading case or mission data.",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: true, destructiveHint: false },
};
function jsonRpc(id: unknown, result: unknown, status=200) {
  return Response.json({ jsonrpc:"2.0", id, result }, { status, headers: { "Cache-Control": "no-store" } });
}
function rpcError(id: unknown, code: number, message: string, status=200) {
  return Response.json({ jsonrpc:"2.0", id, error: { code, message } }, { status, headers: { "Cache-Control": "no-store" } });
}
export async function POST(request: Request) {
  if (!config()) return Response.json({ error: "AUTH_NOT_CONFIGURED" }, { status: 503 });
  if (!await principal(request)) return challenge(request);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin && !["https://chatgpt.com","https://chat.openai.com"].includes(origin)) {
    return Response.json({ error: "ORIGIN_FORBIDDEN" }, { status: 403 });
  }
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return Response.json({error:"UNSUPPORTED_MEDIA_TYPE"},{status:415});
  const body = await request.text();
  if (body.length > 32768) return Response.json({ error: "REQUEST_TOO_LARGE" }, { status: 413 });
  let message: Record<string,unknown>;
  try {
    const p = JSON.parse(body);
    if (!p || Array.isArray(p) || typeof p !== "object") throw Error("not an object");
    message = p;
  } catch { return rpcError(null, -32700,"Parse error",400); }
  if (message.method === "notifications/initialized") return new Response(null,{status:202});
  if (!Object.prototype.hasOwnProperty.call(message,"id")) return new Response(null,{status:202});
  const id = message.id;
  if (message.jsonrpc !== "2.0" || typeof message.method !== "string") return rpcError(id,-32600,"Invalid request",400);
  if (message.method === "initialize") return jsonRpc(id,capabilities);
  if (message.method === "ping") return jsonRpc(id,{});
  if (message.method === "tools/list") return jsonRpc(id,{tools:[tool]});
  if (message.method === "tools/call") {
    const args = message.params as {name?:unknown,arguments?:unknown}|undefined;
    if (args?.name === "research_capabilities") {
      return jsonRpc(id,{content:[{type:"text",text:JSON.stringify({diagnostic:true,isolated:true,researchEnabled:false})}],structuredContent:{diagnostic:true,isolated:true,researchEnabled:false}});
    }
    return rpcError(id,-32601,"Tool not found");
  }
  return rpcError(id,-32601,"Method not found");
}
export async function GET(request: Request) {
  if (!config()) return Response.json({error:"AUTH_NOT_CONFIGURED"},{status:503});
  if (!await principal(request)) return challenge(request);
  return Response.json({error:"METHOD_NOT_SUPPORTED"},{status:405});
}
export async function DELETE(request: Request) { return GET(request); }
