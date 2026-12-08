import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  principal: vi.fn(),
}));

vi.mock("../../../lib/auth", () => ({
  challenge: vi.fn(),
  config: () => ({ issuer: "https://rc112.authkit.app", resource: "https://rc112.example/api/mcp" }),
  principal: auth.principal,
}));

vi.mock("../../../lib/mission-store", () => ({
  claimMission: vi.fn(),
  completeMission: vi.fn(),
  getMission: vi.fn(),
  inspectMissionDatabase: vi.fn(async () => ({
    configured: true,
    connection: "READY",
    schemaReady: true,
    reason: "OK",
  })),
  listPending: vi.fn(),
  missionStoreEnabled: vi.fn(() => true),
  MissionError: class extends Error {},
}));

import { POST } from "./route";

function request(method: string, params?: unknown) {
  return new Request("https://rc112.example/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: "test", method, params }),
  });
}

beforeEach(() => {
  auth.principal.mockReset();
});

describe("tenant diagnostics and mission gate", () => {
  it("reports an absent tenant without exposing identity claims", async () => {
    auth.principal.mockResolvedValue({ subject: "user_A", tenant: null });
    const response = await POST(request("tools/call", {
      name: "research_capabilities",
      arguments: {},
    }));
    const body = await response.json();
    expect(body.result.structuredContent).toMatchObject({
      tenantClaimPresent: false,
      researchEnabled: true,
    });
    expect(JSON.stringify(body)).not.toContain("user_A");
  });

  it("reports a validated tenant as present", async () => {
    auth.principal.mockResolvedValue({ subject: "user_A", tenant: "org_TENANTA" });
    const response = await POST(request("tools/call", {
      name: "research_capabilities",
      arguments: {},
    }));
    const body = await response.json();
    expect(body.result.structuredContent.tenantClaimPresent).toBe(true);
  });

  it("blocks mission calls when the signed organization is absent", async () => {
    auth.principal.mockResolvedValue({ subject: "user_A", tenant: null });
    const response = await POST(request("tools/call", {
      name: "research_list_pending",
      arguments: {},
    }));
    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32001, message: "TENANT_CLAIM_REQUIRED" },
    });
  });
});
