# Charte graphique

La première charte (sombre, dégradés bleu/violet) a été **rejetée** : trop « IA ». Trois directions sobres (A Carnet, B Atelier, C Clair) ont été proposées ; l'utilisateur a demandé un **mix de A et C** : c'est la **charte D « Carnet clair »**, en attente de validation (maquettes interactives dans Claude Design, privées).

## D · Carnet clair

De A : papier chaud, titres à empattement, traits fins. De C : cartes blanches, arrondis, vert profond, texte net. Une variante **brique** (accent `#A33218`, celui de A) est proposée à côté.

| | D (vert) | Variante brique |
|---|---|---|
| Papier (fond) | `#F6F3EB` | idem |
| Carte (surface) | `#FFFFFF` | idem |
| Surface 2 (puces, fonds discrets) | `#ECE8DC` | idem |
| Trait | `#E2DCCC` (puces/champs : `#C9C1AB`) | idem |
| Encre / encre douce | `#1E1C17` / `#625C4F` | idem |
| Accent | `#1F6B4B` | `#A33218` |
| Danger | `#A83A22` | idem |
| Polices | Newsreader 500-600 (titres) + Inter 400-700 (texte, chiffres), **embarquées dans l'app** | idem |
| Formes | Rayon 12 px (boutons ronds 22 px), cartes blanches à trait fin | idem |

Règles :

- **Une seule couleur vive** (l'accent) : série en cours, aujourd'hui, objectifs, records. Le reste est encre et papier.
- **Aucun dégradé, lueur ni ombre portée.**
- **Séries écrites comme dans le carnet** : `12 x45+` (reps, espace, `x` collé au poids, `+` = poids poulie), `↳ 8 x35` pour une dégressive, `15 x20` en gris pour un warm-up. **Ligatures contextuelles désactivées** (`font-feature-settings: "calt" 0`) : sinon Inter transforme `10 x85` en `10 ×85`.
- Chiffres tabulaires, plus gros que le texte autour ; zones tactiles ≥ 40 px ; contraste texte ≥ 4,5:1 (calculé sur la palette D : encre/papier 15,4 ; encre douce/papier 6,0 ; accent vert/papier 5,8 ; blanc/accent 6,4 ; accent/puce 4,9 ; danger/carte 6,4 ; brique/papier 6,3).
- Bouton **`+`** (poids poulie) à côté du poids : vide = 0, plein = `+`, double = `++`.
- Barres de progression pour quota de séances et objectifs de charge ; points (●●○○) pour le nombre de séances par muscle.
- Feuilles basculantes (bottom sheets) pour : ajouter une série, choisir l'alternative `OU`, quota hebdo, objectif de charge, récap d'une semaine.
- Illustrations d'exos : **un seul style graphique pour tous**, aux couleurs de la charte ; schéma des muscles (original) en complément.
- Vocabulaire : warm-up, poids poulie, noms d'exos et de muscles en anglais.
- **Aucune ressource externe** à l'exécution : polices et images embarquées, pas de CDN.

## Directions de départ (références)

| | A · Carnet | B · Atelier | C · Clair |
|---|---|---|---|
| Fond / surface | `#F4F0E6` / `#FBF9F3` | `#141414` / `#1D1D1D` | `#F3F4F1` / `#FFFFFF` |
| Accent | `#A33218` brique | `#FF6B2C` orange | `#1F6B4B` vert |
| Polices | Newsreader + Inter | Archivo | Police système |

Éléments communs : schéma de muscles original (principal plein, secondaires atténués), ligne de dégressive `↳`, bandeau « pour la prochaine fois », barre de semaine (fait / aujourd'hui / prévu / repos).
