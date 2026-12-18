# Stage 3 CP02 — Android Identity Boundary

Status: **CONTRACT CORRECTION IMPLEMENTED; AUTHENTICATION AND PROVIDER INTEGRATION REMAIN DISABLED**.

Branch: `feature/android-stage-2-core-app`.

## Objective

Define a provider-neutral Android-to-backend identity boundary while preserving local-first behavior. This checkpoint does not enable authentication or transfer local profile data to a server.

## Existing backend evidence

The repository already contains:
- Provider-neutral TypeScript contracts in `src/modules/identity/contracts.ts` (`AuthenticatedIdentity`, `Principal`, `SessionVerifier`, `IdentityProviderAdapter`).
- A server-side Supabase adapter in `src/modules/identity/supabase.ts`.
- `GET/POST/DELETE /api/v1/session` in `src/app/api/v1/session/route.ts`.
- A fail-closed authorization evaluator in `src/modules/authorization/policy.ts`.

Important mismatch and risk:
- Backend `Principal.id` and `Principal.identity.subject` are distinct fields. They represent different namespaces and must not be assumed equal by Android.
- The current session GET is not read-only. It may exchange a refresh token, rotate session cookies, and return Set-Cookie.
- The current session success payload exposes only `user.id` and `email`; it does not expose the full provider-neutral Principal contract.
- The health endpoint reports provider configuration, not authenticated identity or a security attestation.
- B4 documentation says provider integration is deferred, while B12 claims Supabase Auth and database activation but later contains a contradictory statement that the connected project has no public tables or migration history. These records must be reconciled with authoritative runtime evidence before provider activation.

Therefore Android MUST NOT call `/api/v1/session`, infer authentication from the health endpoint, or treat client-supplied roles/JWT claims as authorization.

## CP02 Android contract implemented

File: `apps/android/app/src/main/java/id/renaissance/app/identity/IdentityBoundaryContract.kt`.

- Provider-neutral verified identity data shape: subject, issuer, audience, issued-at, expiry, assurance level, and MFA status.
- Minimal verified server-principal reference with an independent, nonblank principal ID. It does not assume the principal ID equals the external identity subject.
- Roles and authorization decisions are deliberately excluded from Android's local authorization model.
- Explicit fail-closed policy flags for remote login, token storage, session refresh, remote-principal persistence, and cross-device sync. All remain false.
- Exact session-route classification blocks `/api/v1/session` (including query strings and trailing slash) without misclassifying unrelated read-only endpoints.

The contract types are not currently wired to a network call, storage, login UI, or provider SDK.

## Security and ownership rules

1. Device-local profile/preferences remain device-owned and usable offline.
2. A local profile is not a server principal and must not be silently mapped to one.
3. Only a server-side verifier may establish a trusted Principal.
4. Client roles, client attributes, and decoded JWT claims are never proof of identity or permission.
5. Authorization remains server-side and fail-closed for every protected resource.
6. No access/refresh token, cookie, password, or provider secret is stored by Android in CP02.
7. No background refresh, automatic retries for authentication, account linking, upload, or sync is introduced.
8. A future mobile session endpoint must be explicitly designed as a safe contract. A GET that rotates cookies is not a read-only identity probe.

## Verification gates before any activation

- Reconcile B4/B12 documentation and prove the actual non-production provider/database state from authoritative environment evidence.
- Define a dedicated mobile session contract, including response envelope, expiry, revocation, assurance/MFA, logout semantics, and CSRF/origin protections.
- Threat-review token custody, Android Keystore requirements, app lifecycle, backup exclusion, deep links, device compromise, replay, and account switching.
- Verify server-side authorization and ownership isolation; never rely on Android role checks.
- Obtain separate CEO approval for provider selection and activation. Contract implementation does not grant this approval.

## Verification boundary

Unit tests validate the contract invariants, distinct principal/subject identifiers, exact session-route classification, and disabled capability gates. They do not verify a live provider, session, database, or login flow.
