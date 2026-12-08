import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";

/**
 * RC112 storage is purposely NOT connected to RC111 or Production.
 * This module fails closed unless an independent database and explicit gate exist.
 * WorkOS subject is the immutable assignment key. Tenant/case selectors come from
 * persisted records, never from model-supplied tool arguments.
 */
export type ResearchStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DEFERRED";
export type ResearchActor = Readonly<{ subject: string }>;
export type ResearchMission = Readonly<{
  missionId: string;
  tenantId: string;
  caseId: string;
  assignedSubject: string;
  researchQuestion: string;
  referenceDate: string;
  payload: unknown;
  status: ResearchStatus;
  createdAt: string;
}>;
const MAX_BUNDLE_BYTES = 65536;
const MAX_CALLS = 12;
let pool: Pool | undefined;

export function missionBridgeEnabled(): boolean {
  const url = process.env.RC112_DATABASE_URL;
  if (process.env.RC112_MISSIONS_ENABLED !== "true" || !url) return false;
  try {
    const u = new URL(url);
    return (u.protocol === "postgresql:" || u.protocol === "postgres:")
      && Boolean(u.hostname) && u.searchParams.get("sslmode") !== "disable";
  } catch { return false; }
}
function db(): Pool {
  if (!missionBridgeEnabled()) throw new MissionError("BRIDGE_DISABLED");
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.RC112_DATABASE_URL,
      max: 2,
      connectionTimeoutMillis: 4000,
      idleTimeoutMillis: 10000,
      statement_timeout: 6000,
      ssl: { rejectUnauthorized: true },
    });
  }
  return pool;
}
export class MissionError extends Error {
  constructor(public readonly code: "BRIDGE_DISABLED"|"INVALID_INPUT"|"NOT_FOUND"|"CONFLICT"|"UNAUTHORIZED"|"STORAGE_UNAVAILABLE") {
    super(code);
    this.name = "MissionError";
  }
}
function checkedString(value: unknown, max=256): string {
  if (typeof value !== "string" || !value || value.length > max || value.trim() !== value) {
    throw new MissionError("INVALID_INPUT");
  }
  return value;
}
function mapped(row: Record<string,unknown>): ResearchMission {
  return {
    missionId: String(row.mission_id),
    tenantId: String(row.tenant_id),
    caseId: String(row.case_id),
    assignedSubject: String(row.assigned_subject),
    researchQuestion: String(row.research_question),
    referenceDate: String(row.reference_date),
    payload: row.mission_payload,
    status: row.status as ResearchStatus,
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}
async function query(sql: string, values: unknown[]=[]){
  try { return await db().query(sql, values); }
  catch(e) { if(e instanceof MissionError) throw e; throw new MissionError("STORAGE_UNAVAILABLE"); }
}
export async function listPending(actor: ResearchActor, limit: unknown) {
  const n = limit === undefined ? 20 : limit;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 50) throw new MissionError("INVALID_INPUT");
  const res = await query(
    `SELECT * FROM rc112_research_missions WHERE assigned_subject=$1 AND status='PENDING' ORDER BY created_at ASC LIMIT $2`,
    [actor.subject,n],
  );
  return { missions: res.rows.map(mapped), count:res.rowCount ?? 0 };
}
export async function getMission(actor: ResearchActor, missionId: unknown) {
  const id = checkedString(missionId);
  const res = await query(
    `SELECT * FROM rc112_research_missions WHERE mission_id=$1 AND assigned_subject=$2`,
    [id,actor.subject],
  );
  if (!res.rows[0]) throw new MissionError("NOT_FOUND");
  return { mission: mapped(res.rows[0]) };
}
function sha256(token: string){return createHash("sha256").update(token,"utf8").digest("hex");}
export async function claimMission(actor: ResearchActor, missionId: unknown) {
  const id = checkedString(missionId);
  const token = randomBytes(32).toString("hex");
  const res = await query(
    `UPDATE rc112_research_missions
       SET status='IN_PROGRESS', claim_hash=$3, claimed_at=now(),
           claim_expires_at=now() + interval '30 minutes', updated_at=now()
       WHERE mission_id=$1 AND assigned_subject=$2 AND status='PENDING'
       RETURNING *`,
    [id,actor.subject,sha256(token)],
  );
  if (!res.rows[0]) throw new MissionError("CONFLICT");
  return { mission: mapped(res.rows[0]), claimToken:token, leaseSeconds:1800 };
}
function checkedClaim(value: unknown): string {
  if (typeof value !== "string" || !/^[a-f0-9]{64}$/.test(value)) throw new MissionError("INVALID_INPUT");
  return sha256(value);
}
function checkedBundle(value: unknown): unknown {
  if (!value || Array.isArray(value) || typeof value !== "object") throw new MissionError("INVALID_INPUT");
  const serialized = JSON.stringify(value);
  if (!serialized || Buffer.byteLength(serialized,"utf8") > MAX_BUNDLE_BYTES) throw new MissionError("INVALID_INPUT");
  const bundle = value as Record<string,unknown>;
  if (bundle.version !== "RC112_RESEARCH_BUNDLE_V1") throw new MissionError("INVALID_INPUT");
  const executions = bundle.executions;
  if (!Array.isArray(executions) || executions.length > MAX_CALLS) throw new MissionError("INVALID_INPUT");
  if (executions.some(x=>!x || typeof x !== "object" || typeof x.provider !== "string" || !["Moonlit","Simpliciter","Legal Data Hunter","OFFICIAL_SOURCE"].includes(x.provider))) throw new MissionError("INVALID_INPUT");
  return JSON.parse(serialized);
}
/** Only the assigned, still-leased claimant may submit a bounded result. */
export async function submitEvidence(actor: ResearchActor, missionId: unknown, claimToken: unknown, evidenceBundle: unknown) {
  const id=checkedString(missionId), hash=checkedClaim(claimToken), bundle=checkedBundle(evidenceBundle);
  const res=await query(
    `UPDATE rc112_research_missions
      SET evidence_bundle=$4::jsonb, updated_at=now()
      WHERE mission_id=$1 AND assigned_subject=$2 AND status='IN_PROGRESS'
        AND claim_hash=$3 AND claim_expires_at > now() AND evidence_bundle IS NULL
      RETURNING mission_id,updated_at`,
    [id,actor.subject,hash,JSON.stringify(bundle)],
  );
  if (!res.rows[0]) throw new MissionError("CONFLICT");
  return { missionId:id, submitted:true };
}
export async function completeMission(actor: ResearchActor, missionId: unknown, claimToken: unknown) {
  const id=checkedString(missionId), hash=checkedClaim(claimToken);
  const res=await query(
    `UPDATE rc112_research_missions
      SET status='COMPLETED', claim_hash=NULL, claim_expires_at=NULL,
          updated_at=now(), completed_at=now()
      WHERE mission_id=$1 AND assigned_subject=$2 AND status='IN_PROGRESS'
        AND claim_hash=$3 AND claim_expires_at > now() AND evidence_bundle IS NOT NULL
      RETURNING mission_id,completed_at`,
    [id,actor.subject,hash],
  );
  if (!res.rows[0]) throw new MissionError("CONFLICT");
  return { missionId:id, status:"COMPLETED" };
}
