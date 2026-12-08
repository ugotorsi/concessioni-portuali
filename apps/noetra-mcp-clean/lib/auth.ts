import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export type AuthConfig = {
  issuer: string;
  resource: string;
};

export type AuthPrincipal = {
  subject: string;
  tenant: string | null;
};

const WORKOS_ORGANIZATION_ID = /^org_[a-zA-Z0-9]+$/;
const LOCAL_TENANT_ID = /^[a-zA-Z0-9_-]+$/;

function configuredUrl(value: string | undefined): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.search && !url.hash && !url.username && !url.password ? url : null;
  } catch { return null; }
}
export function config(): AuthConfig | null {
  const issuer = configuredUrl(process.env.WORKOS_AUTHKIT_ISSUER);
  const resource = configuredUrl(process.env.MCP_RESOURCE_URI);
  return issuer && resource ? { issuer: issuer.origin, resource: resource.toString().replace(/\/$/, "") } : null;
}
export async function verifyAccessToken(
  token: string,
  cfg: AuthConfig,
  keys: JWTVerifyGetKey = createRemoteJWKSet(new URL("/oauth2/jwks", cfg.issuer)),
): Promise<AuthPrincipal | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: cfg.issuer, audience: cfg.resource, algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || !payload.sub) return null;
    if (payload.sub_profile === "ai_agent") return null;
    if (typeof payload.sid !== "string" || !payload.sid) return null;
    const customTenant = payload["urn:concessioni-portuali:tenant_id"];
    const orgId = payload.org_id;
    const tenant = typeof customTenant === "string"
      && LOCAL_TENANT_ID.test(customTenant)
      && customTenant.length <= 128
      ? customTenant
      : typeof orgId === "string"
        && WORKOS_ORGANIZATION_ID.test(orgId)
        && orgId.length <= 128
        ? orgId
        : null;
    return { subject: payload.sub, tenant };
  } catch { return null; }
}

export async function principal(request: Request): Promise<AuthPrincipal | null> {
  const cfg = config();
  const match = request.headers.get("authorization")?.match(/^Bearer ([^\s]+)$/i);
  if (!cfg || !match) return null;
  return verifyAccessToken(match[1], cfg);
}

export function challenge(request: Request) {
  const url = new URL(request.url);
  const resource = `${url.origin}/.well-known/oauth-protected-resource`;
  return Response.json({ error: "AUTH_REQUIRED" }, {
    status: 401, headers: { "Cache-Control": "no-store", "WWW-Authenticate": `Bearer resource_metadata="${resource}"` },
  });
}
