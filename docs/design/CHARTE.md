# Charte graphique

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair), puis un mix **D « Carnet clair »** (papier chaud + vert) ont été proposés. L'utilisateur a aimé le **rouge brique** mais plus le fond crème : c'est la **charte E « Brick & Stone »** (fond neutre), en attente de validation, avec une alternative **F « Brick & White »** (fond blanc). Maquettes interactives dans Claude Design (privées), **toute l'interface en anglais**.

## E · Brick & Stone (proposée)

| | E · Stone | F · White (alternative) |
|---|---|---|
| Fond | `#F3F3F1` | `#FFFFFF` |
| Carte (surface) | `#FFFFFF` | `#F6F6F4` |
| Surface 2 (puces, fonds discrets) | `#E9E9E6` | `#ECECE9` |
| Trait | `#E3E3DF` (puces/champs : `#C9C9C3`) | `#E6E6E2` (puces/champs : `#CFCFCA`) |
| Encre / encre douce | `#1B1B19` / `#5E5E58` | idem |
| Accent (brique) | `#A33218` | idem |
| Danger | `#B3261E` | idem |
| Polices | Newsreader 600 (titres) + Inter 400-700 (texte, chiffres), **embarquées dans l'app** | idem |
| Formes | Rayon 12 px (boutons ronds 22 px), cartes à trait fin, aucune ombre | idem |

Contrastes calculés (WCAG, tous ≥ 4,5:1) : E — encre/fond 15,5 ; encre douce/fond 5,9 ; brique/fond 6,2 ; brique/carte 6,9 ; blanc/brique 6,9 ; danger/fond 5,9 ; brique sur teinte 18 % 5,2. F — encre/fond 17,3 ; encre douce/carte 6,0 ; brique/carte 6,4 ; brique sur teinte 18 % 4,8.

Règles :

- **Une seule couleur vive** (la brique) : série en cours, aujourd'hui, objectifs, records. Le reste est encre, gris pierre et blanc.
- **Aucun dégradé, lueur ni ombre portée.**
- **Sobriété : seulement l'information utile.** Pas de légendes grises, pas de champs inutiles, pas de « 2,7 kg » sous les lignes. Les cases à remplir restent **vides** (aucun « reps » ni « weight »).
- **Séries affichées `12 *45+`** (reps, espace, `*` collé au poids, `+` = poids poulie), `↳ 8 *35` pour une dégressive, `15 *20` en gris pour un warm-up. Le séparateur est la constante `SET_SEP` (`src/domain/format.ts`) : un seul endroit à changer. Le parseur continue de lire le `x` des carnets. **Ligatures contextuelles désactivées** (`font-feature-settings: "calt" 0`) pour que le texte reste littéral.
- Écran de séance : pas de carte blanche, un seul rappel `LAST 12 *45+ | 11 *45+` (les 1-2 plus lourdes séries de travail de la dernière séance), tableau de séries, glisser une ligne **vers la droite = Delete**, **vers la gauche = Edit**. « Add set » ne propose que **Warm-up / Drop set / Work set**, sans charge suggérée.
- Accueil : semaine, jours d'entraînement **choisis par semaine** (option « Repeat every week »), muscles de la semaine en points (sans colonne de séries), ligne **Running** (objectif de sorties par semaine, bouton `+` pour enregistrer une sortie), progressions à tenter, objectifs.
- Playlists : créer, modifier, supprimer ; tags de muscles modifiables (18 muscles dont **Front / Lateral / Rear delts** séparés), par défaut déduits des exercices.
- Liste d'exercices : filtre par **muscle uniquement** (plus de filtre matériel).
- Chiffres tabulaires ; zones tactiles ≥ 40 px.
- Bouton **`+`** (poids poulie) à côté du poids : vide = 0, plein = `+`, double = `++`.
- Feuilles basculantes pour : ajouter une série, choisir l'alternative `OR`, jours d'entraînement, enregistrer une course, tags de muscles, objectif de charge, récap d'une semaine.
- Illustrations d'exos : **un seul style graphique pour tous**, mannequin gris, muscle ciblé en brique (génération Gemini, voir `scripts/generate-exercise-images.mjs`).
- Vocabulaire : warm-up, poids poulie (cable weight), noms d'exos et de muscles en anglais.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN.

## Historique des directions

| | A · Carnet | B · Atelier | C · Clair | D · Carnet clair |
|---|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` | `#F6F3EB` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert | `#1F6B4B` vert (variante brique) |
| Polices | Newsreader + Inter | Archivo | Police système | Newsreader + Inter |

D (papier crème + vert, ou brique) : fond crème écarté par l'utilisateur ; remplacé par E.
