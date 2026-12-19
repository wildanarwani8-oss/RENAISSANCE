# CP02 R1 D07 | Per-user RLS and Vercel Preview Runbook

## Scope and safety boundary

- Target database remains the CEO-designated existing LYCEUM Supabase project: `hsuvzcifxwfxwajxgaet`.
- This runbook is for a non-production Vercel Preview deployment of branch `feature/cp02-r1-safe-remediation`.
- It does not authorize applying migrations, creating database roles, setting secrets, changing Production variables, or deploying to Production.
- The current work only changes source files on the feature branch and validates migrations against an isolated PostgreSQL 17 CI service.

## RLS design

The runtime role is a `NOLOGIN`, `NOBYPASSRLS`, non-superuser group role. A separate login role inherits its grants.

The server sets these custom PostgreSQL settings with `set_config(..., true)` inside the same explicit transaction as the protected query:

- `app.user_id`: resolved internal LYCEUM user UUID.
- `app.identity_issuer` and `app.identity_subject`: provider identity used to resolve the internal user.
- `app.session_credential_digest`: keyed digest of the opaque application session cookie.

Policies enforce:

- `users` SELECT: only the current internal user or the exact provider identity being resolved.
- `identity_sessions` SELECT: only the row matching the transaction's session credential digest.
- `identity_sessions` INSERT/UPDATE: both the internal user UUID and session credential digest must match the transaction context.
- No DELETE, DDL, role-management, or unrelated table privileges are granted to the runtime group.

The initial session lookup is limited to the keyed credential digest. The store then resolves the row's user and provider identity, sets the remaining context, and performs the rest of the operation in that same transaction. Transaction-local settings are cleared automatically at transaction end, preventing connection-pool context leakage.

**Security limitation:** custom GUC values are set by the trusted application server. This is defense-in-depth against accidental cross-user queries and missing ownership predicates; it does not protect against a fully compromised backend process that can set arbitrary GUC values. Never expose the database credential or session peppers to a browser.

## Isolated PostgreSQL validation

CI uses a disposable PostgreSQL 17 service, creates a random schema, applies migrations 0004 and 0005 there, and drops the schema during teardown. The role is cluster-scoped inside that disposable CI database only.

Required assertions:

1. Runtime group role is NOLOGIN, NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE, and NOREPLICATION.
2. Runtime role can resolve one provider identity and access its matching session.
3. A second user's row and session are invisible under the first user's context.
4. Cross-user UPDATE returns zero rows.
5. INSERT for a different user fails the RLS WITH CHECK policy.
6. Runtime role cannot read an unrelated private table.
7. Existing refresh single-winner and logout-fencing tests continue to pass.

## Deferred database activation procedure

Perform these steps only after separate CEO authorization for the LYCEUM database change.

1. Take a current schema/migration backup and confirm the target project reference is `hsuvzcifxwfxwajxgaet`.
2. Apply migrations `0004_identity_sessions.sql` then `0005_renaissance_runtime_role.sql` using the approved migration/admin connection. Do not use the runtime login role for migrations.
3. Confirm `identity_sessions` exists, RLS is enabled and forced, `renaissance_runtime` is NOLOGIN/NOBYPASSRLS, and the runtime policies contain the expected transaction-context predicates.
4. Create a dedicated login role only after the migration has created the group role. Generate its password in a password manager or secure secret generator and enter it directly into the approved SQL console. Never put it in this repository or chat.

Example SQL template for an approved operator to execute after review (replace the placeholder locally; do not commit the real password):

```sql
CREATE ROLE renaissance_preview_login
  LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE
  NOREPLICATION NOBYPASSRLS
  PASSWORD '<GENERATE_AND_ENTER_SECRET_LOCALLY>';

GRANT CONNECT ON DATABASE postgres TO renaissance_preview_login;
GRANT renaissance_runtime TO renaissance_preview_login;
```

If the login role already exists, stop and inspect its attributes and memberships. Do not blindly recreate it or reset its password.

5. Verify the login role is LOGIN but not SUPERUSER/BYPASSRLS and inherits membership in `renaissance_runtime`. Confirm it has no other privileged memberships.
6. Use the Supabase Connect panel to obtain the exact Shared Pooler (Supavisor) transaction-mode host and database name. For Vercel serverless runtime use port `6543`; use SSL. The username format is `renaissance_preview_login.<project-ref>`. Do not guess the pooler hostname.
7. Do not use the direct database admin URL, `postgres`, or `service_role` as the application runtime credential.

## Vercel Preview-only configuration procedure

After database activation is separately approved:

1. Open Vercel project `renaissance` → Settings → Environment Variables.
2. Add the variables below with **Preview** selected and branch scope set only to `feature/cp02-r1-safe-remediation`. Do not select Production.
3. Use the exact Supabase URL and publishable key from the LYCEUM project dashboard.
4. Set `DATABASE_URL` to the dedicated login role via Supavisor transaction mode (port 6543), with `sslmode=require`.
5. Generate four independent secrets:
   - `SESSION_LOOKUP_PEPPER`: 32 random bytes, base64url encoded.
   - `SESSION_REFRESH_PEPPER`: a different 32 random bytes, base64url encoded.
   - `SESSION_TOKEN_ENCRYPTION_KEY`: independent 32-byte AES-256 key, base64url encoded.
   - `AUTH_CSRF_SECRET`: independent random secret of at least 32 UTF-8 bytes.
6. Set `AUTH_ALLOWED_ORIGINS` to the exact HTTPS branch alias:
   `https://renaissance-git-feature-cp02-r1-safe-remediation-lyceum11.vercel.app`
7. Redeploy only the Preview branch so the Preview runtime receives the variables. Verify the deployment target remains Preview and `live=false`.
8. Never decrypt or copy existing environment values for unrelated branches.

Required variable names (values are not stored here):

- `SUPABASE_URL`
- `SUPABASE_PUBLISHABLE_KEY`
- `DATABASE_URL`
- `AUTH_ALLOWED_ORIGINS`
- `SESSION_LOOKUP_PEPPER`
- `SESSION_REFRESH_PEPPER`
- `SESSION_TOKEN_ENCRYPTION_KEY`
- `AUTH_CSRF_SECRET`

## Preview acceptance test

After Preview configuration and database activation are separately approved:

1. Confirm unauthenticated `GET /api/v1/session` returns 401 and no session cookie.
2. Sign in with a dedicated non-production Supabase test user that has an active internal `users` mapping.
3. Confirm `GET /api/v1/session` returns the mapped internal user.
4. Repeat with a second test user and verify the first user's session cannot be read or modified in the second user's context.
5. Verify refresh, idle expiry, absolute expiry, logout, and replay of a revoked cookie.
6. Confirm no browser bundle, response body, or client-visible environment exposes `DATABASE_URL`, peppers, encryption key, or provider refresh tokens.
7. Record the deployment URL, branch SHA, test results, and relevant redacted logs. Do not record secret values.

## Current status

- Migrations 0004 and 0005 are feature-branch source artifacts only.
- No migration has been applied to LYCEUM Supabase.
- No runtime login role or password has been created.
- No Vercel environment variable has been changed.
- CI is the only approved isolated PostgreSQL execution environment for this work.
