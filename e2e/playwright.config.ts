import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import {
  DOCS_ORIGIN,
  E2E_SECRET,
  EXAMPLE_ORIGIN,
  FIXTURES_ORIGIN,
  STATIC_ORIGIN,
  TIPTAP_ORIGIN,
} from './support/env.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = (origin: string) => new URL(origin).port;
const vite = `${root}node_modules/.bin/vite`;

/**
 * End-to-end tests of both usage modes in Chromium: the two examples, plus every valid fixture as a static page
 * (HTML with answers) and as a backend exercise (HTML + backend), the TipTap editor example and the docs site. Run `pnpm e2e` from the
 * repository root; it builds the packages, the bundles and the docs site first.
 */
export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  outputDir: '../test-results/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  // The HTML report survives the next run's cleanup of outputDir, so a rare failure can still be inspected.
  reporter: process.env.CI
    ? 'github'
    : [['list'], ['html', { open: 'never', outputFolder: '../playwright-report' }]],
  use: {
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Greyscale text on every system: Linux's subpixel (LCD) text puts coloured fringes on the edges of glyphs, which
    // the colour checks of the screenshots (forced-colors.spec.ts) would count as an author's colour.
    // The microphone is a machine of the browser's own that beeps once a second, and every page may use it: nobody is
    // there to be asked, and a test needs no sound of the room.
    launchOptions: {
      args: ['--disable-lcd-text', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
    },
  },
  projects: [{ name: 'chromium' }],
  webServer: [
    {
      command: 'node e2e/servers/static.mjs',
      cwd: root,
      url: `${STATIC_ORIGIN}/package.json`,
      env: { PORT: port(STATIC_ORIGIN) },
      reuseExistingServer: false,
    },
    {
      command: 'node examples/node-server/server.mjs',
      cwd: root,
      url: `${EXAMPLE_ORIGIN}/astrolabe.css`,
      env: { PORT: port(EXAMPLE_ORIGIN), ASTL_SECRET: E2E_SECRET },
      reuseExistingServer: false,
    },
    {
      command: 'node e2e/servers/fixture-backend.mjs',
      cwd: root,
      url: `${FIXTURES_ORIGIN}/astrolabe.css`,
      env: { PORT: port(FIXTURES_ORIGIN), ASTL_SECRET: E2E_SECRET },
      reuseExistingServer: false,
    },
    {
      command: `node scripts/astro.mjs preview --port ${port(DOCS_ORIGIN)}`,
      cwd: `${root}apps/docs`,
      url: `${DOCS_ORIGIN}/`,
      reuseExistingServer: false,
    },
    {
      // A production build, as a host deploys it: TipTap in its own chunk, CSS in files (no inline styles).
      command: `${vite} build --logLevel warn && ${vite} preview --port ${port(TIPTAP_ORIGIN)} --strictPort`,
      cwd: `${root}examples/tiptap-editor`,
      url: `${TIPTAP_ORIGIN}/`,
      reuseExistingServer: false,
    },
  ],
});
