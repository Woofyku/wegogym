# WE GO GYM — Spécification V1

Carnet d'entraînement **local-first** (PWA) pour remplacer le bloc-notes : saisir ses séries vite en salle, retrouver ce qu'on a fait la dernière fois, savoir quand monter la charge, et suivre sa progression. La nutrition arrive en phase 2.

## 1. Décisions validées

| Sujet | Décision |
|---|---|
| Plateforme | PWA installable, fonctionne hors-ligne |
| Données | Local d'abord (IndexedDB). Export/import JSON. Synchro cloud : plus tard |
| Import | Les 7 carnets (.docx) → dictionnaire d'exos, playlists, historique daté, avec écran de vérification |
| `+` | **Poids poulie** ≈ **2,3 kg** par `+` (`++` = 4,6 kg), réglable par exo |
| Lecture | `1x 12 (39+)` = 12 reps à 39+ kg (ancien style) ; `1x 40 (6)` = 40 kg × 6 reps (récent) |
| V1 | Dictionnaire (image, description, muscles, machine / poulie / poids), playlists modulables, **planning hebdomadaire**, saisie rapide (séries, dégressives, notes), rappel de la dernière perf, suggestions de progression, accueil avec récap, historique filtrable et graphiques |
| Vocabulaire | **Warm-up** (pas « chauffe »), **poids poulie** (pas « micro-disque »), noms d'exos et de muscles **en anglais** (Bench press, Lats, Rear delts…) |
| Retiré | « Kiff », « douleur » et « ressenti » : supprimés du modèle, de la sauvegarde, de la progression et des écrans |
| Hors V1 | Chrono de repos, nutrition |
| Design | Première charte (sombre bleu/violet) **rejetée** : trop « IA ». Trois directions plus sobres proposées, à choisir avant de coder l'UI |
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
| `45+`, `52++` | Micro-disques (2,3 kg chacun) |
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

- **Exercise** : nom (anglais), alias, muscle principal, **muscles secondaires**, matériel, poids du corps, `plusKg`, dernier réglage, lien bibliothèque, **description** (la sienne, sinon celle de la bibliothèque) et **image** ajoutée à la main. Ids déterministes (`lib-…`, `ex-…`) → import idempotent.
- **Playlist** : gabarit fixe = liste ordonnée de **créneaux** ; un créneau = exo principal + alternatives (`OU`) + drapeau superset.
- **Plan** : gabarit de semaine (lundi → dimanche → playlists) + ajustements par date qui ne modifient jamais le gabarit.
- **Session** : copie modulable d'une playlist (alternative choisie, exos ajoutés/retirés, superset), date (ou `null` = historique sans date), heures de début/fin, notes, **note pour la prochaine séance** (séance et exo).
- **SetEntry** : warm-up/travail, poids, `+` (poids poulie), reps (ou fourchette), approx, dégressive, tags, note.
- **Media** : image d'exo (JPEG/PNG/WebP/GIF, 1,5 Mo max, reconnue par sa signature, jamais de SVG).
- Charge réelle = `poids + (nb de +) × plusKg`.

### Descriptions et images d'exercices

- Le texte d'exécution (étapes) et les muscles secondaires viennent de [free-exercise-db](https://github.com/yuhonas/free-exercise-db), **domaine public (Unlicense)**, pour ~98 exos de la bibliothèque (`scripts/build-exercise-info.mjs`).
- Ses **images ne sont pas reprises** : leur droit d'auteur n'est pas clair. L'app propose à la place d'ajouter sa propre image/GIF (stockée localement, incluse dans la sauvegarde) et un schéma des muscles sollicités.

## 4. Règles d'import

1. **Dictionnaire** : un exo par nom normalisé (casse, accents, espaces). Les noms de l'utilisateur sont conservés ; la bibliothèque (~100 exos, noms FR/EN) apporte muscle et matériel.
2. **Playlists** : **une par document**, sans tenir compte des dates : union dédoublonnée des exos dans l'ordre de première apparition (un `OU` = un seul créneau). La section **LEGS** (anciennes notes) n'alimente aucune playlist mais reste dans l'historique.
3. **Historique** : un bloc = une séance. Sans date → on la laisse sans date (ordre du carnet, hors courbes temporelles).
4. **Noms** : un exo reconnu par la bibliothèque prend son **nom anglais** (le nom du carnet reste en alias) ; un exo inconnu garde le nom du carnet.
5. **Revue** : lignes ambiguës, lignes de suite, textes orphelins, quasi-doublons (alias compris), noms ambigus (`Smith` en jambes et en trapèzes), exos sans muscle. `Hip addiction` est fusionné en `Hip adduction` (alias). Les anciennes données des jambes restent lisibles et à compléter à la main.
6. **Non destructif** : réimporter n'écrase jamais ce que l'utilisateur a modifié.

## 5. Progression

Double progression : on vise le haut de la fourchette de reps sur toutes les séries, puis on monte la charge d'un pas (`+` pour poulies/machines, 2,5 kg barre, 2 kg haltères). `A MONTER` force la montée. Aucune règle liée au ressenti.

## 6. Écrans V1

- **Accueil** : prochaine séance prévue (et démarrage en un geste), semaine en cours (faites / manquées / à venir), volume vs semaine précédente, dernière séance résumée, exos à monter, records récents.
- **Planning** : séances par jour de la semaine, ajustables semaine par semaine (déplacer sans toucher au gabarit).
- **Séance en cours** : exos de la playlist, choix de l'alternative `OU`, superset, ajout/retrait d'un exo ou d'une série, dégressive, notes, muscles travaillés, dernière séance de l'exo bien présentée, suggestion de charge.
- **Playlists** : créer, éditer, alternatives, superset ; ajouter des exos et muscles pendant la séance sans modifier le gabarit.
- **Dictionnaire** : recherche (sans « nombre × nombre »), filtres muscle / **Machine · Poulie · Poids libres**, fiche avec description, image ou schéma des muscles, ajout manuel d'un exo et d'une image.
- **Historique** : séances datées avec un **récap** (durée, séries, volume, muscles, records, évolution vs séance précédente de la même playlist), note pour la prochaine fois, filtre par playlist ou tout l'historique ; graphiques par exo, volume et séries par semaine, équilibre musculaire.
- **Import** : revue des lignes douteuses.
- **Réglages** : sauvegarde/restauration (images incluses), valeur du poids poulie `+`.
- Pas d'onglet « Progrès » dédié pour l'instant (idée gardée).

## 7. Feuille de route

1. ✅ Cadrage
2. ✅ Domaine : parseur, importeur, bibliothèque (descriptions, muscles secondaires), stats, progression, persistance, sauvegarde (images), planning, séance modulable, récap, résumé d'accueil, séries de graphiques
3. ⏳ Charte graphique et maquettes (**3 directions sobres à choisir**)
4. UI de la V1 (TDD + composants testés)
5. E2E mobile, Lighthouse, tests visuels, publication GitHub Pages
6. Phase 2 : nutrition

## 8. Questions ouvertes

Voir le message de livraison de la session (choix de la charte, playlist WE GO GYM de 29 créneaux à scinder, exos Smith / sans muscle à compléter).
