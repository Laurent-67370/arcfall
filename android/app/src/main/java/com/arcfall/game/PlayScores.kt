package com.arcfall.game

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Context
import android.util.Log
import android.widget.Toast
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import java.time.LocalDate

/**
 * Classements mondiaux et succès, confiés à Google Play Jeux comme dans Prism Smash.
 *
 * Les identifiants viennent de res/values/play_games.xml ; tant que celui du projet est vide, rien
 * n'est activé et le jeu reste entièrement hors ligne. Le joueur n'est jamais dérangé au lancement :
 * la connexion n'est proposée que s'il ouvre les classements. En attendant, ses meilleurs scores et
 * ses succès sont gardés sur le téléphone, puis envoyés dès qu'il est connecté.
 */
internal class PlayScores(private val activity: Activity) {
    private val prefs = activity.getSharedPreferences("play_scores", Context.MODE_PRIVATE)

    val available: Boolean = start()

    private fun start(): Boolean {
        if (activity.getString(R.string.game_services_project_id).isBlank()) return false
        return try {
            PlayGamesSdk.initialize(activity.applicationContext)
            flush()
            true
        } catch (error: RuntimeException) {
            Log.w(TAG, "Google Play Jeux indisponible", error) // services Google absents
            false
        }
    }

    /** Garde le meilleur résultat de chaque classement (le plus petit pour un temps), puis l'envoie. */
    fun submit(board: String, value: Long) {
        if (value <= 0 || board !in BOARDS) return
        val key = "score_$board"
        // Le défi change chaque jour : un temps de la veille ne compte plus.
        val fresh = board == DAILY && prefs.getString(DAILY_DATE, null) != today()
        val old = if (fresh || !prefs.contains(key)) null else prefs.getLong(key, 0)
        val best = when {
            old == null -> value
            board in TIMES -> minOf(old, value)
            else -> maxOf(old, value)
        }
        val edit = prefs.edit().putLong(key, best)
        if (board == DAILY) edit.putString(DAILY_DATE, today())
        edit.apply()
        flush()
    }

    /** Un ou plusieurs succès, séparés par des virgules. En renvoyer un déjà obtenu est sans effet. */
    fun unlock(achievements: String) {
        prefs.edit().putStringSet(WAITING, waiting() + achievements.split(',')).apply()
        flush()
    }

    /** Ouvre les classements, en proposant la connexion si besoin. */
    fun showAll() {
        if (!available) return
        val signIn = PlayGames.getGamesSignInClient(activity)
        signIn.isAuthenticated.addOnCompleteListener { task ->
            if (task.isSuccessful && task.result.isAuthenticated) {
                open()
            } else {
                signIn.signIn().addOnCompleteListener { result ->
                    if (result.isSuccessful && result.result.isAuthenticated) open() else unavailable()
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun open() {
        send()
        PlayGames.getLeaderboardsClient(activity).allLeaderboardsIntent
            .addOnSuccessListener { activity.startActivityForResult(it, REQUEST) }
            .addOnFailureListener { unavailable() }
    }

    /** Envoie ce qui attend, seulement si le joueur est déjà connecté : aucune fenêtre ne s'ouvre. */
    private fun flush() {
        if (activity.getString(R.string.game_services_project_id).isBlank()) return
        PlayGames.getGamesSignInClient(activity).isAuthenticated.addOnCompleteListener { task ->
            if (task.isSuccessful && task.result.isAuthenticated) send()
        }
    }

    private fun send() {
        val edit = prefs.edit()
        for (board in BOARDS) {
            val key = "score_$board"
            if (!prefs.contains(key)) continue
            val stale = board == DAILY && prefs.getString(DAILY_DATE, null) != today()
            val id = id("leaderboard_$board")
            if (!stale && id == null) continue // classement pas encore créé : le score attend
            if (!stale) PlayGames.getLeaderboardsClient(activity).submitScore(id!!, prefs.getLong(key, 0))
            edit.remove(key)
        }
        val left = waiting().filterTo(mutableSetOf()) { name ->
            val id = id("achievement_$name")
            if (id != null) PlayGames.getAchievementsClient(activity).unlock(id)
            id == null
        }
        edit.putStringSet(WAITING, left).apply()
    }

    private fun waiting(): Set<String> = prefs.getStringSet(WAITING, null)?.toSet() ?: emptySet()

    @SuppressLint("DiscouragedApi")
    private fun id(name: String): String? {
        val res = activity.resources.getIdentifier(name, "string", activity.packageName)
        return if (res == 0) null else activity.getString(res).takeIf { it.isNotBlank() }
    }

    private fun unavailable() {
        Toast.makeText(activity, R.string.scores_unavailable, Toast.LENGTH_LONG).show()
    }

    private fun today() = LocalDate.now().toString()

    private companion object {
        const val TAG = "Arcfall"
        const val REQUEST = 4110
        const val WAITING = "achievements"
        const val DAILY = "daily"
        const val DAILY_DATE = "daily_date"
        val BOARDS = listOf("adv0", "adv1", "adv2", "surv", "rush", "speed", DAILY)
        val TIMES = setOf("rush", "speed", DAILY) // en millisecondes : le plus petit gagne
    }
}
