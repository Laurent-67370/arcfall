# Arcfall

Un run-and-gun d'exploration original, dans l'esprit des grands jeux d'action Amiga du début des
années 90 (grands niveaux ouverts à fouiller, tir dans toutes les directions, arc électrique,
mode boule, smart bomb), avec un confort de jeu actuel.

Tout est généré par le code : aucun fichier image ni son dans le jeu (`web/` ne contient que l'icône de l'écran d'accueil). Le jeu tient dans `index.html` et
`game.js`, sans dépendance ni étape de compilation.

> **In English:** Arcfall is an original run-and-gun with twelve levels across six sectors, giant bosses, secrets, daily challenges and a
> speedrun mode. [Play it in your browser](https://laurent-67370.github.io/arcfall/): the game is in English
> when your device is (or set it in *Options → Langue / Language*). An
> [iOS test build](https://github.com/Laurent-67370/arcfall-ios) is available for LiveContainer, SideStore and AltStore.

**Jouer tout de suite**

- dans le navigateur : <https://laurent-67370.github.io/arcfall/> ;
- en français ou en anglais (selon la langue de l'appareil, réglable dans *Options → Langue / Language*) ;
- sur Android, en version autonome : [télécharger arcfall.apk](https://github.com/Laurent-67370/arcfall/releases/download/arcfall-apk/arcfall.apk),
  le jeu complet, sans les classements mondiaux ni les succès Google (voir [Android](#android) pour l'installation) ;
- sur iPhone et iPad, sans rien installer : la version navigateur, dans Safari, appareil à l'horizontale. Sur iPhone, Safari ne permet pas le
  plein écran : *Partager → Sur l'écran d'accueil* crée une icône qui ouvre le jeu sans les barres de Safari ;
- sur iPhone et iPad, en application : [version de test](https://github.com/Laurent-67370/arcfall-ios/releases), pour les
  habitués de LiveContainer, SideStore ou AltStore (voir [iPhone et iPad](#iphone-et-ipad)) ;
- sur le Google Play Store, avec les classements et les succès : en test fermé, [ouvert aux volontaires](#devenir-testeur-android).

### Devenir testeur Android

Arcfall cherche des testeurs : Google en demande au moins 12, inscrits pendant 14 jours, avant la sortie publique. C'est gratuit, sans
publicité, et quelques parties suffisent. Avec le **même compte Google** que celui du Play Store de votre appareil :

1. rejoignez le [groupe des testeurs](https://groups.google.com/g/prism-smash-testeurs) (il sert aussi au jeu Prism Smash) ;
2. ouvrez la [page du test](https://play.google.com/apps/testing/io.github.laurent67370.arcfall) et acceptez de devenir testeur ;
3. installez le jeu avec le lien Google Play affiché sur la page, et restez inscrit au moins 14 jours.

L'APK autonome ne compte pas pour ce test. Les remarques sont les bienvenues dans les
[issues](https://github.com/Laurent-67370/arcfall/issues) : passage trop dur, bug, ralentissement, avec le modèle de l'appareil.

> **Android testers wanted:** join the [testers group](https://groups.google.com/g/prism-smash-testeurs) with your Play Store Google
> account, then [opt in to the test](https://play.google.com/apps/testing/io.github.laurent67370.arcfall), install the game and stay
> opted in for at least 14 days. Thank you!

![Écran titre, les six secteurs (Terres de Braise, Cavernes de Givre, Forge Abyssale, Citadelle du Nexus, Cité engloutie, Orbite brisée) et le Léviathan](docs/apercu.jpg)

## Nouveautés récentes

- **secteurs 3 et 4 débloqués** (1.111) : le jeu pouvait se figer à leur entrée sur certains téléphones ;
- **voies hautes** (1.107) : quatorze routes suspendues au-dessus des secteurs 1 à 5 et de leurs seconds niveaux ; avec les galeries, jusqu'à
  trois chemins à la fois ;
- **un second niveau en vaisseau** (1.107) : le 6-2, ses voies à choisir et son gardien ;
- **image plein cadre** (1.101) : le décor remplit tout l'écran, de l'iPad aux téléphones les plus allongés ;
- **un second niveau par secteur** (1.99) : cinq nouveaux niveaux, de 1-2 à 5-2, avec leur ambiance et leur gardien ;
- **application iPhone et iPad** (en test depuis la 1.95, à jour en 1.101) : le jeu complet, hors ligne, en plein écran et en paysage ;
- **classement mondial du Speedrun** (1.95), dans l'édition du Play Store ;
- **Speedrun** (1.90) : les six secteurs contre la montre, à équipement égal, avec temps de passage et résultat à partager ;
- **plein écran sur iPhone** (1.88), par une icône sur l'écran d'accueil ;
- **manette sur téléphone et tablette** (1.84) : les boutons tactiles s'effacent quand elle sert ;
- **galeries profondes et nouvelles musiques** (1.82) sous les secteurs 1 à 5 ;
- **confort et lisibilité** (1.72 à 1.76) : mode gaucher, grands textes, contraste renforcé, secousses et flashs réglables.

Le détail se trouve dans l'[historique](#historique).

## Jouer

En local, ouvrez `index.html` dans un navigateur, ou servez le dépôt :

```bash
python3 -m http.server 8000   # puis http://localhost:8000/
```

| Action | Clavier / souris | Manette |
|---|---|---|
| Bouger / viser (8 directions) | Flèches / WASD | Stick gauche / croix |
| Viser à 360° | Souris | Stick droit (tire aussi) |
| Sauter (Bas + Saut : traverser une passerelle) | Espace / Z | A |
| Tirer | X / J / clic gauche | X / RT |
| Arc électrique (maintenir, se balaie avec la visée) | C / K / clic droit | LB / LT |
| Gyro (boule) — puis Tirer pour poser des mines | Maj / L | B |
| Double saut (à débloquer) | Saut, en l'air | A |
| Dash (à débloquer) | E / B | L3 / R3 (clic d'un stick) |
| Nova (frappe tous les ennemis visibles) | V / N | Y |
| Changer d'arme | Q / Tab | RB |
| Pause · son · plein écran | Entrée / Échap · M · F | Start |
| Menus : choisir · régler · valider · retour | ↑↓ · ←→ · Entrée / Espace · Échap | Croix · A · B |

Les touches du clavier et les boutons de la manette se changent dans *Options → Commandes → Touches et manette*. Une touche
déjà prise passe à la nouvelle action. Dans les menus, les touches d'origine restent toujours valables.

Deux situations changent les commandes :

- **dans l'eau** (secteur 5) : *Saut* maintenu fait monter, *Bas* fait descendre, un appui à la surface
  fait bondir hors du bassin ;
- **en vaisseau** (secteur 6) : il avance seul et se dirige dans toutes les directions ; *Saut*, *Dash* ou *Gyro*
  déclenche une **vrille**, une esquive brève et invincible.

Sur écran tactile, un stick virtuel et des boutons s'affichent ; dans les menus, on touche
directement l'option (ou les flèches ◀ ▶ pour régler). Dans un navigateur mobile, le premier appui passe
en plein écran et en paysage quand le navigateur le permet (pas sur iPhone).

Dès qu'une **manette** est utilisée, ces boutons s'effacent et les conseils nomment ceux de la manette ; toucher l'écran
les ramène. Dans un navigateur mobile, touchez l'écran une fois au début : le son ne démarre qu'après un appui.

### Format d'écran

![Le même jeu en format iPad, à gauche, et sur un téléphone allongé, à droite](docs/plein-cadre.jpg)

L'image s'adapte d'elle-même à la forme de l'écran, sans être étirée ni coupée, y compris quand la fenêtre change de taille :

| Écran | Ce qui change |
|---|---|
| iPad, tablette (4/3 à 16/10) | plus de décor en haut et en bas |
| 16/9 | l'image d'origine |
| téléphone (jusqu'à 20/9 environ) | plus de décor à gauche et à droite |

La taille des arènes, les attaques et les menus restent les mêmes partout. Sur un écran encore plus allongé ou presque carré, et dans
certaines fenêtres d'ordinateur, il reste des bandes noires : personne ne voit beaucoup plus loin que les autres.

### Menus

![La carte des secteurs et l'atelier](docs/menus.jpg)

- **Écran titre** : *Continuer* (s'il y a une partie enregistrée) ou *Jouer* en grand bouton, puis *Atelier*,
  *Défis*, *Collection* et *Options* en tuiles, et *Quitter*.
- **Carte des secteurs** (*Jouer* ou *Choisir un secteur*) : une image par secteur, ses médailles et ses archives.
  Toucher un secteur ouvert le choisit, le toucher encore le lance. La difficulté se règle en dessous (Facile,
  Normal, Difficile, puis les mêmes en *partie +*). Battre un boss ouvre le secteur suivant.
- **Défis**, sans effet sur la partie enregistrée, avec des éclats à gagner :
  - *Défi du jour* : un parcours tiré de la date, identique pour tous, avec une règle particulière
    (une seule arme, dégâts doublés, une seule vie…) et le même équipement quel que soit l'atelier ;
  - *Survie* : des vagues de plus en plus fortes dans l'arène choisie (secteurs 1 à 5), un mini-boss
    toutes les cinq ;
  - *Enchaînement des boss* : les six boss contre la montre, dès le secteur 4 débloqué ;
  - *Speedrun* : les six secteurs d'une traite, contre la montre. Même équipement de départ pour tous, sans
    l'atelier, vies illimitées (mourir ne coûte que du temps). Temps de passage à chaque secteur, écart avec sa
    meilleure course en vert ou en rouge, un record par difficulté ;
  - *Partager mon résultat*, sur le bilan, ouvre le partage du téléphone (ou copie le texte).

![Les défis, et une course en mode Speedrun](docs/speedrun.jpg)

- **Collection** : succès, archives, récits à revoir et, dans l'application, classements mondiaux.
- **Pause** : *Reprendre*, *Recommencer le secteur*, *Commandes*, *Options*,
  *Menu principal*, *Quitter le jeu*.
- **Options**, en cinq rubriques, avec une explication sous chaque réglage :
  - *Son* : volume de la musique et des effets ;
  - *Image et confort* : qualité de la lumière, tremblements d'écran et flashs (normaux, réduits ou coupés),
    vibrations, mini-carte. Si l'appareil demande moins d'animations, secousses et flashs sont réduits au départ ;
  - *Lisibilité* : textes en jeu agrandis, contraste renforcé (décor assombri, textes et jauges cernés de noir),
    anneau blanc et noir autour des tirs ennemis pour les repérer sans les couleurs ;
  - *Aides* : visée assistée (non, légère, forte), tir automatique, aide après plusieurs échecs, conseils ;
  - *Commandes* : taille, visibilité et position des boutons tactiles, **mode gaucher** (stick à droite,
    boutons à gauche), touches et manette.
- Un bouton **Retour**, toujours en haut à gauche, ramène à l'écran précédent.
- **Quitter** ferme l'application sur Android. Dans un navigateur, une page ne peut pas
  toujours fermer son onglet : le jeu affiche alors un écran d'au revoir.

### Sauvegarde

- La partie est enregistrée à chaque **balise** (score, vies, armes, éclats). Après avoir fermé
  le jeu, *Continuer* reprend à la dernière balise.
- Après une mort, on repart de la dernière balise ; contre un boss, on réapparaît directement
  dans l'arène.
- Il n'y a qu'une partie enregistrée : la première balise d'une nouvelle partie remplace
  l'ancienne. Les secteurs débloqués, les réglages et le record sont conservés à part.
- La sauvegarde reste sur l'appareil : celles du navigateur, de l'APK, de l'édition Play Store et de l'application iOS sont séparées.
  *Options → Transférer ma partie* copie la partie sous forme de code, à coller dans l'autre version.

## Atelier et médailles

Chaque éclat ramassé est mis en banque, même si la partie est perdue. L'**atelier** (écran titre
et fin de secteur) les échange contre des améliorations permanentes :

| Amélioration | Niveaux (coût en éclats) | Effet |
|---|---|---|
| Blindage | 30, 60, 100 | +20 points de vie par niveau |
| Double saut | 80 | un second saut en l'air |
| Dash | 60 | ruée horizontale qui traverse ennemis et tirs |
| Arc long | 40, 80 | arc électrique plus long |
| Aimant | 40 | attire les éclats proches |
| Canon | 120, 200, 300 | +8 % de dégâts par niveau, toutes armes |
| Soute | 50 | une vie et une nova de plus en début de partie |

Chaque secteur propose **quatre médailles** : *Temps* (6:30, 6:00, 6:30, 7:00, 7:30 et 4:30), *Éclats* (autant
que le secteur en contient), *Secrets* et *Sans mourir*. Une nouvelle médaille rapporte 15 éclats, et
elles débloquent des couleurs d'armure : Givre (3), Forge (6), Nexus (10), Or (14) et Jade (20). Éclipse et Spectre se gagnent en terminant l'aventure, puis la partie +1.

**Visée assistée** : la direction choisie glisse vers la cible visible la plus proche de l'axe,
marquée par un cadre doré. Elle est légère par défaut sur écran tactile, désactivée ailleurs, et
n'agit ni à la souris ni au stick droit. Le **tir automatique** (en option) tire dès qu'une cible est
dans l'axe, avec une portée plus courte, un temps de réaction et 35 % de dégâts en moins : maintenir TIR rend toute la puissance.

## Partie +, histoire et collection

![Introduction, dialogue, salves des boss en partie + et archives](docs/partie-plus.jpg)

- **Partie +** : terminer l'aventure ouvre la partie +1, terminer celle-ci ouvre la +2, et ainsi de suite jusqu'à +5.
  On garde l'atelier et les médailles. Chaque tour rend les ennemis plus résistants, plus rapides et plus
  puissants, et ajoute une règle qui se cumule :

  | Tour | Nouvelle règle |
  |---|---|
  | +1 | ennemis d'élite (halo rose, deux fois plus résistants) et salve en couronne pour tous les boss |
  | +2 | les élites explosent en salve quand ils meurent |
  | +3 | les capsules de soin rendent moins de vie |
  | +4 | les boss doublent leur salve |
  | +5 | les boss sont enragés dès le début |

- **Histoire** : une introduction, un court dialogue avant chaque boss (la première fois) et une fin, que l'on peut passer.
- **24 archives**, une par zone secrète : elles racontent ce qui est arrivé aux colons. Les réunir toutes change la fin.
- **24 succès**, qui rapportent 10 éclats chacun ; dans l'édition du Play Store, ils
  apparaissent aussi dans le profil Google Play Jeux.
- **Sept classements mondiaux** (Google Play Jeux), dont le Speedrun, dans l'édition du Play Store, en cours de test. Leur
  configuration est décrite dans [store/PLAY_JEUX.md](store/PLAY_JEUX.md).

## Android

Le dossier `android/` contient l'application Android (Kotlin). Le jeu y est embarqué
tel quel : ce sont les mêmes `index.html` + `game.js`, copié dans l'APK à la compilation et servi
en local, donc il tourne **hors ligne** (Internet ne sert qu'aux mises à jour et aux classements).

- plein écran immersif en paysage, écran maintenu allumé ;
- commandes tactiles : stick virtuel sur la moitié gauche (à droite en mode gaucher), boutons à icônes SAUT, TIR, ARC, GYRO,
  NOVA, ARME, DASH (une fois débloqué) et pause ; en vaisseau, SAUT devient VRILLE et remplace GYRO et DASH ; on touche directement les options des menus ;
- manettes Bluetooth : A saut, X/RT tir, LB/LT arc, B gyro, Y nova, RB/Select arme, L3/R3 dash,
  Start pause, **stick droit pour viser à 360°** ;
- vibrations (coup reçu, écrasement du boss, nova, mort) ;
- bouton **Retour** : met en pause, reprend depuis la pause, revient au menu, et quitte
  le jeu depuis l'écran titre ; *Quitter le jeu* dans les menus ferme l'application ;
- pause automatique quand on quitte l'application ; progression et record sauvegardés.

**Installer** : téléchargez
[arcfall.apk](https://github.com/Laurent-67370/arcfall/releases/download/arcfall-apk/arcfall.apk)
sur le téléphone, ouvrez-le et autorisez l'installation depuis cette source.

**Mettre à jour** : quand une version plus récente existe, une ligne dorée « Mise à jour
disponible » apparaît sur l'écran titre et ouvre le téléchargement. Installez le nouvel APK
par-dessus l'ancien, **sans désinstaller** : la progression est conservée. Depuis un APK
antérieur à la clé de signature fixe, il faut désinstaller une dernière fois.

**Compilation** : le workflow GitHub Actions `Arcfall APK` compile l'application à chaque
push qui touche le jeu ou `android/`. Sur la branche `main`, il publie `arcfall.apk` dans la release
**arcfall-apk** du dépôt. Sur les autres branches, l'APK est dans l'onglet
*Actions* → exécution → artefact `arcfall-apk`.

Il existe deux éditions du même jeu : `direct`, l'APK autonome des releases, et `store`, destinée à Google Play, avec les classements
et les succès, qui ne signale pas elle-même les mises à jour. Ce sont deux applications séparées, chacune avec sa partie : *Options →
Transférer ma partie* la copie de l'une à l'autre. La release contient aussi `arcfall-play-store.aab`, à importer dans la Play Console.

En local : `cd android && ./gradlew assembleDirectDebug` (Android SDK requis), ou ouvrez
`android/` dans Android Studio. Sans clé fixe, l'APK « release »
est signé avec la clé de debug.

**Clé de signature** : Android n'installe une mise à jour par-dessus l'ancienne version (en gardant
la progression) que si les deux sont signées avec la même clé. Le workflow la lit dans le secret
GitHub `ARCFALL_KEYSTORE` (*Settings → Secrets and variables → Actions*) : un keystore PKCS12 encodé
en base64, alias et mot de passe `arcfall`. Sans ce secret, l'APK est compilé mais pas publié. Gardez
une copie de la clé : perdue, elle ne se remplace pas sans désinstaller le jeu.

## iPhone et iPad

L'application iOS est dans son propre dépôt, [arcfall-ios](https://github.com/Laurent-67370/arcfall-ios). Elle embarque
ce jeu tel quel avec Capacitor et demande iOS 16 ou plus récent. C'est une version de test, sans compte Apple Developer :

- l'IPA n'est pas signé et s'installe avec LiveContainer, SideStore ou AltStore ;
- il n'y a ni classements en ligne ni succès Google Play Jeux ;
- la partie jouée dans Safari se reprend avec *Options → Transférer ma partie*.

Pour simplement jouer, la version Safari ajoutée à l'écran d'accueil suffit : c'est le même jeu, sans ordinateur ni renouvellement.

Le jeu se modifie toujours ici : `scripts/sync-web.sh`, dans l'autre dépôt, en copie la dernière version.

## Contenu

- **Six secteurs**, chacun avec son décor, sa musique, ses pièges et son boss :

  | Secteur | Particularités | Boss |
  |---|---|---|
  | 1. Les Terres de Braise | cinq zones, chemins multiples (crête ou caverne), 3 secrets | Gardien Hexacœur |
  | 2. Les Cavernes de Givre | sol gelé qui glisse, stalactites qui tombent | Sentinelle Cryo (serpent de glace) |
  | 3. La Forge Abyssale | fosses de lave, bombardiers, portes à détruire au tir | Colosse de la Forge (haut-fourneau marcheur) |
  | 4. La Citadelle du Nexus | tout à la fois, ennemis plus résistants | Cœur du Nexus (œil géant et ses nœuds) |
  | 5. La Cité engloutie | bassins où l'on nage, passages sous l'eau, méduses électriques | Reine abyssale (méduse géante qui inonde l'arène) |
  | 6. L'Orbite brisée | niveau en vaisseau à défilement : escadrilles, mines, canonnières, croiseur, tunnels secrets | Léviathan (cuirassé aux tourelles et hangars destructibles) |

  Le score, les vies et les armes passent d'un secteur à l'autre. Chaque secteur terminé est
  débloqué dans le menu ; en commençant directement à un secteur avancé, on reçoit un
  équipement adapté. Les ennemis gagnent 25 % de résistance par secteur.
- **Un second niveau** par secteur, après son boss, avec ses quatre médailles (comptées à part) et son gardien. Du 1-2 au 5-2,
  il suit la route du secteur suivant, avec une galerie profonde et une voie haute ; le 6-2 se joue en vaisseau après le Léviathan :

  | Niveau | Ambiance | Gardien |
  |---|---|---|
  | 1-2. Les Bois de Cendre | forêt géante sous la lune | Mante des Cendres : trois bonds, puis elle se fatigue |
  | 2-2. Le Col du Crépuscule | montagnes roses, glace et stalactites | Colosse des Neiges : boules de neige et ondes de choc |
  | 3-2. La Raffinerie de Soufre | cuves jaunes et lave | Foreuse V-9 : elle creuse et jaillit sous vos pieds |
  | 4-2. Les Jardins de Données | arbres de circuits, cité turquoise | Prisme jardinier : tirs en spirale |
  | 5-2. L'Ascenseur orbital | tours claires, câbles et souffles | Faucon de garde : passages et bombes |
  | 6-2. Les Anneaux d'Aurore | anneaux de la planète ; des cloisons séparent l'écran en voies, à choisir | Veilleur des anneaux : on tire entre ses trois boucliers tournants |

  Une fois le boss d'un secteur battu, son second niveau se choisit aussi sur la carte (*Niveau*). Les défis, le
  Speedrun et les classements ne changent pas.

  ![Les cinq seconds niveaux et le Colosse des Neiges](docs/niveaux2.jpg)
- **Un mini-boss à mi-parcours** des secteurs 1 à 5 (Bélier blindé, Spectre de Givre, Marteleur,
  Chasseur du Nexus, Crabe cuirassé), dans une salle qui se referme ; la seconde moitié du secteur s'ouvre
  ensuite. Dans le secteur 6, un croiseur arrête le défilement tant qu'il n'est pas détruit.
- **Des chemins secondaires** : passerelles à plusieurs étages, galeries souterraines (Bas + Saut
  sur la trappe), corniches accessibles en **double saut** et abris derrière un champ de force que
  seul le **dash** traverse. Un conseil indique sur place l'amélioration qui manque.
- **Trois ennemis tactiques** : le *Porte-bouclier* (à contourner, à user ou à toucher à l'arc), le
  *Tireur d'élite* (trait de visée rouge, puis tir rapide) et le *Kamikaze* (clignote, fonce et
  explose, y compris sur ses voisins).
- **Ennemis propres aux derniers secteurs** : *méduse* électrique, qui brille avant sa décharge ; *chasseurs*
  en escadrille, *mines* de proximité et *canonnières* dans l'espace.
- **4 armes améliorables** (niveaux 1 à 3) : Traqueur (missiles guidés), Éventail (tir dispersé), Lance (laser perçant),
  Ricochet (boules rebondissantes). Les capsules d'arme changent de type toutes les 1,4 s :
  on choisit en les attrapant au bon moment.
- **Arc électrique** continu qui se balaie autour du héros et grignote aussi les murs friables.
- **Gyro** : boule plus rapide qui passe dans les tunnels d'une tuile, pose des mines,
  et encaisse moitié moins de dégâts. Jauge d'énergie qui se recharge.
- **6 types d'ennemis** (rampant, drone, tourelle, sauteur, stalactite, bombardier) et
  **6 boss en deux phases** : salves visées, anneaux de projectiles, drones, écrasement au sol
  avec ondes de choc, pluie de glace, éventails de tirs, inondation électrifiée, charge à travers l'écran.
- **Éclats** à ramasser dans chaque secteur (50 = une vie), **salles secrètes** (murs
  friables, plateformes cachées, tunnel gyro), capsules de soin, nova et vie.
- **3 niveaux de difficulté** : Facile (5 vies, dégâts réduits), Normal, Difficile
  (2 vies, dégâts augmentés).
- **Héros articulé en haute définition**, création originale : armure sculptée pièce par pièce (comme le
  portrait de l'atelier), jambes à cinématique inverse, écharpe animée, dessiné à la résolution de
  l'écran et éclairé par la lumière du décor.
- **Déplacements nerveux** : vitesse atteinte en 1/16 s, freinage et demi-tour quasi
  instantanés, saut court dès qu'on relâche, léger flottement au sommet, chute plus franche,
  correction de coin (la tête glisse sur un rebord au lieu de bloquer) et aide au rebord
  (un saut un peu court se hisse sur la plateforme).
- **Confort moderne** : barre de vie plutôt que mort en un coup, balises de sauvegarde qui
  soignent, « coyote time » et saut mémorisé, hauteur de saut variable, continues illimités,
  progression et record sauvegardés, bilan de fin de secteur avec bonus de temps et de secrets.
- **Rendu** : 400×225 pixels mis à l'échelle, halo lumineux additif, six plans de profondeur,
  particules, tremblements d'écran, arrêt sur image aux impacts, HUD net en haute résolution.
- **Voies hautes** : une ou deux par secteur et une par second niveau (1 à 5), au-dessus du parcours. On y monte en sautant sur la plaque
  d'un **souffle suspendu**, et on en redescend où l'on veut. Îles, passerelles, tours, ruines à traverser ou à longer par le toit ; leurs
  éclats sont un bonus.

  ![Voies hautes des secteurs 1, 2 et 4 et du 4-2 ; niveau 6-2 et son gardien](docs/voies.jpg)
- **Galeries profondes** : deux par secteur (1 à 5), sous le parcours principal. On y descend par la trappe d'un puits
  et on en remonte par un **courant d'air** (bas pour redescendre). Grandes salles à étages, galeries doubles, lacs,
  souffles, balises et récompenses ; leurs éclats sont un bonus que la médaille *Éclats* n'exige pas. La musique s'y étouffe.

  ![La trappe et le courant d'air du secteur 1, puis des galeries des secteurs 1, 3 et 5](docs/galeries.jpg)

- **Musique** : une composition originale par secteur, trois thèmes de boss déclinés (tempo qui monte en deuxième phase) et un air de victoire,
  joués par un petit séquenceur Web Audio, et des bruitages synthétisés.

## Décors, lumière et boss en 2,5D

![Le secteur 1](docs/secteur1.jpg)

![Les secteurs 2 à 4 et leurs boss](docs/secteurs2-4.jpg)

![La Cité engloutie, l'Orbite brisée et leurs boss](docs/secteurs5-6.jpg)

- **Décors** : chaque secteur a ses matières, ses accessoires et ses plans de profondeur : jungle en ruine, montagnes sous une aurore, usines et volcans, mégapole néon, coupoles sous l'océan, épaves en orbite.
- **Lumière** : lampes, cristaux, lave, tirs et explosions éclairent le décor, avec ombres portées et reflets sur l'eau et la glace. Elle s'allège toute seule sur un appareil lent.
- **Boss géants**, chacun avec ses parties destructibles. Leur point faible subit tous les dégâts quand il s'ouvre, et leurs grosses attaques sont annoncées :
  - **Gardien Hexacœur** : deux poings articulés, balayage et rayon ;
  - **Sentinelle Cryo** : un serpent de glace qui plonge sous le sol et jaillit sous vos pieds, quatre cristaux dorsaux ;
  - **Colosse de la Forge** : un haut-fourneau qui marche, saute, crache des flammes et vous aspire, deux cheminées-mortiers ;
  - **Cœur du Nexus** : un œil qui se téléporte, croix de rayons et colonnes d'énergie, quatre nœuds en orbite ;
  - **Reine abyssale** : une méduse géante aux quatre tentacules, éclairs et bulles, qui fait monter l'eau avant de l'électrifier ;
  - **Léviathan** : un cuirassé spatial, rayon frontal, murs de tirs, escadrilles et charge à travers l'écran.
- **Pour tous les secteurs** : ennemis redessinés, musiques plus longues, mini-carte, options (volumes, lumière, boutons tactiles déplaçables) et aide progressive : jusqu'à 40 % de dégâts en moins après plusieurs échecs.

## Comment c'est fait

`game.js` est organisé en sections : audio et musique, entrées (clavier, souris, manette,
tactile), niveaux, thèmes et secteurs (`LEVELS`), parties et menus, physique, joueur,
ennemis, boss, projectiles, caméra, rendu et HUD.

- La première moitié du secteur 1 est construite à la main par des appels `rect()` lisibles.
- La seconde moitié et les secteurs 2 à 5 sont assemblés avec un petit **kit de sections** (`kit()` : `flat`,
  `pit`, `bridge`, `climb`, `vault`, `wall`, `pool`, `siphon`, `up`, `down`, `end`…) dont chaque pièce reste
  franchissable d'un saut (marches de 3 tuiles, fosses de 5 au plus). Ajouter un secteur,
  c'est écrire une fonction de construction et une entrée dans `LEVELS` (thème, musique, boss).
- Le secteur 6 a son propre assemblage (`buildVoid`) : des tronçons définis par l'épaisseur du plafond et du
  sol, et l'indicateur `ship: true` dans `LEVELS`, qui active le vaisseau et le défilement.
- Le kit note aussi un chemin de référence (`ROUTE`) que les tests automatisés suivent.

Les textes sont écrits en français dans le code et traduits au moment de l'affichage : le dictionnaire `EN` contient
les phrases, `ENRE` les textes composés (nombres, noms). Pour tout nouveau texte, ajouter sa ligne dans `EN` ;
`__arcfall.miss` liste ceux qui n'ont pas de traduction.

Pour les tests automatisés, `window.__arcfall` expose `start(secteur)`, `warp(x, y)` (en
tuiles), `god()`, `mode(défi)`, `route`, `menu` et `tile(x, y)`.

## Pistes pour la suite

- Un éditeur de niveau qui exporte la liste des sections du kit.

## Publication

- `Web (GitHub Pages)` publie la version navigateur à chaque modification de `index.html`,
  `game.js` ou `web/` sur `main`.
- `Arcfall APK` recompile l'application et remplace `arcfall.apk` et `arcfall-play-store.aab` dans la release
  **arcfall-apk** à chaque modification du jeu ou de `android/` sur `main`.
- **Numéro de version** : `1.<nombre de commits>`, calculé par les deux workflows et affiché en bas
  de l'écran titre. Au lancement, l'application Android compare le sien à celui de la release
  (API GitHub) et propose la mise à jour s'il y en a une. Hors ligne, rien ne change.

Les images de ce README (dossier `docs/`) sont de simples captures d'écran : elles ne font pas
partie du jeu.

## Historique

- **Version initiale** : un secteur (les Terres de Braise) et son boss, version web puis
  application Android. Le jeu est né dans le dépôt Emberwake (dossier `arcfall/`) ; son
  historique y a été repris tel quel.
- **Nouveau héros** : personnage redessiné (jambes articulées, écharpe animée, propulseur)
  et déplacements plus nerveux.
- **Quatre secteurs** : Cavernes de Givre, Forge Abyssale et Citadelle du Nexus, avec leurs
  boss ; menus titre et pause, difficulté, progression sauvegardée et fonction Quitter.
- **Refonte en 2,5D** : décors détaillés, lumière dynamique et boss géants articulés, d'abord
  dans le secteur 1, puis dans les quatre ; options, mini-carte et aide progressive.
  Les balises de sauvegarde, qui disparaissaient au lancement, fonctionnent, et la partie en
  cours est enregistrée à chaque balise.
- **Combat repris dans l'arène** : après une mort contre un boss, on réapparaît face à lui,
  et non plus à la balise située hors de l'arène fermée.
- **Mises à jour sans désinstaller** : clé de signature fixe pour l'APK, losanges tactiles pour
  choisir le secteur, puis (1.22) numéro de version affiché et mise à jour signalée sur Android.
- **Atelier et médailles** : améliorations permanentes (dont double saut et dash), quatre défis par
  secteur, couleurs d'armure, visée assistée et tir automatique.
- **Secteurs agrandis** : environ 75 % plus longs, avec un mini-boss, des chemins secondaires,
  trois nouveaux ennemis et une quatrième arme, le Traqueur.
- **Héros en haute définition** (1.40) : armure détaillée, éclairée par le décor.
- **Défis** (1.42) : défi du jour, survie et enchaînement des boss, avec leurs records.
- **La Cité engloutie** (1.44) : cinquième secteur, avec la nage, les méduses, le Crabe cuirassé et la
  Reine abyssale. Il s'ouvre tout de suite à ceux qui avaient déjà vaincu le Cœur du Nexus.
- **L'Orbite brisée** (1.46) : sixième et dernier secteur, aux commandes d'un vaisseau, et le Léviathan.
- **Partie + et histoire** : cinq tours supplémentaires, récits et dialogues, archives, succès, partage des
  défis, tir automatique moins puissant et classements mondiaux (dans la version du Play Store).
- **Anglais et choix des touches** (1.64) : tout le jeu, récit et archives compris, existe en anglais ; touches du
  clavier et boutons de la manette personnalisables, avec les noms réels des touches (AZERTY, QWERTY…) dans les conseils.
- **Succès Google Play Jeux** (1.70) : les 24 succès sont reliés au profil du joueur, y compris ceux déjà gagnés.
- **Navigation et confort** (1.72) : options en rubriques avec de grandes lignes, bouton retour, boutons tactiles à icônes,
  mode gaucher, tremblements, flashs et vibrations réglables.
- **Écran titre, carte des secteurs et atelier en tuiles** (1.74) : accueil simplifié, secteurs en images avec médailles
  et archives, atelier sur deux colonnes, navigation aux flèches dans les quatre directions.
- **Lisibilité** (1.76) : explication sous chaque option, textes en jeu agrandis, contraste renforcé, tirs ennemis cernés.
- **Trappes signalées** (1.80) : flèche sous les plaques qui mènent aux galeries secrètes, et conseil « bas + saut » en passant.
- **Secteurs agrandis et musiques** (1.82) : dix galeries profondes sous les secteurs 1 à 5, cinq nouvelles compositions de secteur,
  deux nouveaux thèmes de boss, seconde voix, réverbération, batterie et basse enrichies.
- **Manette sur téléphone et tablette** (1.84) : les boutons tactiles s'effacent dès qu'on joue à la manette et reviennent au premier appui
  sur l'écran ; les conseils nomment alors les boutons de la manette.
- **Plein écran sur iPhone** (1.88) : icône et réglages pour l'écran d'accueil, avec les étapes expliquées depuis l'écran titre.
- **Speedrun** (1.90) : l'aventure entière contre la montre, avec temps de passage, écarts et résultat à partager.
- **Classement du Speedrun et application iOS** (1.95) : septième classement mondial, et première version de test pour iPhone et iPad.
- **Seconds niveaux** (1.99) : 1-2 à 5-2, cinq ambiances et cinq gardiens.
- **Image plein cadre** (1.101) : fini les bandes noires sur la plupart des écrans. Une fenêtre de 400 × 225 règle toujours la caméra, les combats et les menus ; le décor est dessiné autour, jusqu'à 512 × 301.
- **Niveaux ouverts** (1.107) : quatorze voies hautes et le niveau 6-2 en vaisseau. Elles sont ajoutées après tout le reste : les parties enregistrées avant restent valables.
- **Fiabilité** (1.109 et 1.111) : une erreur n'arrête plus le jeu, qui revient au titre si elle persiste, partie gardée. Le terrain et le fond
  sont peints par bandes de 4096 px : une image provisoire de plus de 8192 px figeait un téléphone à l'entrée des secteurs 3 et 4.
