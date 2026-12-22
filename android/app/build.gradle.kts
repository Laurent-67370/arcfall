plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.arcfall.game"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.arcfall.game"
        minSdk = 26
        targetSdk = 35
        // ARCFALL_BUILD = nombre de commits, fourni par le workflow. Le décalage garde le code
        // au-dessus de ceux déjà publiés (Android refuse d'installer un code plus petit).
        val build = System.getenv("ARCFALL_BUILD")?.toIntOrNull()
        versionCode = if (build != null) build + 100 else 1
        versionName = if (build != null) "1.$build" else "dev"
    }

    // Clé fixe fournie par le secret GitHub ARCFALL_KEYSTORE (voir README) : c'est elle qui
    // permet d'installer une mise à jour sans perdre la progression.
    val fixedKey = System.getenv("ARCFALL_KEYSTORE_FILE")?.takeIf { it.isNotEmpty() }
    signingConfigs {
        if (fixedKey != null) create("fixed") {
            storeFile = file(fixedKey)
            storePassword = "arcfall"
            keyAlias = "arcfall"
            keyPassword = "arcfall"
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            // Sans la clé fixe (poste local, fork), on se rabat sur la clé de debug.
            signingConfig = signingConfigs.getByName(if (fixedKey != null) "fixed" else "debug")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    sourceSets["main"].assets.srcDirs(layout.buildDirectory.dir("generated/gameAssets"))
}

// The game itself lives one folder up (arcfall/index.html + game.js). It is
// copied into the APK's assets at build time so there is a single source.
val copyGame by tasks.registering(Copy::class) {
    from(rootProject.projectDir.parentFile) {
        include("index.html", "game.js")
    }
    into(layout.buildDirectory.dir("generated/gameAssets/game"))
}
tasks.named("preBuild") { dependsOn(copyGame) }

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
