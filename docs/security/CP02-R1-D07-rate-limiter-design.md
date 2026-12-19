# CP02-R1 D07 Shared Login Rate Limiter Design

Status: DESIGN READY, IMPLEMENTATION BLOCKED pending confirmation of the runtime database mapping and operational ownership.

## Decision

Use the application's existing shared PostgreSQL database through the server-side database connection. Do not add Redis or a paid service for the initial implementation. The limiter must be shared across every application instance.

This is an application-level control. Supabase Auth's provider-side limits do not replace it.

## Initial account policy

- Limit: at most 5 failed login attempts per account in a 15-minute window.
- Account identifier: normalize the submitted email and derive an HMAC-SHA-256 digest using a dedicated server-only pepper. Never store raw email, password, access token, or refresh token in limiter records.
- IP throttling: defer until the trusted proxy and client-IP extraction boundary is explicitly configured and tested. Never trust arbitrary X-Forwarded-For values.
- Successful login: release its in-flight reservation; do not silently erase previous failures unless the approved policy explicitly changes.
- Expiry: retain only the minimum counters needed for the active window; prune expired rows on a bounded schedule.

## Concurrency-safe algorithm

Use a dedicated private-schema table keyed by account digest and window start, with failed_count and pending_count.

1. Before calling the identity provider, atomically reserve one attempt using a conditional UPSERT.
2. Reservation succeeds only when failed_count + pending_count is below 5; otherwise reject with a rate-limit response.
3. On provider success, decrement pending_count.
4. On provider authentication failure, decrement pending_count and increment failed_count in the same atomic statement.
5. On provider timeout or indeterminate response, release the reservation but do not count it as a confirmed password failure. Record a bounded operational metric without credentials.
6. If the database cannot reserve or finalize an attempt, fail closed with a temporary-unavailable response. Never fall back to process memory.

The reservation prevents concurrent requests from bypassing the threshold. All increments/decrements must be atomic and use database time for window boundaries.

## Database and security boundaries

- Keep the table in a non-exposed private schema.
- Do not grant anon or authenticated direct table access.
- Only the server-side application role may execute the narrowly scoped limiter operation.
- Avoid SECURITY DEFINER unless a separately reviewed privilege boundary proves it necessary.
- Add a primary key on account digest and window start.
- Use parameterized SQL and short transactions.
- Do not add a migration or alter a live database until the actual DATABASE_URL deployment mapping and migration owner are verified.

## Operational requirements

Before production activation, assign an operational owner, define monitoring for limiter errors/rejections, validate multi-instance concurrency, set a bounded cleanup strategy, and test fail-closed behavior. The production limiter must not silently degrade to an in-memory per-instance implementation.

## Readiness

- Architecture: READY FOR REVIEW.
- Repository implementation: NOT STARTED.
- Live database mapping: NOT VERIFIED.
- Migration/production change: NOT AUTHORIZED.
- Runtime multi-instance test: NOT RUN.
