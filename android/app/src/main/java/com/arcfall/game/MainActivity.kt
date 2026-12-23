package com.arcfall.game

import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.InputDevice
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.webkit.WebViewAssetLoader
import kotlin.math.abs
import org.json.JSONObject

/**
 * Arcfall pour Android.
 *
 * Le jeu (arcfall/index.html + game.js) est embarqué dans l'APK et servi en
 * local : il tourne hors ligne (Internet ne sert qu'aux mises à jour et aux classements). Cette activité fournit la couche
 * native : plein écran immersif en paysage, manettes physiques (y compris la
 * visée 360° au stick droit), vibrations, pause avec Retour et quand on quitte
 * l'application, écran maintenu allumé.
 */
class MainActivity : Activity() {

    private lateinit var web: WebView
    private lateinit var scores: PlayScores
    private val pad = mutableMapOf<String, Boolean>()
    private val padDown = HashMap<Int, Boolean>()
    private val axisDown = HashMap<Int, Boolean>()
    private var aimX = 0f
    private var aimY = 0f

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        WindowCompat.setDecorFitsSystemWindows(window, false)

        // https://appassets.androidplatform.net/assets/... -> assets de l'APK.
        // Une vraie origine https est nécessaire pour localStorage (record).
        val loader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        scores = PlayScores(this)
        web = WebView(this).apply {
            setBackgroundColor(0xFF05030C.toInt())
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            isFocusable = true
            isFocusableInTouchMode = true
            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? =
                    loader.shouldInterceptRequest(request.url)

                // Ne jamais quitter le jeu.
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean =
                    request.url.host != "appassets.androidplatform.net"
            }
            addJavascriptInterface(Bridge(), "ArcfallNative")
        }
        setContentView(web)
        if (savedInstanceState != null) web.restoreState(savedInstanceState)
        else web.loadUrl("https://appassets.androidplatform.net/assets/game/index.html")
        hideSystemBars()
    }

    private fun hideSystemBars() {
        val c = WindowInsetsControllerCompat(window, window.decorView)
        c.hide(WindowInsetsCompat.Type.systemBars())
        c.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideSystemBars()
    }

    override fun onPause() {
        js("window.__nativePause && window.__nativePause()")
        web.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        web.onResume()
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        web.saveState(outState)
    }

    override fun onDestroy() {
        web.destroy()
        super.onDestroy()
    }

    // ---------------------------------------------------------------- manette
    private fun buttonFor(keyCode: Int): String? = when (keyCode) {
        KeyEvent.KEYCODE_DPAD_UP -> "up"
        KeyEvent.KEYCODE_DPAD_DOWN -> "down"
        KeyEvent.KEYCODE_DPAD_LEFT -> "left"
        KeyEvent.KEYCODE_DPAD_RIGHT -> "right"
        else -> null
    }

    /** Numéro du bouton, comme dans l'API Gamepad du navigateur : le jeu décide de l'action, que le joueur peut changer. */
    private fun padIndex(keyCode: Int): Int? = when (keyCode) {
        KeyEvent.KEYCODE_BUTTON_A -> 0
        KeyEvent.KEYCODE_BUTTON_B -> 1
        KeyEvent.KEYCODE_BUTTON_X -> 2
        KeyEvent.KEYCODE_BUTTON_Y -> 3
        KeyEvent.KEYCODE_BUTTON_L1 -> 4
        KeyEvent.KEYCODE_BUTTON_R1 -> 5
        KeyEvent.KEYCODE_BUTTON_L2 -> 6
        KeyEvent.KEYCODE_BUTTON_R2 -> 7
        KeyEvent.KEYCODE_BUTTON_SELECT -> 8
        KeyEvent.KEYCODE_BUTTON_START, KeyEvent.KEYCODE_MENU -> 9
        KeyEvent.KEYCODE_BUTTON_THUMBL -> 10
        KeyEvent.KEYCODE_BUTTON_THUMBR -> 11
        else -> null
    }

    private fun isGamepad(e: KeyEvent): Boolean {
        val s = e.source
        return (s and InputDevice.SOURCE_GAMEPAD) == InputDevice.SOURCE_GAMEPAD ||
            (s and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK ||
            (s and InputDevice.SOURCE_DPAD) == InputDevice.SOURCE_DPAD
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.keyCode == KeyEvent.KEYCODE_BACK) {
            // Retour : pause en jeu, reprise depuis la pause, retour au menu, et quitte depuis l'écran titre
            if (event.action == KeyEvent.ACTION_UP) js("window.__nativeBack ? window.__nativeBack() : (window.__nativePause && window.__nativePause())")
            return true
        }
        if (isGamepad(event)) {
            val down = event.action == KeyEvent.ACTION_DOWN
            val b = buttonFor(event.keyCode)
            val i = padIndex(event.keyCode)
            if (b != null || i != null) {
                if (event.repeatCount == 0) { if (b != null) send(b, down) else if (i != null) sendPad(i, down) }
                return true
            }
        }
        return super.dispatchKeyEvent(event) // les claviers passent par la WebView
    }

    override fun dispatchGenericMotionEvent(event: MotionEvent): Boolean {
        val joy = (event.source and InputDevice.SOURCE_JOYSTICK) == InputDevice.SOURCE_JOYSTICK
        if (joy && event.action == MotionEvent.ACTION_MOVE) {
            val x = event.getAxisValue(MotionEvent.AXIS_X) + event.getAxisValue(MotionEvent.AXIS_HAT_X)
            val y = event.getAxisValue(MotionEvent.AXIS_Y) + event.getAxisValue(MotionEvent.AXIS_HAT_Y)
            send("left", x < -0.4f); send("right", x > 0.4f)
            send("up", y < -0.5f); send("down", y > 0.5f)
            sendTrigger(7, event.getAxisValue(MotionEvent.AXIS_RTRIGGER) > 0.5f || event.getAxisValue(MotionEvent.AXIS_GAS) > 0.5f)
            sendTrigger(6, event.getAxisValue(MotionEvent.AXIS_LTRIGGER) > 0.5f || event.getAxisValue(MotionEvent.AXIS_BRAKE) > 0.5f)
            // stick droit : visée libre à 360°
            val rx = event.getAxisValue(MotionEvent.AXIS_Z)
            val ry = event.getAxisValue(MotionEvent.AXIS_RZ)
            if (abs(rx - aimX) > 0.05f || abs(ry - aimY) > 0.05f) {
                aimX = rx; aimY = ry
                js("window.__nativeAim && window.__nativeAim($rx, $ry)")
            }
            return true
        }
        return super.dispatchGenericMotionEvent(event)
    }

    private fun send(button: String, down: Boolean) {
        if (pad[button] == down) return
        pad[button] = down
        js("window.__nativeKey && window.__nativeKey('$button', $down)")
    }

    private fun sendPad(index: Int, down: Boolean) {
        if (padDown[index] == down) return
        padDown[index] = down
        js("window.__nativePad && window.__nativePad($index, $down)")
    }

    /** Gâchette analogique : ne parle que lorsqu'elle change, pour ne pas relâcher le même bouton tenu comme une touche. */
    private fun sendTrigger(index: Int, down: Boolean) {
        if ((axisDown[index] ?: false) == down) return
        axisDown[index] = down
        sendPad(index, down)
    }

    private fun js(code: String) {
        if (::web.isInitialized) web.evaluateJavascript(code, null)
    }

    // ---------------------------------------------------------------- pont JS
    inner class Bridge {
        @JavascriptInterface
        fun vibrate(ms: Int) {
            val v: Vibrator? = if (Build.VERSION.SDK_INT >= 31) {
                (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            }
            if (v?.hasVibrator() == true) {
                v.vibrate(VibrationEffect.createOneShot(ms.coerceIn(1, 1000).toLong(), VibrationEffect.DEFAULT_AMPLITUDE))
            }
        }

        @JavascriptInterface
        fun platform(): String = "android"

        @JavascriptInterface
        fun quit() {
            runOnUiThread { finishAndRemoveTask() }
        }

        /** Vrai pour l'édition Google Play : le jeu ne signale pas lui-même les mises à jour. */
        @JavascriptInterface
        fun store(): Boolean = BuildConfig.STORE

        /** Vrai si les classements mondiaux sont configurés : le jeu affiche alors leur menu. */
        @JavascriptInterface
        fun online(): Boolean = scores.available

        @JavascriptInterface
        fun submitScore(board: String, value: Double) {
            runOnUiThread { scores.submit(board, value.toLong()) }
        }

        @JavascriptInterface
        fun unlock(achievement: String) {
            runOnUiThread { scores.unlock(achievement) }
        }

        @JavascriptInterface
        fun showScores() {
            runOnUiThread { scores.showAll() }
        }

        /** Copie le code de la partie, pour la transférer vers une autre édition du jeu. */
        @JavascriptInterface
        fun copy(text: String) {
            runOnUiThread { clipboard().setPrimaryClip(ClipData.newPlainText("Arcfall", text)) }
        }

        /** Rend au jeu le texte copié, seulement quand le joueur choisit « Coller une partie ». */
        @JavascriptInterface
        fun paste() {
            runOnUiThread {
                val text = clipboard().primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(this@MainActivity)
                web.evaluateJavascript("window.__pasteSave(${JSONObject.quote(text?.toString().orEmpty())})", null)
            }
        }

        private fun clipboard() = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager

        /** Ouvre le menu de partage d'Android avec le résultat d'un défi. */
        @JavascriptInterface
        fun share(text: String) {
            val send = Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text)
            runOnUiThread { startActivity(Intent.createChooser(send, null)) }
        }

        /** Ouvre le téléchargement du dernier APK dans le navigateur (adresse fixe). */
        @JavascriptInterface
        fun update() {
            if (BuildConfig.STORE) return
            runOnUiThread {
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(APK_URL)))
                } catch (e: ActivityNotFoundException) {
                    // aucun navigateur installé
                }
            }
        }
    }

    private companion object {
        const val APK_URL = "https://github.com/Laurent-67370/arcfall/releases/download/arcfall-apk/arcfall.apk"
    }
}
