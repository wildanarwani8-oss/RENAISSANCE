# Application Build Foundation

Status: B3, B4, B5, and B6 implementation increments are present on the working branch. CI verification is tracked per commit.

## Approved baseline

- Framework: Next.js App Router
- Language: TypeScript
- Runtime line: Node.js 26
- Database: PostgreSQL with Drizzle ORM
- Architecture: modular monolith, contract-led module boundaries
- Experience: mobile-first, 2D-first, Indonesian-first

## Increment status

- B3: responsive application shell and CI build gate.
- B4: provider-neutral identity contracts, fail-closed RBAC + ABAC policy evaluation, browser security headers, and authorization tests. Live identity provider and session lifecycle remain pending.
- B5: PostgreSQL/Drizzle schema and lazy database adapter, explicit data ownership rules, API response contracts, and additive initial SQL migration.
- B6: provider-neutral AINUN Core task/run contracts, scoped tool capabilities, and a fail-closed approval gate for elevated-risk actions.

## Boundary rules

1. Application modules communicate through explicit contracts.
2. No module directly mutates another module's owned data.
3. Secrets never enter the repository.
4. Agents cannot grant themselves privileges or approve their own elevated-risk actions.
5. Database provisioning and migrations require backup/recovery controls and environment authorization.
6. No production deployment is part of these increments.

Passing CI is evidence for implemented foundations only, not production readiness or feature completeness.
