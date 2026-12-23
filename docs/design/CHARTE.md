# Charte graphique

## G · Midnight (en place)

Bleu nuit et violet, demandés par l'utilisateur (« oublie la couleur rouge »), sans revenir à la toute première charte sombre à dégradés, rejetée (« trop IA ») : **aplats uniquement, aucun dégradé, aucune lueur**.

| | Jour | Nuit |
|---|---|---|
| Fond | `#F4F3F8` | `#0D1130` |
| Carte / filet | `#FFFFFF` / `#E1DFEA` | `#171D4A` / `#2A316B` |
| Surface 2 / bords, puces | `#E6E4EF` / `#C6C4D6` | `#262D66` / `#4A5290` |
| Encre / encre douce | `#141A45` / `#5A5D7C` | `#FFFFFF` / `#A9AED6` |
| Accent (texte, traits) | `#5B3FE8` | `#B3A2FF` |
| Aplat violet (boutons, barres) | `#5B3FE8` | `#6A4DF5` |
| Teinte | `#E8E3FF` | `#2F2A78` |
| En-tête / éléments dessus | `#141A45` / `#232A63` | `#1B2154` / `#2C347A` |
| Danger (supprimer, erreur) | `#B3264F` | `#FF93B0` |

- La **nuit suit le réglage du téléphone** (`prefers-color-scheme`). Les couleurs sont des variables CSS dans `src/ui/styles.css` ; `.top` (l'en-tête) redéfinit les mêmes variables pour les composants posés dessus.
- Contrastes vérifiés par axe (WCAG AA) sur tous les écrans, **de jour et de nuit** (`tests/e2e`).
- **Une police** : Archivo variable, embarquée. Titres et poids en **large** (116 %, 750-800), le reste en largeur normale.
- **En-tête bleu nuit** pleine largeur, coins du bas à 28 px, sur chaque écran ; modèle 3D de l'exo dedans (accueil, séance, fiche). Cartes blanches à filet fin, rayon 18 px.
- **Icône** : une barre chargée pliée en **W** (`scripts/icon.svg` → `scripts/build-icons.mjs`) ; la même marque est dans l'en-tête de l'accueil.
- **Record battu** : bandeau violet en haut, cinq barres qui montent ; immobile si le téléphone réduit les animations.

Règles :

- **Un seul accent** (le violet) : poids, action en cours, aujourd'hui, objectifs, records.
- **Sobriété** : aucune ombre portée (sauf la ligne tenue pendant un déplacement), pas de légendes inutiles.
- **Reps et poids se distinguent d'un coup d'œil** : **reps en encre** ; **poids en Archivo large, violet**, reliés par un petit `×` (`8 × 45`). Partout (série, « Last », accueil, historique, récap).
- **Sobriété : seulement l'information utile.** Pas de légendes grises, pas de champs inutiles. Les cases à remplir restent **vides** (aucun « reps » ni « weight »).
- **Une série = deux colonnes `Reps` et `Weight kg`**, repère à gauche (**W** warm-up, **D** drop set, **E** eccentric focus, **numéro** pour une série de travail), **deux icônes à droite : modifier, supprimer**. Pas de glisser. Modifier ouvre la ligne en champs ; supprimer est immédiat.
- **Pas de `+` poids poulie** (supprimé). Un `+` dans les carnets est conservé tel quel dans la note de la série, sans effet sur la charge.
- **Échelons de poids** : poulies et machines = stack Basic-Fit **4,5 · 9 · 14 · 18 · 23 · 27 · 32 · 36 · 41 · 45 · 50 · 54 · 59 · 64 · 68 · 73 · 77 · 82 · 86 · 91 kg** ; haltères de 2 en 2 kg de 10 à 50 kg (10, 12, 14 … 50) ; une machine dont les poids notés ne tombent pas sur l'échelle est traitée en poids libre. La progression, l'objectif et le graphique suivent ces échelons.
- **Objectif en petites barres** : un segment par échelon, du plus léger poids travaillé jusqu'à l'objectif, plein jusqu'au meilleur poids ; le poids actuel est marqué. Un exo en poids libre garde une barre continue.
- Écran de séance : réglage machine **vide par défaut**, un petit `+ Setup` en pointillés au-dessus du titre ; il ouvre un champ texte libre (plusieurs réglages possibles, puces de raccourci Seat / Back / Height…) ; rempli, il s'affiche en puces avec un crayon. Rappel **`Last`** dans un encadré à teinte violette (les 2 plus lourdes séries de travail de la dernière séance). « Add set » ne propose que le type de série ; sous la ligne vide, une pastille **« Same as last 8 × 45 »** et, pour une barre, **les disques par côté**.
- Accueil : **les 3 premiers exos de la prochaine séance** (miniature, dernières séries, charge conseillée marquée « Increase » quand il est temps de monter), semaine, jours d'entraînement **choisis par semaine** (option « Repeat every week »), muscles de la semaine en petites barres verticales, ligne **Running**, objectifs en barres segmentées.
- Fiche d'exercice : modèle 3D, `+ Setup`, objectif segmenté, **graphique à échelons** (lignes aux échelons de la machine, repères de mois, carré violet à chaque nouvel échelon, ligne d'objectif en pointillés), How to, Add to a playlist.
- Playlists : créer, modifier, supprimer (boutons en ligne, pas de menu flottant) ; tags de muscles modifiables (18 muscles dont **Front / Lateral / Rear delts** séparés), par défaut déduits des exercices.
- Dans une playlist, un `OR` est une ligne grise sous l'exo, avec ses séries de référence (`6 × 38`) ; une ligne tenue se soulève (ombre) et se déplace.
- Liste d'exercices : filtre par **muscle uniquement**.
- Chiffres tabulaires  ; zones tactiles ≥ 40 px.
- Feuilles basculantes (fond de l'écran, coins du haut arrondis, poignée) pour : ajouter une série, setup machine, alternative `OR`, jours d'entraînement, course, tags de muscles, objectif, récap d'une semaine.
- Exos en **3D** : mannequin gris, muscles qui travaillent en violet, fond transparent. Vignette 56 px dans les listes ; sur la fiche, modèle animé (glisser de côté pour tourner, bouton pause, immobile si le téléphone réduit les animations).
- Vocabulaire : warm-up, noms d'exos et de muscles en anglais.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN.

## Historique des directions

### Chartes précédentes

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair), un mix D, puis **E « Brick & Stone »** (fond pierre `#F3F3F1`, accent brique `#A33218`, Newsreader + Inter), en place jusqu'à la V1 et remplacée par G. F (fond blanc) et une version plate sans cartes ont été essayées puis écartées : on garde les **cartes arrondies**. Toute l'interface est en anglais.

| | A · Carnet | B · Atelier | C · Clair | D · Carnet clair |
|---|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` | `#F6F3EB` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert | `#1F6B4B` vert (variante brique) |
| Polices | Newsreader + Inter | Archivo | Police système | Newsreader + Inter |

D (papier crème + vert, ou brique) : fond crème écarté par l'utilisateur ; remplacé par E. F (fond blanc) : écartée au profit de E. E « plate » (v2, angles carrés, sans cartes) : essayée puis rejetée, retour aux cartes arrondies de la v1.
