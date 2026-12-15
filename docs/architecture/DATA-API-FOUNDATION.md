# B5 — Data & API Foundation

Status: implementation baseline added. Live PostgreSQL provisioning and production migration are not part of B5.

## Technology baseline

- Database: PostgreSQL.
- ORM: Drizzle ORM stable 0.45.4.
- Driver: node-postgres (pg) 8.23.1.
- Migration tooling: Drizzle Kit 0.31.11.
- Schema source: `src/db/schema.ts`.
- Additive SQL baseline: `src/db/migrations/0000_data_api_foundation.sql`.

Versions are pinned in package.json. The application does not connect to PostgreSQL merely by importing the database module. A caller must invoke `getDatabase()`, and `DATABASE_URL` must be configured in that runtime.

## Core data ownership

Every module-owned record must carry explicit ownership metadata:

- `ownerType`: `user`, `organization`, or `platform`.
- `ownerId`: stable identifier of that owner.
- `moduleId`: the module that is authoritative for the record.

Rules:

1. User-owned data is accessible only to that user.
2. Organization-owned data requires active membership in that organization.
3. Platform-owned data requires an explicit platform-admin capability.
4. A module may mutate only data whose `moduleId` it owns.
5. Other modules consume data through API or domain contracts, never direct table writes.
6. Missing or invalid ownership context is denied by default.

The ownership helpers are enforcement primitives, not a replacement for endpoint authorization. Each API handler must authenticate through B4 and authorize through the B4 policy layer before invoking data access.

## Initial shared records

- `users`: provider-neutral external identity key (issuer + subject) and minimal profile fields.
- `organizations`: organization/tenant root.
- `organization_memberships`: user-to-organization relationship and domain role.
- `audit_events`: append-oriented audit record with actor, action, resource, owner, module, request and metadata.

Identity provider selection remains open. No password hashes, credentials, provider tokens or session secrets are stored in these tables.

## API contract

- Base path: `/api/v1`.
- Success envelope: `{ ok: true, data, meta: { requestId } }`.
- Failure envelope: `{ ok: false, error: { code, message, details? }, meta: { requestId } }`.
- Every response is non-cacheable by default.
- Pagination uses bounded `limit` (default 20, maximum 100) and opaque cursor.
- Request IDs correlate application logs, API responses and audit events.
- API handlers must not expose stack traces, SQL text, credentials or internal provider errors.

## Migration and security boundary

The SQL baseline creates only new tables and indexes using `IF NOT EXISTS`. It does not alter or drop existing data. Before applying it to any shared or production database, require a reviewed backup, restore test, migration plan, and explicit environment authorization.

Row-level security policies, retention periods, encryption/key management, backup topology, and numeric RPO/RTO remain follow-up decisions. Until then, enforce ownership at the application boundary and keep database credentials out of the repository.

## Verification boundary

Automated tests cover ownership decisions. Type-check and application build validate the Drizzle schema, database adapter, and API contracts. No live database connection or migration execution is claimed by this increment.
