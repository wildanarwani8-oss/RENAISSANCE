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

The value is compiled into the APK and must never contain credentials, tokens, or secret keys. The GitHub Actions build currently leaves this property empty unless explicitly configured, so its APK builds successfully but remote login remains disabled.

## Stage 3 CP02: mobile identity

- Profile screen provides email/password sign-in and sign-out.
- Android calls `POST /api/v1/mobile/session` for sign-in, refresh, and sign-out, and `GET /api/v1/mobile/session` for session verification.
- Supabase access and refresh tokens are encrypted with AES-GCM using a non-exportable Android Keystore key.
- Access tokens are sent only as HTTPS bearer credentials. Refresh tokens are sent to the backend over HTTPS and rotated on refresh.
- The existing web `GET /api/v1/session` route is not used by Android.
- Local learning data remains local. This implementation does not activate cloud sync, remote-principal persistence, or production deployment.
- The API origin must resolve to a reachable deployment with the required Supabase Auth environment configuration before login can be live.
