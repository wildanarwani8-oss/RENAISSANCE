# B4 — Identity & Security Foundation

Status: provider-neutral foundation implemented; provider integration and runtime authentication remain pending.

## Purpose

Establish shared identity and authorization boundaries before application modules add accounts, learning records, institutional administration, or agent capabilities.

## Implemented

- Provider-neutral identity, principal, session-verifier, and provider-adapter contracts.
- Fail-closed RBAC + ABAC authorization evaluator.
- Explicit deny rules override allow rules.
- Optional MFA requirement for sensitive actions.
- Baseline browser security headers in Next.js.
- Automated authorization tests in CI.

## Security invariants

1. No authenticated principal means deny.
2. No matching policy means deny.
3. Explicit deny takes precedence over allow.
4. Sensitive actions may require MFA.
5. Roles and attributes are inputs to policy evaluation, not proof of identity.
6. Session verification must validate signature, issuer, audience, expiry, revocation, and required assurance.
7. Privileged roles must not be granted by client input or by an AI agent.
8. Secrets and session tokens must never be committed or logged.
9. Authorization must be enforced on the server for every protected operation. Hiding UI controls is not authorization.

## Deliberately deferred

- Identity provider selection and account registration/login UX.
- Cryptographic token/session implementation and cookie lifecycle.
- Database-backed users, roles, memberships, and policy persistence.
- MFA enrollment and recovery flows.
- Email verification, password reset, social login, and account linking.
- Audit-log persistence and security-event delivery.
- Production secrets, domains, hosting, and deployment configuration.

These remain open because the approved architecture has not selected an identity provider, hosting environment, or production database. This increment does not create fake authentication or store credentials.

## Integration contract

An approved provider adapter implements `IdentityProviderAdapter`. Its `SessionVerifier` returns a trusted `Principal` only after validating the complete session. Route handlers and server actions then call `authorize` with an explicit action, resource, and policy set before reading or mutating protected data.

## Browser security headers

The application disables the framework identification header and sets frame, content-type, referrer, permissions, and cross-origin opener protections. A nonce-based Content Security Policy and HSTS are deferred until nonce propagation and the production HTTPS domain are defined; unsafe placeholder policies are not added.

## Verification boundary

CI type-checks the contracts and runs authorization tests. This verifies policy-engine behavior, not a live identity provider, login flow, database persistence, or production security posture.
