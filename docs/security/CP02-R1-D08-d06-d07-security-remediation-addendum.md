# CP02-R1 D08 Security Remediation Addendum for D06 and D07

Status: DESIGN ADDENDUM / NOT IMPLEMENTED.
Scope: specification-only clarification of D06 Session Lifecycle and D07 PostgreSQL Session Store.
Authentication remains DISABLED. No runtime code, schema, migration, secret, provider setting, database, or production change is authorized.

## 1. Baseline and purpose

This addendum records the deeper security review findings and tightens the D06/D07 design before implementation. It supplements, and where explicitly stated supersedes, ambiguous wording in D06 and D07.

Reviewed branch: `feature/cp02-r1-safe-remediation`
Reviewed baseline: `f236d65f0d4087402040281c0fc6b65878115345`

Related specifications:
- `docs/security/CP02-R1-D06-session-lifecycle-design.md`
- `docs/security/CP02-R1-D07-postgres-session-store-spec.md`

No claim is made that any proposed control is implemented or tested.

## 2. Finding D08-01: opaque application session credential

Severity: HIGH. Design must be resolved before implementation.

An opaque session identifier stored directly in a cookie is a bearer credential if possession alone authorizes access. Calling it an identifier does not make it non-sensitive. If the database stores the same value, a database read compromise can expose replayable session credentials.

Required design:
1. Generate a cryptographically random application session secret with at least 256 bits of entropy.
2. Put the secret, not a database primary key, in the HttpOnly `lyceum_session` cookie.
3. Store only a keyed digest of that secret in PostgreSQL. Use a dedicated server-only session lookup pepper, separate from `AUTH_CSRF_SECRET` and `REFRESH_TOKEN_PEPPER`.
4. Compare digests in constant time where comparison occurs in application code. Prefer indexed digest lookup where feasible; never log the cookie or digest.
5. Keep the internal UUID row ID separate from the browser credential.
6. Define key versioning, rotation, emergency invalidation, and overlap policy before production. If a pepper is unavailable or invalid, fail closed.
7. Set `HttpOnly; Secure` in production, an explicit SameSite policy, narrow Path/Domain scope, and Max-Age no longer than the remaining server-enforced absolute lifetime. Clear using matching cookie attributes.
8. Rotate the application session secret on authentication/session renewal where safe. Prevent session fixation by never adopting a caller-supplied session identifier at login.

A keyed digest protects the database from directly revealing the browser credential. It does not protect a fully compromised application process or secret manager.

## 3. Finding D08-02: refresh completion must survive a lost HTTP response

Severity: HIGH. D06/D07 do not yet define this failure window completely.

There are at least two distinct crash windows:
- Provider rotation succeeds, but the application crashes before persisting the new token digest.
- Provider rotation succeeds and the database commits the new digest, but the HTTP response/cookie delivery is lost. The browser still has the old refresh cookie while the database expects the new token.

The second case is not solved by checking the incoming token against only the current digest. It would reject the old token before a recovery procedure can run.

Required design decision before implementation:
- Define a bounded, session-bound refresh attempt record with an unpredictable attempt/idempotency identifier and a strict expiry.
- A retry must prove possession of the same application session credential and the same refresh attempt context. It must never become a general bypass for stale refresh tokens.
- Specify how the server can safely reproduce the already-rotated token response. Candidate approaches requiring separate security review:
  A. Store the newly issued provider token pair temporarily using authenticated envelope encryption under a dedicated managed key, with a short retention window, strict row/session/attempt binding, no plaintext logging, and deletion after successful delivery or expiry.
  B. Use Supabase's documented parent-token recovery behavior only after an isolated test proves the exact REST flow, response semantics, and replay boundaries for the configured project.
- Do not assume the provider's 10-second reuse interval alone solves lost-response recovery.
- If the selected recovery path cannot prove the current provider identity/session binding, fail closed and revoke the local application session, requiring sign-in.
- Define crash recovery for both windows, including the case where provider success is known but the new token pair was not durably recorded.
- A recovery operation must be serialized with a database lock/CAS and a fencing token (attempt ID + generation). Lease expiry alone must not permit a second provider refresh.
- Never issue cookies until the durable state transition is committed. For a replay of the same completed attempt, return only the exact response bound to that attempt, if the chosen encrypted/idempotent design can prove it is still safe.

The CEO must approve the selected recovery model and key-management implications before implementation. This addendum does not select or deploy either candidate.

## 4. Finding D08-03: logout/revocation must win every refresh race

Severity: HIGH.

The local session row is the application authority. Logout and refresh completion must serialize against the same row or equivalent atomic state.

Required transaction semantics:
1. Local logout marks the row revoked and clears/fences any active refresh attempt in one committed database transaction.
2. Refresh completion updates only when session status is still active AND the expected attempt ID, generation, and refresh state all match.
3. A revoked row can never transition back to active. No refresh path may create a replacement row implicitly.
4. If logout commits first, refresh completion affects zero rows and must not issue cookies.
5. If refresh completion commits first, logout must revoke the resulting current session and clear browser cookies. A later response from the earlier refresh attempt must not restore browser cookies after logout.
6. Add a monotonically increasing session state/version or equivalent fencing value so stale workers cannot overwrite revocation or newer state.
7. Local revocation must not depend on Supabase availability. Provider sign-out remains best effort and its outcome must be reported separately.
8. Define response ordering/client behavior for concurrent logout and refresh responses. Server-side revocation remains authoritative even if an old Set-Cookie response arrives late; protected requests must reject the revoked session.

## 5. Finding D08-04: complete identity and session binding

Severity: HIGH.

The design must explicitly bind all three layers:
- Internal LYCEUM user (`users.id`).
- Local application session row and browser session credential.
- Provider identity and provider session (`provider_id`, verified `provider_subject`, and provider `session_id` when available).

Required checks:
1. Resolve the internal user through the established unique identity mapping (`identity_issuer`, `identity_subject`); do not assume provider subject UUID equals internal user UUID.
2. Verify the provider access token before trusting any locally decoded claims. Local JWT parsing remains claim extraction only, not signature verification.
3. Add provider session ID to the provider-neutral verified identity contract only after the provider adapter has validated the token. Treat it as a binding/correlation value, not a substitute for local session state.
4. On every protected request, match local session ID digest, internal user ID, provider ID, provider subject, and provider session ID where present.
5. On refresh, verify the returned access token through the provider user endpoint and validate issuer, audience, subject, expiry, and provider session ID continuity before committing the new token digest.
6. If the provider does not guarantee session ID continuity across refresh, document the actual semantics and use a provider-specific binding rule. Do not silently skip the check.
7. Reject missing, changed, or ambiguous identity bindings. Do not silently create or remap a local user during ordinary session verification.
8. Define account deletion, disabled-user, identity unlinking, and provider-subject change behavior. User status must be checked as part of protected-session acceptance.

The current repository evidence shows a provider-neutral identity contract and a users table with issuer/subject uniqueness, but no durable application session contract or session binding implementation.

## 6. Finding D08-05: database authorization and RLS boundary

Severity: HIGH.

Before implementation, document the database threat model and exact runtime role.

Required design:
1. Identify the actual runtime database, environment, owner, connection role, and deployment secret mapping. Current repository use of `DATABASE_URL` alone does not prove which database production uses.
2. Use a dedicated least-privilege runtime role. It should receive only the table operations required by the application session repository.
3. Keep schema ownership and migration privileges separate from the runtime role.
4. Decide whether RLS is required for this server-only table. If enabled, define policies and test them using the actual runtime role. Do not assume RLS protects against table owners, superusers, or roles with BYPASSRLS.
5. If the application uses a privileged service role that bypasses RLS, compensate with strict server-side repository boundaries, least privilege, and explicit audit controls. Do not claim RLS enforcement in that configuration.
6. Prevent direct client/browser database access to session rows.
7. Restrict SELECT access to refresh digests and encrypted recovery material to the session repository's runtime role. Avoid broad administrative/read roles.
8. Define backup, retention, deletion, and incident-response handling for session credentials and encrypted recovery material.
9. Test privilege boundaries with positive and negative SQL tests under the exact runtime role, not only a migration owner.

No RLS policy or privilege change is authorized by this document.

## 7. Finding D08-06: lease, recovery, and fencing state machine

Severity: HIGH.

The current `idle / in_flight / uncertain` model needs explicit legal transitions and ownership.

Required state machine:
- `idle -> in_flight`: one transaction claims the current generation and writes a fresh attempt ID, generation, owner/lease deadline, and state version.
- `in_flight -> idle`: only the same attempt ID and generation may complete successfully after provider response validation and durable token-state commit.
- `in_flight -> uncertain`: only the owning attempt may mark ambiguous provider outcome; a process crash may leave in_flight until a recovery coordinator classifies it as uncertain.
- `uncertain -> recovery_in_flight`: one separately authorized recovery claimant wins through row lock/CAS and a new recovery attempt ID. If schema retains only three states, define equivalent explicit recovery ownership fields; do not overload an expired ordinary lease.
- `recovery_in_flight -> idle`: only after the selected provider recovery proves the active token state and a fenced DB commit succeeds.
- Any active state -> `revoked`: revocation is terminal and wins over every refresh/recovery completion.
- `revoked` has no transition back to active.

For every transition specify:
- actor/worker ownership;
- expected state, generation, and attempt ID;
- database-time deadline;
- bounded retry count and backoff;
- timeout and ambiguous-outcome behavior;
- audit event and safe reason code;
- whether a provider network call is permitted;
- exact client outcome and whether cookies may be issued.

Never hold a PostgreSQL row lock/transaction open across provider network I/O. Use a short claim transaction, network call, then a fenced completion transaction. Use database time for leases. An expired lease is a signal to classify/recover, not permission to blindly call the provider again.

## 8. Additional correctness clarifications

### 8.1 Idle-time semantics
- Only an accepted authenticated application request that passes provider verification AND durable local-session checks may advance `last_seen_at`.
- Login, static assets, health checks, preflight requests, failed authentication, and background refresh do not count as user activity.
- Refresh must reject an already idle-expired or absolute-expired session and must not extend idle time.
- Use database time. Concurrent touch operations must never move `last_seen_at` backwards; use a monotonic update such as `GREATEST(last_seen_at, database_current_time)` with the expiry predicates evaluated atomically.
- At exactly 30 minutes idle or at/past 7 days absolute lifetime, reject.

### 8.2 User status and revocation
- Check the internal user is active as part of the protected-session decision.
- User disablement or administrative all-device revocation must fence all active sessions in a transaction or well-defined bounded process with fail-closed semantics.
- Device-specific logout must not revoke unrelated device sessions.
- Audit metadata must contain identifiers/reason codes only, never credentials or token material.

### 8.3 Cookie and CSRF behavior
- Keep access/refresh/session cookies HttpOnly. The CSRF cookie is intentionally readable by browser code and must not contain a bearer credential.
- CSRF validation remains exact-Origin plus session-bound token validation for state-changing browser requests.
- Rotate CSRF material whenever its bound session/access generation changes.
- Define cookie Domain, Path, SameSite, Secure, Max-Age, and deletion attributes consistently.
- Set no-store on all authentication/session responses. Do not redirect in a way that accidentally caches or leaks credential-bearing response data.
- Test CSRF across login, refresh, logout, and session rotation, including missing Origin, null Origin, malformed Origin, wrong Origin, missing token, and stale token.

### 8.4 Error and logging behavior
- Distinguish unauthenticated/expired session from database/provider unavailability internally, while returning safe non-sensitive client responses.
- Database uncertainty must fail closed; never convert an infrastructure error into authenticated success.
- Redact access tokens, refresh tokens, cookies, Authorization headers, CSRF tokens, session secrets, digests, and encrypted token payloads from logs, traces, analytics, and audit metadata.
- Avoid exposing whether a specific account, session ID, or refresh token exists through detailed public error messages.

## 9. Required tests before implementation approval

Add these to the D07 PostgreSQL integration plan:

1. Session cookie secret is random, opaque, and never stored in plaintext; database contains only keyed digest.
2. Database read-only compromise fixture cannot directly replay a session credential.
3. Session pepper missing, wrong, or unsupported key version fails closed.
4. Session fixation: caller-supplied pre-login cookie is not adopted after login.
5. Lost HTTP response after provider success AND DB commit can recover only the same bounded attempt, or safely revokes and requires sign-in.
6. Provider success before DB commit crash window is handled without blind reuse or indefinite retry.
7. Twenty simultaneous same-token refresh requests across two independent pools/processes produce one ordinary provider call.
8. Two recovery claimants produce one recovery owner; stale recovery fencing token cannot commit.
9. Logout wins when it commits before refresh completion; refresh cannot issue cookies or reactivate the row.
10. Refresh completion first followed by logout ends with revoked local state; delayed refresh response cannot restore protected access.
11. Provider subject/session ID mismatch, internal user mapping mismatch, disabled user, and changed issuer are rejected.
12. Runtime DB role cannot read unrelated sensitive tables or perform schema DDL; migration role is separate.
13. RLS behavior is verified under the actual runtime role, including owner/BYPASSRLS caveats.
14. Concurrent activity updates never move last_seen_at backwards.
15. Refresh does not extend idle or absolute expiry.
16. Cookie attributes, deletion symmetry, CSRF rotation, no-store, and log redaction are verified.
17. DB outage, provider timeout, malformed provider response, process termination, and lease expiry all fail safely.
18. Device logout and all-device administrative revocation have separate tested semantics.

Tests must use disposable isolated PostgreSQL and a fake provider by default. Any live Supabase test requires explicit opt-in, isolated non-production credentials, and separate approval. No production database or connected production provider is to be used.

## 10. Updated implementation gates

Do not begin implementation until all are satisfied:
1. CEO approves the session-cookie credential model and pepper/key rotation plan.
2. CEO selects and approves the lost-response refresh recovery design.
3. Provider session ID continuity and exact Supabase REST recovery behavior are proven in isolated tests.
4. Internal user mapping and disabled-user behavior are confirmed.
5. Runtime database owner, environment mapping, role, privilege model, and RLS decision are verified.
6. D06/D07 state machine is updated to reflect the selected recovery design.
7. PostgreSQL concurrency and failure test plan is reviewed and accepted.
8. Separate CEO authorization for implementation is obtained.

Migration, production database changes, provider configuration, authentication activation, PR creation, merge, and deployment each remain separate approval gates. This addendum grants none of them.

## 11. Review disposition

- D06 lifecycle policy: PARTIALLY_VERIFIED at design level.
- D07 PostgreSQL session-store specification: PARTIALLY_VERIFIED at design level.
- Six deep-review findings: documented with required remediation.
- Runtime implementation: NOT_RUN.
- PostgreSQL integration tests: NOT_RUN.
- Supabase recovery test: NOT_RUN.
- Migration/production changes: NOT_RUN.
- Authentication: DISABLED.

This addendum is a design artifact only. It does not change runtime behavior.
