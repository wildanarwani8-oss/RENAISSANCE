# Renaissance Android

Native Android application workspace for Renaissance, built with Kotlin and Jetpack Compose.

## Build

Requirements: JDK 17, Android SDK 36, Gradle 8.13. Run unit tests and build the debug APK with:

```bash
gradle --no-daemon :app:testDebugUnitTest :app:assembleDebug
```

## API configuration

Configure the non-secret HTTPS API origin with Gradle property `RENAISSANCE_API_BASE_URL`. Keep it empty to disable remote calls. Example:

```bash
gradle -PRENAISSANCE_API_BASE_URL=https://your-approved-api.example :app:assembleDebug
```

The value is compiled into the APK and must never contain credentials, tokens, or secret keys. The GitHub Actions build leaves this property empty unless explicitly configured.

## Stage 3 CP02: Android identity boundary

- CP02 delivers a provider-neutral, contract-first identity data model only.
- Android does not sign users in, refresh sessions, store access/refresh tokens, persist remote principals, or synchronize local profile/learning data.
- The Profile screen explicitly states that mobile login is not enabled; local profile and offline functionality remain available.
- The existing web `GET /api/v1/session` endpoint must not be called by Android because it may rotate session cookies.
- The `MobileIdentityClient` and `SecureTokenStore` source files are dormant scaffolding and are not wired into the current UI or runtime. They are not authorization to activate authentication or token handling.
- The API origin remains empty in CI builds. Any provider, login, token, session, or sync activation requires a separate contract/security review and explicit CEO approval.
