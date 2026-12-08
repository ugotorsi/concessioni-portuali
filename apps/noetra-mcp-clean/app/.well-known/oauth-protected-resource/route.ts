import { config } from "../../../lib/auth";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const cfg = config();
  if (!cfg) return Response.json({ error: "NOT_CONFIGURED" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  const origin = new URL(request.url).origin;
  return Response.json({
    resource: `${origin}/api/mcp`,
    authorization_servers: [cfg.issuer],
    scopes_supported: ["openid","profile","email","offline_access"],
    bearer_methods_supported: ["header"],
  }, { headers: { "Cache-Control": "no-store" } });
}
