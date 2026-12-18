# Renaissance Android

Native Android application workspace for Renaissance, built with Kotlin and Jetpack Compose.

## Build

Requirements: JDK 17, Android SDK 36, Gradle wrapper. Run unit tests and build the debug APK with `./gradlew :app:testDebugUnitTest :app:assembleDebug`.

## Stage 3: read-only API connectivity

The home screen includes an optional API status panel. It performs a user-triggered, read-only health check against the existing web API.

- Configure the HTTPS API origin with Gradle property `RENAISSANCE_API_BASE_URL`.
- Leave the property empty to keep remote connectivity disabled; the panel reports that it is not configured.
- The only request is `GET /api/v1/health`, matching the web route's `{ ok, data, meta }` success envelope.
- The panel displays service/version and the declared identity, data, and AINUN capability states.
- No login, session, token, cloud sync, data mutation, file upload, or AINUN execution is performed.
- No provider secrets, credentials, or user tokens belong in the APK.
- Requests use bounded connect/read timeouts, no automatic redirects/retries, and a 256 KiB response limit.
- UI state is restored safely after success, API failure, or cancellation. The local app remains usable without API configuration.

Example non-secret build property: `RENAISSANCE_API_BASE_URL=https://your-non-production-api.example`.

A successful Android build does not prove live API reachability. A non-production HTTPS endpoint must be explicitly configured before a live connectivity check can be marked verified.

## Stage 3 CP02: identity boundary (contract-only)

- Android has provider-neutral identity/principal DTOs under `identity/IdentityBoundaryContract.kt`.
- These DTOs are not connected to HTTP, storage, login UI, or a provider SDK.
- Remote login, token storage, session refresh, remote-principal persistence, and cross-device sync are hard-disabled.
- Do not call `GET /api/v1/session` from Android: the current web handler may refresh a session and rotate cookies, so it is not a read-only probe.
- The local profile remains device-local and is not a backend principal.
- Provider selection and activation require separate CEO approval after the backend contract and security review are reconciled.
