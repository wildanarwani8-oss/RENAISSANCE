# CP02-R1 D07 PostgreSQL Session Store and Concurrency Specification

Status: IMPLEMENTED ON FEATURE BRANCH; NOT APPROVED FOR PRODUCTION.

## Implementation checkpoint (2026-12-19)

- Implemented on `feature/cp02-r1-safe-remediation`: PostgreSQL-backed application sessions, opaque 256-bit credentials with keyed digests, AES-256-GCM encrypted provider tokens, CSRF binding, active internal-user mapping, 30-minute idle timeout, 7-day absolute expiry, refresh claim fencing, and terminal local logout.
- Added migrations `0004_identity_sessions.sql` and `0005_renaissance_runtime_role.sql`, Drizzle schema, session API integration, and PostgreSQL integration coverage using two independent connection pools. Migration 0005 creates a NOLOGIN, NOBYPASSRLS group role and grants only `users` SELECT plus `identity_sessions` SELECT/INSERT/UPDATE under role-scoped RLS policies.
- CI run #301 on commit `3a4f09ab5c99e40cbdf19c7ff97becc92ae241a3` completed with `success` for all configured repository/application checks. This validates the feature-branch build and isolated PostgreSQL integration job, not a live Supabase Auth or deployment runtime.
- The PostgreSQL race test verifies a single durable claim winner across 20 workers/two pools. Its provider-call counter simulates the application rule that only the winner may call the provider; it is not a live Supabase or multi-process HTTP refresh test.
- NOT IMPLEMENTED: automatic recovery after provider refresh succeeds but before the durable database commit. Ambiguous outcomes fail closed and require re-authentication. Key rotation/version rollover procedure is also not implemented.
- VERIFIED ON FEATURE BRANCH: runtime role/RLS design and PostgreSQL integration tests pass in CI #313. The Supabase project has not received either migration. A separate LOGIN role/password and Vercel Preview `DATABASE_URL` mapping remain unprovisioned and unverified.
- NOT VERIFIED: runtime secret configuration; live Supabase Auth session-ID continuity; end-to-end provider refresh and crash-window behavior.
- Vercel evidence checked 2026-12-19: project `renaissance` (`prj_B3wJWJCa48x8BmRDMVJDDugQZDEe`) is `live: false`; its latest deployment is READY with no Production target. The visible Preview `DATABASE_URL` inventory previously observed is assigned to `feature/cp02-stage-3-continuation`, not this R1 branch. A branch-filtered inventory for `feature/cp02-r1-safe-remediation` returned no entries; hidden Production entry count was zero. No value was decrypted or retrieved. The R1 runtime database connection and role mapping therefore remain unverified.
- CEO has confirmed the existing Supabase project `LYCEUM` (`hsuvzcifxwfxwajxgaet`) as the RENAISSANCE target to preserve the existing Free-tier allocation. This is the selected target; it is not yet proven to be wired to the RENAISSANCE R1 Vercel runtime.
- Read-only Supabase inspection on 2026-12-19: project is `ACTIVE_HEALTHY`, PostgreSQL 17.12, region `ap-southeast-1`, migrations through `0003`, and no `identity_sessions` table. Existing `public.users`, `organizations`, `organization_memberships`, `audit_events`, and `learning_progress` tables are present; inventory reported zero rows for these tables. `public.users` has the unique `(identity_issuer, identity_subject)` mapping and an `auth.users` insert trigger (`on_auth_user_created_lyceum`). However, the live `identity_issuer` column has no default, so the current trigger's insert omitting that column would fail. Migration `0004_identity_sessions.sql` explicitly sets the default to `supabase-auth`, matching the RENAISSANCE provider ID and resolving this schema drift when the migration is separately approved and applied.
- All five inspected public application tables have RLS enabled and no policies. This is fail-closed for API roles. `postgres` and `service_role` have `BYPASSRLS`; neither is approved as the RENAISSANCE runtime role. A dedicated least-privilege runtime role and matching private server-side access policy remain to be designed and provisioned. No schema, role, grant, policy, or data changes were made during this inspection.
- NOT CONFIGURED: `SESSION_LOOKUP_PEPPER`, `SESSION_REFRESH_PEPPER`, `SESSION_TOKEN_ENCRYPTION_KEY`, and `AUTH_CSRF_SECRET` in any live runtime. Do not send these secrets through chat.
- The migration exists on the feature branch only and has NOT been applied to any database. Production authentication remains DISABLED. No PR, merge, deployment, or production migration has occurred.

The remaining sections preserve the original design rationale and acceptance criteria. They are not evidence that every proposed recovery, runtime-role, rotation, or live-provider requirement has been implemented or verified.

Authentication remains DISABLED in every live environment until the runtime database role/RLS policy, secret provisioning, recovery decision, and isolated Supabase validation are completed and separately approved. This specification does not authorize production operations.

## 1. Repository baseline

Target branch: `feature/cp02-r1-safe-remediation`.

Reviewed repository facts:
- PostgreSQL access is provided by `src/db/client.ts` through a lazy `pg.Pool` and Drizzle ORM.
- `src/db/schema.ts` currently defines users, organizations, memberships, audit events, and learning progress. No application session table exists.
- `package.json` pins Drizzle ORM 0.45.4, Drizzle Kit 0.31.11, and pg 8.23.1.
- Current CI runs Node tests, typecheck, and build. It has no PostgreSQL service/container job.
- Existing identity tests are mostly static source-contract tests; they do not prove PostgreSQL row locking, transaction isolation, or multi-instance concurrency.
- Existing session adapter validates Supabase identity but does not persist an application session. Refresh exists as a provider call but is not exposed through a refresh route.

## 2. Goals and non-goals

Goals:
- Enforce 30-minute idle timeout and immutable 7-day absolute expiry.
- Support multiple independently revocable sessions per user/device.
- Coordinate refresh across application instances using PostgreSQL only.
- Store no raw provider refresh token in the database.
- Fail closed on database uncertainty and prevent stale refresh attempts from overwriting newer state.
- Make the refresh state machine testable with real PostgreSQL.

Non-goals:
- No provider authentication activation.
- No Supabase project/Auth setting changes.
- No production database connection or migration.
- No single-session-per-user policy.
- No in-memory lock or distributed cache fallback.

## 3. Proposed table: `public.identity_sessions`

Candidate schema only. Exact Drizzle definitions, SQL types, constraints, indexes, RLS policy, and migration remain subject to a separate implementation review.

| Field | Proposed type | Purpose |
|---|---|---|
| id | uuid PK | Opaque application session ID; generated server-side |
| user_id | uuid FK users(id) | Internal user owner |
| provider_id | varchar(64) | Provider namespace, currently Supabase adapter |
| provider_subject | varchar(500) | Verified provider subject |
| provider_session_id | uuid nullable | Supabase JWT `session_id`, correlation only |
| refresh_token_digest | bytea | HMAC-SHA-256 digest of current refresh token |
| refresh_generation | bigint | Monotonic generation, starts at 0 |
| status | varchar(16) | active or revoked |
| refresh_state | varchar(16) | idle, in_flight, or uncertain |
| refresh_attempt_id | uuid nullable | Unique owner of current refresh attempt |
| refresh_lease_until | timestamptz nullable | Bounds ordinary in-flight ownership |
| created_at | timestamptz | Immutable creation time |
| last_seen_at | timestamptz | Last accepted authenticated application request |
| absolute_expires_at | timestamptz | Immutable created_at + 7 days |
| revoked_at | timestamptz nullable | Local revocation time |
| revocation_reason | varchar(64) nullable | Bounded reason code |
| updated_at | timestamptz | Last state update |

### Constraints and indexes to evaluate

- FK `user_id -> users.id` with restrictive deletion semantics; user deletion must explicitly revoke/delete sessions according to an approved retention policy.
- CHECK constraints for known status/state values and non-negative generation.
- CHECK that `absolute_expires_at > created_at`.
- CHECK that `refresh_state = 'idle'` implies attempt/lease fields are null; in-flight/uncertain states require an attempt ID.
- Index active sessions by `user_id` and `created_at` for device/session management.
- Index `absolute_expires_at` and `last_seen_at` for bounded cleanup and diagnostics.
- Partial unique index on `(provider_id, provider_session_id)` when provider_session_id is non-null, if provider semantics and migration data confirm one local row per provider session.
- Do not index or log raw refresh tokens. Digest lookup is performed with a keyed digest and session ID.

## 4. Token and cookie binding

- Introduce a random opaque application session ID in an HttpOnly cookie (proposed name `lyceum_session`). Store only its identifier in the database; if the lookup design uses a separate cookie secret, store only a keyed digest.
- Keep access and refresh tokens HttpOnly. The raw refresh token remains in the protected cookie boundary and is sent to the provider only by server code.
- Store `HMAC-SHA-256(REFRESH_TOKEN_PEPPER, refresh_token)` in `refresh_token_digest`. Use a dedicated server-only secret with at least 32 random bytes, separate from `AUTH_CSRF_SECRET`. Key rotation and key-version metadata must be designed before production.
- Never use an unkeyed SHA hash for the refresh token digest, and never write raw tokens, cookies, Authorization headers, or request bodies to logs.
- After Supabase validates the bearer token, parse the already provider-validated JWT's `session_id` claim for correlation. It is not a replacement for application session state.
- Rotate the CSRF token whenever the access token/session binding rotates. Preserve the exact Origin allowlist and CSRF requirements for refresh/logout mutations.

## 5. Time and expiry rules

Use PostgreSQL time for all authoritative decisions, not client timestamps.

- Session creation sets `created_at = statement_timestamp()` and `absolute_expires_at = created_at + interval '7 days'`. The latter is immutable.
- A protected request is accepted only while status is active, `last_seen_at > statement_timestamp() - interval '30 minutes'`, and `absolute_expires_at > statement_timestamp()`.
- After identity and session binding checks pass, update `last_seen_at` in the same database operation that confirms the session is still active.
- A background refresh alone does not update `last_seen_at`; otherwise automatic refresh could keep an unattended session alive indefinitely.
- At exactly 30 minutes idle or at/past absolute expiry, reject.
- Cookie Max-Age is a convenience only. Server-side timestamps are authoritative.
- Cleanup is asynchronous and must not be required for access rejection. Expired rows remain invalid even if cleanup has not run.

## 6. Repository operations / transaction contract

Implement a provider-neutral repository interface in a later approved implementation. Suggested operations:

- `createSession(input)`
- `getActiveSession(sessionId)`
- `touchIfActive(sessionId, expectedUserId, expectedProviderSubject)`
- `claimRefresh(input)`
- `completeRefresh(input)`
- `markRefreshUncertain(input)`
- `revokeSession(sessionId, reason)`
- `revokeUserSessions(userId, reason)`

No operation may silently fall back to process memory.

### Protected request

Use one conditional UPDATE ... RETURNING (or an equivalent short transaction) that:
- matches session ID, user ID, provider ID, provider subject, and active status;
- checks idle and absolute deadlines using database time;
- advances last_seen_at;
- returns the row only if every predicate passes.

No row means invalid/expired/revoked/mismatched session. Database errors mean unavailable and fail closed (503 or equivalent), not unauthenticated success.

### Refresh claim

1. Validate exact Origin and CSRF, then validate the session cookie and provider token binding.
2. Begin a short database transaction.
3. Lock the target session row with `SELECT ... FOR UPDATE`.
4. Check active status, idle deadline, absolute deadline, provider/user binding, expected generation, and keyed digest of the presented refresh token.
5. If state is already in_flight, return a retryable conflict without calling Supabase.
6. If state is uncertain, do not grant a new ordinary refresh claim. Enter only the explicit recovery procedure below.
7. Set `refresh_state = 'in_flight'`, a fresh attempt UUID, and a bounded lease; commit before network I/O.
8. Call Supabase once with the presented refresh token. Never hold a database transaction/row lock open across provider network I/O.

### Refresh completion

After provider success:
1. Validate the returned access token through the provider user endpoint.
2. Verify subject and provider session_id match the stored session.
3. Compute the new keyed refresh-token digest.
4. In a new transaction, update only where session ID, attempt ID, generation, and in_flight state still match.
5. Replace digest, increment generation exactly once, clear attempt/lease, set state idle, and commit.
6. Only after commit, return new cookies with no-store headers.

A stale attempt must not overwrite a newer generation. If the conditional update affects zero rows, do not issue cookies.

### Provider timeout / process crash recovery

A provider refresh and a PostgreSQL commit cannot be one atomic transaction. A timeout or process crash can leave the provider rotated while local state still contains the parent digest.

Supabase documents two refresh-token reuse exceptions: a default 10-second reuse interval, and recovery when the parent of the currently active refresh token is presented. Therefore:
- A duplicate client request while an attempt is in_flight receives a retryable conflict and must not call the provider.
- If the provider outcome is ambiguous, persist/retain `uncertain` state. Lease expiry alone must not authorize another ordinary refresh.
- A dedicated recovery worker/request may make one bounded recovery attempt with the same parent token, relying only on Supabase's documented parent-token recovery behavior. Validate the returned identity/session binding and persist the active token digest with a compare-and-swap.
- Do not invent a wider reuse interval, retry indefinitely, or classify every duplicate as theft.
- If recovery cannot be proven, revoke the local application session and require sign-in. Do not restore the session from stale cookies.
- Provider behavior must be verified in an isolated non-production test before this recovery path is implemented.

## 7. Revocation semantics

- Local revocation is authoritative for application access and must commit even if Supabase is unavailable.
- Provider local sign-out is a separate best-effort operation with explicit CONFIRMED / REJECTED / UNAVAILABLE / NOT_ATTEMPTED outcome.
- Do not claim provider-wide revocation when only local revocation is confirmed.
- Revoking one device/session must not revoke other sessions for the same user.
- Administrative all-device revocation must be a separate explicit operation with audit evidence.

## 8. Concurrency and failure test plan

Use a real disposable PostgreSQL instance for integration tests. Unit/static tests are supplementary and cannot prove row-lock behavior.

| Test | Parallelism / setup | Required result |
|---|---|---|
| Single refresh claim | 1 request | One claim, generation unchanged until completion |
| Simultaneous same-token refresh | 20 requests, 2+ independent DB pools | Exactly 1 provider call/claim; others receive retryable conflict |
| Stale generation | Old generation after successful rotation | Rejected; no provider call |
| Wrong token digest | Correct session ID, wrong refresh token | Rejected; no state mutation |
| Refresh completion race | Two completions with same attempt ID | Exactly one update increments generation |
| Expired lease | Lease elapsed, state in_flight | No blind takeover; transition to uncertain/recovery |
| Idle boundary | 29m59s and 30m | Before boundary accepted; at boundary rejected |
| Absolute boundary | Just before and at 7 days | Before accepted; at/past rejected |
| Refresh without activity | Refresh succeeds, last_seen unchanged | Idle expiry remains based on last real authenticated activity |
| DB outage | Disconnect pool during validation/claim | Fail closed; no memory fallback |
| Provider timeout | Provider outcome unknown | uncertain state; bounded recovery only |
| Crash after provider success | Simulate process stop before DB completion | Recovery returns active token or local session is revoked |
| Logout vs refresh race | Concurrent local revoke and refresh completion | Revocation wins; completion cannot resurrect session |
| Multi-instance | Two independent app processes/pools | Same serialization and generation guarantees |
| Secret rotation | Old/new digest key versions | Only explicitly supported key versions accepted; no plaintext token storage |

### Test harness requirements

- Add a dedicated PostgreSQL service/container to CI only in a later approved implementation checkpoint.
- Use a fresh isolated database/schema per test run; never point tests at production or the connected Supabase project.
- Run migrations only against that disposable test database after a separate migration is approved.
- Use at least two independent `pg.Pool` instances and concurrent workers to prove cross-process coordination.
- Inject a fake provider adapter for deterministic success, rejection, timeout, malformed response, and crash-window tests. Keep live Supabase tests separate and explicitly opt-in.
- Assert database state, provider call count, returned HTTP status, cookie issuance, and generation after each race.
- Use deterministic clock injection for unit tests; use database time and controlled fixtures for integration boundary tests.

## 9. CI and implementation gate

CI provisions a disposable PostgreSQL 17 service for the D07 integration test. The test creates a unique isolated schema, applies migrations 0004 and 0005, verifies RLS and the runtime role's exact grants, then exercises concurrent refresh/logout behavior using two independent pools. The provider-call counter remains a simulation, not a live Supabase HTTP test.

Before coding or migration, require:
1. CEO approval of this data model and lifecycle semantics.
2. Confirmation of the actual runtime database owner/URL mapping and environment boundary.
3. Approved secret manager and rotation plan for the refresh-token digest pepper.
4. Reviewed Supabase recovery test plan.
5. Separate implementation authorization.
6. Separate migration/production authorization; this document grants neither.

## 10. Runtime database role and RLS contract

- Migration `0005_renaissance_runtime_role.sql` creates the group role `renaissance_runtime` as `NOLOGIN`, `NOSUPERUSER`, `NOBYPASSRLS`, `NOCREATEDB`, `NOCREATEROLE`, and `NOREPLICATION`. It fails closed if an existing role with that name has unsafe attributes.
- The role receives `USAGE` on the application schema, `SELECT` on `users`, and `SELECT`, `INSERT`, `UPDATE` on `identity_sessions`. It receives no DELETE, DDL, role-management, or access to unrelated application tables.
- RLS policies are scoped only to `renaissance_runtime`: read `users`; read/insert/update `identity_sessions`. The policies use `true` because the current backend uses one trusted server-side PostgreSQL connection without a per-request database identity claim. This is table-level isolation for a server-only backend role, not per-user database isolation. Application queries must continue binding session/user predicates; database credentials must never reach browsers or client bundles.
- A separate LOGIN role must be provisioned out-of-band, with a strong generated password held only in the secret manager, then granted membership in `renaissance_runtime`. Do not use `postgres`, `service_role`, `anon`, or `authenticated` as the application runtime login. The runtime `DATABASE_URL` must use this dedicated login role. Never commit its password.
- Supabase project migrations and role provisioning are NOT applied. The role migration is feature-branch code and has only been exercised against disposable CI PostgreSQL. A Preview connection must be validated with `current_user`, `session_user`, `rolsuper`, `rolbypassrls`, and table privileges before auth can be enabled.

## 11. Change boundary

The migrations and tests exist on the feature branch only. They have not been applied to the LYCEUM Supabase database. No runtime role/password, secret, Vercel environment variable, provider setting, production schema, PR, merge, or deployment has been changed or authorized. Authentication remains DISABLED.


## 12. RLS hardening follow-up (2026-12-19)

This section supersedes the earlier table-level `USING (true)` RLS description in Section 10.

- `users` SELECT is scoped by the transaction-local internal user UUID or the exact provider issuer/subject pair being resolved.
- `identity_sessions` SELECT is scoped to the keyed digest of the current opaque application session credential.
- `identity_sessions` INSERT and UPDATE require both the transaction-local internal user UUID and the matching session credential digest.
- The session store now installs `app.user_id`, `app.identity_issuer`, `app.identity_subject`, and `app.session_credential_digest` with PostgreSQL `set_config(..., true)` inside the same Drizzle transaction as the protected query. The initial lookup is constrained to the credential digest; remaining work uses the resolved user and credential context.
- Context is transaction-local and is cleared at transaction end, preventing stale context from leaking when the node-postgres pool reuses a connection.
- Migration 0005 now drops/recreates its named policies so an earlier permissive D07 policy is not silently retained.
- Integration coverage now creates two users and two sessions, then asserts cross-user reads are invisible, cross-user updates affect zero rows, and cross-user inserts fail RLS checks. Existing unrelated-table denial and refresh/logout race checks remain.

Security boundary: these custom PostgreSQL settings are supplied by the trusted backend. They provide defense-in-depth against accidental cross-user query mistakes, not cryptographic isolation from a fully compromised backend process capable of setting arbitrary custom GUC values. The database credential and session secrets remain server-only.

CI #313 (`7a2bb61f61a99a52c4d00a10d1ff388afd465721`) completed SUCCESS on 2026-12-19. The isolated PostgreSQL integration suite passed 47/47 tests, including the two-user RLS isolation checks; type-check and application build passed; Android unit tests, debug APK build, APK package verification, and artifact upload also passed. This is feature-branch/isolated-PostgreSQL evidence, not a live LYCEUM database or Vercel runtime test. No LYCEUM Supabase migration, login role, password, Vercel environment variable, or Production setting has been changed. See `CP02-R1-D07-RLS-VERCEL-PREVIEW-RUNBOOK.md` for the deferred activation procedure.


## 13. Final evidence update (2026-12-19)

- Branch tip: `7a2bb61f61a99a52c4d00a10d1ff388afd465721`.
- CI run #313: SUCCESS. Foundation/application job passed all 47 tests, including migration 0004/0005 execution in an isolated PostgreSQL 17 schema, per-user RLS visibility/write-denial assertions, unrelated-table denial, refresh claim concurrency, and logout fencing. Type-check and Next.js build passed.
- Android job passed unit tests, debug APK build, package verification, SHA-256 recording, and artifact upload. Artifact: `renaissance-android-debug`, SHA-256 `b3f917ae10106c2a2f535e90ed99ee632a5903b41cabcd019c387d5e1ee72fb1`.
- Vercel read-only inventory: the newest listed Preview deployment is still commit `05983aa`, not branch tip `7a2bb61`; target is Preview (`target: null`). Branch-scoped environment inventory for R1 is empty. No Vercel variables were changed.
- LYCEUM Supabase read-only inventory remains at migrations 0000-0003; `identity_sessions` and `renaissance_runtime` are absent. No database write or role creation occurred.
- Therefore: RLS implementation and isolated migration validation are VERIFIED on the branch; live Supabase runtime activation and current-tip Vercel Preview validation remain NOT_VERIFIED.
