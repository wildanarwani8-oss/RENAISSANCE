# BUILD-34 — Client Contract Integration Preparation

**Status:** BUILD-34B GENERATED SOURCES COMMITTED; CI DRIFT CHECK ACTIVE — VERIFIED AT HEAD `66983703`  
**Date:** 2026-12-30  
**Repository:** `wildanarwani8-oss/RENAISSANCE`  
**Working branch:** `rebuild/personal-edition-baseline`  
**PR:** #10 (open; no merge or deployment)

## 1. Objective

Prepare a safe, incremental integration path so the existing Next.js Web app and native Kotlin/Jetpack Compose Android app consume the same provider-neutral API contract in `packages/contracts`.

BUILD-34 is architecture and implementation preparation only. It does not add runtime dependencies, generated source files, network calls, authentication, storage, sync, database migrations, or provider integrations.

## 2. Verified baseline

- Canonical contract source: `packages/contracts/openapi.yaml` (OpenAPI 3.1).
- Reusable JSON Schema Draft 2020-12: `packages/contracts/schemas/{common,errors,resources}.schema.json`.
- Shared golden and invalid fixtures plus manifest under `packages/contracts/fixtures`.
- TypeScript proof generator: `openapi-typescript@7.13.0`.
- Kotlin proof generator: `openapitools/openapi-generator-cli:v7.29.0`, Kotlin multiplatform model generation with kotlinx serialization.
- BUILD-33A Actions proof compiled TypeScript and Kotlin model outputs and passed typed round-trip checks.
- Generated TypeScript and Kotlin model sources are committed at the manifest-defined output paths. The latest Baseline Contract Validation Run #94 regenerated the outputs and passed the byte-for-byte drift check against committed sources. This verifies reproducibility for the pinned generator configuration at the tested revision; it does not establish full runtime SDK or live API integration.
- Web app uses Next.js 16.5.1 / TypeScript 5.9.3. Android app uses Kotlin 2.2.21, Jetpack Compose, Java 17 and minSdk 26.
- Android currently has no network client or authentication/session lifecycle. Its current local preferences and drafts do not imply remote sync.

## 3. Architecture decision proposal

### ADR-034-01 — Contract-first, thin platform adapters

**Decision proposed:** Keep OpenAPI and JSON Schema as the sole source of truth. Generate platform model types from that source. Implement transport, authentication ceremony, local persistence, retries and sync orchestration in small platform-specific adapters; do not generate or share platform runtime behavior.

Why:
- TypeScript and Kotlin can share wire semantics without forcing a shared runtime.
- Web and Android have different secure credential APIs and lifecycle constraints.
- Backend/provider choices remain outside client contracts.
- Generated model updates remain reproducible and reviewable.

### Target boundaries

```text
packages/contracts (OpenAPI + JSON Schema + fixtures)
                 |
        pinned generation + parity CI
             /             \
     TypeScript models    Kotlin models
          |                    |
   Web API adapter       Android API adapter
   (native fetch)        (Ktor client; proposal)
          |                    |
   Next.js server/API    Android app features
          \                    /
           provider-neutral HTTP API
                     |
            backend implementation
          (separate future decision)
```

The Web and Android clients must not import database/provider SDKs into the shared contract layer.

### ADR-034-02 — Generated models, handwritten transport

**Decision proposed:** Generate models only for the first integration increment. Do not generate full API clients yet.

- Web transport: native `fetch`, wrapped in a typed adapter with same-origin URL defaults, abort/timeout handling, credentials policy, and normalized errors.
- Android transport: evaluate Ktor Client with Kotlinx Serialization and an Android engine (OkHttp) as the first candidate. Confirm dependency compatibility, APK size, maintenance, and license before adding it. Do not add it in BUILD-34.
- Keep request/response model definitions generated; keep HTTP transport and retry policy handwritten and testable.
- Do not duplicate DTO definitions manually in feature screens.

### ADR-034-03 — Platform-specific passkey ceremonies

- Web: browser WebAuthn APIs; server challenge and verification remain API operations.
- Android: Android Credential Manager / passkey APIs; do not attempt to reuse browser WebAuthn JavaScript or store private credentials in app preferences.
- Both platforms submit the contract-defined challenge/assertion JSON to the same API operations.
- Session tokens/cookies must not be written to logs, analytics, plain preferences, or local drafts. Android secure session persistence design requires a separate security review.

### ADR-034-04 — Local-first and explicit synchronization

- Local reading and user-authored drafts remain available offline.
- Remote sync is an explicit adapter/service; local storage is not replaced by API DTOs.
- Sync operations must be idempotent, version-aware, conflict-visible, and recoverable after process/network interruption.
- Do not silently overwrite local edits with remote data.
- File upload must use the API's metadata/complete operations and a separately specified transfer flow; never embed provider-specific storage assumptions in clients.

## 4. API surface mapping

| Contract operation | Web adapter responsibility | Android adapter responsibility |
|---|---|---|
| `getSystemHealth` | connectivity/service diagnostic | optional connectivity diagnostic |
| `bootstrapFounder` | one-time protected enrollment flow | one-time enrollment UI only if needed |
| `createPasskeyAuthenticationOptions` | call before browser WebAuthn ceremony | call before Credential Manager ceremony |
| `verifyPasskeyAuthentication` | submit browser assertion; establish web session | submit Android assertion; establish device session |
| `listDevices` / `registerDevice` | account device settings | device registration/settings |
| `pushSyncOperations` / `pullSyncChanges` | sync engine adapter, not page components | sync worker/repository adapter |
| `resolveSyncConflict` | explicit conflict resolution UI | explicit conflict resolution UI |
| `createFileMetadata` / `completeFileUpload` | file metadata + upload lifecycle | file metadata + upload lifecycle |
| `getControlCenterOverview` | Founder control center | optional compact Founder overview |

This table maps responsibilities only. It does not assert that the backend endpoints are implemented or reachable.

## 5. Proposed package and module layout

### Web

```text
src/shared/api/
  generated/          # generated OpenAPI types; no hand edits
  client.ts           # typed fetch wrapper
  errors.ts           # normalized transport/API errors
  session.ts          # web session boundary; no token logging
  index.ts
```

### Android

```text
apps/android/app/src/main/java/id/renaissance/app/
  core/network/
    generated/        # generated Kotlin wire models; no hand edits
    ApiClient.kt      # Ktor transport wrapper (only after dependency approval)
    ApiResult.kt      # normalized success/failure mapping
  core/security/
    SessionStore.kt   # separate reviewed secure-storage implementation
  core/sync/
    SyncRepository.kt # later increment; local-first and conflict-aware
```

Generated folders must be marked as generated, have a source/version header or adjacent manifest, and never be manually edited. Feature UI must depend on repository interfaces, not directly on HTTP clients.

## 6. Generation and compatibility policy

The machine-readable source of truth for generator versions, options, output paths and CI expectations is `packages/contracts/generator-manifest.json`.

### BUILD-34A decisions

- TypeScript output target: `packages/contracts/generated/typescript/contracts.ts`.
- Kotlin output target: `apps/android/app/src/main/java/id/renaissance/app/core/network/generated/`.
- Kotlin package: `id.renaissance.app.core.network.generated`, aligned with the verified Android application namespace `id.renaissance.app`.
- TypeScript generator: `openapi-typescript@7.13.0`; strict proof compiler remains TypeScript `5.9.3`.
- Kotlin generator: `openapitools/openapi-generator-cli:v7.29.0`, models-only Kotlin multiplatform output, kotlinx serialization, and the options recorded in the manifest.
- Generated sources are read-only outputs. Handwritten adapters stay outside generated directories.
- Generation must use a clean temporary staging directory, pinned versions/options, UTF-8 and LF line endings. No generation timestamp is embedded in source.
- The manifest intentionally does not freeze an OpenAPI hash: any contract edit should naturally produce a new generated diff. CI will compare regenerated output against the committed files instead of relying on a manually maintained hash.
- BUILD-34A established the manifest and generation policy. BUILD-34B reviewed and committed the generated source outputs after checking package namespace, headers, file volume and clean output.

### CI drift policy

BUILD-34B activated the drift-check contract after committing generated outputs. The active CI policy is:

1. Regenerate TypeScript and Kotlin models in fresh runner-temporary directories using the manifest-pinned tools and options.
2. Compare generated output byte-for-byte with the committed generated directories.
3. Fail CI on any difference; never auto-format, auto-commit or silently rewrite generated sources.
4. Keep the existing typed compile and shared fixture round-trip checks in the same validation path.
5. Any intentional generator or option change must update the manifest and generated output in the same reviewed change.

This separation avoids a false-positive drift check before there are committed generated files, while making the future check deterministic and enforceable.
5. Keep cross-platform fixtures as the compatibility contract. Every model/schema change must run OpenAPI lint, JSON Schema fixtures, TypeScript strict compile, Kotlin compile, and semantic fixture tests.
6. Treat breaking wire changes as explicit versioned contract changes; do not silently rename fields, change nullability, enum values, timestamp format, or identifier format.
7. Keep generated code separate from handwritten adapters and never hand-patch generated files.

### Current BUILD-34B validation evidence

At branch HEAD `66983703f972ccaa2b40f63c6b73c1662b8316f2`:

- [Baseline Contract Validation #94 — SUCCESS](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52870333036): generation, TypeScript/Kotlin compilation and typed contract proof passed; generated-source drift check passed.
- [Repository and Application Checks #482 — SUCCESS](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52870333030): foundation/application checks and Android debug APK build passed.

The generated-source proof is limited to deterministic regeneration and equality with committed outputs under the pinned manifest. It does not prove live API/server integration, complete runtime JSON validation, or cryptographic WebAuthn verification.

## 7. Error, security and transport requirements

- Normalize API success and failure envelopes at the adapter boundary; preserve request IDs for support diagnostics.
- Distinguish offline/network timeout, unauthenticated, forbidden, conflict, validation, rate-limit and server failures.
- Do not automatically retry non-idempotent operations unless an idempotency contract/key exists.
- Use TLS; no hard-coded service credentials, API secrets or private keys in clients.
- Web session cookie policy must remain Secure, HttpOnly and SameSite as appropriate; do not expose session secrets to browser storage.
- Android session storage must use platform-protected storage with Android Keystore-backed encryption after a threat-model review.
- Avoid logging credential assertions, passkey payloads, sync payloads, file contents, or session secrets.
- Enforce request size/type limits and validate server responses at trust boundaries; generated static types alone are not runtime validation.
- Keep API origin configurable by build environment; no production URL or credentials are committed as defaults.

## 8. Implementation roadmap (proposed checkpoints)

| Checkpoint | Work | Acceptance evidence |
|---|---|---|
| BUILD-34A | Decide generated-source strategy and package namespaces; record generator manifest | Manifest pins versions/options/paths; reproducible staging and BUILD-34B drift policy recorded |
| BUILD-34B | Review and commit generated TypeScript/Kotlin outputs; activate CI drift check | Completed; generated outputs committed and Run #94 drift verification passed |
| BUILD-34C | Implement Web typed fetch adapter and adapter unit tests | Mocked success/error/timeout/abort tests; no real provider |
| BUILD-34D | Evaluate and add Android HTTP client only after dependency/license review; implement typed adapter | Android unit tests for serialization, errors, timeout and cancellation |
| BUILD-34E | Add API contract integration test harness using mock server | Both clients pass same HTTP fixture scenarios |
| BUILD-34F | Security review for passkeys/session handling and local-first boundaries | Threat model, secure storage decision, no secret leakage |
| BUILD-34G | Sync and file-transfer design/implementation plan | Idempotency, conflict, resume, offline and file lifecycle tests specified |

No checkpoint in this proposal authorizes Production credentials, migrations, merge, or deployment. Founder approval remains required for implementation scope beyond this preparation.

## 9. Definition of done for BUILD-34

- [x] Existing Web and Android stacks inventoried.
- [x] Contract and generator pipeline identified.
- [x] Generated output lifecycle documented and committed-source workflow established.
- [x] Platform-specific transport and passkey boundaries specified.
- [x] Local-first and sync boundaries specified.
- [x] Implementation checkpoints and acceptance criteria proposed.
- [x] No runtime implementation performed in this checkpoint.
- [x] BUILD-34B generated sources are committed and checked for drift in CI.

## 10. Risks and open decisions

| Risk / question | Recommendation |
|---|---|
| Generated models drift from OpenAPI | deterministic generation + CI drift check before integration |
| Kotlin generator output may not fit Android package conventions | package target aligned to verified Android namespace; BUILD-34B must compile the generated package in the Android app context |
| Ktor adds dependency and APK surface | evaluate against OkHttp before adding; keep zero-cost OSS and dependency minimization |
| Static generated types do not validate untrusted JSON | runtime validation at network boundaries where needed |
| WebAuthn payloads differ by platform | platform-specific ceremony adapters; shared server wire contract only |
| Sync complexity exceeds MVP | defer sync implementation until local data model, idempotency and conflict rules are accepted |
| API contract may not have a running backend | use mock server/fixtures until backend implementation and environment are separately verified |

## 11. Scope and safety

This document is an architecture/specification deliverable only. It does not alter runtime source, package manifests, lockfiles, Android Gradle files, databases, secrets, Production configuration, or deployment. No merge or deployment is performed.
