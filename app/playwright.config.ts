import { defineConfig, devices } from '@playwright/test';

// E2E contra a versão web exportada (`npm run e2e` já exporta antes). Usa o Supabase configurado no .env / ambiente.
export default defineConfig({
  testDir: 'e2e',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:8083', actionTimeout: 15_000, navigationTimeout: 30_000, trace: 'retain-on-failure', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  webServer: { command: 'npx serve -s dist -l 8083', url: 'http://localhost:8083', reuseExistingServer: !process.env.CI, timeout: 60_000 },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 420, height: 900 } } }],
});
