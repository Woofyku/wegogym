# WE GO GYM — Spécification V1

Carnet d'entraînement **local-first** (PWA) pour remplacer le bloc-notes : saisir ses séries vite en salle, retrouver ce qu'on a fait la dernière fois, savoir quand monter la charge, et suivre sa progression. La nutrition arrive en phase 2.

## 1. Décisions validées

| Sujet | Décision |
|---|---|
| Plateforme | PWA installable, fonctionne hors-ligne |
| Données | Local d'abord (IndexedDB). Export/import JSON. Synchro cloud : plus tard |
| Import | Les 7 carnets (.docx) → dictionnaire d'exos, playlists, historique daté, avec écran de vérification |
| `+` | Micro-disque ≈ **2,3 kg** par `+` (`++` = 4,6 kg), réglable par exo |
| Lecture | `1x 12 (39+)` = 12 reps à 39+ kg (ancien style) ; `1x 40 (6)` = 40 kg × 6 reps (récent) |
| V1 | Dictionnaire, playlists, saisie rapide, rappel de la dernière perf, suggestions de progression, graphiques et records, notes et ressenti (kiff / douleur) |
| Hors V1 | Chrono de repos, nutrition |
| Design | Sombre + bleu/violet ; maquettes validées avant de coder l'UI |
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

- **Exercise** : nom, alias, muscle, matériel, poids du corps, `plusKg`, dernier réglage, lien bibliothèque. Ids déterministes (`lib-…`, `ex-…`) → import idempotent.
- **Playlist** : liste ordonnée de **créneaux** ; un créneau = exo principal + alternatives (`OU`) + drapeau superset.
- **Session** : date (ou `null` = historique sans date), titre, exos réalisés (réglage, séries, notes), ressenti `{kiff 1-5, douleur 0-5}`.
- **SetEntry** : chauffe/travail, poids, `+`, reps (ou fourchette), approx, dégressive, tags, note.
- Charge réelle = `poids + (nb de +) × plusKg`.

## 4. Règles d'import

1. **Dictionnaire** : un exo par nom normalisé (casse, accents, espaces). Les noms de l'utilisateur sont conservés ; la bibliothèque (~100 exos, noms FR/EN) apporte muscle et matériel.
2. **Playlists** : une par document (et par section pour WE GO GYM). Si la section contient des blocs datés → **dernier bloc daté** ; sinon union dédoublonnée des exos.
3. **Historique** : un bloc = une séance. Sans date → « avant l'app » (ordre du carnet, hors courbes temporelles).
4. **Revue** : lignes ambiguës, lignes de suite, textes orphelins, quasi-doublons (`Hip addiction`/`Hip adduction`), noms ambigus (`Smith` en jambes et en trapèzes).
5. **Non destructif** : réimporter n'écrase jamais ce que l'utilisateur a modifié.

## 5. Progression

Double progression : on vise le haut de la fourchette de reps sur toutes les séries, puis on monte la charge d'un pas (`+` pour poulies/machines, 2,5 kg barre, 2 kg haltères). `A MONTER` force la montée. Douleur ≥ 4/5 à la dernière séance → on garde la charge.

## 6. Écrans V1

Accueil (séance du jour, dernière séance) · Playlists (liste, édition, alternatives, superset) · **Séance en cours** (saisie rapide, perf précédente, suggestion) · Dictionnaire (recherche, filtres muscle/matériel) · Fiche exo (courbes, records, réglage) · Progression (volume hebdo par muscle) · Import (revue des lignes douteuses) · Réglages (sauvegarde/restauration, valeur du `+`).

## 7. Feuille de route

1. ✅ Cadrage
2. ✅ Domaine : parseur, importeur, bibliothèque, stats, progression, persistance, sauvegarde
3. ⏳ Charte graphique et maquettes (**à valider**)
4. UI de la V1 (TDD + composants testés)
5. E2E mobile, Lighthouse, tests visuels, publication GitHub Pages
6. Phase 2 : nutrition

## 8. Questions ouvertes

Voir le message de livraison de la session (dates de l'historique sans date, règle de création des playlists, écran de revue).
