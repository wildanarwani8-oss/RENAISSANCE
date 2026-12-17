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

Version 0.1.0 is the native application shell: a dark, mobile-first Renaissance home screen with entry points for Wisdom Library, AINUN Core, and Learning Studio.

The screen is currently a UI foundation. Persistence, offline content, assistant orchestration, authentication, and sync will be added behind explicit module boundaries in subsequent work. No existing web app, Supabase schema, or production configuration is changed.
