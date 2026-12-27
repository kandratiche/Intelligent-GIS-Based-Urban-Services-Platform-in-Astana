import { defineConfig, devices } from '@playwright/test';

// The tests need a running system with demo data, see README.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.E2E_URL ?? 'http://localhost:8080',
    channel: process.env.E2E_CHANNEL, // "msedge" uses the browser of Windows
    viewport: { width: 1440, height: 900 },
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
  },
});
