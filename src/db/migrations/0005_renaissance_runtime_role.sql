-- D07 least-privilege PostgreSQL role for the server-only RENAISSANCE runtime.
-- This migration creates a NOLOGIN group role only. A separate LOGIN credential
-- must be provisioned out-of-band and granted membership after secret approval.
-- Row context is installed with SET LOCAL inside each application transaction.
-- This protects against accidental cross-user queries; it is not a boundary
-- against a fully compromised backend process that can set arbitrary custom GUCs.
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

  -- Replace any earlier permissive D07 policies instead of preserving them.
  EXECUTE format('DROP POLICY IF EXISTS renaissance_runtime_users_select ON %I.users', app_schema);
  EXECUTE format('CREATE POLICY renaissance_runtime_users_select ON %I.users
    FOR SELECT TO renaissance_runtime
    USING (
      id = NULLIF(current_setting(''app.user_id'', true), '''')::uuid
      OR (
        identity_issuer = NULLIF(current_setting(''app.identity_issuer'', true), '''')
        AND identity_subject = NULLIF(current_setting(''app.identity_subject'', true), '''')
      )
    )', app_schema);

  -- First lookup is constrained to one opaque, keyed session credential.
  EXECUTE format('DROP POLICY IF EXISTS renaissance_runtime_sessions_select ON %I.identity_sessions', app_schema);
  EXECUTE format('CREATE POLICY renaissance_runtime_sessions_select ON %I.identity_sessions
    FOR SELECT TO renaissance_runtime
    USING (
      credential_digest = NULLIF(current_setting(''app.session_credential_digest'', true), '''')
    )', app_schema);

  -- Session creation and mutation require both the resolved user and that
  -- user's credential digest in the same transaction-local context.
  EXECUTE format('DROP POLICY IF EXISTS renaissance_runtime_sessions_insert ON %I.identity_sessions', app_schema);
  EXECUTE format('CREATE POLICY renaissance_runtime_sessions_insert ON %I.identity_sessions
    FOR INSERT TO renaissance_runtime
    WITH CHECK (
      user_id = NULLIF(current_setting(''app.user_id'', true), '''')::uuid
      AND credential_digest = NULLIF(current_setting(''app.session_credential_digest'', true), '''')
    )', app_schema);

  EXECUTE format('DROP POLICY IF EXISTS renaissance_runtime_sessions_update ON %I.identity_sessions', app_schema);
  EXECUTE format('CREATE POLICY renaissance_runtime_sessions_update ON %I.identity_sessions
    FOR UPDATE TO renaissance_runtime
    USING (
      user_id = NULLIF(current_setting(''app.user_id'', true), '''')::uuid
      AND credential_digest = NULLIF(current_setting(''app.session_credential_digest'', true), '''')
    )
    WITH CHECK (
      user_id = NULLIF(current_setting(''app.user_id'', true), '''')::uuid
      AND credential_digest = NULLIF(current_setting(''app.session_credential_digest'', true), '''')
    )', app_schema);
END;
$d07$;
