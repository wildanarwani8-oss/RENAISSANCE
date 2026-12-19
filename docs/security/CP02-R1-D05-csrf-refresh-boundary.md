# CP02-R1 D05 CSRF and Refresh Implementation Boundary

Status: DESIGN DEFINED; implementation intentionally deferred until the session-binding mechanism is available.

## Current verified branch behavior
- GET /api/v1/session is read-only and must remain read-only.
- Browser login requires an exact Origin match against AUTH_ALLOWED_ORIGINS; missing Origin or missing configuration is rejected.
- Session refresh is not exposed through GET.

## Required CSRF contract
- Browser state-changing requests must carry an exact allowed Origin AND a synchronizer token.
- The synchronizer token must be cryptographically unpredictable, stored server-side or otherwise bound to the active session, and compared in constant time.
- SameSite cookies and Origin validation are defense-in-depth, not substitutes for the synchronizer token.
- Login CSRF needs a pre-authentication token issued by a same-origin bootstrap flow; do not reuse an authenticated-session token.
- Logout and refresh must validate a token bound to the session being changed.
- Non-browser clients must use a separately specified contract and must not be weakened by accepting missing Origin on browser routes.

## Required refresh contract
- Refresh is POST-only and never triggered by a read endpoint.
- The refresh cookie is HttpOnly and never returned to JavaScript.
- Refresh must use the provider's one-time refresh-token semantics and rotate both cookies atomically in the response.
- Concurrent refresh/replay behavior must be deterministic; provider reuse interval and retry behavior must be confirmed before implementation.
- Idle expiry (30 minutes) and absolute expiry (7 days) require server-enforced session state; cookie Max-Age alone is not sufficient.

## Why implementation is blocked
The current repository does not contain a verified server-side session store or CSRF-token/session binding primitive. A stateless double-submit token would not satisfy the CEO-approved synchronizer-token policy. The actual DATABASE_URL runtime mapping and migration owner are also unverified. Do not create/apply a database migration or add an in-memory fallback.

## Next safe engineering step
First implement and test a minimal server-side session/CSRF state abstraction against a confirmed database connection contract, then implement login bootstrap token issuance, CSRF validation, POST refresh, idle/absolute expiry, and concurrency/replay tests as one cohesive change. Keep authentication disabled until provider settings and deployment configuration are verified.

## Guardrails
No provider activation, database migration execution, production configuration change, merge, or deployment is authorized by this document.