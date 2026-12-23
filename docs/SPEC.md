# WE GO GYM — Spécification V1

Carnet d'entraînement **local-first** (PWA) pour remplacer le bloc-notes : saisir ses séries vite en salle, retrouver ce qu'on a fait la dernière fois, savoir quand monter la charge, et suivre sa progression. La nutrition arrive en phase 2.

## 1. Décisions validées

| Sujet | Décision |
|---|---|
| Plateforme | PWA installable, fonctionne hors-ligne |
| Données | Local d'abord (IndexedDB). Export/import JSON. Synchro cloud : plus tard |
| Import | **Premier lancement : les 7 carnets embarqués sont importés automatiquement** (une seule fois, `src/seed.ts`) ; import manuel toujours possible. Les 7 carnets (.docx) → dictionnaire d'exos, playlists, historique daté, avec écran de vérification |
| `+` | **Supprimé** : plus de poids poulie. Un `+` dans un carnet reste seulement dans la note de la série |
| Échelons de poids | Chaque exo à poulie / machine / haltères a une échelle (`weightSteps`) : stack Basic-Fit 4,5 → 91 kg, haltères de 2 en 2 kg de 10 à 50 kg, `null` = poids libre. Charge conseillée, objectif et graphique suivent les échelons |
| Lecture | `1x 12 (39+)` = 12 reps à 39+ kg (ancien style) ; `1x 40 (6)` = 40 kg × 6 reps (récent) |
| V1 | Dictionnaire (image, description, muscles, machine / poulie / poids), playlists modulables, **planning hebdomadaire**, saisie rapide (séries, dégressives, notes), rappel de la dernière perf, suggestions de progression, accueil avec récap, historique filtrable et graphiques |
| Vocabulaire | **Warm-up** (pas « chauffe »), noms d'exos et de muscles **en anglais** (Bench press, Lats, Rear delts…) |
| Retiré | « Kiff », « douleur » et « ressenti » : supprimés du modèle, de la sauvegarde, de la progression et des écrans |
| Hors V1 | Chrono de repos, nutrition |
| Notation des séries | **Affichage** : un tableau à deux colonnes **REPS** et **WEIGHT** (reps en Inter gras encre, poids en Newsreader brique), repère à gauche (**W** warm-up, **D** drop set, numéro = série de travail), icônes modifier / supprimer à droite ; en texte, `12 reps · 45 kg` (`formatSet`). **Lecture** des carnets : le parseur lit toujours `reps xpoids` (`12 x45`). Jamais de « × » ni de `*` |
| Alternative `OU` | Se choisit **parmi les exos existants** ; la première est l'alternative **par défaut** (un geste pour basculer), modifiable à tout moment — dans la playlist et en séance |
| Séries | Supprimer, modifier, ajouter. L'ajout propose **Warm-up**, **Drop set** ou **Work set**, ajoutés **vides** : aucune charge n'est suggérée ; une série laissée vide est retirée à la fin de la séance. Modifier / supprimer par deux icônes en fin de ligne (pas de glisser) |
| Objectif de charge | Un objectif en kg **par exo**, **toujours sur un échelon** de la machine ; dessiné en **petites barres** (une par échelon, `goalSteps`) sur la fiche et l'accueil, barre continue pour un exo en poids libre |
| Réglage machine | **Vide par défaut** ; un petit `+ Setup` ouvre un champ texte libre (plusieurs réglages possibles, 80 caractères max) ; mémorisé par exo (`setDefaultSetup`) et repris d'une séance à l'autre |
| Jours d'entraînement | **Choisis semaine par semaine** (pas forcément les mêmes) : `defaultDays` (option « Repeat every week ») + `weekDays` par semaine ; l'objectif de séances de la semaine = nombre de jours choisis, sinon séances prévues |
| Course à pied | Suivi à part : sorties (date, distance et durée facultatives), objectif de sorties par semaine (`weeklyRuns`, 1 à 7), ligne **Running** sur l'accueil |
| Accueil | Semaine et jours choisis, **combien de fois chaque muscle est travaillé** cette semaine (points seulement, pas de colonne de séries), course, **les 3 premiers exos de la prochaine séance** (dernières séries, charge conseillée : `nextPreview`), objectifs de charge en barres segmentées |
| Playlists | Créer, modifier, supprimer ; **tags de muscles** modifiables (par défaut déduits des exos) ; trois deltoïdes distincts : Front / Lateral / Rear delts |
| Interface | **Entièrement en anglais** ; sobre : pas de légendes grises, cases vides sans « reps »/« weight », filtre de la liste d'exos par muscle uniquement |
| Graphiques | Cliquables : une barre de semaine ouvre le récap des séances de la semaine ; un point de courbe d'exo ouvre la séance correspondante |
| Illustrations d'exos | **103 illustrations fournies par l'appli, toutes dans le même style** (générées par IA image faute de source publique libre et homogène, fond normalisé), WebP 512 px **embarquées** dans `public/exercises/`, aucun appel réseau à l'exécution |
| Design | Première charte (sombre bleu/violet) **rejetée** : trop « IA ». Directions A (Carnet), B, C proposées, puis D « Carnet clair » (papier crème) puis **E « Brick & Stone »** : accent brique conservé, fond neutre `#F3F3F1` — **palette gardée** ; interface **plate** (sans cartes arrondies) à valider |
| Hébergement | GitHub + GitHub Pages, CI |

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
- **Playlist** : gabarit fixe = liste ordonnée de **créneaux** ; un créneau = exo principal + alternatives (`OU`) + drapeau superset ; **tags de muscles** (`muscles`, `null` = déduits des exos).
- **Run** : une course (date, distance, durée, note), table à part.
- **Plan** : gabarit de semaine (lundi → dimanche → playlists) + ajustements par date qui ne modifient jamais le gabarit + **jours d'entraînement** (`defaultDays`, `weekDays` par lundi de semaine) + **objectif de courses** (`weeklyRuns`). Enregistré localement, validé (7 jours, dates réelles, lundis réels, jours 0-6 triés sans doublon, playlists existantes), purgé de lui-même (playlists disparues, semaines passées).
- **Session** : copie modulable d'une playlist (alternative choisie, exos ajoutés/retirés, superset), date (ou `null` = historique sans date), heures de début/fin, notes, **note pour la prochaine séance** (séance et exo).
- **SetEntry** : warm-up/travail, poids, reps (ou fourchette), approx, dégressive, tags, note.
- **Media** : image d'exo (JPEG/PNG/WebP/GIF, 1,5 Mo max, reconnue par sa signature, jamais de SVG). Conservé pour d'éventuelles images personnelles, mais non mis en avant : les illustrations viennent de l'appli.
- **Sauvegarde** : JSON **version 3** (exos, playlists, séances, images, planning, courses), validée comme une entrée non fiable (schéma strict, références, tailles, aucune clé piégée).
- Charge = le poids saisi (plus de calcul de poids poulie).

### Descriptions et images d'exercices

- Le texte d'exécution (étapes) et les muscles secondaires viennent de [free-exercise-db](https://github.com/yuhonas/free-exercise-db), **domaine public (Unlicense)**, pour ~98 exos de la bibliothèque (`scripts/build-exercise-info.mjs`).
- Ses **images ne sont pas reprises** : leur droit d'auteur n'est pas clair, et les autres sources publiques gratuites sont hétérogènes (styles et licences différents). Les illustrations sont donc **générées dans un style unique** (`scripts/generate-exercise-images.mjs`), converties en petits WebP et embarquées ; un schéma des muscles sollicités accompagne chaque fiche. Tant qu'une illustration n'existe pas pour un exo, le schéma des muscles sert de vignette.

## 4. Règles d'import

1. **Dictionnaire** : un exo par nom normalisé (casse, accents, espaces). Les noms de l'utilisateur sont conservés ; la bibliothèque (~100 exos, noms FR/EN) apporte muscle et matériel.
2. **Playlists** : **une par document**, sans tenir compte des dates : union dédoublonnée des exos dans l'ordre de première apparition (un `OU` = un seul créneau). La section **LEGS** (anciennes notes) n'alimente aucune playlist mais reste dans l'historique.
3. **Historique** : un bloc = une séance. Sans date → on la laisse sans date (ordre du carnet, hors courbes temporelles).
4. **Noms** : un exo reconnu par la bibliothèque prend son **nom anglais** (le nom du carnet reste en alias) ; un exo inconnu garde le nom du carnet.
5. **Revue** : lignes ambiguës, lignes de suite, textes orphelins, quasi-doublons (alias compris), noms ambigus (`Smith` en jambes et en trapèzes), exos sans muscle. `Hip addiction` est fusionné en `Hip adduction` (alias). Les anciennes données des jambes restent lisibles et à compléter à la main.
6. **Non destructif** : réimporter n'écrase jamais ce que l'utilisateur a modifié.

## 5. Progression

Double progression : on vise le haut de la fourchette de reps sur toutes les séries, puis on monte la charge d'un pas (échelon suivant du stack pour poulies/machines, 2,5 kg barre, 2 kg haltères). Le tag « to increase » (`A MONTER` dans le carnet) force la montée. Aucune règle liée au ressenti.

## 6. Écrans V1

- **Accueil** : prochaine séance prévue (et démarrage en un geste), semaine en cours (faites / manquées / à venir) avec **quota de séances**, **muscles travaillés cette semaine** (nombre de séances et de séries, ceux qui restent à faire), volume vs semaine précédente, dernière séance résumée, exos à monter, **objectifs de charge**, records récents.
- **Planning** : séances par jour de la semaine, ajustables semaine par semaine (déplacer sans toucher au gabarit) ; **jours d'entraînement choisis chaque semaine**.
- **Séance en cours** : exos de la playlist, alternative `OU` par défaut en un geste (ou autre exo existant), superset, ajout/retrait d'un exo, **modifier / supprimer / ajouter une série** (Warm-up, Drop set ou Work set, vides ; glisser à droite = supprimer, à gauche = modifier), notes, rappel `LAST 12 *45+ | 11 *45+` (les 1-2 plus lourdes séries de travail de la dernière séance), objectif de charge.
- **Playlists** : créer, renommer, réordonner, superset, **alternative `OU` choisie parmi les exos existants (défaut modifiable)**, ajouter un exo (de la base ou à créer) ; ajouter des exos pendant la séance sans modifier le gabarit.
- **Dictionnaire** : recherche (sans « nombre × nombre »), **filtre par muscle uniquement**, vignettes illustrées, fiche avec description, illustration, schéma des muscles, **objectif de charge** et sa progression, ajout manuel d'un exo.
- **Historique** : séances datées avec un **récap** (durée, séries, volume, muscles, records, évolution vs séance précédente de la même playlist), note pour la prochaine fois, filtre par playlist ou tout l'historique ; graphiques par exo, volume et séries par semaine, équilibre musculaire — **cliquables** vers le récap des séances.
- **Import** : revue des lignes douteuses.
- **Réglages** : sauvegarde/restauration (images incluses).
- Pas d'onglet « Progrès » dédié pour l'instant (idée gardée).

## 7. Feuille de route

1. ✅ Cadrage
2. ✅ Domaine : parseur, importeur, bibliothèque (descriptions, muscles secondaires), stats, progression, persistance, sauvegarde (images), planning, séance modulable, récap, résumé d'accueil, séries de graphiques
3. ✅ Charte **E « Brick & Stone »** en **cartes arrondies** (la version plate a été rejetée) ; ✅ 103 illustrations d'exos dans un style unique, embarquées (28 masquées en attendant leur régénération)
3b. ✅ Domaine : échelons de poids (stack Basic-Fit, haltères), objectifs par échelon, plus de `+` poids poulie, aperçu de la prochaine séance, réglage machine éditable
4. ✅ UI de la V1 (React, 6 écrans + import + réglages, composants testés)
5. ✅ E2E mobile (Playwright : parcours, hors-ligne, aucune requête externe, accessibilité axe) ; CI ; publication GitHub Pages (workflow prêt, à activer dans les réglages du dépôt) ; Lighthouse et tests visuels : plus tard
6. Phase 2 : nutrition

## 8. Questions ouvertes

- **Machines à pas différent** (hip abduction / adduction, butterfly, seated row : environ 6,6 kg) : traitées en poids libre faute d'échelle connue ; une échelle propre à chaque machine est possible (`setWeightSteps`).
- Playlist WE GO GYM de 29 créneaux à scinder ; exos Smith / sans muscle à compléter.
- **Illustrations : 28 masquées** (`"redraw": true` dans `public/exercises/manifest.json`) car fausses ou mal dessinées ; la régénération Gemini est bloquée tant que les crédits API sont épuisés (HTTP 402). Les prompts sont déjà améliorés (`scripts/generate-exercise-images.mjs`) : relancer `NODE_USE_ENV_PROXY=1 node scripts/generate-exercise-images.mjs --only <slugs> --force` puis `python3 -I scripts/optimize-exercise-images.py --only <slugs>` (le drapeau `redraw` disparaît tout seul).
- **Import .docx** : lecture testée sur des .docx fabriqués ; les 7 originaux n'étaient pas disponibles, les carnets sont donc testés sur leur transcription texte (`fixtures/notes`). Le .txt est aussi accepté.
