# RENAISSANCE

RENAISSANCE is the engineering repository for **LYCEUM | IX — Imperial Academy**.

## Project status

The repository foundation is in place and the first application shell is under construction.

- Product direction: LYCEUM | IX, Imperial Academy.
- Experience direction: mobile-first, 2D-first, Indonesian-first.
- Architecture direction: modular monolith with explicit module contracts.
- Application: Next.js App Router with TypeScript.
- Runtime line: Node.js 26 LTS.
- Data direction: PostgreSQL with Drizzle ORM (database integration is not yet implemented).
- Engineering source of truth: this GitHub repository.
- Governance: the CEO is the final decision-maker for consequential project scope and production outcomes.

## Repository layout

| Path | Purpose |
|---|---|
| `src/app/` | Current Next.js application shell |
| `apps/` | Future independently deployable application workspaces, if needed |
| `packages/` | Shared libraries and tooling |
| `modules/` | Logical capability modules and contracts |
| `infrastructure/` | Infrastructure definitions, when authorized |
| `docs/governance/` | Governance and engineering controls |
| `docs/architecture/` | Architecture records and decisions |
| `tests/` | Automated test suites |
| `.github/workflows/` | Repository automation |

Placeholder directories do not imply that a separate deployable service or infrastructure component has been selected.

## Run locally

Requirements: Node.js 26 and npm.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

Available checks:

```bash
npm run typecheck
npm run build
```

## Current implementation boundary

The current increment provides the responsive LYCEUM entry screen and application build foundation.

Implemented in B4: provider-neutral identity contracts, fail-closed RBAC + ABAC policy evaluation, baseline browser security headers, and automated authorization tests. Not yet implemented: live identity provider, login/session lifecycle, database-backed identity and policy persistence, production secrets, hosting, AI provider integration, AINUN execution privileges, and academic workflows. No production deployment is configured.

See [Application Foundation](docs/architecture/BUILD-FOUNDATION.md), [CONTRIBUTING.md](CONTRIBUTING.md), and [SECURITY.md](SECURITY.md).
