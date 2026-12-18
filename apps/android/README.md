# Renaissance Android

Native Android application workspace for Renaissance, built with Kotlin and Jetpack Compose.

## Build

Requirements: JDK 17, Android SDK 36, Gradle wrapper. Run unit tests and build the debug APK with `./gradlew :app:testDebugUnitTest :app:assembleDebug`.

## API connectivity foundation

Stage 3 introduces an optional, read-only API health client.

- Configure the HTTPS API origin with Gradle property `RENAISSANCE_API_BASE_URL`.
- Leave the property empty to keep remote connectivity disabled.
- No provider secrets, credentials, or user tokens belong in the APK.
- The first client only calls `GET /api/v1/health`; it does not sign users in, sync data, upload files, or invoke AINUN.
- Requests use bounded connect/read timeouts, no automatic redirects/retries, and a 256 KiB response limit.
- Local data and existing Stage 2 screens remain usable without API configuration.

Example non-secret build property: `RENAISSANCE_API_BASE_URL=https://your-non-production-api.example`.
