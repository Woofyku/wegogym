# Stratégie de tests

Règle : **TDD** — chaque module commence par des tests qui échouent. Les tests de sécurité sont validés par mutation (on affaiblit une protection, un test doit échouer).

| Type | Où | Lancer | Ce que ça vérifie |
|---|---|---|---|
| Unitaire | `tests/unit` | `npm run test:unit` | Parseur (≈100 cas issus de tes vraies lignes), importeur, bibliothèque et descriptions, stats, progression, formats, images, **planning, séance modulable, récap / accueil / séries de graphiques** |
| Intégration | `tests/integration` | `npm run test:integration` | Importeur sur les 7 documents réels, couche IndexedDB (import idempotent, fusion d'exos, sauvegarde atomique) |
| Régression | `tests/regression` | `npm run test:regression` | Lecture des 7 documents figée dans `tests/regression/golden/` ; toute dérive s'affiche comme diff |
| Sécurité | `tests/security` | `npm run test:security` | Sauvegarde hostile (taille, `__proto__`, bidi, bornes, références), **images piégées (SVG scripté, HTML déguisé, type menteur, trop grosse)**, analyse statique (pas d'`innerHTML`, `eval`, `fetch`, URL externe) ; `npm run audit:deps` |
| Performance | `tests/perf` | `npm run test:perf` | ReDoS (17 entrées pathologiques < 500 ms), 50 000 lignes < 3 s, 2 ans d'historique (≈16 600 séries) |
| Fumée | `tests/smoke` | `npm run test:smoke` | Parcours critique complet < 5 s : carnet → import → historique → suggestion → sauvegarde → restauration |
| Composants | `tests/ui` | `npm run test:ui` | Écrans React dans jsdom avec une vraie base IndexedDB factice : tableau REPS / WEIGHT, repères W / D / numéro, modifier / supprimer, réglage machine vide, fin de séance, reprise après rechargement, import, recherche, réglages, historique |
| E2E mobile | `tests/e2e` | `npm run test:e2e` | Playwright (Pixel 7) sur le build de production : import des 7 carnets, séance complète, rechargement, objectif sur un palier, export / restauration, **hors ligne** (service worker), **aucune requête externe**, CSP, **accessibilité axe** (5 écrans), accueil < 2 s |
| Lighthouse / visuel | _plus tard_ | | Score PWA, tests de captures |

CI (`.github/workflows/ci.yml`) : fumée + typage → (unitaire, intégration, régression, sécurité, composants) ‖ performance ‖ e2e → audit npm. Déploiement : `.github/workflows/pages.yml` (build + GitHub Pages à chaque push sur `main`).

Lancer l'appli en local : `npm install && npm run dev` (développement) ou `npm run build && npm run preview` (version de production, installable et hors ligne).

## Mettre à jour la référence de régression

Si une amélioration du parseur change légitimement la lecture d'un document : relire le diff des fichiers `golden/`, puis `npx vitest run tests/regression -u`.
