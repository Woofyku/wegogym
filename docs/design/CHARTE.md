# Charte graphique

## I · Fonte (en place)

Du crème, de l'encre, un seul accent. Demandée par l'utilisateur avec sa palette crème, sable et orange brûlé.

**Le noir agit, l'accent dit où tu en es, le sable attend.**

- **Encre** : ce qu'on touche pour agir (« Démarrer », « Valider ») et ce qui est fait (séries validées, jours passés).
- **Accent** (orange, ou la couleur choisie) : où on en est. Série en cours, exo en cours, aujourd'hui, poids choisi, semaine affichée dans un graphique, muscles qui travaillent.
- **Sable ou pointillé** : ce qui vient.

| | Jour | Nuit |
|---|---|---|
| Fond | `#F3EEE3` | `#0A0A0A` |
| Carte / filet | `#FBF8F1` / `#DDD5C4` | `#1C1C1C` / `#2A2A2A` |
| Surface 2 | `#E6DFD0` | `#2B2B2B` |
| À venir | `#D3C9B5` | `#353535` |
| Encre / encre douce | `#111111` / `#4F4A41` | `#FFFFFF` / `#A0A0A0` |
| **Haut de l'accueil et d'une playlist** | `#CDC2AC` | dégradé de gris `#1A1A1A` vers le fond |
| Accent, texte et traits | `#A3380C` | blanc |
| Accent, aplat (texte à l'encre dessus) | `#D9541E` | blanc ; **cuivre `#D9A184`** seulement pour lancer et pour les muscles |
| Série ou exo fait | encre | sauge `#8FA377`, série sur fond `#30372A` |
| Plaques, disques et haltères soulevés | encre | `#484848` |

- **Le haut de l'accueil est crème foncé**, jamais orange ni de la couleur choisie : l'utilisateur trouve l'aplat vif trop agressif. Un test le vérifie.
- **Clair par défaut**, même si le téléphone est en mode nuit ; Nuit ou Comme le téléphone se choisissent dans les réglages. `src/ui/styles.css` fait référence ; la nuit tient dans un seul bloc, `[data-night]`, que `applyLook` pose aussi quand le téléphone passe en sombre.
- **La nuit, une couleur veut dire une seule chose** (demandé par l'utilisateur, d'après GymMane : plus épuré, moins de couleurs). Blanc : ce qui est choisi ou ce qu'on touche pour agir. Cuivre, ou l'accent choisi, adouci (`--play`) : lancer la séance, les muscles qui travaillent, la goupille de la pile et l'aiguille du cadran, le trophée d'un record. Sauge : ce qui est fait. Tout le reste est gris. Un test interdit à l'accent d'entrer ailleurs dans le bloc de nuit.
- **Le noir a du relief** : gris en haut de page puis noir, cartes un peu plus claires en haut qu'en bas, un filet autour. Toujours du gris vers du gris.
- **La nuit a ses propres formes** : boutons et séries tout ronds, cartes à 22 px, et une **barre flottante** d'icônes avec un bouton rond au milieu qui démarre ou reprend la séance. Les figures 3D et les petits badges perdent leur éclat ; un badge en grand garde ses couleurs. Le jour n'en reprend rien.
- Contrastes vérifiés par axe (WCAG AA) sur tous les écrans, **de jour et de nuit** (`tests/e2e`).
- **Police** : Instrument Sans, embarquée ; les chiffres dans la même, serrée à 80 % (`src/ui/fonts.css`). Graisses 400 à 600. La taille fait la hiérarchie : le nom de la séance prend toute la largeur qu'il peut (`titleSize`).
- **La signature : le disque vu de face.** Les jours de la semaine (la date dedans), les haltères du râtelier, la couleur d'une playlist, les accents dans les réglages.
- **Icône** : une barre chargée pliée en **W**, à l'encre sur crème, disques orange (`scripts/icon.svg` → `scripts/build-icons.mjs`).
- **Record battu** : bandeau en haut, cinq barres qui montent ; immobile si le téléphone réduit les animations.

## Accents au choix

Sept accents dans les réglages, ou une teinte à soi. **Seul l'accent change** : le crème, le sable et l'encre restent. L'orange est écrit à la main ; les autres sont déduits de leur teinte, puis foncés ou éclaircis jusqu'à un contraste de 4,5 (`src/domain/palette.ts`).

| | Aplat | Texte (jour) | Muscles 3D |
|---|---|---|---|
| Orange | `#D9541E` | `#A3380C` | `#F26A00` |
| Ocre | `#DA9D0D` | `#815B04` | `#C99007` |
| Vert | `#4E9A52` | `#207029` | `#078D26` |
| Turquoise | `#039A97` | `#056D6B` | `#0C8683` |
| Bleu | `#3E89D7` | `#1063AE` | `#0475D1` |
| Violet | `#8F70D5` | `#6F4FB1` | `#834DDE` |
| Rose | `#D15189` | `#AD2F6B` | `#CA2278` |

Règles :

- **Sobriété** : pas de légendes grises, pas de champs inutiles, aucun dégradé, aucune lueur, aucune ombre portée hors de la figure.
- **Reps et poids se distinguent d'un coup d'œil** : reps à gauche, poids à droite, en grands chiffres serrés, reliés par un petit `×` (`8 × 45`). Partout : série, « Dernière », historique, récap ; pas dans la liste des exos.
- **Une séance = un exo par écran** : la figure en gros plan, le nom, « Dernière », les séries en pastilles (faite = encre, en cours = accent, à venir = contour), puis reps et poids, et un seul bouton à l'encre qui dit ce qu'il note (« Valider 8 × 38 »).
- **La salle** : un petit nom avec un repère, à droite de « Dernière » pendant la séance et au-dessus des exos d'une playlist. Jamais un bandeau, jamais sur l'accueil.
- Note, réglage, remplacer : icônes au bord de la figure, sans texte.
- **Accueil** : la date et les semaines d'affilée, puis le haut en crème foncé : nom de la séance, ses muscles à plat à gauche, la figure en mouvement à droite, un bouton. Ni poids ni salle. Une fois la séance faite, « Done for today » avec une coche sauge. En dessous, **chaque section a sa forme** : semaine en sept disques avec trois chiffres et un anneau, régularité en cases sur douze semaines, badges en rang, course en barres, poids en courbe, dernière séance sur une carte noire avec sa figure.
- **Fiche d'exercice** : la figure, trois chiffres (meilleure série, 1RM estimé, objectif), le graphique, les séances. Le reste est dans des feuilles.
- **Liste d'exercices** : une ligne par exo (figure, nom, matériel et muscle, étoile), sans poids ni séries. Recherche toujours visible. Filtres : **muscle et favoris**.
- Playlists : la couleur est un disque vu de face, à côté du nom ; un `OR` est une ligne grise sous l'exo, avec ses séries de référence (`6 × 38`) ; une ligne tenue se soulève et se déplace.
- **Graphiques** : barres couleur sable, celle qu'on lit en accent, un nombre écrit dessus ; courbes à l'encre, dernier point en accent.
- Repas : un seul anneau par écran, pour les calories ; les nutriments en chiffres et barres fines, sans couleur à eux. Une ligne par aliment, calories à droite. Photos d'un repas ou d'un produit scanné, jamais d'image d'illustration.
- Chiffres tabulaires ; zones tactiles ≥ 40 px ; feuilles basculantes (coins du haut arrondis, poignée) pour tout ce qui se règle.
- Figures 3D : mannequin en plâtre, machines en gris chaud, muscles qui travaillent dans l'accent, **masque de cheval**, seule touche d'humour de l'appli. Immobiles si le téléphone réduit les animations.
- **Badges** : un par groupe de muscles (pecs, dos, épaules, bras, jambes). Seul endroit où l'or, l'argent et les gemmes sont permis. Le disque et le socle sont en fonte noire. Le personnage est **posé sur un socle fixé au disque**, en volume, et tient dans l'anneau : rien ne le traverse, rien ne flotte (`scripts/badges/badge.py`).
- Vocabulaire : interface en français ou en anglais ; noms d'exos en anglais dans les deux.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN (hors photo d'un produit scanné, copiée sur le téléphone).

## Historique des directions

### Chartes précédentes

**H · « Plaques et studio »** (fond blanc, plaques de fonte sombres, accent violet `#5B3FE8`, Barlow, sept thèmes qui teintaient toute l'appli) : en place jusqu'à « Fonte ».

**G · « Midnight »** (fond blanc, en-tête bleu nuit `#141A45`, Archivo large, tableau Reps / Weight) : en place jusqu'à la refonte, remplacée par H. **C · « Le tableau »**, troisième maquette de la refonte : écartée par l'utilisateur.

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair), un mix D, puis **E « Brick & Stone »** (fond pierre `#F3F3F1`, accent brique `#A33218`, Newsreader + Inter), en place jusqu'à la V1 et remplacée par G. F (fond blanc) et une version plate sans cartes ont été essayées puis écartées : on garde les **cartes arrondies**.

| | A · Carnet | B · Atelier | C · Clair | D · Carnet clair |
|---|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` | `#F6F3EB` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert | `#1F6B4B` vert (variante brique) |
| Polices | Newsreader + Inter | Archivo | Police système | Newsreader + Inter |

D (papier crème + vert, ou brique) : fond crème écarté à l'époque, repris plus tard avec l'orange dans « Fonte » ; remplacé par E. F (fond blanc) : écartée au profit de E. E « plate » (v2, angles carrés, sans cartes) : essayée puis rejetée, retour aux cartes arrondies de la v1.

## Téléphones étroits

Le téléphone de référence fait 360 × 727 (Android, barres du système déduites). La séance y tient d'un écran : la figure cède la place d'abord, « Valider » reste collé en bas. Les actions de la séance sont sur une seule ligne, en haut de la figure. Rien d'écrit sous 12 px ; un lien garde 44 px sous le doigt. La barre d'état du téléphone garde la couleur de l'encadré (`--panel`) sur tous les écrans, pour que l'heure se lise.

## Un objet par matériel

Les deux grands nombres (reps à gauche, kg à droite) restent à la même place ; l'objet dessous change et se fait glisser de côté (`dialOf` dans `gyms.ts`). L'accent marque toujours la pièce choisie ; le noir, ce qu'on soulève avec ; le sable, le reste.

| Matériel | Objet |
|---|---|
| Poulie, **et elle seule** | La pile : une plaque par poids, la goupille dans celle qu'on prend |
| Haltères | Le râtelier : des haltères vus en bout, celui qu'on prend grossit |
| Machine | Un cadran gradué sous une aiguille |
| Machine à disques | Un chariot et ses disques |
| Barre | La barre et ses disques, à poser d'un toucher |
| Salle en poids libre | Un champ, et les derniers poids de cet exo en raccourcis |

Toucher un chiffre ouvre le clavier. La courbe d'un exo n'est en plaques que pour une poulie ; ailleurs, des barres pleines.

## Widgets Android

Mêmes couleurs que l'appli au moment où elle a été ouverte (jour, nuit, accent choisi). Carte arrondie de 24, une seule touche d'accent par widget : le bouton lecture, l'arc des calories, le jour en cours. Fait = disque plein coché, prévu = cercle, libre = la date seule.
