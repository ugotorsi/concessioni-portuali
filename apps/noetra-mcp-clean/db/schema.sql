-- RC112 clean-room ONLY. Apply to a newly provisioned, dedicated RC112 database.
-- Never apply to RC111, V7, Production or any existing shared database.
BEGIN;
CREATE TABLE IF NOT EXISTS rc112_missions (
  mission_id text PRIMARY KEY CHECK (length(mission_id) BETWEEN 1 AND 160),
  assigned_workos_subject text NOT NULL CHECK (length(assigned_workos_subject) BETWEEN 1 AND 256),
  tenant_reference text NOT NULL CHECK (length(tenant_reference) BETWEEN 1 AND 160),
  case_reference text NOT NULL CHECK (length(case_reference) BETWEEN 1 AND 160),
  status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','IN_PROGRESS','COMPLETED','DEFERRED')),
  question text NOT NULL CHECK (length(question) BETWEEN 1 AND 6000),
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rc112_missions_owner_pending_idx
  ON rc112_missions (assigned_workos_subject, created_at)
  WHERE status='PENDING';
-- Provisioning must be controlled by a trusted administrator; no public INSERT route.
COMMIT;
