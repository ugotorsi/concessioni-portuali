import { beforeEach, describe, expect, it, vi } from "vitest";

const verifyPrincipalMock = vi.hoisted(() => vi.fn());
const verifyGrantMock = vi.hoisted(() => vi.fn());
const handleAuthenticatedMock = vi.hoisted(() => vi.fn());

vi.mock("@/server/legal-research/mcp-auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/legal-research/mcp-auth")>();
  return {
    ...actual,
    getResearchMcpAuthConfig: vi.fn(() => ({
      issuer: "https://auth.example.test",
      resource: "https://app.example.test/api/mcp",
      jwksUri: "https://auth.example.test/oauth2/jwks",
    })),
    createWorkosResearchMcpPrincipalVerifier: vi.fn(() => ({
      verify: verifyPrincipalMock,
    })),
  };
});

vi.mock("@/server/legal-research/fascicolo-access-grant", async (importOriginal) => {
  const actual = await importOriginal<
    typeof import("@/server/legal-research/fascicolo-access-grant")
  >();
  return {
    ...actual,
    verifyResearchFascicoloAccessGrant: verifyGrantMock,
  };
});

vi.mock("@/server/legal-research/mcp", () => ({
  handleAuthenticatedResearchMcpRequest: handleAuthenticatedMock,
}));

import { POST } from "@/app/api/mcp/route";
import {
  RESEARCH_FASCICOLO_ACCESS_GRANT_HEADER,
  ResearchFascicoloAccessGrantError,
} from "@/server/legal-research/fascicolo-access-grant";

const principal = {
  actorId: "actor-a",
  tenantId: "tenant-a",
  claimantId: "workos:user-a",
  permissions: ["research:read", "research:write"],
} as const;

function request(grant?: string): Request {
  const headers = new Headers({
    Authorization: "Bearer token",
    "Content-Type": "application/json",
  });
  if (grant) headers.set(RESEARCH_FASCICOLO_ACCESS_GRANT_HEADER, grant);
  return new Request("https://app.example.test/api/mcp", {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
  });
}

describe("POST /api/mcp fascicolo authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    verifyPrincipalMock.mockResolvedValue(principal);
    handleAuthenticatedMock.mockResolvedValue(Response.json({ ok: true }));
  });

  it("uses the OAuth actor and persisted mission assignment for ChatGPT requests", async () => {
    const authorizedRequest = request();
    const response = await POST(authorizedRequest);

    expect(response.status).toBe(200);
    expect(verifyGrantMock).not.toHaveBeenCalled();
    expect(handleAuthenticatedMock).toHaveBeenCalledWith(authorizedRequest, principal);
  });

  it("binds the MCP server to the mission and scope in the verified grant", async () => {
    verifyGrantMock.mockReturnValueOnce({
      version: "fg1",
      purpose: "RESEARCH_FASCICOLO_ACCESS",
      actorId: principal.actorId,
      tenantId: principal.tenantId,
      fascicoloScopeId: "fascicolo-scope:allowed",
      originMissionId: "mission-a",
      issuedAt: 1,
      expiresAt: 2,
      nonce: "abcdefghijklmnop",
    });
    const authorizedRequest = request("fg1.signed.payload");

    const response = await POST(authorizedRequest);

    expect(response.status).toBe(200);
    expect(verifyGrantMock).toHaveBeenCalledWith("fg1.signed.payload", principal);
    expect(handleAuthenticatedMock).toHaveBeenCalledWith(authorizedRequest, principal, {
      trustedWorkerMissionId: "mission-a",
      requiredFascicoloScopeId: "fascicolo-scope:allowed",
    });
  });

  it("rejects an invalid supplied worker grant instead of falling back to ChatGPT scope", async () => {
    verifyGrantMock.mockImplementationOnce(() => {
      throw new ResearchFascicoloAccessGrantError("FASCICOLO_BINDING_INVALID");
    });

    const response = await POST(request("invalid-grant"));

    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toEqual({ error: "FORBIDDEN" });
    expect(handleAuthenticatedMock).not.toHaveBeenCalled();
  });
});
