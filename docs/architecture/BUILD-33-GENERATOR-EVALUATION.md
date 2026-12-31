# BUILD-33 — TypeScript/Kotlin Generator Evaluation

**Status:** BUILD-33A VERIFIED_FOR_TESTED_SURFACE  
**Original evaluation revision:** `fd56faebf40e9e391302221c315fc98ff68f4414`  
**Current verified branch HEAD:** `66983703f972ccaa2b40f63c6b73c1662b8316f2`  
**Branch:** `rebuild/personal-edition-baseline`  
**Historical evidence:** [Run #23](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52722768275) and [BUILD-33A Run #49](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52781914113).  
**Latest baseline evidence:** [Run #94](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52870333036).

## 1. Executive result

BUILD-32A proves that the current toolchain can generate TypeScript and Kotlin models, compile both outputs, and preserve the tested required-nullable `Device.lastSeenAt` semantics in Kotlin. It does **not** yet prove full TypeScript/Kotlin semantic parity for every contract shape.

The identified BUILD-33A gaps are resolved for the tested contract surface. This does not make the generated models a production-ready SDK or prove every possible schema shape; see the explicit limits in section 4.

## 2. Verified results

| Area | Result | Evidence |
|---|---|---|
| OpenAPI lint and external references | PASS | Run #23 baseline validation job |
| JSON Schema Draft 2020-12 validation | PASS | 3 schemas meta-validated |
| Golden / invalid fixtures | PASS | 7 accepted / 5 rejected |
| TypeScript generation | PASS | `openapi-typescript 7.13.0` output in artifact |
| TypeScript strict compilation | PASS | `tsc --noEmit --strict` |
| Kotlin generation | PASS | OpenAPI Generator CLI 7.29.0; 24 model files in artifact |
| Kotlin compilation | PASS | Gradle/Kotlin JVM 2.2.21 |
| Required nullable field | PASS | Generated `lastSeenAt: String?` has `@Required`; typed test preserves explicit null and rejects absence |
| Enum wire values | PARTIALLY_VERIFIED | Generated Kotlin enum entries use `@SerialName` for exact wire values; current workflow only smoke-checks selected values |
| Arbitrary JSON payload | PARTIALLY_VERIFIED | Kotlin uses `JsonElement?` for sync payload and merged payload; broader typed fixtures are not exercised |

## 3. Generator behavior observed

- TypeScript maps `Device.lastSeenAt` to `string | null`, and maps string enums to literal unions.
- Kotlin maps required nullable `lastSeenAt` to `String?` with `@Required`, preserving the distinction between explicit null and missing.
- Kotlin enum members retain the original wire strings through `@SerialName`.
- Open-ended sync payloads map to TypeScript `unknown` and Kotlin `JsonElement?`, which is a suitable provider-neutral representation for arbitrary JSON values.
- The TypeScript and Kotlin outputs are generated from the same OpenAPI document, but this is not equivalent to proving semantic parity for every schema.

## 4. BUILD-33A resolution evidence

### F-33-01 — WebAuthn object type alignment

**Status:** RESOLVED — verified by run #49.

`PasskeyOptionsResult.publicKey` and `PasskeyAuthenticationVerifyRequest.credential` now reference `WebAuthnJsonObject`, an open JSON object schema. Generated Kotlin types are `Map<String, JsonElement>`, not `String`. Typed Kotlin round-trip tests preserve nested objects, arrays, booleans, and strings for both request and options fixtures. TypeScript strict compilation and JSON round-trip proof also pass.

### F-33-02 — Typed sync change model

**Status:** RESOLVED — verified by run #49.

`SyncPullResult.changes` now references `SyncChange`, requiring `changeId`, `entityType`, `entityId`, `version`, `operation`, `changedAt`, and `payload`. Generated Kotlin uses a typed operation enum and `JsonElement?` payload. The TypeScript typed proof compiles the same wire model. Golden and invalid fixtures exercise valid and invalid operation values.

### F-33-03 — Cross-language parity tests

**Status:** RESOLVED FOR TESTED SURFACE — verified by run #49.

- TypeScript generated types strict-compile; typed proof checks required nullable Device, rejected missing field at compile time, SyncChange operation enum, and nested WebAuthn request/options objects.
- Kotlin generated models compile; typed decode/encode checks cover Device explicit null and absent rejection, SyncChange typed round-trip and unknown-enum rejection, and nested WebAuthn request/options preservation.
- Both platforms use matching canonical contract examples. JSON Schema fixture validation independently enforces UUID, UTC timestamp, and other schema constraints.

**Limit:** TypeScript proof is compile-time typing plus JSON serialization round-trip, not a runtime schema decoder. Kotlin serialization tests are runtime typed decode/encode. Neither proves live server/client integration or cryptographic WebAuthn verification.

### F-33-04 — Contract documentation status

**Status:** RESOLVED — README and fixture manifest updated with run #49 evidence and tested-surface status.

## 5. BUILD-33A CI evidence

- Workflow run: [#49 — SUCCESS](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52781914113)
- Commit: `d2f67fc370e25119539d390d8e5a25891b214ecc`
- Baseline job: OpenAPI lint PASS; 3 schemas PASS; 10 golden fixtures accepted; 6 invalid fixtures rejected; read-only permissions PASS.
- Generator job: TypeScript typed parity proof PASS; Kotlin typed parity proof PASS; `BUILD SUCCESSFUL in 38s`.
- Artifact: [contract-generator-proof-49.zip](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52781914113/artifacts/18254525175), SHA-256 `e81fee37226bdd483ef0a8b628d47b8379b2566c5e1adac1d68ff90230e77872`.

## 6. Latest baseline validation

At branch HEAD `66983703f972ccaa2b40f63c6b73c1662b8316f2`, the latest pull-request validation completed successfully:

- [Baseline Contract Validation #94 — SUCCESS](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52870333036): contract validation, TypeScript/Kotlin generation and compilation, typed compatibility checks, and generated-source drift verification passed.
- [Repository and Application Checks #482 — SUCCESS](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52870333030): foundation/application checks and Android debug APK build passed.

Run #23 and #49 remain historical checkpoint evidence; Run #94 is the latest baseline validation at the current HEAD. These results do not prove live API/server integration or cryptographic WebAuthn verification.

## 7. BUILD-33A decision

1. Retain OpenAPI 3.1 + JSON Schema Draft 2020-12 as the shared, provider-neutral contract source.
2. Keep the pinned TypeScript and Kotlin generator versions used by CI.
3. Close F-33-01 and F-33-02 for the tested contract surface; both now have typed models and passing round-trip evidence.
4. Close F-33-03 for the implemented parity proof scope. Runtime TypeScript schema decoding and live API integration remain future work, not implied by this result.
5. Mark BUILD-33A **VERIFIED_FOR_TESTED_SURFACE**. Generated output is suitable for continued client-contract implementation, but production integration still requires API/runtime tests and Founder review.

## 8. Scope and safety

This checkpoint changes only shared contract schemas, fixtures, proof tests, workflow validation, and architecture documentation. It does not change runtime application code, select a backend/database provider, execute migrations, or alter Production. No merge or deployment is performed.
