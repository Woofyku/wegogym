import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { FRIENDS_URL, friendsOrigin } from './src/data/friends-url.ts';

const testing = !!process.env.VITEST;

// la CSP du build interdit tout ce qui n'est pas de l'appli, sauf les deux services des repas (Claude si l'utilisateur a mis sa clé, Open Food Facts quand il scanne) et Google Drive s'il l'a branché ; et le serveur d'amis, quand il y en a un
const friends = friendsOrigin(process.env.VITE_FRIENDS_URL ?? FRIENDS_URL);
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' https://api.anthropic.com https://world.openfoodfacts.org https://images.openfoodfacts.org https://www.googleapis.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'".replace('googleapis.com;', friends ? `googleapis.com ${friends};` : '$&');

// l'empreinte des badges : elle change leur adresse, et le téléphone oublie les anciens
const BADGES = new URL('./public/badges/', import.meta.url);
const badges = createHash('sha256');
for (const f of readdirSync(BADGES).sort()) badges.update(f).update(readFileSync(new URL(f, BADGES)));

export default defineConfig({
  define: { __BADGES__: JSON.stringify(badges.digest('hex').slice(0, 10)) },
  // chemins relatifs : l'appli marche à la racine comme dans un sous-dossier (GitHub Pages)
  base: './',
  plugins: [
    react(),
    {
      name: 'wegogym-csp',
      apply: 'build',
      transformIndexHtml: (html: string) => html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
    },
    !testing &&
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: false,
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon-d9d8fb90.png'],
        manifest: {
          name: 'WE GO GYM',
          short_name: 'WE GO GYM',
          description: 'Workout log: sets, progress and playlists. Works offline, your data stays on your phone.',
          lang: 'en',
          start_url: './',
          scope: './',
          // plein écran : l'appli monte jusqu'à l'encoche (Android écrit l'heure en blanc sur nos crèmes, on ne peut pas juste éclaircir la barre)
          display: 'fullscreen',
          orientation: 'portrait',
          background_color: '#f3eee3',
          theme_color: '#cdc2ac',
          // appui long sur l'icône (Android)
          shortcuts: [
            { name: 'Start workout', url: './#/start', icons: [{ src: 'icons/icon-192-a4a146e9.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Log a meal', url: './#/meals', icons: [{ src: 'icons/icon-192-a4a146e9.png', sizes: '192x192', type: 'image/png' }] },
            { name: 'Log body weight', url: './#/body', icons: [{ src: 'icons/icon-192-a4a146e9.png', sizes: '192x192', type: 'image/png' }] },
          ],
          // « Partager → WE GO GYM » (Android) : reçu par public/share-target.js, dans le service worker
          share_target: {
            action: './share',
            method: 'POST',
            enctype: 'multipart/form-data',
            params: { files: [{ name: 'files', accept: ['image/*', 'application/gpx+xml', '.gpx', 'application/zip', 'application/x-zip-compressed', '.zip'] }] },
          },
          icons: [
            { src: 'icons/icon-192-a4a146e9.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512-ef59caac.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/maskable-512-6b2a93d8.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // sans ces deux lignes, une nouvelle version reste en attente derrière l'ancienne (injectRegister: false ne les ajoute pas)
          skipWaiting: true,
          clientsClaim: true,
          // les modèles 3D, les zooms et les grands badges sont gardés au fur et à mesure qu'on les ouvre, pas tous à l'installation
          globIgnores: ['models/**', 'exercises/studio/**', 'badges/*-512.webp', 'share-target.js'],
          importScripts: ['share-target.js'],
          runtimeCaching: [
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/models\/(clips|rigs|equipment|skins)\//.test(url.pathname),
              handler: 'CacheFirst',
              options: { cacheName: 'models-v1', cacheableResponse: { statuses: [200] } },
            },
            {
              urlPattern: ({ url, sameOrigin }) => sameOrigin && /\/(exercises\/studio\/|badges\/[^/]+(-512\.webp|\.bin)$)/.test(url.pathname),
              handler: 'StaleWhileRevalidate',
              options: { cacheName: 'images-v1', cacheableResponse: { statuses: [200] } },
            },
          ],
          globPatterns: ['**/*.{js,css,html,webp,png,svg,woff2,json}'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/\/models\//, /\/badges\//, /\.apk$/],
          cleanupOutdatedCaches: true,
        },
      }),
  ],
  // une petite police glissée dans la feuille de styles (data:) serait refusée par la politique de sécurité
  build: { target: 'es2022', sourcemap: false, assetsInlineLimit: (file) => (file.endsWith('.woff2') ? false : undefined) },
  test: {
    globals: true,
    environment: 'node',
    // jamais le vrai serveur d'amis pendant les tests
    env: { VITE_FRIENDS_URL: '' },
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    testTimeout: 20000,
    setupFiles: ['tests/setup-dom.ts'],
  },
});
