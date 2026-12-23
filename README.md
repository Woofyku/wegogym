# WE GO GYM

Carnet d'entraînement pour téléphone (PWA, hors ligne, données **uniquement sur l'appareil**).

```bash
npm install
npm run dev          # développement
npm run build && npm run preview   # version de production (installable, hors ligne)
npm test             # tests de domaine, composants, sécurité, performance
npm run test:e2e     # parcours mobile Playwright (build de production)
```

Premier lancement : les carnets de `fixtures/notes/` sont **embarqués** et importés automatiquement, une seule fois (dépôt public, choix assumé) ; « Delete all my data » ne les réimporte pas. Il reste à choisir ses jours d'entraînement sur l'accueil. D'autres carnets : **Settings → Import notebooks** (`.docx` ou `.txt`).

Documentation : [`docs/SPEC.md`](docs/SPEC.md) (spécification), [`docs/TESTING.md`](docs/TESTING.md) (tests), [`docs/design/CHARTE.md`](docs/design/CHARTE.md) (charte graphique).

Modèles 3D : [TalktoFit 3D exercises](https://github.com/cihataykas/talktofit-3d-exercises), © 2026 Mustafa Cihat Aykaş, licence MIT ([notice](public/models/LICENSE.txt)). Descriptions : free-exercise-db (domaine public). Police : [Archivo](https://github.com/Omnibus-Type/Archivo), licence OFL.

Langue (français / anglais) et apparence (claire / nuit / comme le téléphone) : dans les réglages. Sans choix, la langue suit celle du téléphone et l'apparence est claire.

Masque de cheval des modèles 3D : `node scripts/build-horse.mjs`, à relancer après `scripts/build-models.mjs` (qui vide `public/models`), puis refaire les vignettes.

Icône : `node scripts/build-icons.mjs` ; vignettes : `node scripts/render-thumbs.mjs` (Chromium requis, variable `CHROMIUM`).
