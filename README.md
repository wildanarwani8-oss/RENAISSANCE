# LYCEUM | IX — RENAISSANCE

RENAISSANCE is a Founder-focused personal platform within **LEGIUM | IX / LYCEUM | IX FABER LUDENS RENAISSANCE**.

Its direction is a lightweight, secure, offline-first workspace that can be used locally and through the internet across Web and Android devices. The product is designed for one Founder account; multi-user and public SaaS operation are outside the current scope.

> **DISCERE · CREARE · EVOLVERE · RENASCERE**

## Product direction

- **Personal Edition:** one Founder, with device management and controlled cross-device access.
- **Hybrid platform:** Web and native Android are official client targets.
- **Offline-first:** local work should remain usable offline and synchronize when connectivity returns.
- **Provider-neutral:** application contracts should isolate database, backend, and storage providers.
- **FREE-FIRST:** prefer free and open-source options; no paid service is assumed or authorized by this document.
- **AINUN Core boundary:** AINUN Core is an independently developed, optional integration through an agreed API/contract. Its internal implementation is not part of this repository's baseline.
- **Security:** passkeys are the preferred account-authentication direction. PIN or pattern may protect a local app session/device; they are not substitutes for account authentication.

## Application areas

The intended product areas are:

- **Command Center** — the Founder’s home and operational overview.
- **Learning** — learning and knowledge workflows.
- **Faber Studio** — creation and studio workflows.
- **Ludens Manuskrip** — writing and manuscript workflows.
- **Control Center** — internal registries, provider configuration, health, recovery, and audit controls.

These are product and architecture targets. Their mention does not imply that every feature is already implemented or production-ready.

## Architecture direction

The current direction is a modular monolith with explicit boundaries:

- Web client: retain the repository's **Next.js + TypeScript** foundation for now; no framework migration is authorized by this baseline.
- Android client: **Kotlin + Jetpack Compose**.
- Shared contracts and domain rules: platform-neutral interfaces and validation.
- Application services: a shared versioned API and synchronization protocol.
- Local persistence: browser-local storage for Web and SQLite/Room for Android.
- Synchronization: durable operation queues, idempotency, per-device progress, retries, and domain-specific conflict handling.
- Storage: provider-neutral file service and metadata/location registry.

### Provider selection is deliberately open

**Cloudflare D1 is only a database test candidate**, not the selected production database or a provider lock-in. It must pass transaction, consistency, idempotency, synchronization, export/restore, quota, and cost evaluation before any adoption decision. Other providers may be evaluated against the same contracts.

No database, hosting, backend, or object-storage provider is selected by this document. Existing legacy code and dependencies in repository history are not automatically part of the new baseline; exclusions and migrations must be handled through separately scoped, reviewed changes.

## Current baseline status

This repository contains ongoing and legacy engineering work. The architecture described here records the approved product direction and current recommendations; it is **not a claim that the complete Personal Edition has been implemented**.

Implementation status, test evidence, provider decisions, and release readiness must be recorded explicitly in project checkpoints. Use clear labels such as `VERIFIED`, `PARTIALLY_VERIFIED`, `PROPOSED`, `NOT_VERIFIED`, `NOT_RUN`, and `BLOCKED`.

## Development

See [CONTRIBUTING.md](CONTRIBUTING.md) for scope, approval, and change-control rules.

No Production deployment, Production database operation, merge, or paid-service adoption is authorized by this README.
