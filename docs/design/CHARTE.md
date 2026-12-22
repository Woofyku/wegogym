# Charte graphique

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair), puis un mix **D « Carnet clair »** (papier chaud + vert) ont été proposés. L'utilisateur a aimé le **rouge brique** mais plus le fond crème : c'est la **charte E « Brick & Stone »** (fond neutre), **palette gardée** après comparaison avec F « Brick & White » (fond blanc, abandonnée). Une version **plate** (v2 : angles carrés, pas de cartes) a ensuite été essayée puis **rejetée** (« moche ») : la V1 revient aux **cartes arrondies** de la version précédente, avec les corrections de contenu décidées depuis. **Toute l'interface est en anglais.**

## E · Brick & Stone, cartes arrondies

| | |
|---|---|
| Fond | `#F3F3F1` (pierre) |
| Carte / champ / feuille | `#FFFFFF`, filet fin `#E3E3DF`, rayon **16 px** (champs et boutons moyens 12-14 px) |
| Surface 2 (fonds discrets, segments vides) | `#E9E9E6` |
| Bords de champs, puces | `#C9C9C3` |
| Encre / encre douce | `#1B1B19` / `#5E5E58` |
| Accent (brique) / teinte | `#A33218` / `#EEDAD5` |
| Danger | `#B3261E` |
| Polices | Newsreader 600 (titres, **poids**) + Inter 400-700 (texte, **reps**), **embarquées dans l'app** |
| Formes | **Cartes blanches arrondies** à filet fin, boutons arrondis (principal plein brique, secondaire blanc à bord), pastilles pour les filtres, segments à bouts arrondis ; aucune ombre ni dégradé |

Contrastes calculés (WCAG, tous ≥ 4,5:1) : encre/fond 15,5 ; encre douce/fond 5,9 ; brique/fond 6,2 ; brique/blanc 6,9 ; blanc/brique 6,9 ; danger/fond 5,9.

Règles :

- **Une seule couleur vive** (la brique) : poids, action en cours, aujourd'hui, objectifs, records. Le reste est encre, gris pierre et blanc.
- **Aucun dégradé, lueur ni ombre portée.** Les cartes servent à regrouper une information (une séance, un objectif), pas à encadrer chaque ligne ; les listes sont des cartes à lignes séparées par un filet.
- **Reps et poids se distinguent d'un coup d'œil** : **reps = Inter gras, encre** ; **poids = Newsreader gras, brique**. Partout (série, « Last », accueil, historique, récap).
- **Sobriété : seulement l'information utile.** Pas de légendes grises, pas de champs inutiles. Les cases à remplir restent **vides** (aucun « reps » ni « weight »).
- **Une série = deux colonnes `REPS` et `WEIGHT`**, repère à gauche (**W** warm-up, **D** drop set, **numéro** pour une série de travail), **deux icônes à droite : modifier, supprimer**. Plus de séparateur `*`, plus de glisser. Modifier ouvre la ligne en champs ; supprimer est immédiat.
- **Pas de `+` poids poulie** (supprimé). Un `+` dans les carnets est conservé tel quel dans la note de la série, sans effet sur la charge.
- **Échelons de poids** : poulies et machines = stack Basic-Fit **4,5 · 9 · 14 · 18 · 23 · 27 · 32 · 36 · 41 · 45 · 50 · 54 · 59 · 64 · 68 · 73 · 77 · 82 · 86 · 91 kg** ; haltères de 2 en 2 kg de 10 à 50 kg (10, 12, 14 … 50) ; une machine dont les poids notés ne tombent pas sur l'échelle est traitée en poids libre. La progression, l'objectif et le graphique suivent ces échelons.
- **Objectif en petites barres** : un segment par échelon, du plus léger poids travaillé jusqu'à l'objectif, plein jusqu'au meilleur poids ; le poids actuel est marqué. Un exo en poids libre garde une barre continue.
- Écran de séance : réglage machine **vide par défaut**, un petit `+ Setup` en pointillés au-dessus du titre ; il ouvre un champ texte libre (plusieurs réglages possibles, puces de raccourci Seat / Back / Height…) ; rempli, il s'affiche en puces avec un crayon. Rappel **`LAST`** dans un petit encadré blanc (les 2 plus lourdes séries de travail de la dernière séance). « Add set » ne propose que **Warm-up / Drop set / Work set**, sans charge suggérée.
- Accueil : **les 3 premiers exos de la prochaine séance** (miniature, dernières séries, charge conseillée marquée « Increase » quand il est temps de monter), semaine, jours d'entraînement **choisis par semaine** (option « Repeat every week »), muscles de la semaine en carrés, ligne **Running**, objectifs en barres segmentées.
- Fiche d'exercice : illustration, `+ Setup`, objectif segmenté, **graphique à échelons** (lignes aux échelons de la machine, repères de mois, carré brique à chaque nouvel échelon, ligne d'objectif en pointillés), How to, Add to a playlist.
- Playlists : créer, modifier, supprimer (boutons en ligne, pas de menu flottant) ; tags de muscles modifiables (18 muscles dont **Front / Lateral / Rear delts** séparés), par défaut déduits des exercices.
- Liste d'exercices : filtre par **muscle uniquement**.
- Chiffres tabulaires ; **ligatures contextuelles désactivées** (`font-feature-settings: "calt" 0`) ; zones tactiles ≥ 40 px.
- Feuilles basculantes (blanches, coins du haut arrondis, poignée) pour : ajouter une série, setup machine, alternative `OR`, jours d'entraînement, course, tags de muscles, objectif, récap d'une semaine.
- Illustrations d'exos : **103 illustrations, un seul style** ; **28 jugées fausses ou mal dessinées sont masquées** (pastille à initiales) en attendant leur régénération (`"redraw": true` dans `public/exercises/manifest.json`) (mannequin neutre de profil, muscles ciblés en brique, fond `#F3F3F1` exact), générées avec Gemini (`scripts/generate-exercise-images.mjs`), normalisées en WebP 512 px (`scripts/optimize-exercise-images.py`), **embarquées** dans `public/exercises/`.
- Vocabulaire : warm-up, noms d'exos et de muscles en anglais.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN.

## Historique des directions

| | A · Carnet | B · Atelier | C · Clair | D · Carnet clair |
|---|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` | `#F6F3EB` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert | `#1F6B4B` vert (variante brique) |
| Polices | Newsreader + Inter | Archivo | Police système | Newsreader + Inter |

D (papier crème + vert, ou brique) : fond crème écarté par l'utilisateur ; remplacé par E. F (fond blanc) : écartée au profit de E. E « plate » (v2, angles carrés, sans cartes) : essayée puis rejetée, retour aux cartes arrondies de la v1.
