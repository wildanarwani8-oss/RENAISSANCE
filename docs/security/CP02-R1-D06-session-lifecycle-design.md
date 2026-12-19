# CP02-R1 D06 Session Lifecycle Design

Status: DESIGN DRAFT / NOT IMPLEMENTED. Authentication remains DISABLED.

## 1. Repository evidence

Reviewed on branch `feature/cp02-r1-safe-remediation`, baseline commit `44ac49eef3cbd5caae298821c4e89ad5839e12dd`.

- `src/modules/identity/contracts.ts` defines a provider-neutral `SessionVerifier`, but has no durable session lifecycle/store contract.
- `src/modules/identity/supabase.ts` issues access, refresh, and CSRF cookies. The refresh cookie currently has a 30-day Max-Age. `refreshSession()` calls Supabase's refresh-token endpoint but is not wired to an API route or lifecycle store.
- `src/app/api/v1/session/route.ts` exposes GET, login POST, and logout DELETE. GET is read-only; there is no refresh endpoint.
- `src/db/client.ts` provides a lazy PostgreSQL/Drizzle connection using `DATABASE_URL`.
- `src/db/schema.ts` contains users, organizations, memberships, audit events, and learning progress. No session table exists.
- `src/db/migrations/0001_learning_progress.sql` is the only confirmed migration inspected. It creates identity mapping and learning progress, not application sessions.
- Existing D05 documentation explicitly records the missing server-side session registry and the 30-minute / 7-day / refresh replay gaps.

## 2. Required policy

1. Idle timeout: 30 minutes from the last accepted authenticated activity.
2. Absolute lifetime: 7 days from session creation. Activity and refresh must never extend this deadline.
3. Refresh: rotate provider refresh tokens; a refresh token may be accepted at most once by the application lifecycle.
4. Concurrency: one refresh operation per session at a time. Parallel refresh attempts must have deterministic outcomes and must not silently create multiple active token chains.
5. Replay: a previously consumed refresh token must not restore a session. Treat confirmed reuse as a security event and revoke the local session; do not infer provider-wide revocation without authoritative confirmation.
6. Revocation: logout and administrative revocation invalidate the local session immediately, regardless of provider availability.
7. Fail closed: if the durable session store is unavailable, protected requests and refresh operations must fail closed. No in-memory fallback.

## 3. Proposed provider-neutral session record

Candidate fields for a future durable record (not an approved migration):

- `id`: opaque random session identifier (UUID or equivalent).
- `user_id`, `provider_id`, `provider_subject`: bind the session to the verified identity.
- `provider_session_id`: optional provider-issued session identifier (Supabase JWT `session_id`) for correlation; it is not a substitute for the application's own idle/absolute-expiry record.
- `created_at`, `last_seen_at`, `absolute_expires_at`: enforce lifetime boundaries.
- `revoked_at`, `revocation_reason`: local revocation state.
- `refresh_token_hash`: keyed digest of the currently accepted refresh token; never store raw refresh tokens in plaintext.
- `refresh_generation`: monotonic rotation counter.
- `refresh_state`, `refresh_started_at`, `refresh_attempt_id`: bounded coordination for one in-flight refresh.
- `updated_at`: operational audit timestamp.

A unique/index strategy must support session lookup, user session listing/revocation, expiry cleanup, and atomic refresh coordination. Exact indexes, constraints, retention, and ownership are pending schema review.

## 4. Request validation sequence

For every protected request:

1. Validate the provider access token using the existing provider-first verification boundary.
2. Resolve the corresponding durable session using an opaque session binding.
3. Reject if missing, revoked, idle for 30 minutes or more, or at/past the 7-day absolute deadline.
4. Confirm user, provider, and subject binding.
5. Update `last_seen_at` using server time only after successful authentication and policy checks.
6. If the durable store cannot be reached, reject the request.

The current adapter verifies provider identity but does not yet bind the principal to a durable application session. This must be added without treating decoded JWT claims as signature verification.

## 5. Refresh and race handling

The refresh endpoint must be POST-only, no-store, exact-Origin protected, and CSRF protected. It must not refresh on GET.

Proposed flow:

1. Validate Origin and CSRF, then locate the durable session.
2. Reject revoked, idle-expired, absolute-expired, or mismatched sessions.
3. Atomically claim a short-lived refresh lease using a compare-and-swap/transaction. Only one attempt may own the current generation.
4. Validate the presented refresh token against the stored keyed digest.
5. Call the provider refresh endpoint and validate the returned identity before accepting the new token pair.
6. Atomically replace the refresh-token digest, increment generation, clear the lease, and issue the new cookies.
7. Reject stale-generation requests. A confirmed replay must not rotate or resurrect the session.

### Supabase provider behavior verified from official documentation

- Supabase access-token JWTs include a `session_id` claim that identifies the provider session and can be correlated with `auth.sessions`.
- Refresh tokens are single-use under normal rotation. The documented default reuse interval is 10 seconds; within that window a repeated token may be accepted to handle concurrency/offline issues.
- Supabase also documents a recovery case where presenting the parent of the currently active refresh token returns the active token. Reuse outside the supported exceptions can terminate the provider session and revoke its refresh-token family.
- Supabase sessions otherwise have no default inactivity or absolute lifetime limit, so the application's 30-minute idle and 7-day absolute rules still require explicit enforcement.

These provider protections must be preserved. The application should serialize its own refresh attempts and handle provider reuse responses conservatively; it must not invent a conflicting reuse window or assume every duplicate request is malicious. Provider session metadata may help correlate state, but must not replace the application session record.

### Remaining provider-recovery gap

The provider call and local database commit cannot be made one atomic transaction. Supabase documents recovery behavior for certain refresh retries, but our exact REST integration, response handling, and failure window have not been tested. Before implementation, define and test a bounded recovery path using the configured provider behavior. If recovery cannot be proven, terminate the local session safely rather than guessing or replaying indefinitely.

A database row lock held across the provider network call is not the default recommendation because it holds a transaction open during external I/O. A lease/CAS design is preferred, but the crash window above must be resolved before implementation.

## 6. Cookie and token boundary

- Keep access and refresh cookies HttpOnly, Secure in production, and scoped narrowly.
- Keep the CSRF cookie readable by browser code, SameSite=Strict, and cryptographically bound to the current access/session generation.
- Align browser cookie Max-Age with the server-enforced absolute expiry; cookie expiry is only a client convenience, never the enforcement mechanism.
- Never expose provider refresh tokens to JavaScript, logs, analytics, or audit metadata.
- Consider rotating the CSRF token whenever the access token rotates.

## 7. Required tests before implementation can be called complete

- New session gets created with immutable 7-day absolute deadline.
- Idle timeout rejects at 30 minutes and accepts just before the boundary.
- Refresh does not extend absolute expiry.
- Revoked, expired, subject-mismatched, and provider-mismatched sessions are rejected.
- Exactly one concurrent refresh claimant succeeds; stale generation is rejected.
- Refresh replay cannot restore a session.
- Provider unavailable, malformed response, database unavailable, lease timeout, and process-crash recovery fail safely.
- Logout locally revokes even if provider logout is unavailable.
- Multi-instance tests prove coordination is database-backed, not process-memory-backed.
- No protected endpoint silently falls back to in-memory session state.

## 8. Decisions still required

- Validate the documented Supabase reuse/recovery behavior against the exact REST integration in an isolated non-production test. No provider settings changes are authorized.
- Confirm whether one user may hold multiple devices/sessions (recommended: yes, independently revocable).
- Confirm operational owner and database environment for the durable store. The repository's `DATABASE_URL` abstraction exists, but the runtime database mapping is NOT_VERIFIED.
- Review table ownership, retention, cleanup, and audit-event policy before any migration.
- Approve the schema and implementation plan separately before creating tables or wiring runtime behavior.

## 9. Change boundary

This document adds no runtime code, database table, migration, secret, provider configuration, or production change. Authentication remains DISABLED. No PR, merge, deployment, or production migration is authorized by this design.
