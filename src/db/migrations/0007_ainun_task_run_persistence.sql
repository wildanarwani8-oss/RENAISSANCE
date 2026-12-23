-- CORE-01.2: AINUN task and run persistence.
-- Additive only. This file is intentionally NOT executed by this patch.
-- Runtime identity must be authenticated by the server before transaction-local
-- app.user_id / app.platform_admin context is established.
-- Custom GUCs mitigate accidental cross-owner access, not a compromised backend.

CREATE TABLE public.agent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_type varchar(24) NOT NULL
    CHECK (owner_type IN ('user', 'organization', 'platform')),
  owner_id varchar(180) NOT NULL,
  module_id varchar(120) NOT NULL,
  requested_by uuid NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  objective text NOT NULL,
  context jsonb NOT NULL DEFAULT '{}'::jsonb,
  status varchar(24) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  priority smallint NOT NULL DEFAULT 3 CHECK (priority BETWEEN 1 AND 5),
  idempotency_key varchar(180) NOT NULL,
  request_fingerprint varchar(64) NOT NULL,
  deadline_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  CONSTRAINT agent_tasks_idempotency_uq
    UNIQUE (owner_type, owner_id, module_id, idempotency_key)
);

CREATE INDEX agent_tasks_owner_status_created_idx
  ON public.agent_tasks (owner_type, owner_id, status, created_at);

CREATE TABLE public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id uuid NOT NULL REFERENCES public.agent_tasks(id) ON DELETE RESTRICT,
  agent_id varchar(120) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  started_at timestamptz,
  finished_at timestamptz,
  cancel_requested_at timestamptz,
  version integer NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX agent_runs_task_created_idx
  ON public.agent_runs (task_id, created_at);
CREATE INDEX agent_runs_status_created_idx
  ON public.agent_runs (status, created_at);

CREATE TABLE public.agent_run_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.agent_runs(id) ON DELETE RESTRICT,
  attempt_number integer NOT NULL CHECK (attempt_number > 0),
  status varchar(24) NOT NULL DEFAULT 'running'
    CHECK (status IN ('running', 'succeeded', 'failed', 'cancelled')),
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  error_code varchar(64),
  error_message text,
  retryable boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT agent_run_attempts_run_number_uq UNIQUE (run_id, attempt_number)
);

CREATE INDEX agent_run_attempts_run_created_idx
  ON public.agent_run_attempts (run_id, created_at);

-- CORE-01.2 explicit privilege lockdown.
REVOKE ALL PRIVILEGES ON TABLE
  public.agent_tasks,
  public.agent_runs,
  public.agent_run_attempts
FROM PUBLIC;

DO $core012$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.agent_tasks, public.agent_runs, public.agent_run_attempts FROM anon';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    EXECUTE 'REVOKE ALL PRIVILEGES ON TABLE public.agent_tasks, public.agent_runs, public.agent_run_attempts FROM authenticated';
  END IF;
END;
$core012$;

-- Least-privilege access for the existing server-only runtime role.
GRANT SELECT ON TABLE public.organization_memberships TO renaissance_runtime;

GRANT SELECT, INSERT ON TABLE
  public.agent_tasks, public.agent_runs, public.agent_run_attempts
  TO renaissance_runtime;

-- Prevent reassignment of task ownership and parent relationships.
GRANT UPDATE (
  objective, context, status, priority, deadline_at, updated_at, finished_at
) ON TABLE public.agent_tasks TO renaissance_runtime;

GRANT UPDATE (
  status, started_at, finished_at, cancel_requested_at, version, updated_at
) ON TABLE public.agent_runs TO renaissance_runtime;

GRANT UPDATE (
  status, finished_at, error_code, error_message, retryable
) ON TABLE public.agent_run_attempts TO renaissance_runtime;

-- Membership visibility is restricted to the authenticated user's own active rows.
DROP POLICY IF EXISTS renaissance_runtime_memberships_select ON public.organization_memberships;
CREATE POLICY renaissance_runtime_memberships_select
  ON public.organization_memberships
  FOR SELECT TO renaissance_runtime
  USING (
    user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
    AND status = 'active'
  );

-- Enforce row-level security on task ownership.
ALTER TABLE public.agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_tasks FORCE ROW LEVEL SECURITY;

-- Task reads follow ownership. Organization members with active
-- membership may access shared organization tasks, not only their own tasks.
CREATE POLICY renaissance_runtime_agent_tasks_select
  ON public.agent_tasks FOR SELECT TO renaissance_runtime
  USING (
    (owner_type = 'user'
      AND owner_id = NULLIF(current_setting('app.user_id', true), ''))
    OR (
      owner_type = 'organization'
      AND EXISTS (
        SELECT 1 FROM public.organization_memberships m
        WHERE m.organization_id::text = agent_tasks.owner_id
          AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
          AND m.status = 'active'
      )
    )
    OR (
      owner_type = 'platform'
      AND NULLIF(current_setting('app.platform_admin', true), '') = 'true'
    )
  );

-- Creation always records the authenticated requester.
CREATE POLICY renaissance_runtime_agent_tasks_insert
  ON public.agent_tasks FOR INSERT TO renaissance_runtime
  WITH CHECK (
    requested_by = NULLIF(current_setting('app.user_id', true), '')::uuid
    AND (
      (owner_type = 'user'
        AND owner_id = NULLIF(current_setting('app.user_id', true), ''))
      OR (
        owner_type = 'organization'
        AND EXISTS (
          SELECT 1 FROM public.organization_memberships m
          WHERE m.organization_id::text = agent_tasks.owner_id
            AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
            AND m.status = 'active'
        )
      )
      OR (
        owner_type = 'platform'
        AND NULLIF(current_setting('app.platform_admin', true), '') = 'true'
      )
    )
  );

-- Updates follow current ownership access. Column-level grants above prevent
-- changing owner, requester, idempotency identity, or parent relationships.
CREATE POLICY renaissance_runtime_agent_tasks_update
  ON public.agent_tasks FOR UPDATE TO renaissance_runtime
  USING (
    (owner_type = 'user'
      AND owner_id = NULLIF(current_setting('app.user_id', true), ''))
    OR (
      owner_type = 'organization'
      AND EXISTS (
        SELECT 1 FROM public.organization_memberships m
        WHERE m.organization_id::text = agent_tasks.owner_id
          AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
          AND m.status = 'active'
      )
    )
    OR (
      owner_type = 'platform'
      AND NULLIF(current_setting('app.platform_admin', true), '') = 'true'
    )
  )
  WITH CHECK (
    (owner_type = 'user'
      AND owner_id = NULLIF(current_setting('app.user_id', true), ''))
    OR (
      owner_type = 'organization'
      AND EXISTS (
        SELECT 1 FROM public.organization_memberships m
        WHERE m.organization_id::text = agent_tasks.owner_id
          AND m.user_id = NULLIF(current_setting('app.user_id', true), '')::uuid
          AND m.status = 'active'
      )
    )
    OR (
      owner_type = 'platform'
      AND NULLIF(current_setting('app.platform_admin', true), '') = 'true'
    )
  );

-- Runs inherit access from their parent task.
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_runs FORCE ROW LEVEL SECURITY;

CREATE POLICY renaissance_runtime_agent_runs_select
  ON public.agent_runs FOR SELECT TO renaissance_runtime
  USING (EXISTS (
    SELECT 1 FROM public.agent_tasks t WHERE t.id = agent_runs.task_id
  ));

CREATE POLICY renaissance_runtime_agent_runs_insert
  ON public.agent_runs FOR INSERT TO renaissance_runtime
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.agent_tasks t WHERE t.id = agent_runs.task_id
  ));

CREATE POLICY renaissance_runtime_agent_runs_update
  ON public.agent_runs FOR UPDATE TO renaissance_runtime
  USING (EXISTS (
    SELECT 1 FROM public.agent_tasks t WHERE t.id = agent_runs.task_id
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.agent_tasks t WHERE t.id = agent_runs.task_id
  ));

-- Attempts inherit access through their run and parent task.
ALTER TABLE public.agent_run_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_run_attempts FORCE ROW LEVEL SECURITY;

CREATE POLICY renaissance_runtime_agent_run_attempts_select
  ON public.agent_run_attempts FOR SELECT TO renaissance_runtime
  USING (EXISTS (
    SELECT 1 FROM public.agent_runs r
    WHERE r.id = agent_run_attempts.run_id
  ));

CREATE POLICY renaissance_runtime_agent_run_attempts_insert
  ON public.agent_run_attempts FOR INSERT TO renaissance_runtime
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.agent_runs r
    WHERE r.id = agent_run_attempts.run_id
  ));

CREATE POLICY renaissance_runtime_agent_run_attempts_update
  ON public.agent_run_attempts FOR UPDATE TO renaissance_runtime
  USING (EXISTS (
    SELECT 1 FROM public.agent_runs r
    WHERE r.id = agent_run_attempts.run_id
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.agent_runs r
    WHERE r.id = agent_run_attempts.run_id
  ));
