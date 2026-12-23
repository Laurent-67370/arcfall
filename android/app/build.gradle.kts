plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.arcfall.game"
    compileSdk = 36
    buildToolsVersion = "35.0.0"

    defaultConfig {
        applicationId = "com.arcfall.game"
        minSdk = 26
        targetSdk = 36 // exigé par Google Play pour une nouvelle application
        // ARCFALL_BUILD = nombre de commits, fourni par le workflow. Le décalage garde le code
        // au-dessus de ceux déjà publiés (Android refuse d'installer un code plus petit).
        val build = System.getenv("ARCFALL_BUILD")?.toIntOrNull()
        versionCode = if (build != null) build + 100 else 1
        versionName = if (build != null) "1.$build" else "dev"
    }

    // Deux éditions du même jeu : « direct » est l'APK des releases GitHub, qui signale ses mises à
    // jour ; « store » est destinée à Google Play, qui s'en charge et interdit de le faire autrement.
    buildFeatures { buildConfig = true }
    flavorDimensions += "edition"
    productFlavors {
        create("direct") { dimension = "edition"; buildConfigField("boolean", "STORE", "false") }
        create("store") {
            // com.arcfall.game est déjà pris sur le Play Store : cette édition est une application à part.
            applicationId = "io.github.laurent67370.arcfall"
            dimension = "edition"; buildConfigField("boolean", "STORE", "true") }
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
    // Classements et succès Google Play Jeux (inactifs tant que play_games.xml est vide).
    implementation("com.google.android.gms:play-services-games-v2:20.1.2")
    // Play Jeux tire des versions obsolètes de ces deux bibliothèques.
    implementation("androidx.fragment:fragment:1.8.5")
    implementation("androidx.activity:activity:1.9.3")
}
