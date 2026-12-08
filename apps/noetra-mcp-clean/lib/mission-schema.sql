-- RC112 only: execute on a newly provisioned, dedicated RC112 database.
-- Never apply to RC111, V7 or Production.
CREATE TABLE IF NOT EXISTS rc112_missions (
  id text PRIMARY KEY CHECK (length(id) BETWEEN 1 AND 128),
  tenant_id text NOT NULL CHECK (
    length(tenant_id) BETWEEN 1 AND 128
    AND tenant_id ~ '^org_[A-Za-z0-9]+$'
  ),
  assigned_subject text NOT NULL CHECK (length(assigned_subject) BETWEEN 1 AND 256),
  case_id text NOT NULL CHECK (length(case_id) BETWEEN 1 AND 128),
  question text NOT NULL CHECK (length(question) BETWEEN 1 AND 8192),
  reference_date date NOT NULL,
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','IN_PROGRESS','COMPLETED','DEFERRED')),
  version integer NOT NULL DEFAULT 1,
  claimant_subject text,
  claim_secret_hash text,
  claim_expires_at timestamptz,
  result_bundle jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  CONSTRAINT rc112_claim_state CHECK (
    (status <> 'IN_PROGRESS') OR (claimant_subject IS NOT NULL AND claim_secret_hash IS NOT NULL AND claim_expires_at IS NOT NULL)
  )
);
CREATE INDEX IF NOT EXISTS rc112_missions_subject_status_idx ON rc112_missions (assigned_subject,status,created_at);
CREATE TABLE IF NOT EXISTS rc112_mission_events (
  event_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  mission_id text NOT NULL REFERENCES rc112_missions(id),
  action text NOT NULL CHECK(action IN ('CLAIM','SUBMIT','COMPLETE','DEFER')),
  actor_subject text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);
-- Provision a distinct, least-privilege app role for RC112 outside this migration.
-- Creation of missions is reserved for a future authenticated NOETRA service API,
-- not exposed to the ChatGPT MCP client.
