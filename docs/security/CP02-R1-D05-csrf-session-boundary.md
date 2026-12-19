# CP02-R1 D05 CSRF and Session Boundary

Status: PARTIALLY IMPLEMENTED. Full D05 remains blocked pending a durable server-side session lifecycle design and runtime configuration.

## Implemented in this checkpoint
- Browser login continues to require an exact configured Origin allowlist.
- Authenticated logout now requires both the exact allowed Origin and an x-csrf-token header.
- A readable lyceum_csrf cookie is issued with the session. Its value is an HMAC-SHA-256 over the access token using the server-only AUTH_CSRF_SECRET.
- The logout request must present the same token in the cookie and header. The server recomputes the expected token from the current access token and compares values using constant-time comparison.
- The CSRF cookie uses SameSite=Strict and Secure in production. Access and refresh cookies remain HttpOnly.
- Missing or weak AUTH_CSRF_SECRET fails closed. Configure a random secret of at least 32 bytes in the server runtime before enabling authentication. Never expose it to browser code or commit its value.
- Logout clears access, refresh, and CSRF cookies.

## Explicitly not implemented / not verified
- No refresh endpoint or automatic refresh flow is introduced by this change.
- No server-side session registry exists to enforce 30-minute idle expiry, 7-day absolute expiry, single active refresh, or deterministic concurrent refresh/replay handling.
- The existing refresh cookie lifetime is not evidence of an absolute session lifetime.
- No live browser/provider test was run. Authentication remains DISABLED.
- Runtime availability and secret-manager mapping for AUTH_CSRF_SECRET are NOT_VERIFIED.

## Security boundary
This change adds CSRF protection to the existing logout mutation without creating database tables, changing migrations, activating provider authentication, or writing production configuration. It does not claim to complete D05. A server-side session lifecycle/store contract and its operational owner must be approved before implementing expiry and refresh semantics.
