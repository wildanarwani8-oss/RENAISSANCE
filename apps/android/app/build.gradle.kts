plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val renaissanceApiBaseUrl = providers.gradleProperty("renaissanceApiBaseUrl").orElse("").get()
require(renaissanceApiBaseUrl.isBlank() || renaissanceApiBaseUrl.startsWith("https://")) {
    "renaissanceApiBaseUrl must be blank (local Guest mode) or an HTTPS URL."
}
val escapedApiBaseUrl = renaissanceApiBaseUrl.replace("\\", "\\\\").replace("\"", "\\\"")

android {
    namespace = "id.renaissance.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "id.renaissance.app"
        minSdk = 26
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
        buildConfigField("String", "RENAISSANCE_API_BASE_URL", "\"${escapedApiBaseUrl}\"")
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.12.00")
    implementation(composeBom)
    androidTestImplementation(composeBom)

    implementation("androidx.activity:activity-compose:1.12.1")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")
    implementation("androidx.datastore:datastore-preferences:1.1.7")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.10.2")

    testImplementation("junit:junit:4.13.2")

    debugImplementation("androidx.compose.ui:ui-tooling")
}
