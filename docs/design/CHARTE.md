# Charte graphique WE GO GYM (V1, à valider)

Maquettes interactives : https://claude.ai/artifact/VGX4R7KtkvRGhtHpaQFD94 (privées, visibles par le propriétaire uniquement).
Les valeurs ci-dessous sont reprises telles quelles par l'interface (variables CSS dans `src/ui/tokens.css`, à créer avec l'UI).

## Couleurs

| Rôle | Nom | Hex | Contraste |
|---|---|---|---|
| Fond | Nuit | `#0B0D14` | |
| Carte | Surface | `#131726` | |
| Ligne active, puces | Surface haute | `#1B2033` | |
| Contours | Trait | `#2A3150` | |
| Texte | Texte | `#F2F4FA` | 17,7:1 sur Nuit |
| Texte secondaire | Texte doux | `#A3ACC8` | 8,6:1 sur Nuit, 7,9:1 sur Surface |
| Dégradé (début) | Bleu action | `#3560F0` | blanc dessus 5,1:1 |
| Dégradé (fin) | Violet action | `#7C3AED` | blanc dessus 5,7:1 |
| Liens, onglet actif | Bleu clair | `#8FB0FF` | 9,1:1 sur Nuit |
| Alternatives `OU`, superset | Violet clair | `#C9B6FF` | 9,9:1 sur Surface |
| « À monter », record | Ambre | `#FFC24D` | 12,1:1 sur Nuit |
| Douleur (toujours avec un mot) | Corail | `#FF8A8A` (texte `#FFB3B3`) | 8,6:1 / 11,4:1 |

Dégradé d'action : `linear-gradient(135deg, #3560F0, #7C3AED)`.

## Typographie

- Titres et chiffres : **Space Grotesk** 500/700. Interface : **Inter** 400/500/600.
- Échelle : 28/700 titre d'écran · 17/700 titre de section · 15/600 valeur · 13/400 texte · 11/600 étiquette espacée.
- Les polices sont **embarquées dans l'app** (paquets `@fontsource`), jamais chargées depuis un CDN : le test de sécurité interdit tout appel réseau applicatif.

## Forme

Rayons : puces 999, champs 14, cartes 16 à 20, carte héros 24. Grille de 4 px, marges d'écran 20 px, écart de liste 8 px. Cibles tactiles ≥ 44 px. Mouvement 150 à 200 ms, désactivé si « réduire les animations ». Icônes à trait arrondi de 2 px, 24 px, pas d'emoji.

## Règles

1. Actions principales en bas de l'écran (une main).
2. Charge et répétitions en grand, en Space Grotesk.
3. Jamais la couleur seule : icône ou mot avec la douleur, « à monter », les records.
4. Tout reste sur le téléphone : pas de compte, pas de pub, aucun appel réseau.
