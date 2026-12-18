# Renaissance Android Foundation

## Decision

Add a native Android application under `apps/android` in the existing Renaissance repository. Keep the current Next.js application intact. The Android workspace is independently buildable and does not replace the web deployment.

## Initial implementation

- Kotlin and Jetpack Compose with Material 3.
- Single-activity application shell.
- Minimum API 26; compile/target SDK 36.
- Java 17 toolchain.
- Package/application ID: `id.renaissance.app`.
- First screen: Indonesian-first, dark editorial visual language, responsive vertical layout.
- Initial destinations: Wisdom Library, AINUN Core, Learning Studio.

## Planned module boundaries

1. `core/designsystem`: theme, typography, reusable components.
2. `core/storage`: Room database and DataStore preferences.
3. `core/security`: Android Keystore and permission boundaries.
4. `core/network`: optional online transport and sync primitives.
5. `feature/home`: dashboard and navigation.
6. `feature/wisdom`: curated offline wisdom catalogue and search.
7. `feature/ainun`: assistant interface and orchestration contracts.
8. `feature/learning`: learning plans, notes, and progress.

These are target boundaries, not all implemented modules. Keep the first deliverable small and buildable before expanding.

## Offline-first rules

- Reading saved content and user notes must work without a network connection.
- Network services are optional adapters, never required to open the app.
- Local data ownership and export paths must be designed before adding account sync.
- Never place service-role credentials or private API keys in the Android client.

## Security and data

- Use Android Keystore for local encryption keys when encrypted storage is introduced.
- Request permissions only when a feature needs them.
- Keep identity-provider issuer configuration out of hard-coded application logic.
- Authentication and cloud sync remain separate from the initial UI shell.

## Delivery

Build debug APK with JDK 17, Android SDK 36, and Gradle 8.13. Validate install/launch on a physical Android device before release signing. Production signing keys must never be committed.
