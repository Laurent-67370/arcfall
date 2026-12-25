# Arcfall sur le Play Store et classements mondiaux

Le jeu envoie ses scores à **Google Play Jeux**. L'ID du projet, les six classements et les 24 succès sont renseignés dans
`android/app/src/store/res/values/play_games.xml`. Si l'ID du projet est
vide, la ligne « Classements mondiaux » est masquée et le jeu ne contacte pas Play Jeux.

Les libellés de la Play Console changent parfois : cherchez le plus proche.

## 1. Créer l'application

1. Play Console → **Créer une application** : nom du package `io.github.laurent67370.arcfall` (**définitif** ;
   `com.arcfall.game`, celui de l'APK GitHub, est déjà pris sur le Play Store), français, **Jeu**, gratuit.
2. Importez `arcfall-play-store.aab` (release [arcfall-apk](https://github.com/Laurent-67370/arcfall/releases/tag/arcfall-apk))
   dans **Tests → Test interne**, avec la clé de signature proposée par Google.
3. Pour Android, c'est une autre application que l'APK GitHub : les deux peuvent être installées ensemble. Pour y
   reprendre sa partie : *Options → Transférer ma partie → Copier* dans l'ancienne, puis *Coller* dans la nouvelle.
4. Politique de confidentialité : `https://laurent-67370.github.io/arcfall/confidentialite.html`

## 2. Créer le projet Play Jeux

1. **Play Jeux → Configuration et gestion → Configuration** : « utilise déjà des API Google ? » → **Non** → **Créer**.
2. Notez l'**ID du projet** (un nombre) : c'est `game_services_project_id`.
3. Configurez l'**écran de consentement OAuth** (type externe), puis passez-le **en production**.
4. **Identifiants → Ajouter → Android**, paquet `io.github.laurent67370.arcfall`, avec l'empreinte SHA-1 de la **clé de
   signature de l'application** affichée par la Play Console.

Les classements n'existent que dans l'édition du Play Store.

## 3. Créer les sept classements

| Classement | Format | Ordre | Limites | Identifiant à remplir |
|---|---|---|---|---|
| Aventure · Facile | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv0` |
| Aventure · Normal | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv1` |
| Aventure · Difficile | numérique, sans décimale | plus élevé = meilleur | 1 à 9 999 999 | `leaderboard_adv2` |
| Survie (vagues) | numérique, sans décimale | plus élevé = meilleur | 1 à 999 | `leaderboard_surv` |
| Enchaînement des boss | **temps** | **moins élevé = meilleur** | minimum `60000` (1 minute, en millisecondes) | `leaderboard_rush` |
| Défi du jour | **temps** | **moins élevé = meilleur** | minimum `20000` (20 secondes, en millisecondes) | `leaderboard_daily` |
| Speedrun | **temps** | **moins élevé = meilleur** | minimum `180000` (3 minutes, en millisecondes) | `leaderboard_speed` |

Le défi change chaque jour : son classement se lit dans l'onglet **« Aujourd'hui »** de Google. La survie,
l'enchaînement des boss et le speedrun ne comptent pas en Facile. Les scores viennent du téléphone et ne sont pas vérifiés
par un serveur : les limites n'écartent que les valeurs aberrantes.

## 4. Remplir, tester, publier

1. Inscrivez l'ID du projet et les sept identifiants (`CgkI…`) dans `play_games.xml`.
2. **Play Jeux → Testeurs** : ajoutez votre compte Google. Avant publication, seuls les testeurs peuvent se connecter.
3. Installez la nouvelle version, puis *Collection → Classements mondiaux*.
4. **Play Jeux → Publication** : publiez la configuration. Les classements sont alors ouverts à tous.

La fiche du Play Store (textes, captures, icône 512 × 512, bannière 1024 × 500), la classification du contenu et
le questionnaire « Sécurité des données » restent à remplir pour une sortie publique.

## 5. Succès (facultatif)

Les 24 succès s'importent d'un coup, avec leurs icônes et leur traduction française. Les fichiers sont dans
`store/succes/` ; `node store/succes/generer.cjs` (Playwright) les reconstruit.

1. Faites un `.zip` **sans sous-dossier** avec les trois `.csv` et les images de `icones/` :
   `cd store/succes && zip -j succes.zip *.csv icones/*.png`
2. La langue par défaut du projet Play Jeux est l'anglais (`en-US`). Le français (`fr-FR`) doit déjà y être ajouté
   (Modifier les propriétés → Gérer les traductions) ; sinon, retirez `AchievementsLocalizations.csv`.
   L'import n'ajoute pas de traduction à un succès qui existe déjà.
3. **Play Jeux → Configuration et gestion → Succès → Importer des succès**, puis enregistrez en brouillon.
4. Inscrivez les identifiants dans `play_games.xml`, publiez la configuration, puis la nouvelle version du jeu.

Une fois publié, un succès ne peut plus être supprimé. Un succès sans identifiant attend sur le téléphone et part
dès que l'identifiant est renseigné.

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
