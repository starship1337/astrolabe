import { defineConfig, devices } from '@playwright/test';

/** The built app on its own server: `node --run seed` and `node --run build` come first. */
const port = Number(process.env.PORT || 8792);

export default defineConfig({
  testDir: 'e2e',
  // The development server's smoke has a config of its own: playwright.dev.config.ts.
  testIgnore: 'dev/**',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  webServer: {
    command: 'node server/main.ts',
    url: `http://localhost:${port}/`,
    env: { PORT: String(port), ASTL_SECRET: 'host-example-e2e-only-not-for-production' },
    reuseExistingServer: false,
  },
});
