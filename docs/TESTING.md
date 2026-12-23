# Stratégie de tests

Règle : **TDD** — chaque module commence par des tests qui échouent. Les tests de sécurité sont validés par mutation (on affaiblit une protection, un test doit échouer).

| Type | Où | Lancer | Ce que ça vérifie |
|---|---|---|---|
| Unitaire | `tests/unit` | `npm run test:unit` | Parseur (≈100 cas issus de tes vraies lignes), importeur, bibliothèque et descriptions, stats, progression, formats, images, **chaque modèle 3D lu et posé**, **planning, séance modulable, récap / accueil / séries de graphiques**, disques, records en direct, bilan du mois, mensurations, **repas (semaine, repas habituels, faits de la semaine, avant / après séance), code-barres et fiches produit, réponse de l'IA, compléments, stagnation et pistes, bilan de la semaine, ordre de l'accueil**, rappel de sauvegarde, **traductions (aucun trou, mêmes `{0}`, erreurs traduites)**, **masque de cheval posé sur la tête pendant chaque mouvement et dans le cadre** |
| Intégration | `tests/integration` | `npm run test:integration` | Importeur sur les 7 documents réels, couche IndexedDB (import idempotent, fusion d'exos, **mise à jour d'un téléphone déjà rempli = même résultat qu'une installation neuve**, base v3 → v4 et v4 → v5 → v6 sans perte, **photos de repas : jamais orphelines, plafond de la sauvegarde**, sauvegarde atomique) |
| Régression | `tests/regression` | `npm run test:regression` | Lecture des 7 documents figée dans `tests/regression/golden/` ; playlists nettoyées et séries de référence dans `golden/_playlists.txt` ; toute dérive s'affiche comme diff |
| Sécurité | `tests/security` | `npm run test:security` | Sauvegarde hostile (taille, `__proto__`, bidi, bornes, références, repas), **images piégées (SVG scripté, HTML déguisé, type menteur, trop grosse)**, analyse statique (pas d'`innerHTML`, `eval` ; `fetch` permis dans deux fichiers seulement, SDK de Claude dans un seul, CSP limitée aux deux services des repas) ; **appel à Claude et à Open Food Facts : ce qui part, chaque erreur, clé jamais dans une sauvegarde** ; `npm run audit:deps` |
| Performance | `tests/perf` | `npm run test:perf` | ReDoS (17 entrées pathologiques < 500 ms), 50 000 lignes < 3 s, 2 ans d'historique (≈16 600 séries), 3 650 repas |
| Fumée | `tests/smoke` | `npm run test:smoke` | Parcours critique complet < 5 s : carnet → import → historique → suggestion → sauvegarde → restauration |
| Composants | `tests/ui` | `npm run test:ui` | Écrans React dans jsdom avec une vraie base IndexedDB factice : tableau Reps / Weight, repères W / D / numéro, modifier / supprimer, réglage machine vide, fin de séance, reprise après rechargement, **same as last, disques, record, chrono, corps, bilan du mois, rappel de sauvegarde, raccourci, langue et apparence, repas (photo illisible, téléphone plein)**, import, recherche, réglages, historique |
| E2E mobile | `tests/e2e` | `npm run test:e2e` | Playwright (Pixel 7) sur le build de production : import des 7 carnets, séance complète, rechargement, objectif sur un palier, **appui long tactile pour réordonner, `OR` hors séance, modèle 3D animé puis hors ligne**, export / restauration, **hors ligne** (service worker), **mise à jour d’une version déjà installée**, **aucune requête externe**, CSP, **téléphone en français (tous les écrans, une séance)**, langue et apparence gardées au rechargement, **accessibilité axe de jour et de nuit** (tous les écrans, playlist, séance, record), image du mois, **photo de repas réduite, redressée et sans lieu caché**, **analyse et scan avec des services simulés et une fausse caméra** (`services.spec.ts`), **sauvegarde envoyée puis restaurée, blocs de l'accueil déplacés** (`home.spec.ts`), raccourci de l'icône, accueil < 2 s |
| Lighthouse / visuel | _plus tard_ | | Score PWA, tests de captures |

CI (`.github/workflows/ci.yml`) : fumée + typage → (unitaire, intégration, régression, sécurité, composants) ‖ performance ‖ e2e → audit npm. Déploiement : `.github/workflows/pages.yml` (build + GitHub Pages à chaque push sur `main`).

Lancer l'appli en local : `npm install && npm run dev` (développement) ou `npm run build && npm run preview` (version de production, installable et hors ligne).

## Mettre à jour la référence de régression

Si une amélioration du parseur change légitimement la lecture d'un document : relire le diff des fichiers `golden/`, puis `npx vitest run tests/regression -u`.
