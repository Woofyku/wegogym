# WE GO GYM — Spécification V1

Carnet d'entraînement **local-first** (PWA) pour remplacer le bloc-notes : saisir ses séries vite en salle, retrouver ce qu'on a fait la dernière fois, savoir quand monter la charge, et suivre sa progression. Un journal photo des repas complète le tout, sans calories ni grammes, avec une analyse facultative par IA et le scan des produits.

## 1. Décisions validées

| Sujet | Décision |
|---|---|
| Plateforme | PWA installable, fonctionne hors-ligne |
| Données | Local d'abord (IndexedDB). Export/import JSON. Sauvegarde facultative dans le Google Drive de l'utilisateur, sans serveur |
| Import | **Premier lancement : les 7 carnets embarqués sont importés automatiquement** (une seule fois, `src/seed.ts`) ; import manuel toujours possible. Les 7 carnets (.docx) → dictionnaire d'exos, playlists, historique daté, avec écran de vérification |
| `+` | Dans un carnet, il reste seulement dans la note de la série |
| Échelons de poids | Chaque exo à poulie / machine / haltères a une échelle (`weightSteps`) : stack Basic-Fit 4,5 → 91 kg, haltères de 2 en 2 kg de 10 à 50 kg, `null` = poids libre. Charge conseillée, objectif et graphique suivent les échelons |
| Salles | Basic-Fit (plaques connues) et On Air (**poids libre**) au départ ; d'autres s'ajoutent, en poids libre ou avec ses propres plaques (`gyms.ts`, `GymMenu.tsx`). On change de salle dans une playlist (au-dessus de ses exos) ou pendant la séance ; la fiche d'un exo la nomme seulement, l'accueil n'en dit rien ; chaque séance retient la sienne. À la poulie et à la machine, « Dernière », l'objectif et la courbe se lisent **salle par salle** ; barre, disques et haltères pèsent pareil partout, leur historique reste commun. Les séances d'avant sont à Basic-Fit |
| Lecture | `1x 12 (39+)` = 12 reps à 39+ kg (ancien style) ; `1x 40 (6)` = 40 kg × 6 reps (récent) |
| V1 | Dictionnaire (image, description, muscles, machine / poulie / poids), playlists modulables, **planning hebdomadaire**, saisie rapide (séries, dégressives, notes), rappel de la dernière perf, suggestions de progression, accueil avec récap, historique filtrable et graphiques |
| Vocabulaire | **Warm-up** (pas « chauffe »), noms d'exos et de muscles **en anglais usuel de musculation** (Bench press, Lats, Rear delts…) ; les noms du carnet qui ne décrivent aucun exo connu sont retirés du dictionnaire |
| Retiré | « Kiff », « douleur » et « ressenti » : supprimés du modèle, de la sauvegarde, de la progression et des écrans |
| Hors V1 | Calories, macros. Écran toujours allumé : proposé, refusé par l'utilisateur |
| Point de départ | Reps et poids partent de **la même série** (même rang, même type) de la dernière séance (`sameAsLast`), corrigée de l'écart de la série d'avant. Rien n'est noté sans toucher « Valider » |
| Disques | Exos à barre (barre, EZ, Smith) : la barre et ses disques, dessinés à l'échelle ; on touche un disque de la rangée pour en mettre un de chaque côté, un disque de la barre pour le retirer (`bar.ts`). Choix de la barre (20 / 15 / 10 / 7,5 kg ou sans) ; disques 20 · 15 · 10 · 5 · 2,5 · 1,25 (`plateLoad`) |
| Records | À la validation d'une série : plus lourd que tout l'historique (carnets sans date compris), sinon meilleur **1RM estimé** (Epley, 12 reps au plus) ; jamais la première fois. Meilleur poids et 1RM estimé sur la fiche de l'exo |
| Chronomètre | Activé ou coupé dans les réglages (`stopwatch.ts`). Un bouton lance et arrête la série ; valider la série l'arrête aussi, et le repos court jusqu'au départ de la suivante, même sur un autre exo. À l'écran : série, repos, exo entier ; les durées restent dans la séance finie. L'heure de départ est enregistrée : il tient si l'appli se ferme. Plus d'une heure = oublié, rien n'est noté. Il remplace l'ancien compte à rebours de repos |
| Revenir sans valider | Une flèche à gauche de « Log » : elle referme le clavier en rendant les chiffres d'avant, quitte une série rouverte, ou retire une série ajoutée. Une série ajoutée puis supprimée ne revient pas |
| Un bras, une jambe | Bouton « Replace » pendant la séance, ou fiche de l'exo (`one-side.ts`). Si la bibliothèque a l'exo d'un seul côté, on y va ; sinon une variante `one-<id>` est créée, avec la même figure et son propre historique. Elle n'a pas de grade (les barèmes sont à deux bras). « Make it the default » la pose dans la playlist |
| Filtres de l'onglet Exercices | Des silhouettes à plat, le muscle à la couleur de l'appli (`body-parts.webp`, `scripts/build-body-parts.*`) ; les noms restent dans les recherches d'une playlist ou d'une séance |
| Cylindres de 2,3 kg | À Basic-Fit (salle « Basic-Fit » de réglage), sur les poulies : deux cylindres au plus, posés d'un toucher sur la pile dessinée. 14 + un cylindre = 16,3 kg ; ils restent quand on change de plaque et ne deviennent jamais une plaque de l'échelle (`splitStack`) |
| Lyfta | Réglages, « Importer depuis Lyfta » (`#/lyfta`) : avec une clé d'API, ou un fichier CSV. Voir plus bas |
| Bilan du mois | `#/month/AAAA-MM` : séances, séries, volume, muscles, muscles non travaillés, poids battus, 1RM, courses. **Image PNG** dessinée sur le téléphone, partagée par le menu du téléphone. Proposé sur l'accueil les 7 premiers jours du mois suivant |
| Bilan de la semaine | `#/week/<lundi>` : séances sur prévues, séries, volume, poids battus, muscles et oublis (planning de la semaine et deux semaines d'avant), repas, créatine, course, poids du corps. À partir du dimanche, **une seule chose à améliorer** : séances manquées, muscle oublié, protéines, exo bloqué, créatine, légumes, courses, dans cet ordre (`weekReview`). Carte sur l'accueil le dimanche et le lundi ; lien « Bilan » le reste du temps |
| Stagnation | Exo pratiqué depuis moins de 30 jours sans mieux (poids, 1RM estimé ou reps à charge égale) depuis **4 séances datées** : signalé sur l'accueil (3 au plus) et sur sa fiche, avec une piste (`plateaus`) : semaine plus légère, autre fourchette de reps avec un poids qui existe sur la machine, variante au bout de 7 séances, sinon une série de plus. Silence pendant une reprise ou si la charge a déjà été allégée |
| Accueil à la main | `#/home` : chaque bloc se masque et se déplace (appui long ou flèches), retour à l'ordre d'origine ; choix propre au téléphone (`home-layout.ts`). Une forme par bloc (`HomeBlocks.tsx`) : photos du jour (repas), km de la semaine et barres (course), courbe de 90 jours (poids), un exo en mouvement et le graphique des poids (dernière séance) |
| Couleur d'une playlist | Sept couleurs au choix (ou aucune), depuis le menu de la liste, la création ou la playlist (`PlaylistTag.tsx`, `setPlaylistColor`). Dessinée comme un disque vu de profil, toujours à côté du nom : playlists, accueil (en-tête, semaine, choix de la séance, dernière séance), séance, historique et ses filtres. L'historique importé prend la couleur de la playlist du même carnet (`playlistOf`). Teintes vérifiées de jour et de nuit, daltonisme compris. Sauvegarde **v11** |
| Corps | Poids et tours (taille, hanches, poitrine, bras, cuisse, mollet), une mesure par jour, courbe et évolution sur un mois environ |
| Repas (`#/meals`) | Une photo (appareil ou galerie) et/ou des cases protéines, légumes, féculents, boisson ; **ni calories ni grammes**. Détails facultatifs : aliments, source de protéines, cuisson, taille, fait maison ou industriel. Bilan de la semaine en petites barres (une par repas ; une boisson seule n'est pas comptée comme un repas), avec la séance et le poids du jour à côté. Un repas nommé devient un repas habituel, rajouté d'un toucher sans photo. Sur l'accueil : les repas du jour, les protéines de la semaine, l'appareil photo, créatine et whey |
| Analyse IA | Facultative, coupée tant que l'utilisateur n'a pas mis **sa propre clé** (Réglages). La photo réduite part du téléphone vers Claude (Sonnet par défaut, Haiku ou Opus au choix), avec la langue et les noms des repas habituels, rien d'autre. Elle remplit cases et détails, sans toucher à ce qui a été corrigé à la main, et peut poser une question à choix (« Il y a une sauce ? »). Échec ou hors ligne : saisie à la main |
| Scan | Code-barres EAN-13, EAN-8, UPC-A par la caméra (lecteur du téléphone, sinon ZXing embarqué) ou numéro tapé ; fiche Open Food Facts (nom, marque, Nutri-Score, NOVA, ingrédients, photo). Déjà scanné : sans réseau. Inconnu : photo de l'étiquette |
| Compléments | Créatine et shaker de whey, oui ou non par jour ; un toucher sur l'accueil, semaine modifiable dans le journal |
| Protection des données | L'appli demande au navigateur un stockage **persistant** dès la première séance ; **envoi en un geste** par le menu de partage du téléphone (Drive, iCloud, mail ; en `.txt` quand le navigateur refuse le `.json`, sinon téléchargement) ; rappel sur l'accueil à partir de 3 séances ou 10 repas non sauvegardés (et 14 jours après la dernière sauvegarde), « Later » = 7 jours |
| Google Drive | Facultatif (Réglages). Connexion par redirection Google (`response_type=token`), **sans serveur ni secret** ; accès au seul **dossier privé de l'appli** (`drive.appdata`), valable une heure et gardé en `sessionStorage`. Envoi seul à la fin d'une séance si l'accès est valable, sinon rappel et **un appui** (accueil, récap de séance). **5 versions** gardées. Une version venue d'un autre téléphone ou d'avant une réinstallation n'est **jamais écrasée sans demander** : fusionner, remplacer ou garder ce téléphone. Au retour de Google, l'appli peut redémarrer, être restée ouverte derrière (seule l'adresse change) ou finir dans une autre fenêtre : les trois sont gérés. Un échec reste affiché dans la carte, avec le code de Google. Identifiant public dans `src/ui/lib/google.ts` (`cloud.ts`, `drive.ts`, `Cloud.tsx`) |
| Grades | Six paliers (Bronze, Argent, Or, Platine, Diamant, Licorne), trois divisions chacun sauf la Licorne (`rank.ts`). Note d'un exo = meilleur 1RM estimé ÷ poids du corps, placée entre cinq seuils publics (plus fort que 5, 20, 50, 80 et 95 % des pratiquants) ; barème hommes ou femmes, **toujours choisi, jamais deviné**. **Un badge par muscle** : pecs, dos, épaules, bras, jambes (`muscleRanks`) ; chacun vaut son meilleur exo, celui des jambes le meilleur entre cuisses et ischios. Un muscle jamais noté n'a pas de grade. Pas de grade global. Toucher un palier donne **ce qu'il faut soulever** pour chacune de ses divisions (`needFor`), au barème et au poids de la personne : en série de 8 et en une rep, ses exos d'abord ; ce qui est atteint est coché, le lest s'écrit « +10 » |
| Amis | **Sans compte** : une carte (pseudo, grades, semaine, une séance) voyage dans un lien `#/friend/…` ou son QR code, après le `#`, donc jamais envoyée à l'hébergeur. Elle date du jour de l'envoi. **Le poids du corps n'y est jamais**, et le score y est arrondi à la demi-division. **Serveur d'amis** (`server/`, le même qui sert l'appli) : les stats s'échangent toutes seules entre amis. Sans adresse dans `src/data/friends-url.ts`, rien ne part et l'appli en reste aux liens |
| Profil | Pseudo, photo, description, date de naissance, taille, poids, objectif, salle, année des débuts et barème de force (`profile.ts`, `Avatar.tsx`, `screens/Profile.tsx`). **Tout est facultatif** et ce qui est vide ne s'affiche pas. La photo est cadrée au doigt (glisser, pincer, glissière), découpée en 480 × 480 et redessinée, donc sans lieu caché. Le poids n'est pas recopié : une valeur changée devient la pesée du jour. La taille se tape « 178 » ou « 1,78 ». **Les amis ne reçoivent que le pseudo et les grades** : photo, description et détails restent sur le téléphone et dans la sauvegarde. |
| Plein écran | L'appli installée monte jusqu'à l'encoche (`display: 'fullscreen'`) : heure et batterie apparaissent en glissant depuis le haut. Une barre d'état plus claire n'allait pas : le téléphone y écrit en blanc. Marges prises sur `env(safe-area-inset-*)` |
| Cardio et tenues | Vélo, rameur, elliptique, escalier, corde, gainage : pas de champ durée, les minutes ou les secondes se notent à la place des répétitions |
| Raccourcis | Appui long sur l'icône (Android) : **Start workout** (`#/start` : reprend, sinon lance la séance prévue, sinon ouvre les playlists), **Log a meal** et **Log body weight** |
| Notation des séries | Une pastille par série : `8 × 38` sur une plaque une fois faite, repère **W** warm-up, **D** drop set, **E** eccentric ; toucher une pastille la rouvre pour corriger ou supprimer. **Lecture** des carnets : le parseur lit toujours `reps xpoids` (`12 x45`). Jamais de `*` |
| Alternative `OR` | **Référence seulement** : elle ne fait jamais partie de la séance ni du nombre d'exos, on peut juste y basculer. Chaque exo d'un créneau peut porter des **séries de référence** (type, reps, poids, nom facultatif), reprises du carnet à l'import. Choisie parmi les exos existants ; la première est l'alternative par défaut |
| Séries | Autant de séries prévues que la dernière fois, **3 au plus**, dégressives non comptées (moitié moins en semaine légère, 3 la première fois) ; au-delà, « + Série » en ajoute une ; elles n'entrent dans la séance qu'une fois validées. `+` ajoute **Work set**, **Warm-up**, **Drop set** ou **Eccentric focus** |
| Choisir un exo | Partout où l'on choisit un exo (ajout, alternative, remplacement ; playlist, séance, séance passée), mêmes **filtres par groupe puis par muscle** que la page Exercices (`MuscleFilter.tsx`), exos déjà faits en premier. Pour une alternative ou un remplacement, la liste s'ouvre sur le groupe de l'exo ; taper un nom cherche partout tant qu'on n'a pas touché un filtre. Le clavier ne s'ouvre qu'en touchant la recherche |
| Exo en plus | Pendant une séance, le **+** au bout de la barre de progression ouvre la recherche ; l'exo se place juste après celui en cours (sans couper un superset). La playlist ne change pas |
| Corriger une séance finie | Crayon sur la séance (`#/history/<id>/edit`), carnets importés compris : même écran que la séance, sans repos ni record fêté. Séries, exos (ajouter, retirer, remplacer **en gardant les séries**), réglage, salle et jour ; un carnet sans date le reste. Enregistré à chaque changement (`editedSession`), une case vide n'entre pas ; l'heure de fin et les amis présents sont gardés ; `editedAt` la remet dans les séances à sauvegarder |
| Objectif de charge | Un objectif en kg **par exo**, **toujours sur un échelon** de la machine ; dessiné en **petites barres** (une par échelon, `goalSteps`) sur la fiche et l'accueil, barre continue pour un exo en poids libre |
| Réglage machine | **Vide par défaut** ; un petit `+ Setup` ouvre un champ texte libre (plusieurs réglages possibles, 80 caractères max) ; mémorisé par exo (`setDefaultSetup`) et repris d'une séance à l'autre |
| Jours d'entraînement | **Choisis semaine par semaine** (pas forcément les mêmes) : `defaultDays` (option « Repeat every week ») + `weekDays` par semaine ; l'objectif de séances de la semaine = nombre de jours choisis, sinon séances prévues |
| Course à pied | Suivi à part : sorties (date, distance et durée facultatives), objectif de sorties par semaine (`weeklyRuns`, 1 à 7), ligne **Running** sur l'accueil |
| Accueil | En haut, un encadré **crème foncé** : la prochaine séance, son nombre d'exos, sa figure en mouvement et « Démarrer », **sans poids ni salle** ; puis les blocs de l'accueil à la main |
| Playlists | Créer, modifier, supprimer ; **tags de muscles** modifiables (par défaut déduits des exos) ; trois deltoïdes distincts : Front / Lateral / Rear delts |
| Langue | **Français ou anglais**, au choix dans les réglages ; sans choix, celle du téléphone. Les **noms d'exos restent en anglais** dans les deux. Textes dans `src/i18n` : la clé est le texte anglais, une traduction oubliée ne compile pas. Étapes d'exécution françaises : `src/domain/library-info.fr.ts` |
| Apparence | **Claire par défaut**, Nuit, ou Comme le téléphone (réglages) |
| Couleurs | Base **crème et encre** fixe, un **accent** au choix : **Orange** par défaut, Ocre, Vert, Turquoise, Bleu, Violet, Rose, ou **sa propre teinte** à la glissière (`palette.ts`, `PalettePicker.tsx`). L'accent change ce qui est en cours, les liens, l'image du bilan et les **muscles des figures 3D** ; le haut de l'accueil et la barre d'état restent **crème foncé**, les couleurs des playlists et des badges ne bougent pas. Contraste d'au moins 4,5 vérifié pour les 360 teintes, jour et nuit. Muscles trop proches d'un habit ou de la peau : ils deviennent violets. Les vignettes livrées sont orange : avec un autre accent, le téléphone les refait lui-même, une par une, et les garde. Un thème choisi avant cette charte n'est pas repris. L'icône et la barre de navigation d'Android gardent la couleur donnée à l'installation |
| Interface | Sobre : pas de légendes grises, filtre de la liste d'exos par muscle uniquement |
| Graphiques | Une barre de semaine ouvre le récap de la semaine ; sa valeur est écrite dessus. Les courbes (`Plot`) se lisent en **glissant le doigt** ou aux flèches du clavier. **Exo** : le record monte en escalier sur les paliers, les séances plus légères sont des points dessous. **Poids du corps et allure** : dès 8 mesures, une tendance (moyenne pondérée par la distance en jours) et les mesures en points ; axe en dates réelles |
| Modèles 3D d'exos | **263 exos sur 264 en 3D** : modèles [TalktoFit 3D exercises](https://github.com/cihataykas/talktofit-3d-exercises) (**MIT**, notice dans `public/models/LICENSE.txt`). Vignette dans les listes, modèle animé qu'on tourne du doigt sur la fiche. **Zoom studio** (séance et fiche) : la caméra se place là où le muscle qui travaille se voit le mieux (`src/ui/studio.json`, calculé par `scripts/build-studio.mjs`, qui sait aussi refaire les seules images avec `--repaint`). Quatre noms de muscles au plus. **Accueil** (`LiveModel`) : l'exo à faire, entier et en mouvement, caméra fixe ; un toucher l'arrête, il s'arrête aussi hors de l'écran, et reste une image si le téléphone demande moins d'animations. Embarqués, aucun appel à un autre site. Le mannequin porte un **masque de cheval** (`scripts/build-heads.mjs`, `src/player/horse.ts`) **Cadrage** : tête, muscles qui travaillent et geste entier restent visibles, entre les boutons du haut et le panneau de la séance, quelle que soit la tête choisie. Hip abduction : la source ne colorie que fessiers et abdos, le clip `-v2` colorie les abducteurs |
| Design | Charte **I « Fonte »** : crème, encre, un accent orange brûlé, disques vus de face, nuit au choix (voir `design/CHARTE.md`) |
| Hébergement | `https://gym.woofyku.wf` : un conteneur sur le VPS (appli et serveur d'amis, `server/`), derrière un tunnel Cloudflare ; code et CI sur GitHub |

## 2. Grammaire du carnet

Le parseur (`src/domain/parser/`) ne perd jamais de donnée : la ligne source (`raw`) et tout texte non compris (`notes`) sont conservés ; tout ce qui est ambigu est signalé et passe en revue.

| Notation | Sens |
|---|---|
| `Nom (h6) : …` | Réglage machine mémorisé par exo (`h6`, `plate 5`, `1 petit -2 grand`) |
| `warm up`, `warmup`, `warming`, `échauffement`, `chauffe` | Série(s) de chauffe. Placé avant → la/les série(s) suivante(s) ; placé après une série (`1x 10 warm up`) → cette série |
| 1re série sans « warm up » (lignes avec `\|`) | Considérée comme chauffe |
| `\|` | Sépare les séries |
| `10 x100` | 10 reps × 100 kg |
| `x100` | 100 kg, reps non notées (12 par défaut en saisie) |
| `x20 10`, `x41 10-12` | Charge puis reps |
| `8-10`, `~10`, `~?` | Fourchette, reps approximatives, reps inconnues |
| `1x 86 (10-12)` | 1 série, 86 kg, 10-12 reps |
| `2x 54`, `3x 73` | N séries (N ≤ 4) |
| `15x 45+`, `20x 4.5` | N ≥ 5 → ce sont des **reps** |
| `2x 12x 59`, `2x 10 x15` | séries × reps × poids |
| `45+`, `52++` | Le poids est lu tel quel (45, 52) ; les `+` restent dans la note de la série |
| `a > b`, `-> b`, `> dégressive` | Série dégressive (enchaînée sans repos) ; sans valeur : série vide à compléter |
| `15x 39+ 45+ 52+` | Nombres nus : mêmes reps que la série précédente (**à vérifier**) |
| `slow`, `very slow`, `tempo`, `max`, `squeeze`, `unilatéral`, `myo`, `explosif`, `aide`, `excentrique`, `iso`, `A MONTER` | Tags de série (`A MONTER` = objectif de progression) |
| `pdc` dans le nom | Poids du corps : `x12` = 12 reps |
| `Superset …`, `-> Nom` | À enchaîner avec l'exo précédent |
| `OU` | L'exo suivant est une **alternative** du précédent (même créneau de playlist) |
| `ALTERNATIVE : (réglage) : …` | Même exo que le précédent, autre réglage (**à vérifier**) |
| `---- 13/12/2025 ----` | Date d'une séance |
| `LEGS`, `PUSH`… (majuscules) | Section de premier niveau (nouveau bloc) |
| `--- BICEPS ---`, `Triceps intensive :` | Sous-section |
| `=> …` après un séparateur | Principe général ; collé à un exo : note de cet exo |
| ` - ` entre deux exos | Deux exos collés sur une ligne → séparés |

## 3. Modèle de données

- **Exercise** : nom (anglais), alias, muscle principal, **muscles secondaires**, matériel, poids du corps, `weightSteps` (échelons ; `null` = poids libre), **objectif de charge** (`goalKg`, optionnel), dernier réglage, lien bibliothèque, **description** (la sienne, sinon celle de la bibliothèque) et image. Ids déterministes (`lib-…`, `ex-…`) → import idempotent.
- **Playlist** : gabarit fixe = liste ordonnée de **créneaux** ; un créneau = exo principal + alternatives (`OU`) + drapeau superset + **séries de référence** facultatives (`references`, une par exo du créneau) ; **tags de muscles** (`muscles`, `null` = déduits des exos).
- **Run** : une course (date, distance, durée, note), table à part.
- **Plan** : gabarit de semaine (lundi → dimanche → playlists) + ajustements par date qui ne modifient jamais le gabarit + **jours d'entraînement** (`defaultDays`, `weekDays` par lundi de semaine) + **objectif de courses** (`weeklyRuns`). Enregistré localement, validé (7 jours, dates réelles, lundis réels, jours 0-6 triés sans doublon, playlists existantes), purgé de lui-même (playlists disparues, semaines passées).
- **Session** : copie modulable d'une playlist (alternative choisie, exos ajoutés/retirés, superset), date (ou `null` = historique sans date), heures de début/fin, notes, **note pour la prochaine séance** (séance et exo), **salle** (`gym`), `position` = exo affiché tant que la séance est en cours.
- **SetEntry** : warm-up/travail, poids, reps (ou fourchette), approx, dégressive, tags, note.
- **BodyEntry** : une mesure par jour (`body-AAAA-MM-JJ`), poids facultatif et tours en cm.
- **Meal** : date, heure, cases cochées, nom facultatif (repas habituel), photo facultative. La photo est redessinée à 900 px maximum avant d'être enregistrée (WebP, ou JPEG si le téléphone n'écrit pas le WebP), ce qui retire aussi le lieu et les autres données cachées ; elle est effacée avec son repas. `detail` et `product` sont facultatifs. Sans photo, un repas habituel montre la dernière du même nom.
- **Friend** : la dernière carte reçue d'une personne, reconnue par un identifiant au hasard (200 au plus). **Profile** (table `meta`, dans la sauvegarde) : mon identifiant, mon pseudo, mon barème, mon secret du serveur d'amis s'il y en a un, et les détails du profil. Sa photo est dans `media`, une seule à la fois. En restauration par fusion, le téléphone garde ce qu'il a et le fichier remplit le reste ; sans pseudo sur le téléphone, l'identité vient du fichier. Un ami du serveur a une `key`, l'empreinte de son secret : la connaître vaut une invitation, elle n'est donc montrée à personne d'autre.
- **Session.partners** : les autres personnes présentes (9 au plus), leur poids total ou `null`, leur lien avec un ami, et sa séance de ce jour-là (`workout` : durée, séries, volume, meilleure série de 20 exos au plus) gardée sur le téléphone. Absent = séance en solo. **Session.without** : amis retirés à la main, qui n'y reviennent pas tout seuls.
- **Intake** : compléments d'un jour (`intake-AAAA-MM-JJ`), créatine et whey.
- **Réglages de l'appareil** (thème, chrono, barres, dates de sauvegarde, blocs de l'accueil, **clé Claude**, **clé Lyfta**) : table `meta`, hors sauvegarde.
- **Media** : image d'exo (JPEG/PNG/WebP/GIF, 1,5 Mo max, reconnue par sa signature, jamais de SVG). Conservé pour d'éventuelles images personnelles, mais non mis en avant : les illustrations viennent de l'appli.
- **Sauvegarde** : JSON **version 17** (exos, playlists, séances, images, planning, courses, chaussures, mensurations, repas, compléments, amis, profil et salles ; 60 Mo max, dont 45 Mo d'images : au-delà, les photos de repas les plus anciennes restent sur le téléphone et l'appli dit combien ; une fusion ne les efface pas ; les fichiers v3 à v14 restent lisibles, les v3 passent par le nettoyage des noms), validée comme une entrée non fiable (schéma strict, références, tailles, aucune clé piégée).
- Charge = le poids saisi (plus de calcul de poids poulie).

### Descriptions et images d'exercices

- Le texte d'exécution (étapes) et les muscles secondaires viennent de [free-exercise-db](https://github.com/yuhonas/free-exercise-db), **domaine public (Unlicense)**, pour la plupart des exos (`scripts/build-exercise-info.mjs`). Ceux que cette base ne décrit pas portent leur propre texte dans `scripts/exercise-map.json`.
- **Corps debout et habits** : `scripts/build-body.mjs` fabrique le clip `body` (un groupe par muscle, ordre d'`ALL_MUSCLES`) ; `src/player/wardrobe.ts` taille les habits sur le corps, aucun fichier en plus à télécharger ; `src/ui/lib/player.ts` est la seule porte d'entrée du lecteur.
- **Modèles 3D** : `scripts/models-map.json` relie chaque exo à un clip ; `scripts/build-models.mjs <dépôt>` ajoute ce qui manque (clips réduits au bon mouvement, 63 Mo au total, chargés exo par exo) et `scripts/render-thumbs.mjs` photographie les vignettes. Les premiers clips viennent de la version 1 de la source, retirée depuis ; les 95 suivants de sa version 2, dont les machines sont en plusieurs pièces (`pieces`, `rigid`). Lecteur repris dans `src/player/`, chargé après l'affichage de l'accueil ou à l'ouverture d'une fiche ; les modèles vus restent disponibles hors ligne. Approximations : EZ bar curl montré avec une barre droite, Smith machine Romanian deadlift montré à la barre libre ; Incline dumbbell shrug n'a pas de modèle.

## 4. Règles d'import

1. **Dictionnaire** : un exo par nom normalisé (casse, accents, espaces). Les noms de l'utilisateur sont conservés ; la bibliothèque (~100 exos, noms FR/EN) apporte muscle et matériel.
2. **Playlists** : **une par document**, sans tenir compte des dates : union dédoublonnée des exos dans l'ordre de première apparition (un `OU` = un seul créneau). La section **LEGS** (anciennes notes) n'alimente aucune playlist mais reste dans l'historique.
3. **Historique** : un bloc = une séance. Sans date → on la laisse sans date (ordre du carnet, hors courbes temporelles).
4. **Noms** : un exo reconnu par la bibliothèque prend son **nom anglais** (le nom du carnet reste en alias) ; un exo inconnu garde le nom du carnet. Pour les 7 carnets d'origine, `src/domain/import/cleanup.ts` rattache chaque nom personnel à l'exo standard et **retire les noms qui ne décrivent aucun exo connu** (leurs séries deviennent une note de la séance). La même fonction met à jour, une seule fois, les téléphones déjà remplis (`repo.migrate`) : les séries saisies dans l'appli sont toujours gardées.
5. **Revue** : lignes ambiguës, lignes de suite, textes orphelins, quasi-doublons (alias compris), noms ambigus (`Smith` en jambes et en trapèzes), exos sans muscle. `Hip addiction` est fusionné en `Hip adduction` (alias). Les anciennes données des jambes restent lisibles et à compléter à la main.
6. **Non destructif** : réimporter n'écrase jamais ce que l'utilisateur a modifié.

## 5. Progression

Double progression : on vise le haut de la fourchette de reps sur toutes les séries, puis on monte la charge d'un pas (échelon suivant du stack pour poulies/machines, 2,5 kg barre, 2 kg haltères). Le tag « to increase » (`A MONTER` dans le carnet) force la montée. Aucune règle liée au ressenti.

## 6. Écrans V1

- **Accueil** : prochaine séance (la choisir, la raccourcir, la démarrer), semaine en cours avec **quota de séances**, badges par muscle, repas, course, poids, muscles à faire, pousser / tirer, dernière séance, exos à monter ou bloqués, **objectifs de charge**.
- **Planning** : séances par jour de la semaine, ajustables semaine par semaine (déplacer sans toucher au gabarit) ; **jours d'entraînement choisis chaque semaine**.
- **Séance en cours** : un exo par écran, figure en gros plan ; ses séries en pastilles, reps à la roulette, poids sur la pile, la barre ou au clavier, un bouton pour valider. « Dernière » (de la salle choisie, sinon d'une autre, qui est nommée), objectif, note, réglage, warm-up, remplacer, ajouter ou retirer un exo, superset, liste des exos de la séance. **« Reprendre » revient à l'exo où l'on en était** ; un exo fini propose le suivant.
- **Pendant la séance** (ou en corrigeant une séance) : maintenir un trait de la barre des exos puis le glisser change l'ordre ; le nom de l'exo s'affiche, l'exo ouvert reste ouvert
- **Playlists** : créer, renommer, réordonner (**appui long sur une ligne puis glisser**, ou Move up / Move down), superset, **alternative `OU` choisie parmi les exos existants (défaut modifiable)**, ajouter un exo (de la base ou à créer) ; ajouter des exos pendant la séance sans modifier le gabarit.
- **Ajouter un exo** : la feuille prend toute la hauteur et se range au-dessus du clavier (`visualViewport`), les résultats restent visibles ; faire défiler ou valider range le clavier.
- **Dictionnaire** : recherche (sans « nombre × nombre »), **en anglais et en français quelle que soit la langue de l’appli** (`exercise-search.ts`, noms français dans `search-terms.fr.ts`, muscle et matériel compris, faute de frappe tolérée), **filtre par muscle uniquement**, vignettes illustrées, fiche avec description, illustration, schéma des muscles, **objectif de charge** et sa progression, ajout manuel d'un exo.
- **Historique** : séances datées avec un **récap** (durée, séries, volume, muscles, records, évolution vs séance précédente de la même playlist), note pour la prochaine fois, filtre par playlist ou tout l'historique ; graphiques par exo, volume et séries par semaine, équilibre musculaire — **cliquables** vers le récap des séances.
- **Machine prise** (« Remplacer » pendant la séance) : alternatives `OU` de la playlist, puis 3 exos du même muscle avec leur dernier poids (déjà faits d'abord, puis autre matériel). Séries déjà notées : elles restent, le remplaçant vient juste après.
- **Courses** (`#/runs`) : allure des 4 dernières semaines et écart avec les 4 d'avant, graphique d'allure, km par semaine, records (dès 3 km pour l'allure), fiche d'une course.
- **Annuler une séance** : depuis l'accueil, la playlist, ou « Finir » dans la séance ; on dit combien de séries seront effacées. L'effacement passe après les écritures en attente (`dropSession`), la séance ne peut pas revenir.
- **Analyse des courses** (`run-insights.ts`) — un bloc sans assez de courses ne s'affiche pas : **cardio égal** (allure × cœur ÷ cœur habituel, courses à ±15 % de ce cœur, 3 km ou plus) ; **temps estimés** 5 et 10 km (Riegel, exposant 1,06, 90 derniers jours) et meilleur temps couru ; **régularité** (première moitié contre seconde, ±2,5 % = régulière, courses très vallonnées écartées, dès 3 courses) ; **lendemain de jambes** (3 séries de jambes ou plus la veille, contre jambes reposées depuis 2 jours, dès 3 courses de chaque sur 6 mois).
- **Chaussures** : km de chaque paire (déjà faits + courses), à changer à 700 km par défaut ; la dernière paire portée est proposée ; l'import Strava lit la paire de chaque course.
- **Objectif de course** (`race-goal.ts`, dans le planning) : 5 km, 10 km, semi ou marathon, un temps, une date facultative. L'estimation (même calcul que « Temps estimés ») est refaite à la fin de chacune des 12 dernières semaines ; il faut une course d'au moins distance ÷ 2,5.
- **Séance courte** (`short-session.ts`) : 20, 30, 45 ou 60 min (10 % de marge). Durée d'un exo = ses séries de la dernière fois × le rythme réel des 10 dernières séances (3 min par série sinon). Gardés d'abord : un exo par muscle, puis plusieurs muscles à la fois, puis un objectif, puis l'ordre de la playlist. La liste se corrige à la main, la playlist ne change pas.
- **Warm-up** : la pastille ajoute une série vide avant les séries de travail. **Aucun poids proposé** (ni calculé, ni celui de la dernière fois, ni objectif) : « – » tant qu'on n'a rien choisi, et la série se valide aussi sans poids.
- **Semaine légère** (`light-week.ts`, `plan.lightWeeks`) : proposée quand 3 exos ou plus stagnent, après 3 semaines d'entraînement d'affilée, jamais à moins de 5 semaines de la précédente ; « Pas maintenant » = silence 2 semaines. Mêmes poids, moitié moins de séries. Ces séances ne comptent pas dans la stagnation.
- **Force selon le poids** (`relative-strength.ts`) : meilleur 1RM estimé des 6 dernières semaines ÷ poids du corps, comparé à 3 mois plus tôt avec le poids de l'époque (pesée à 60 jours au plus). Séances datées seulement ; lesté au poids du corps, le corps compte aussi.
- **Import Strava** : pas de connexion directe (l'API demande un abonnement Strava et une clé secrète, donc un serveur). On lit l'archive officielle (`activities.csv` par position de colonne, car ses titres suivent la langue du compte ; heures en UTC) ou un `.gpx`. Dédoublonnage par identifiant, heure de départ, puis jour + distance. **Le trajet GPS n'est jamais gardé.**
- **Import Lyfta** (`domain/lyfta.ts`, `data/lyfta-server.ts`, `server/lyfta.ts`) : l'API de Lyfta se lit par un relais du serveur (`POST /v1/lyfta`), en lecture seule et à une seule adresse ; la clé reste sur le téléphone, le serveur la passe sans la garder ni l'écrire. Séances, durées et unité (kg ou livres) ; séries non faites écartées ; warm-up, dégressive, excentrique, échec, unilatéral et myo-reps gardés. Chaque nom est rattaché à un exo de l'appli ; dans le doute il est montré « À vérifier », et un choix fait à la main est retenu comme autre nom de l'exo. Relire ne crée pas de doublon (`lyfta-<id>`, ou même jour et même titre). Le format vient de clients publics de l'API : il n'a **pas été essayé sur un vrai compte**. Le CSV accepte plusieurs titres de colonnes et formats de date.
- **Partage Android** (`share_target`) : reçu par `public/share-target.js` dans le service worker, puis écran `#/shared`. Une photo ouvre une fiche repas, un fichier Strava ouvre l'import ; rien n'est enregistré sans validation.
- **Année** (`#/year/2026`) : une case par jour, à la couleur de la playlist (violet tant qu'aucune playlist n'a de couleur, gris pour une séance sans couleur), et course (rond) ; séances de l'année par playlist ; toucher un mois ouvre son bilan.
- **Fin de séance** : chaque exo face à la même playlist d'avant (carnets compris) : écart de la meilleure série de travail, en kilos, sinon en reps, sinon « Pareil » ; un exo absent la dernière fois est dit.
- **Séance oubliée** (Historique) : jour passé + playlist, puis les séries comme d'habitude. Pas d'heure de départ, donc ni durée ni chronomètre ; « Last » et les records ne regardent que ce qui était connu ce jour-là. Refusée tant qu'une séance est en cours.
- **Corps de la semaine** (accueil) : mannequin debout de face et de dos, muscles d'autant plus violets qu'ils ont été travaillés (1, 2, 3 séances et plus). Sans 3D, la liste reste.
- **Pousser / tirer** (accueil) : séries de travail sur quatre semaines, selon le muscle principal. Pousser : pecs, épaules avant et côtés, triceps. Tirer : dorsaux, haut du dos, trapèzes, arrière d'épaule, biceps.
- **Mon personnage** (`#/outfit`) : tête (six chevaux, une otarie, un pied-de-biche rouge, un poulet, ou la tête humaine), peau, haut, bas, chaussures, couvre-chef, accessoires et couleurs ; vaut pour tous les exos. Réglage de l'appareil, hors sauvegarde. Les vignettes habillées sont photographiées sur le téléphone, une par une, pour les exos affichés, et gardées dans le cache `outfit-v1`.
- **Badges de grade** (`public/badges`, hors ligne) : cinq sculptures, une par groupe de muscles, seize grades chacune ; un cheval de métal sort d'un disque de fonte. La matière change à chaque palier. Toujours à côté du nom du grade.
  - **16 badges différents** : de III à I, chacun garde ce qu'il avait, prend un disque de plus sur la barre et un ornement. Bronze : bride, chaîne. Argent : lauriers, haltères. Or : armure de tête, couronne. Platine : grandes ailes, auréole. Diamant : géode sous la barre, gemmes en orbite. Licorne : tout réuni.
  - **À faire tourner** sur « Mes grades » : glisser de côté le tourne sans fin, avec de l'élan ; il reste où il s'arrête. Au dos : WE GO GYM, le chiffre de la division, une étoile par palier. Glisser vers le haut fait défiler la page.
  - Toucher un palier de l'échelle ouvre ses trois badges et les poids à soulever.
  - Le personnage est un vrai volume, posé sur un **socle fixé au disque** (les pieds sur une marche pour les jambes), tête de trois quarts. Il ne touche ni la plaque ni l'anneau, ne passe jamais derrière et, de face, tient dans le bord de l'anneau, haltères et barre compris. Le cou part du milieu des épaules et s'enfonce dedans, et la tête tourne autour de lui. Seules la corne, la couronne et l'auréole peuvent monter plus haut. `badge.py check` le vérifie sur les 30 pièces avant chaque rendu.
  - Les grands badges et la 3D ont dans leur adresse une empreinte de `public/badges` (`src/badge/url.ts`) : quand ils changent, le téléphone prend tout de suite les nouveaux et efface les anciens.
  - Ailleurs (accueil, listes, amis) l'image fixe suffit ; elle reste aussi quand la 3D n'est pas disponible.
- **Mes grades** (`#/rank`, un muscle : `#/rank/legs`) : le badge du muscle à faire tourner, le chemin jusqu'à la marche suivante, la série qui le donne, les kilos qui manquent et ses autres exos ; les cinq muscles en rang. Historique entier, carnets compris (sans date : poids de la première pesée). 12 reps au plus ; ni échauffement, ni excentrique, ni série assistée. Aussi sur l'accueil, la fiche d'un exo et en fin de séance (« Nouveaux grades »).
- **À plusieurs** (fin de séance) : qui était là, le poids total de chacun, et le total ensemble quand tous sont connus. Un ami qui a partagé sa séance du même jour a son poids déjà rempli. Ses stats s'affichent à côté des miennes : durée, séries, volume, et la meilleure série de chaque exo en commun ; toucher son nom montre toute sa séance.
- **Profil** (`#/profile`) : photo, pseudo, description, badges, totaux (séances, tonnes, km), puis les détails remplis. On y entre par le rond en haut de l'accueil, les réglages ou sa ligne du classement. « Modifier » ouvre le formulaire (`#/profile/edit`) : rien n'est enregistré avant « Enregistrer », et une mise à jour de l'appli attend la fin de la saisie.
- **Amis** (`#/friends`) : classement par muscle ou par volume de la semaine, face à face muscle par muscle, séances faites ensemble. Un lien reçu montre la carte, rien n'est gardé sans validation. Sur un téléphone neuf, ouvrir le lien d'un ami démarre l'appli vide, sans les carnets embarqués.
- **Amis en direct** (avec le serveur) : ouvrir le lien suffit, chacun apparaît chez l'autre. Ajouter un ami à sa séance y met ses stats du même jour (les heures décident s'il en a fait deux), et m'ajoute à la sienne. Mise à jour à l'ouverture, au retour dans l'appli, quand mes stats changent, et en arrivant sur l'historique ou les amis. Envoyé : prénom, grades, semaine, séances datées des 45 derniers jours (sans notes ni réglages). « Arrêter le partage » et « Effacer toutes mes données » effacent tout du serveur.
- **Import** : revue des lignes douteuses.
- **Réglages** : langue, apparence, couleurs, sauvegarde/restauration (images incluses).
- Pas d'onglet « Progrès » dédié pour l'instant (idée gardée).

## 7. Feuille de route

1. ✅ Cadrage
2. ✅ Domaine : parseur, importeur, bibliothèque (descriptions, muscles secondaires), stats, progression, persistance, sauvegarde (images), planning, séance modulable, récap, résumé d'accueil, séries de graphiques
3. ✅ Charte (aujourd'hui **H « Plaques et studio »**), jour et nuit ; ✅ modèles 3D des exos
3b. ✅ Domaine : échelons de poids (stack Basic-Fit, haltères), objectifs par échelon, plus de `+` poids poulie, aperçu de la prochaine séance, réglage machine éditable
4. ✅ UI de la V1 (React, 6 écrans + import + réglages, composants testés)
5. ✅ E2E mobile (Playwright : parcours, hors-ligne, aucune requête externe, accessibilité axe) ; CI ; publication sur le VPS ; Lighthouse et tests visuels : plus tard
6. ✅ Same as last, disques, records, chrono, bilan du mois, corps, rappel de sauvegarde, raccourcis
6b. ✅ Français / anglais, apparence claire par défaut, masque de cheval
7. ✅ Journal photo des repas ; analyse par Claude, scan Open Food Facts, créatine et whey
8. ✅ Sauvegarde envoyée en un geste, bilan de la semaine, stagnation, accueil à la main
9. ✅ Machine prise, partage d'une photo vers l'appli, écran Courses, import Strava par fichier, calendrier de l'année
10. ✅ Annuler une séance ; courses : cardio égal, 5 et 10 km, régularité, lendemain de jambes, chaussures
11. ✅ Objectif de course, séance courte, semaine légère, force selon le poids
12. ✅ Graphiques revus : escalier de records, tendance, dates réelles, lecture au doigt, barres avec valeurs
13. ✅ Sauvegarde Google Drive
14. ✅ Personnage à habiller, corps de la semaine, pousser / tirer, comparaison en fin de séance, année en couleurs, séance oubliée
15. ✅ Grades selon le poids du corps, séances à plusieurs, amis par lien ou QR code
16. ✅ Serveur d'amis : en service sur le VPS, derrière un tunnel Cloudflare
17. ✅ Badges de grade en 3D, « la corne pousse »
18. ✅ Badges à faire tourner, un ornement de plus par division
19. ✅ Profil : pseudo, photo, description et détails
20. ✅ Thèmes de couleurs, et sa photo dans le classement
21. ✅ Refonte : plaques et disques, zoom studio, accueil en affiche (remplacé depuis par l'encadré de couleur)
22. ✅ Salles (Basic-Fit, On Air, les siennes) et poids libre
23. ✅ Un badge par muscle

## 8. Questions ouvertes

- **Machines à pas différent** (hip abduction / adduction, butterfly, seated row : environ 6,6 kg) : traitées en poids libre faute d'échelle connue ; une échelle propre à chaque machine est possible (`setWeightSteps`).
- Playlist WE GO GYM de 21 exos à scinder.
- **Import .docx** : lecture testée sur des .docx fabriqués ; les 7 originaux n'étaient pas disponibles, les carnets sont donc testés sur leur transcription texte (`fixtures/notes`). Le .txt est aussi accepté.
