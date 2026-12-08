import {
  ResearchMcpAuthError,
  createWorkosResearchMcpPrincipalVerifier,
  getResearchMcpAuthConfig,
  researchMcpAuthResponse,
} from "@/server/legal-research/mcp-auth";
import { handleAuthenticatedResearchMcpRequest } from "@/server/legal-research/mcp";
import {
  RESEARCH_FASCICOLO_ACCESS_GRANT_HEADER,
  ResearchFascicoloAccessGrantError,
  verifyResearchFascicoloAccessGrant,
} from "@/server/legal-research/fascicolo-access-grant";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// OAuth authenticates the actor before MCP initialization. A case-specific grant
// cannot exist during protocol discovery; reserve it for case-data operations.
export async function isResearchMcpBootstrapRequest(request: Request): Promise<boolean> {
  if (request.method !== "POST") return false;
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return false;
  const length = Number(request.headers.get("content-length") ?? "0");
  if (!Number.isFinite(length) || length > 16_384) return false;

  let message: unknown;
  try {
    const body = await request.clone().text();
    if (body.length > 16_384) return false;
    message = JSON.parse(body);
  } catch {
    return false;
  }
  if (!message || typeof message !== "object" || Array.isArray(message)) return false;
  const { method, params } = message as { method?: unknown; params?: unknown };
  if (method === "initialize" || method === "notifications/initialized"
    || method === "ping" || method === "tools/list") return true;
  if (method !== "tools/call" || !params || typeof params !== "object"
    || Array.isArray(params)) return false;
  const call = params as { name?: unknown; arguments?: unknown };
  return call.name === "research_capabilities"
    && (call.arguments === undefined
      || (call.arguments !== null && typeof call.arguments === "object"
        && !Array.isArray(call.arguments)
        && Object.keys(call.arguments).length === 0));
}

async function handle(request: Request): Promise<Response> {
  const config = getResearchMcpAuthConfig();
  try {
    const principal = await createWorkosResearchMcpPrincipalVerifier({ config }).verify(request);
    if (!principal) {
      return researchMcpAuthResponse(config, {
        invalidToken: request.headers.has("authorization"),
      });
    }
    const suppliedGrant = request.headers.get(RESEARCH_FASCICOLO_ACCESS_GRANT_HEADER);
    if (!suppliedGrant && await isResearchMcpBootstrapRequest(request)) {
      return handleAuthenticatedResearchMcpRequest(request, principal);
    }
    const grant = verifyResearchFascicoloAccessGrant(suppliedGrant, principal);
    return handleAuthenticatedResearchMcpRequest(request, principal, {
      trustedWorkerMissionId: grant.originMissionId,
      requiredFascicoloScopeId: grant.fascicoloScopeId,
    });
  } catch (error) {
    if (error instanceof ResearchFascicoloAccessGrantError) {
      return Response.json({ error: "FORBIDDEN" }, {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      });
    }
    if (error instanceof ResearchMcpAuthError) {
      return researchMcpAuthResponse(config, {
        status: error.status,
        error: error.code,
      });
    }
    return researchMcpAuthResponse(config, { status: 503, error: "AUTH_UNAVAILABLE" });
  }
}

export { handle as GET, handle as POST, handle as DELETE };