import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Dans le bac à sable le navigateur est préinstallé ; en CI : `npx playwright install --with-deps chromium`.
const executablePath = process.env.PW_CHROMIUM ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true, // chaque test a son propre navigateur et sa propre base
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'off',
    launchOptions: { executablePath, args: ['--no-sandbox'] },
  },
  projects: [{ name: 'mobile', use: { ...devices['Pixel 7'], browserName: 'chromium' } }],
  webServer: [
    { command: 'npm run build -- --bypass-lock && npx vite preview --host 127.0.0.1 --port 4173 --strictPort --bypass-lock', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 180_000, env: { VITE_GOOGLE_CLIENT_ID: '123456-e2e.apps.googleusercontent.com', VITE_FRIENDS_URL: '' } },
    // le même site avec un serveur d'amis (tests/e2e/friends-live.spec.ts), et ce serveur
    { command: 'npx vite build --outDir .live --bypass-lock && npx vite preview --outDir .live --host 127.0.0.1 --port 4174 --strictPort --bypass-lock', url: 'http://127.0.0.1:4174', reuseExistingServer: !process.env.CI, timeout: 180_000, env: { VITE_FRIENDS_URL: 'http://127.0.0.1:8788' } },
    { command: 'node server/main.ts', url: 'http://127.0.0.1:8788/health', reuseExistingServer: !process.env.CI, env: { DATA: ':memory:', HOST: '127.0.0.1', PORT: '8788', ORIGIN: 'http://127.0.0.1:4174' } },
  ],
});
