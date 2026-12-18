# Renaissance Android

Native Android workspace for Renaissance. This app is additive to the existing web application and lives in the same repository.

## Stack

- Kotlin
- Jetpack Compose + Material 3
- Android Gradle Plugin 8.13.2
- Kotlin 2.2.21
- Java 17
- Minimum Android API 26
- Compile/target SDK 36

## Build

Requires JDK 17, Android SDK 36, and Gradle 8.13.

From this directory:

```bash
gradle :app:assembleDebug
```

The debug APK is generated at:

```
app/build/outputs/apk/debug/app-debug.apk
```

## Current scope

Version 0.1.0 is the native application foundation: a mobile-first Renaissance shell with five primary destinations, including the Cordova knowledge-and-learning space, supporting-route navigation, three selectable themes, and Indonesian/English interface resources. Cordova is a product destination name inspired by the historic scholarly center of Córdoba, Andalusia; the internal route remains `academy`.

Stage 2 adds functional first-release screens for the Cordova learning space, Faber Ludens Studio, and the local user profile. The dashboard links directly to AINUN and the primary spaces. The profile display name is stored locally on the device. These screens establish navigation and interaction foundations; they do not claim that course delivery, virtual-world content, remote identity, or provider-backed AI execution is complete.

### Local persistence available now

The app currently stores these preferences and working notes locally on the device:

- Selected theme preference.
- Interface language preference (Indonesian or English).
- AINUN composer text while preparing a task.
- AINUN drafts explicitly saved by the user.

These are local device capabilities. They do not imply cloud backup or cross-device synchronization.

### Still planned

The following capabilities are not yet delivered by this foundation and remain subject to their own implementation and acceptance gates:

- Downloadable/offline learning content and media.
- Full AINUN orchestration and external AI/provider execution.
- Authentication and account/session lifecycle.
- Cloud synchronization and remote backup.
- Production service provisioning and deployment.

No existing web app, Supabase schema, or production configuration is changed by this Android foundation.
