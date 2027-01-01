# WE GO GYM

Carnet d'entraînement pour téléphone (PWA, hors ligne, données **sur l'appareil** ; seuls une photo de repas à analyser ou un code-barres scanné en sortent, à la demande).

```bash
npm install
npm run dev          # développement
npm run build && npm run preview   # version de production (installable, hors ligne)
npm test             # tests de domaine, composants, sécurité, performance
npm run test:e2e     # parcours mobile Playwright (build de production)
```

Premier lancement : les carnets de `fixtures/notes/` sont **embarqués** et importés automatiquement, une seule fois (dépôt public, choix assumé) ; « Delete all my data » ne les réimporte pas. Il reste à choisir ses jours d'entraînement sur l'accueil. D'autres carnets : **Settings → Import notebooks** (`.docx` ou `.txt`).

Documentation : [`docs/SPEC.md`](docs/SPEC.md) (spécification), [`docs/TESTING.md`](docs/TESTING.md) (tests), [`docs/design/CHARTE.md`](docs/design/CHARTE.md) (charte graphique).

Modèles 3D : [TalktoFit 3D exercises](https://github.com/cihataykas/talktofit-3d-exercises), © 2026 Mustafa Cihat Aykaş, licence MIT ([notice](public/models/LICENSE.txt)). Machines des exos ajoutés ensuite : [gym3d](https://github.com/devteamdrew/gym3d), © 2026 devteamdrew, licence MIT ([notice](public/models/gym3d-LICENSE.txt)). Descriptions : free-exercise-db (domaine public). Police : [Instrument Sans](https://github.com/Instrument/instrument-sans), licence OFL.

Repas : l'analyse des photos est coupée tant qu'on n'a pas mis sa propre clé Claude dans les réglages (elle reste sur le téléphone, hors sauvegarde). Scan des produits : données [Open Food Facts](https://world.openfoodfacts.org/) (ODbL, photos CC BY-SA). Table d'aliments : food nutrition data from [TempoLife](https://tempolife.app), CC BY 4.0 (valeurs USDA, domaine public), choix, noms et portions adaptés. Lecture des codes-barres : [ZXing](https://github.com/zxing-js/library), Apache 2.0.

Google Drive : sauvegarde facultative, directement du téléphone vers un dossier privé du Drive de l'utilisateur, sans serveur. L'appli ne voit rien d'autre dans le Drive. Déconnecter l'appli depuis le compte Google efface ce dossier.

Amis en direct : facultatif, avec le petit serveur du dossier [`server/`](server/README.md) à installer chez soi. Sans lui, les amis passent par des liens.

Langue (français / anglais) et apparence (claire / nuit / comme le téléphone) : dans les réglages. Sans choix, la langue suit celle du téléphone et l'apparence est claire.

Têtes des modèles 3D (cheval, otarie, pied-de-biche) : `node scripts/build-heads.mjs`, puis refaire les vignettes.

Badges des grades : `BPY=/chemin/vers/python node scripts/build-badges.mjs` (contrôle que rien ne traverse le disque ni ne dépasse de l'anneau, géométrie que l'appli fait tourner et images fixes, Python avec `pip install bpy` ; `--models` pour la géométrie seule).

Icône : `node scripts/build-icons.mjs` ; vignettes : `node scripts/render-thumbs.mjs` (`--add` : seulement celles qui manquent) ; zoom studio : `node scripts/build-studio.mjs <catalog.json de talktofit>` (Chromium requis, variable `CHROMIUM`).
