# B3 — Application Foundation

Status: B3 application shell verified by CI. B4 identity/security foundation and B5 data/API foundation are implemented on the same working branch.

## Approved baseline

- Framework: Next.js App Router
- Language: TypeScript
- Runtime line: Node.js 26 LTS
- Database: PostgreSQL
- ORM: Drizzle ORM stable 0.45 line
- Architecture: modular monolith, contract-led module boundaries
- Experience: mobile-first, 2D-first, Indonesian-first

## Increment status

- B3: responsive application shell, TypeScript configuration, Next.js configuration, and CI build gate.
- B4: provider-neutral identity contracts, fail-closed RBAC + ABAC policy evaluation, browser security headers, and authorization tests. Live identity provider and session lifecycle remain pending.
- B5: PostgreSQL/Drizzle schema and lazy database adapter, explicit data ownership rules, API response contracts, and additive initial SQL migration.

## Boundary rules

1. Application modules communicate through explicit contracts.
2. No module directly mutates another module's owned data.
3. Secrets never enter the repository.
4. Database provisioning and migrations require backup/recovery controls and environment authorization.
5. No production deployment is part of these increments.

Passing CI is evidence for the implemented foundation only, not for production readiness or feature completeness.
