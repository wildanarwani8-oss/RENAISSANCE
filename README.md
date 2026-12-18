# RENAISSANCE

RENAISSANCE is the engineering repository for **LYCEUM | IX — Imperial Academy**.

## Project status

- Product direction: LYCEUM | IX, Imperial Academy.
- Experience: mobile-first, 2D-first, Indonesian-first.
- Architecture: modular monolith with explicit module contracts.
- Application: Next.js App Router with TypeScript.
- Runtime: Node.js 26 LTS.
- Data: PostgreSQL with Drizzle ORM and node-postgres.
- Engineering source of truth: this GitHub repository.
- Governance: the CEO is the final decision-maker for consequential project scope and production outcomes.

## Repository layout

| Path | Purpose |
|---|---|
| `src/app/` | Next.js application shell |
| `src/modules/` | Domain modules and contracts |
| `src/db/` | Drizzle schema, database adapter and migrations |
| `src/data/` | Data ownership and access rules |
| `src/shared/api/` | Shared API contracts and response helpers |
| `apps/` | Future application workspaces, if needed |
| `packages/` | Shared libraries and tooling |
| `infrastructure/` | Infrastructure definitions, when authorized |
| `docs/governance/` | Governance and engineering controls |
| `docs/architecture/` | Architecture records and decisions |
| `tests/` | Automated test suites |

## Run locally

Requirements: Node.js 26 and npm.

```bash
npm install
npm run dev
```

Available checks:

```bash
npm test
npm run typecheck
npm run build
```

Database configuration is lazy. Set `DATABASE_URL` only in a trusted local or hosted environment before invoking database access. Never commit credentials. The schema and initial migration are documented in [B5 Data & API Foundation](docs/architecture/DATA-API-FOUNDATION.md).

## Implementation boundary

B3 application shell, B4 identity/security foundation, and B5 data/API foundation are implemented on the active build branch. Android CP02 includes a Supabase-backed mobile identity API, login/logout flow, bearer-session verification and encrypted on-device token storage. A non-secret HTTPS API origin must be supplied at Android build time. Production deployment, production database migration, and cloud sync activation remain separately gated.


B3 application shell, B4 identity/security foundation, and B5 data/API foundation are implemented on the active build branch. Live identity provider, login/session lifecycle, database provisioning, production migration, RLS policy activation, hosting, and production deployment remain out of scope for these foundations.
