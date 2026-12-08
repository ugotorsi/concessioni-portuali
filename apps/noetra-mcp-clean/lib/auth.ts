import { createRemoteJWKSet, jwtVerify } from "jose";
const actorClaim = "urn:concessioni-portuali:actor_id";
const tenantClaim = "urn:concessioni-portuali:tenant_id";
function configuredUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.search && !url.hash && !url.username && !url.password ? url : null;
  } catch { return null; }
}
export function config() {
  const issuer = configuredUrl(process.env.WORKOS_AUTHKIT_ISSUER);
  const resource = configuredUrl(process.env.MCP_RESOURCE_URI);
  return issuer && resource ? { issuer: issuer.origin, resource: resource.toString().replace(/\/$/, "") } : null;
}
export async function principal(request: Request) {
  const cfg = config();
  const match = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i);
  if (!cfg || !match) return null;
  try {
    const keys = createRemoteJWKSet(new URL("/oauth2/jwks", cfg.issuer));
    const { payload } = await jwtVerify(match[1], keys, {
      issuer: cfg.issuer, audience: cfg.resource, algorithms: ["RS256"],
    });
    const actor = payload[actorClaim], tenant = payload[tenantClaim];
    if (typeof actor !== "string" || !actor || typeof tenant !== "string" || !tenant || typeof payload.sub !== "string" || !payload.sub) return null;
    return { actor, tenant };
  } catch { return null; }
}
export function challenge(request: Request) {
  const url = new URL(request.url);
  const resource = `${url.origin}/.well-known/oauth-protected-resource`;
  return Response.json({ error: "AUTH_REQUIRED" }, {
    status: 401, headers: { "Cache-Control": "no-store", "WWW-Authenticate": `Bearer resource_metadata="${resource}"` },
  });
}
