import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const testing = !!process.env.VITEST;

// aucune ressource externe à l'exécution : la CSP du build interdit tout ce qui n'est pas de l'appli
const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'";

export default defineConfig({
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
        includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
        manifest: {
          name: 'WE GO GYM',
          short_name: 'WE GO GYM',
          description: 'Workout log: sets, progress and playlists. Works offline, your data stays on your phone.',
          lang: 'en',
          start_url: './',
          scope: './',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#F3F3F1',
          theme_color: '#F3F3F1',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,webp,png,svg,woff2,json}'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
        },
      }),
  ],
  build: { target: 'es2022', sourcemap: false },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
    testTimeout: 20000,
    setupFiles: ['tests/setup-dom.ts'],
  },
});
