# Charte graphique

## H · Plaques et studio (en place)

Mélange choisi par l'utilisateur entre deux maquettes : les **plaques de la pile de fonte et les disques sur la barre** (A), la **figure en gros plan dans un studio clair et la saisie des séries** (B). L'objet de la salle porte la couleur sombre, le blanc domine partout ailleurs, le violet ne sert qu'à ce qu'on touche ou vise.

| | Jour | Nuit |
|---|---|---|
| Fond | `#FFFFFF` | `#121419` |
| Carte / filet | `#FFFFFF` / `#E4E6EA` | `#1B1E25` / `#2A2E37` |
| Surface 2 | `#F1F3F6` | `#272B34` |
| Cases vides | `#DFE2E7` | `#2E333D` |
| Encre / encre douce | `#17191E` / `#565C68` | `#FFFFFF` / `#ABAFBB` |
| Accent (texte, traits) | `#5B3FE8` | `#BDB1FF` |
| Aplat violet (bouton, goupille, bagues, cliquet) | `#5B3FE8` | `#6A4DF5` |
| Teinte | `#F0EDFF` | `#2B2A45` |
| Studio (fond des figures) | `#E3E7ED` | `#262A33` |
| Plaque / plaque claire | `#2C2F36` / `#454A55` | `#474D5A` / `#575D6B` |

- **Clair par défaut**, même si le téléphone est en mode nuit ; Nuit ou Comme le téléphone se choisissent dans les réglages. Les couleurs sont des variables CSS dans `src/ui/styles.css` (`data-theme` sur `<html>`), qui fait référence.
- Contrastes vérifiés par axe (WCAG AA) sur tous les écrans, **de jour et de nuit** (`tests/e2e`).
- **Une famille, deux largeurs** : Barlow pour le texte, **Barlow Semi Condensed pour les chiffres et les grands titres**, embarquées. Graisses 400 à 600, jamais plus. La taille fait la hiérarchie.
- **La plaque** (`.slab`) : rectangle sombre, coins de 8 px, arête claire en haut et ombre pleine en bas. Seul élément sombre de l'interface : exos de la prochaine séance, poids à choisir, séries notées, dernière charge d'un exo. **La goupille violette** désigne la plaque choisie.
- **Le studio** : seul dégradé permis, un gris très léger derrière une figure 3D (séance, fiche). Pendant la séance, la caméra se rapproche du muscle qui travaille.
- **Icône** : une barre chargée pliée en **W** (`scripts/icon.svg` → `scripts/build-icons.mjs`) ; la même marque est en haut de l'accueil.
- **Record battu** : bandeau violet en haut, cinq barres qui montent ; immobile si le téléphone réduit les animations.

## Thèmes de couleurs

Midnight reste la référence, et le thème par défaut. Six autres se choisissent dans les réglages, ou une teinte à soi. `src/domain/palette.ts` les déduit de Midnight : mêmes clartés, autre teinte (les gris n'en prennent qu'un soupçon), puis chaque couleur est foncée ou éclaircie jusqu'à un contraste de 4,5. Là où cette charte dit « violet », lire « couleur du thème ».

| | Accent (jour) | Studio | Plaque | Muscles 3D |
|---|---|---|---|---|
| Midnight | `#5B3FE8` | `#E3E7ED` | `#2C2F36` | `#5B2BFF` |
| Ocean | `#0268D0` | `#E2E7EF` | `#213046` | `#017FFC` |
| Lagoon | `#047879` | `#E0E9EA` | `#183439` | `#00C7C7` |
| Forest | `#057C3E` | `#E2E9E5` | `#203429` | `#09CF6C` |
| Ember | `#B64A00` | `#E8E6E6` | `#322E2C` | `#FE6A00` |
| Rose | `#C62280` | `#ECE4E9` | `#3D2735` | `#FF12A3` |
| Graphite | `#5D5D5D` | `#E6E7E7` | `#2E2F31` | `#FE6A00` |

Règles :

- **Un seul accent** (le violet) : action en cours, plaque choisie, aujourd'hui, objectifs, records.
- **Sobriété** : pas de légendes grises, pas de champs inutiles, aucune lueur, aucune ombre portée hors de la figure et des plaques.
- **Reps et poids se distinguent d'un coup d'œil** : reps à gauche, poids à droite, en chiffres semi-condensés, reliés par un petit `×` (`8 × 45`). Partout : série, « Dernière », historique, récap ; pas dans la liste des exos.
- **Une séance = un exo par écran** : la figure en gros plan, le nom, « Dernière », les séries en pastilles (faite = plaque sombre, en cours = contour violet, `+` pour en ajouter), puis reps et poids, et un seul bouton violet qui dit ce qu'il note (« Valider 8 × 38 »).
- **Le poids se choisit comme en salle** : poulie = pile de plaques avec sa goupille, **et elle seule** ; haltères = le râtelier, celui qu'on prend est décroché en fonte sombre ; machine = un cadran d'acier clair qui tourne sous un cliquet, un cran par poids ; machine à disques = un chariot et ses disques ; barre = la barre et ses disques, dessinés à l'échelle, aux couleurs des salles ; salle en poids libre = un champ et les derniers poids de cet exo en raccourcis. Toucher un chiffre ouvre le clavier.
- **La salle** : un petit nom gris avec un repère, à droite de « Dernière » pendant la séance et au-dessus des exos d'une playlist. Jamais un bandeau, jamais sur l'accueil.
- Échauffement, note, réglage, remplacer : icônes au bord de la figure, sans texte.
- **Accueil** : un encadré bleu nuit (`--panel`, la teinte du thème ailleurs), seul grand aplat de couleur : jour, nom de la séance, nombre d'exos, figure en mouvement, un bouton. Ni poids ni salle. En dessous, **chaque section a sa forme** : semaine en disques aux couleurs des playlists, badges en rang, repas en photos, course en barres, poids en courbe, dernière séance avec sa figure et son graphique.
- **Fiche d'exercice** : la figure, trois chiffres (meilleure série, 1RM estimé, objectif), le graphique, les séances. Le reste est dans des feuilles.
- **Liste d'exercices** : figures sur deux colonnes, dernière série sur une plaque. Filtre par **muscle uniquement**.
- Playlists : la couleur est un disque vu de profil, à côté du nom ; un `OR` est une ligne grise sous l'exo, avec ses séries de référence (`6 × 38`) ; une ligne tenue se soulève et se déplace.
- Repas : photos carrées arrondies sur deux colonnes, heure puis nom ; quatre cases à cocher en grands boutons. Sans photo : des couverts sur fond gris.
- Chiffres tabulaires ; zones tactiles ≥ 40 px ; feuilles basculantes (coins du haut arrondis, poignée) pour tout ce qui se règle.
- Figures 3D : mannequin gris, muscles qui travaillent en violet, **masque de cheval**, seule touche d'humour de l'appli. Immobiles si le téléphone réduit les animations.
- **Badges** : un par groupe de muscles (pecs, dos, épaules, bras, jambes). Seul endroit où l'or, l'argent et les gemmes sont permis.
- Vocabulaire : interface en français ou en anglais ; noms d'exos en anglais dans les deux.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN (hors photo d'un produit scanné, copiée sur le téléphone).

## Historique des directions

### Chartes précédentes

**G · « Midnight »** (fond blanc, en-tête bleu nuit `#141A45`, Archivo large, tableau Reps / Weight) : en place jusqu'à la refonte, remplacée par H. **C · « Le tableau »**, troisième maquette de la refonte : écartée par l'utilisateur.

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair), un mix D, puis **E « Brick & Stone »** (fond pierre `#F3F3F1`, accent brique `#A33218`, Newsreader + Inter), en place jusqu'à la V1 et remplacée par G. F (fond blanc) et une version plate sans cartes ont été essayées puis écartées : on garde les **cartes arrondies**.

| | A · Carnet | B · Atelier | C · Clair | D · Carnet clair |
|---|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` | `#F6F3EB` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert | `#1F6B4B` vert (variante brique) |
| Polices | Newsreader + Inter | Archivo | Police système | Newsreader + Inter |

D (papier crème + vert, ou brique) : fond crème écarté par l'utilisateur ; remplacé par E. F (fond blanc) : écartée au profit de E. E « plate » (v2, angles carrés, sans cartes) : essayée puis rejetée, retour aux cartes arrondies de la v1.

## Téléphones étroits

Le téléphone de référence fait 360 × 727 (Android, barres du système déduites). La séance y tient d'un écran : la figure cède la place d'abord, « Valider » reste collé en bas. Les actions de la séance sont sur une seule ligne, en haut de la figure. Rien d'écrit sous 12 px ; un lien garde 44 px sous le doigt. La barre d'état du téléphone garde la couleur de l'encadré (`--panel`) sur tous les écrans, pour que l'heure se lise.

## Un objet par matériel

Les deux grands nombres (reps à gauche, kg à droite) restent à la même place ; l'objet dessous change et se fait glisser de côté (`dialOf` dans `gyms.ts`). Le violet marque toujours la pièce qui tient le poids : goupille, bagues, cliquet. La courbe d'un exo n'est en plaques que pour une poulie ; ailleurs, des barres pleines.
