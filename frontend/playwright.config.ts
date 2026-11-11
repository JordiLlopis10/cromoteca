import { defineConfig } from '@playwright/test';

/**
 * Tests E2E contra la aplicación real. Con la aplicación ya levantada
 * (`npm run dev:local`) la reutilizan; si no, la arrancan.
 * Por defecto usan el Chrome del sistema: no hace falta descargar navegadores.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run dev:local',
    cwd: '..',
    url: 'http://localhost:5173',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
