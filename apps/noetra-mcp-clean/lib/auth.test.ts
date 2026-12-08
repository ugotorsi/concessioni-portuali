import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { beforeAll, describe, expect, it } from "vitest";

import { type AuthConfig, verifyAccessToken } from "./auth";

const config: AuthConfig = {
  issuer: "https://rc112-staging.authkit.app",
  resource: "https://noetra-mcp-clean-rc112-preview.vercel.app/api/mcp",
};

let privateKey: CryptoKey;
let keys: ReturnType<typeof createLocalJWKSet>;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256", { extractable: true });
  privateKey = pair.privateKey;
  const jwk = await exportJWK(pair.publicKey);
  keys = createLocalJWKSet({ keys: [{ ...jwk, kid: "rc112-test", alg: "RS256" }] });
});

async function token(
  claims: Record<string, unknown> = {},
  overrides: { issuer?: string; audience?: string; expiration?: number } = {},
) {
  return new SignJWT({
    sub: "user_rc112",
    sid: "consent_rc112",
    org_id: "org_RC112",
    ...claims,
  })
    .setProtectedHeader({ alg: "RS256", kid: "rc112-test" })
    .setIssuer(overrides.issuer ?? config.issuer)
    .setAudience(overrides.audience ?? config.resource)
    .setIssuedAt()
    .setExpirationTime(overrides.expiration ?? Math.floor(Date.now() / 1000) + 300)
    .sign(privateKey);
}

describe("verifyAccessToken", () => {
  it("uses the signed WorkOS organization when no local tenant claim is present", async () => {
    await expect(verifyAccessToken(await token(), config, keys)).resolves.toEqual({
      subject: "user_rc112",
      tenant: "org_RC112",
    });
  });

  it("uses the signed tenant consent claim produced from server-side memberships", async () => {
    const value = await token({
      org_id: undefined,
      "urn:concessioni-portuali:tenant_id": "tenant_rc112",
      email: "tenant@example.invalid",
    });
    await expect(verifyAccessToken(value, config, keys)).resolves.toEqual({
      subject: "user_rc112",
      tenant: "tenant_rc112",
    });
  });

  it("prefers the explicit tenant consent over a broader WorkOS organization", async () => {
    const value = await token({
      org_id: "org_RC112",
      "urn:concessioni-portuali:tenant_id": "tenant_selected",
    });
    await expect(verifyAccessToken(value, config, keys)).resolves.toEqual({
      subject: "user_rc112",
      tenant: "tenant_selected",
    });
  });

  it("does not derive a tenant from email or malformed claims", async () => {
    const value = await token({
      org_id: "tenant_rc112",
      "urn:concessioni-portuali:tenant_id": "tenant with spaces",
      email: "tenant@example.invalid",
    });
    await expect(verifyAccessToken(value, config, keys))
      .resolves.toEqual({ subject: "user_rc112", tenant: null });
  });

  it("rejects agent and non-user tokens", async () => {
    await expect(verifyAccessToken(await token({ sub_profile: "ai_agent" }), config, keys))
      .resolves.toBeNull();
    await expect(verifyAccessToken(await token({ sid: undefined, sub: "client_rc112" }), config, keys))
      .resolves.toBeNull();
  });

  it("rejects expired, wrong-issuer, and wrong-audience tokens", async () => {
    const expired = await token({}, { expiration: Math.floor(Date.now() / 1000) - 60 });
    const wrongIssuer = await token({}, { issuer: "https://other.authkit.app" });
    const wrongAudience = await token({}, { audience: "https://other.example/api/mcp" });
    await expect(verifyAccessToken(expired, config, keys)).resolves.toBeNull();
    await expect(verifyAccessToken(wrongIssuer, config, keys)).resolves.toBeNull();
    await expect(verifyAccessToken(wrongAudience, config, keys)).resolves.toBeNull();
  });

  it("rejects a claim signed by an untrusted key", async () => {
    const otherPair = await generateKeyPair("RS256");
    const forged = await new SignJWT({
      sub: "user_rc112",
      sid: "consent_rc112",
      org_id: "org_FORGED",
    })
      .setProtectedHeader({ alg: "RS256", kid: "rc112-test" })
      .setIssuer(config.issuer)
      .setAudience(config.resource)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(otherPair.privateKey);
    await expect(verifyAccessToken(forged, config, keys)).resolves.toBeNull();
  });
});
