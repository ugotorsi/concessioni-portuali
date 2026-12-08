import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";

type MissionRow = {
  id: string;
  tenant_id: string;
  assigned_subject: string;
  case_id: string;
  question: string;
  reference_date: string;
  status: string;
  version: number;
  claim_expires_at: Date | null;
  result_bundle: unknown;
};
export class MissionError extends Error {
  constructor(public readonly code: "NOT_CONFIGURED"|"NOT_FOUND"|"INVALID_INPUT"|"CLAIM_CONFLICT"|"INVALID_CLAIM"|"INVALID_STATE"|"STORAGE_UNAVAILABLE") {
    super(code);
  }
}
let pool: Pool | null = null;
export function missionStoreEnabled(): boolean {
  // A separate DB named rc112db is mandatory. Never point at RC111 or Production.
  const connection = process.env.RC112_DATABASE_URL;
  if (process.env.RC112_RESEARCH_ENABLED !== "true" || !connection) return false;
  try {
    const url = new URL(connection);
    return ["postgresql:","postgres:"].includes(url.protocol)
      && decodeURIComponent(url.pathname) === "/rc112db"
      && url.searchParams.get("sslmode") !== "disable";
  } catch { return false; }
}
function db(): Pool {
  if (!missionStoreEnabled()) throw new MissionError("NOT_CONFIGURED");
  if (!pool) {
    pool = new Pool({ connectionString: process.env.RC112_DATABASE_URL!, max: 3, connectionTimeoutMillis: 4000, idleTimeoutMillis: 10_000, ssl: { rejectUnauthorized: true } });
  }
  return pool;
}
function requiredText(value: unknown, max = 256): string {
  if (typeof value !== "string" || value.length < 1 || value.length > max || value.trim() !== value) throw new MissionError("INVALID_INPUT");
  return value;
}
function activeSubject(value: unknown): string { return requiredText(value, 256); }
function activeTenant(value: unknown): string {
  const tenant = requiredText(value, 128);
  if (!/^org_[a-zA-Z0-9]+$/.test(tenant)) throw new MissionError("INVALID_INPUT");
  return tenant;
}
function publicMission(row: MissionRow) {
  return {
    missionId: row.id,
    caseId: row.case_id,
    researchQuestion: row.question,
    referenceDate: row.reference_date,
    status: row.status,
    version: row.version,
  };
}
function sha256(secret: string): string { return createHash("sha256").update(secret,"utf8").digest("hex"); }
function token(raw: unknown) {
  const t = requiredText(raw,128);
  if (!/^[0-9a-f]{64}$/.test(t)) throw new MissionError("INVALID_CLAIM");
  return t;
}
async function query<T extends object>(sql: string, values: readonly unknown[]): Promise<T[]> {
  try {
    const result = await db().query<T>(sql,[...values]);
    return result.rows;
  } catch(error) {
    if (error instanceof MissionError) throw error;
    throw new MissionError("STORAGE_UNAVAILABLE");
  }
}
export async function listPending(subjectValue: unknown, tenantValue: unknown, limitValue: unknown = 20) {
  const subject = activeSubject(subjectValue), tenant = activeTenant(tenantValue);
  const limit = Number(limitValue);
  if (!Number.isInteger(limit) || limit < 1 || limit > 50) throw new MissionError("INVALID_INPUT");
  const rows = await query<MissionRow>(
    "SELECT id,tenant_id,assigned_subject,case_id,question,reference_date,status,version,claim_expires_at,result_bundle FROM rc112_missions WHERE assigned_subject=$1 AND tenant_id=$2 AND status='PENDING' ORDER BY created_at ASC LIMIT $3",
    [subject,tenant,limit],
  );
  return { missions: rows.map(publicMission), count: rows.length };
}
export async function getMission(subjectValue: unknown, tenantValue: unknown, idValue: unknown) {
  const subject = activeSubject(subjectValue), tenant=activeTenant(tenantValue), id = requiredText(idValue,128);
  const rows = await query<MissionRow>(
    "SELECT id,tenant_id,assigned_subject,case_id,question,reference_date,status,version,claim_expires_at,result_bundle FROM rc112_missions WHERE id=$1 AND assigned_subject=$2 AND tenant_id=$3",
    [id,subject,tenant],
  );
  if (!rows.length) throw new MissionError("NOT_FOUND");
  return { mission: publicMission(rows[0]), resultBundle: rows[0].status === "COMPLETED" ? rows[0].result_bundle : null };
}
export async function claimMission(subjectValue: unknown, tenantValue: unknown, idValue: unknown) {
  const subject = activeSubject(subjectValue), tenant=activeTenant(tenantValue), id = requiredText(idValue,128);
  const secret = randomBytes(32).toString("hex");
  const hash = sha256(secret);
  const rows = await query<MissionRow>(
    `UPDATE rc112_missions SET status='IN_PROGRESS', claimant_subject=$2,claim_secret_hash=$3,
      claim_expires_at=now()+interval '20 minutes',version=version+1,updated_at=now()
      WHERE id=$1 AND assigned_subject=$2 AND tenant_id=$4 AND
        (status='PENDING' OR (status='IN_PROGRESS' AND claim_expires_at < now()))
      RETURNING id,tenant_id,assigned_subject,case_id,question,reference_date,status,version,claim_expires_at,result_bundle`,
    [id,subject,hash,tenant],
  );
  if (!rows.length) throw new MissionError("CLAIM_CONFLICT");
  // Only the claimant receives the one-time token; the DB stores its hash.
  return { mission: publicMission(rows[0]), claimToken: secret, claimExpiresAt: rows[0].claim_expires_at };
}
export async function completeMission(subjectValue: unknown,tenantValue: unknown,idValue: unknown, claimValue: unknown, bundle: unknown) {
  const subject = activeSubject(subjectValue), tenant=activeTenant(tenantValue), id = requiredText(idValue,128), hash=sha256(token(claimValue));
  if (!bundle || typeof bundle !== "object" || Array.isArray(bundle)) throw new MissionError("INVALID_INPUT");
  const serialized = JSON.stringify(bundle);
  if (serialized.length > 100_000) throw new MissionError("INVALID_INPUT");
  const value = JSON.parse(serialized);
  if (!Array.isArray(value.sources) || value.sources.length > 50) throw new MissionError("INVALID_INPUT");
  for (const source of value.sources) {
    if (!source || typeof source !== "object" || Array.isArray(source)
      || typeof source.provider !== "string" || source.provider.length > 100
      || typeof source.citation !== "string" || source.citation.length > 3000) throw new MissionError("INVALID_INPUT");
  }
  const rows = await query<MissionRow>(
    `UPDATE rc112_missions SET status='COMPLETED',result_bundle=$4::jsonb,
       claim_secret_hash=NULL,claimant_subject=NULL,claim_expires_at=NULL,
       completed_at=now(),updated_at=now(),version=version+1
     WHERE id=$1 AND assigned_subject=$2 AND tenant_id=$5 AND claimant_subject=$2
       AND claim_secret_hash=$3 AND claim_expires_at>now() AND status='IN_PROGRESS'
     RETURNING id,tenant_id,assigned_subject,case_id,question,reference_date,status,version,claim_expires_at,result_bundle`,
    [id,subject,hash,serialized,tenant],
  );
  if (!rows.length) throw new MissionError("INVALID_CLAIM");
  return { mission: publicMission(rows[0]), stored: true };
}

export async function inspectMissionDatabase(): Promise<{
  configured:boolean;
  connection:"NOT_CONFIGURED"|"READY"|"UNAVAILABLE";
  schemaReady:boolean;
  reason:"NO_ENV"|"MALFORMED_URL"|"WRONG_DATABASE"|"WRONG_ROLE"|"WRONG_HOST"|"TLS_DISABLED"|"AUTH_REJECTED"|"DATABASE_MISSING"|"NETWORK_ERROR"|"TLS_ERROR"|"QUERY_ERROR"|"UNKNOWN"|"OK";
}> {
  const fail=(reason:"NO_ENV"|"MALFORMED_URL"|"WRONG_DATABASE"|"WRONG_ROLE"|"WRONG_HOST"|"TLS_DISABLED"|"AUTH_REJECTED"|"DATABASE_MISSING"|"NETWORK_ERROR"|"TLS_ERROR"|"QUERY_ERROR"|"UNKNOWN")=>({
    configured:reason!=="NO_ENV",connection:reason==="NO_ENV"?"NOT_CONFIGURED" as const:"UNAVAILABLE" as const,
    schemaReady:false,reason,
  });
  const connection=process.env.RC112_DATABASE_URL;
  if (!connection) return fail("NO_ENV");
  let url:URL;
  try {url=new URL(connection);} catch {return fail("MALFORMED_URL");}
  if (!["postgresql:","postgres:"].includes(url.protocol)) return fail("MALFORMED_URL");
  if (decodeURIComponent(url.pathname)!=="/rc112db") return fail("WRONG_DATABASE");
  if (decodeURIComponent(url.username)!=="rc112_mcp_app") return fail("WRONG_ROLE");
  if (!url.hostname.endsWith(".neon.tech")) return fail("WRONG_HOST");
  if (url.searchParams.get("sslmode")==="disable") return fail("TLS_DISABLED");
  const pool=new Pool({connectionString:connection,max:1,connectionTimeoutMillis:4000,idleTimeoutMillis:1000,ssl:{rejectUnauthorized:true}});
  try {
    const result=await pool.query<{db:string,mission_table:string|null,events_table:string|null}>(
      "SELECT current_database() AS db,to_regclass('public.rc112_missions')::text AS mission_table,to_regclass('public.rc112_mission_events')::text AS events_table");
    const row=result.rows[0];
    const ok=row?.db==="rc112db";
    return {configured:true,connection:ok?"READY":"UNAVAILABLE",schemaReady:!!row?.mission_table&&!!row?.events_table,reason:ok?"OK":"WRONG_DATABASE"};
  } catch(e) {
    // Whitelist only safe diagnostic categories. Never output the error message,
    // host, URL, credentials, query, or Neon identifiers.
    const code=(e as {code?:unknown}).code;
    if (code==="28P01"||code==="28000") return fail("AUTH_REJECTED");
    if (code==="3D000") return fail("DATABASE_MISSING");
    if (code==="ENOTFOUND"||code==="ETIMEDOUT"||code==="ECONNREFUSED"||code==="ENETUNREACH"||code==="EAI_AGAIN") return fail("NETWORK_ERROR");
    if (typeof code==="string"&&code.startsWith("08")) return fail("NETWORK_ERROR");
    if (typeof code==="string"&&code.startsWith("28")) return fail("AUTH_REJECTED");
    if (typeof code==="string"&&code.startsWith("42")) return fail("QUERY_ERROR");
    const name=(e as {name?:unknown}).name;
    if (name==="Error"&&typeof (e as {message?:unknown}).message==="string"
      && /cert|TLS|SSL|self.signed/i.test((e as {message:string}).message)) return fail("TLS_ERROR");
    return fail("UNKNOWN");
  } finally {await pool.end().catch(()=>{});}
}
