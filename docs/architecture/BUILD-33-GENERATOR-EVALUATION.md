# BUILD-33 — TypeScript/Kotlin Generator Evaluation

**Status:** PARTIALLY_VERIFIED  
**Evaluated revision:** `fd56faebf40e9e391302221c315fc98ff68f4414`  
**Branch:** `rebuild/personal-edition-baseline`  
**Evidence:** GitHub Actions run [#23](https://github.com/wildanarwani8-oss/RENAISSANCE/actions/runs/52722768275), artifact `contract-generator-proof-23`.

## 1. Executive result

BUILD-32A proves that the current toolchain can generate TypeScript and Kotlin models, compile both outputs, and preserve the tested required-nullable `Device.lastSeenAt` semantics in Kotlin. It does **not** yet prove full TypeScript/Kotlin semantic parity for every contract shape.

Do not treat generated models as production-ready client SDKs until the gaps in section 4 are resolved and covered by typed cross-language tests.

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

## 4. Findings requiring correction before SDK adoption

### F-33-01 — Open object schemas generate incorrect Kotlin scalar types

**Severity:** HIGH  
**Evidence:** OpenAPI currently describes passkey `publicKey` and `credential` as generic `type: object` values. Generated Kotlin artifact represents both as `kotlin.String`, while TypeScript represents them as object-shaped values. This is a cross-language type mismatch.

**Recommendation:** Define explicit reusable WebAuthn JSON schemas or a deliberate generator mapping to `JsonElement`. Do not silently accept the generated Kotlin String model.

### F-33-02 — Sync pull changes are underspecified and diverge

**Severity:** HIGH  
**Evidence:** `SyncPullResult.changes` is an array of generic objects with no properties. TypeScript generates `Record<string, never>[]`; Kotlin generates `List<String>`. Neither is an adequate shared domain model for sync change records.

**Recommendation:** Define a concrete `SyncChange` schema with stable fields (for example change ID, entity type/ID, version, operation, timestamp, and payload), then reference it from `SyncPullResult.changes`.

### F-33-03 — Required cross-language semantic parity suite is not implemented

**Severity:** MEDIUM  
**Evidence:** Fixture manifest declares TypeScript/Kotlin round-trip, semantic equivalence, nullable/absent, enum/union, UUID and timestamp parity checks. Run #23 tests generic JSON round-trip plus one typed Kotlin nullable/absent case; it does not execute the full declared matrix or a TypeScript typed decoder.

**Recommendation:** Turn each declared parity check into executable typed tests for both languages. Compare normalized JSON outputs and rejection behavior using the same golden/invalid fixtures.

### F-33-04 — Contract documentation status is stale

**Severity:** LOW  
**Evidence:** `packages/contracts/README.md` still states generator and fixture validation have not been run, while run #23 now provides successful evidence.

**Recommendation:** Update the status section after the contract gaps are fixed and the parity suite is genuinely complete. Do not mark parity complete based only on generator compilation.

## 5. Recommended decision

1. Keep the current OpenAPI + JSON Schema source-of-truth approach and pinned generator versions for the next proof.
2. Do not adopt the generated Kotlin models for passkey or sync-pull integration yet.
3. Address F-33-01 and F-33-02 in the contract schema before expanding generated client usage.
4. Add the full parity matrix in F-33-03, then rerun GitHub Actions.
5. Only after those checks pass, mark the generator contract as VERIFIED for the tested surface.

## 6. Scope and safety

This evaluation is read-only against generated artifacts and existing contract sources. It does not change runtime code, select a backend/database provider, execute migrations, or alter Production. No merge or deployment is performed.
