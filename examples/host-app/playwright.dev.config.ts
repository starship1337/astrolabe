import { defineConfig, devices } from '@playwright/test';

/** The pages on Vite's dev server (server/dev.ts), after `node --run seed`: the smoke of e2e/dev/. */
const port = Number(process.env.PORT || 8793);

export default defineConfig({
  testDir: 'e2e/dev',
  outputDir: 'test-results/dev',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: 'node server/dev.ts',
    url: `http://localhost:${port}/`,
    env: { PORT: String(port), ASTL_SECRET: 'host-example-e2e-only-not-for-production' },
    reuseExistingServer: false,
  },
});
