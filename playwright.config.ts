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
  webServer: { command: 'npm run build && npx vite preview --host 127.0.0.1 --port 4173 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: !process.env.CI, timeout: 180_000, env: { VITE_GOOGLE_CLIENT_ID: '123456-e2e.apps.googleusercontent.com' } },
});
