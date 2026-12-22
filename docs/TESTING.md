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
| E2E | `tests/e2e` | _à venir avec l'UI_ | Parcours mobile Playwright : créer une playlist, faire une séance, hors-ligne |
| Visuel / Lighthouse | _à venir avec l'UI_ | | PWA installable, performance, accessibilité |

CI (`.github/workflows/ci.yml`) : fumée + typage → (unitaire, intégration, régression, sécurité) ‖ performance → audit npm.

## Mettre à jour la référence de régression

Si une amélioration du parseur change légitimement la lecture d'un document : relire le diff des fichiers `golden/`, puis `npx vitest run tests/regression -u`.
