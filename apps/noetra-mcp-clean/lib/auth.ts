import { createRemoteJWKSet, jwtVerify } from "jose";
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
    // This server is diagnostic-only: verified issuer, audience, signature, expiration
    // and a non-empty OAuth subject suffice. No case/tenant data is accessible.
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    // WorkOS Connect uses the signed 'org_id' for the organization selected
    // during OAuth authorization. Some standalone tenants use a JWT template
    // claim instead. Never infer a tenant from email, caller input, or subject.
    if (payload.sub_profile === "ai_agent") return null;
    const customTenant = payload["urn:concessioni-portuali:tenant_id"];
    const orgId = payload.org_id;
    const tenant = typeof customTenant === "string" && customTenant.length > 0 && customTenant.length <= 128
      ? customTenant
      : typeof orgId === "string" && /^org_[a-zA-Z0-9]+$/.test(orgId) && orgId.length <= 128
        ? orgId
        : null;
    return { subject: payload.sub, tenant, orgClaimPresent: typeof orgId === "string" && !!orgId };
  } catch { return null; }
}
export function challenge(request: Request) {
  const url = new URL(request.url);
  const resource = `${url.origin}/.well-known/oauth-protected-resource`;
  return Response.json({ error: "AUTH_REQUIRED" }, {
    status: 401, headers: { "Cache-Control": "no-store", "WWW-Authenticate": `Bearer resource_metadata="${resource}"` },
  });
}
