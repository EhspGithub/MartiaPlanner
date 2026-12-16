import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.martia.install"
    compileSdk = 36
    defaultConfig {
        minSdk = 24
        // Public Android Firebase configuration, never a server credential.
        val appId = providers.environmentVariable("MARTIA_FIREBASE_ANDROID_APP_ID").orNull
        if (!appId.isNullOrBlank()) {
            val config = groovy.json.JsonSlurper().parse(file("../../../firebase-applet-config.json")) as Map<*, *>
            require(appId.startsWith("1:" + config["messagingSenderId"] + ":android:"))
            resValue("string", "google_app_id", appId)
            resValue("string", "google_api_key", config["apiKey"].toString())
            resValue("string", "gcm_defaultSenderId", config["messagingSenderId"].toString())
            resValue("string", "project_id", config["projectId"].toString())
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
}
kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_1_8 } }
dependencies {
    implementation(project(":tauri-android"))
    implementation("com.google.firebase:firebase-messaging:24.1.2")
    implementation("androidx.core:core-ktx:1.9.0")
}
