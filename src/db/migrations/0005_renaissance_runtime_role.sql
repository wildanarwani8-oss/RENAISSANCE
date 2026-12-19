-- D07 least-privilege PostgreSQL role for the server-only RENAISSANCE runtime.
-- This migration creates a NOLOGIN group role only. A separate LOGIN credential
-- must be provisioned out-of-band and granted membership after secret approval.
DO $d07$
DECLARE
  existing_role record;
BEGIN
  SELECT rolcanlogin, rolsuper, rolcreatedb, rolcreaterole, rolreplication, rolbypassrls
    INTO existing_role
    FROM pg_roles
    WHERE rolname = 'renaissance_runtime';

  IF NOT FOUND THEN
    CREATE ROLE renaissance_runtime
      NOLOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE
      NOREPLICATION NOBYPASSRLS;
  ELSIF existing_role.rolcanlogin
     OR existing_role.rolsuper
     OR existing_role.rolcreatedb
     OR existing_role.rolcreaterole
     OR existing_role.rolreplication
     OR existing_role.rolbypassrls THEN
    RAISE EXCEPTION 'Existing renaissance_runtime role has unsafe attributes; manual review required';
  END IF;
END;
$d07$;

DO $d07$
DECLARE
  app_schema text := current_schema();
BEGIN
  EXECUTE format('GRANT USAGE ON SCHEMA %I TO renaissance_runtime', app_schema);
  EXECUTE format('GRANT SELECT ON TABLE %I.users TO renaissance_runtime', app_schema);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE ON TABLE %I.identity_sessions TO renaissance_runtime', app_schema);

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = app_schema
      AND tablename = 'users'
      AND policyname = 'renaissance_runtime_users_select'
  ) THEN
    EXECUTE format(
      'CREATE POLICY renaissance_runtime_users_select ON %I.users FOR SELECT TO renaissance_runtime USING (true)',
      app_schema
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = app_schema
      AND tablename = 'identity_sessions'
      AND policyname = 'renaissance_runtime_sessions_select'
  ) THEN
    EXECUTE format(
      'CREATE POLICY renaissance_runtime_sessions_select ON %I.identity_sessions FOR SELECT TO renaissance_runtime USING (true)',
      app_schema
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = app_schema
      AND tablename = 'identity_sessions'
      AND policyname = 'renaissance_runtime_sessions_insert'
  ) THEN
    EXECUTE format(
      'CREATE POLICY renaissance_runtime_sessions_insert ON %I.identity_sessions FOR INSERT TO renaissance_runtime WITH CHECK (true)',
      app_schema
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = app_schema
      AND tablename = 'identity_sessions'
      AND policyname = 'renaissance_runtime_sessions_update'
  ) THEN
    EXECUTE format(
      'CREATE POLICY renaissance_runtime_sessions_update ON %I.identity_sessions FOR UPDATE TO renaissance_runtime USING (true) WITH CHECK (true)',
      app_schema
    );
  END IF;
END;
$d07$;
