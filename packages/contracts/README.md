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

**BUILD-33A verified for the tested contract surface** on 2026-12-30.

Evidence: GitHub Actions [run #49](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52781914113), commit `d2f67fc370e25119539d390d8e5a25891b214ecc`.

- OpenAPI 3.1 lint and reference resolution: PASS.
- JSON Schema Draft 2020-12: 3 schemas validated; 10 golden fixtures accepted; 6 invalid fixtures rejected.
- TypeScript: generated and strict-compiled; typed proof covers required-nullable Device, SyncChange enum/types, and nested WebAuthn request/options JSON.
- Kotlin: generated and compiled; typed decode/encode tests cover Device null-versus-absent, SyncChange including invalid enum rejection, and nested WebAuthn request/options JSON.
- Kotlin preserves WebAuthn objects as `Map<String, JsonElement>` and SyncChange payload as `JsonElement?`; no coercion to String.
- Workflow repository permissions remain read-only.

This is generator and schema parity evidence for the tested surface, not a claim that runtime API clients, WebAuthn verification, synchronization engines, or provider adapters are implemented.
