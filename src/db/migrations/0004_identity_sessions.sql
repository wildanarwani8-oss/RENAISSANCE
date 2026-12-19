-- D07 server-only application sessions. Feature-branch artifact only.
-- The B12 auth trigger omits identity_issuer; preserve its canonical provider mapping.
ALTER TABLE users ALTER COLUMN identity_issuer SET DEFAULT 'supabase-auth';
CREATE TABLE IF NOT EXISTS identity_sessions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 provider_id varchar(80) NOT NULL, provider_issuer varchar(500) NOT NULL,
 provider_subject varchar(500) NOT NULL, provider_session_id varchar(500),
 credential_digest text NOT NULL UNIQUE, refresh_token_digest text NOT NULL,
 token_ciphertext text NOT NULL, token_nonce text NOT NULL, token_auth_tag text NOT NULL,
 key_version smallint NOT NULL DEFAULT 1, generation bigint NOT NULL DEFAULT 0,
 state_version bigint NOT NULL DEFAULT 0,
 refresh_state varchar(24) NOT NULL DEFAULT 'idle' CHECK (refresh_state IN ('idle','in_flight','uncertain','recovery_in_flight')),
 refresh_attempt_id uuid, refresh_lease_until timestamptz,
 status varchar(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked')),
 last_seen_at timestamptz NOT NULL DEFAULT now(), created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL, absolute_expires_at timestamptz NOT NULL,
 revoked_at timestamptz, revoke_reason varchar(80),
 CHECK (expires_at <= absolute_expires_at),
 CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS identity_sessions_user_active_idx ON identity_sessions(user_id,created_at DESC) WHERE status='active';
CREATE INDEX IF NOT EXISTS identity_sessions_refresh_lease_idx ON identity_sessions(refresh_lease_until) WHERE refresh_state IN ('in_flight','uncertain','recovery_in_flight');
ALTER TABLE identity_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_sessions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE identity_sessions FROM PUBLIC;
DO $d07$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN EXECUTE 'REVOKE ALL ON TABLE identity_sessions FROM anon'; END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN EXECUTE 'REVOKE ALL ON TABLE identity_sessions FROM authenticated'; END IF;
END; $d07$;
