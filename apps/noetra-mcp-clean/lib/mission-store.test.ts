import { beforeEach, describe, expect, it, vi } from "vitest";

const poolQuery = vi.hoisted(() => vi.fn());

vi.mock("pg", () => ({
  Pool: class {
    query = poolQuery;
  },
}));

import { getMission, MissionError } from "./mission-store";

const mission = {
  id: "mission_case_a",
  tenant_id: "org_TENANTA",
  assigned_subject: "user_A",
  case_id: "case_A",
  question: "Synthetic question",
  reference_date: "2026-12-08",
  status: "PENDING",
  version: 1,
  claim_expires_at: null,
  result_bundle: null,
};

beforeEach(() => {
  process.env.RC112_RESEARCH_ENABLED = "true";
  process.env.RC112_DATABASE_URL =
    "postgresql://ep-test.neon.tech/rc112db?sslmode=require";
  poolQuery.mockReset();
  poolQuery.mockImplementation(async (sql: string, values: unknown[]) => {
    expect(sql).toContain("assigned_subject=$2 AND tenant_id=$3");
    const [id, subject, tenant] = values;
    return {
      rows: id === mission.id
        && subject === mission.assigned_subject
        && tenant === mission.tenant_id
        ? [mission]
        : [],
    };
  });
});

describe("mission ownership boundaries", () => {
  it("returns a mission only to its signed subject and tenant", async () => {
    await expect(getMission("user_A", "org_TENANTA", "mission_case_a")).resolves.toMatchObject({
      mission: { missionId: "mission_case_a", caseId: "case_A" },
    });
  });

  it("denies a subject assigned to another user", async () => {
    await expect(getMission("user_B", "org_TENANTA", "mission_case_a"))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("denies a tenant attempting cross-case access", async () => {
    await expect(getMission("user_A", "org_TENANTB", "mission_case_a"))
      .rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("rejects malformed tenant values before querying storage", async () => {
    await expect(getMission("user_A", "tenant with spaces", "mission_case_a"))
      .rejects.toEqual(new MissionError("INVALID_INPUT"));
    expect(poolQuery).not.toHaveBeenCalled();
  });
});
