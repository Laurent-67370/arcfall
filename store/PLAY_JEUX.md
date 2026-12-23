# Arcfall sur le Play Store et classements mondiaux

Le jeu sait déjà envoyer ses scores et ses succès à **Google Play Jeux**. Il manque les identifiants, que
seule la Play Console peut créer. Tant que `android/app/src/main/res/values/play_games.xml` est vide, la ligne
« Classements mondiaux » reste masquée et le jeu ne contacte pas Play Jeux.

Les libellés de la Play Console changent parfois : cherchez le plus proche.

## 1. Créer l'application

1. Play Console → **Créer une application** : nom `Arcfall`, français, **Jeu**, gratuit.
2. Importez `arcfall-play-store.aab` (release [arcfall-apk](https://github.com/Laurent-67370/arcfall/releases/tag/arcfall-apk))
   dans **Tests → Test interne**. Le nom du paquet, `com.arcfall.game`, est **définitif** dès cet envoi.
3. **Choisissez la clé de signature avant de valider ce premier envoi** (« Signature d'application ») :

| Choix | Conséquence |
|---|---|
| **Votre clé actuelle** (fichier `cle-arcfall.txt`, option « utiliser une clé existante », à transmettre avec l'outil PEPK de Google) | Le jeu du Play Store s'installe par-dessus l'APK GitHub, la progression est conservée. |
| **Clé créée par Google** (proposée par défaut) | Rien à faire, mais il faudra désinstaller l'APK GitHub, donc perdre sa progression, pour passer à la version du Play Store. |

4. Politique de confidentialité : `https://laurent-67370.github.io/arcfall/confidentialite.html`

## 2. Créer le projet Play Jeux

1. **Play Jeux → Configuration et gestion → Configuration** : « utilise déjà des API Google ? » → **Non** → **Créer**.
2. Notez l'**ID du projet** (un nombre) : c'est `game_services_project_id`.
3. Configurez l'**écran de consentement OAuth** (type externe), puis passez-le **en production**.
4. **Identifiants → Ajouter → Android**, paquet `com.arcfall.game`, avec l'empreinte SHA-1 de la **clé de
   signature de l'application** affichée par la Play Console.
5. Si Google a créé sa propre clé, ajoutez un **second** identifiant pour l'APK GitHub, avec l'empreinte de la clé actuelle :
   `EF:FF:B2:43:8C:84:35:1B:E4:4B:CE:32:4E:11:9B:1D:1E:F7:D0:97`

## 3. Créer les six classements

| Classement | Format | Ordre | Limites | Identifiant à remplir |
|---|---|---|---|---|
| Aventure · Facile | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv0` |
| Aventure · Normal | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv1` |
| Aventure · Difficile | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv2` |
| Survie (vagues) | numérique, sans décimale | plus élevé = meilleur | 1 à 999 | `leaderboard_surv` |
| Enchaînement des boss | **temps** | **moins élevé = meilleur** | minimum 1 minute | `leaderboard_rush` |
| Défi du jour | **temps** | **moins élevé = meilleur** | minimum 20 secondes | `leaderboard_daily` |

Le défi change chaque jour : son classement se lit dans l'onglet **« Aujourd'hui »** de Google. La survie et
l'enchaînement des boss ne comptent pas en Facile. Les scores viennent du téléphone et ne sont pas vérifiés
par un serveur : les limites n'écartent que les valeurs aberrantes.

## 4. Remplir, tester, publier

1. Inscrivez l'ID du projet et les six identifiants (`CgkI…`) dans `play_games.xml`.
2. **Play Jeux → Testeurs** : ajoutez votre compte Google. Avant publication, seuls les testeurs peuvent se connecter.
3. Installez la nouvelle version, puis *Collection → Classements mondiaux*.
4. **Play Jeux → Publication** : publiez la configuration. Les classements sont alors ouverts à tous.

La fiche du Play Store (textes, captures, icône 512 × 512, bannière 1024 × 500), la classification du contenu et
le questionnaire « Sécurité des données » restent à remplir pour une sortie publique.

## 5. Succès (facultatif)

Google demande une icône par succès : on peut les ajouter plus tard. Un succès sans identifiant attend sur le
téléphone et part dès que l'identifiant est renseigné.

| Succès | Condition | Identifiant à remplir |
|---|---|---|
| Premier gardien | Libérer le secteur 1 | `achievement_s1` |
| Cœur brisé | Libérer la Citadelle du Nexus | `achievement_s4` |
| Arcfall libéré | Terminer l'aventure | `achievement_end` |
| Sang-froid | Libérer un secteur en Difficile | `achievement_hard` |
| Increvable | Libérer un secteur sans mourir | `achievement_alive` |
| Éclair | Gagner une médaille Temps | `achievement_fast` |
| Glaneur | Gagner une médaille Éclats | `achievement_shards` |
| Médaillé | Réunir 12 médailles | `achievement_med12` |
| Collectionneur | Réunir les 24 médailles | `achievement_med24` |
| Première page | Trouver une archive | `achievement_arch1` |
| Toute la vérité | Trouver les 24 archives | `achievement_arch24` |
| Encore ! | Terminer la partie +1 | `achievement_ng1` |
| Légende | Terminer la partie +5 | `achievement_ng5` |
| Rempart | Survie : repousser 10 vagues | `achievement_surv10` |
| Forteresse | Survie : repousser 20 vagues | `achievement_surv20` |
| Six d'un coup | Enchaîner les six boss | `achievement_rush` |
| Au quotidien | Réussir un défi du jour | `achievement_day1` |
| Habitué | Réussir 7 défis du jour | `achievement_day7` |
| Armurerie | Acheter tout l'atelier | `achievement_shop` |
| Arsenal | Avoir les 4 armes au niveau 3 | `achievement_arms` |
| Exterminateur | Détruire 1 000 ennemis | `achievement_kills` |
| Grand nettoyage | 5 ennemis avec une seule nova | `achievement_nova` |
| Danseur | Mini-boss vaincu sans être touché | `achievement_mini0` |
| Intouchable | Boss vaincu sans être touché | `achievement_boss0` |
