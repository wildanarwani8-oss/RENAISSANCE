# Canonical Shared Contracts

This directory is the platform-neutral contract source for the RENAISSANCE Personal Edition.

## Sources of truth

- `openapi.yaml`: OpenAPI 3.1 API surface and HTTP operation contracts.
- `schemas/common.schema.json`: reusable JSON Schema 2020-12 primitives.
- `schemas/errors.schema.json`: common API error envelope.
- `schemas/resources.schema.json`: shared resource and operation payloads.
- `fixtures/golden/core.json`: valid cross-platform examples.
- `fixtures/invalid/core.json`: intentionally invalid examples.
- `fixtures/manifests/fixture-index.json`: fixture-to-schema validation index.

All schemas use JSON Schema Draft 2020-12. Web and Android clients must preserve the distinction between an absent property and an explicit `null`. Arrays remain ordered. Timestamps are UTC RFC 3339 strings; identifiers are UUIDs.

## Boundaries

- The current product is Founder-only; there is no public registration or multi-user organization contract.
- Passkeys are the account-authentication mechanism. PIN/pattern are local app-lock concerns and are not represented as account credentials here.
- Control Center operations are internal and require an authenticated Founder session.
- Database, storage, backend providers and AINUN internals are deliberately outside this contract package.
- This package defines contracts only; it does not implement authentication, persistence, synchronization, file transfer, or provider adapters.

## Validation status

The files are authored as a first canonical draft. Automated OpenAPI linting, JSON Schema meta-validation, fixture execution, TypeScript/Kotlin generation, and cross-platform parity tests have **not** been run in this checkpoint.
