import { fileURLToPath } from 'node:url';

/** Static server for the repository root, with one generated page per fixture under /e2e/fixtures/. */
export const STATIC_ORIGIN = 'http://localhost:4317';
/** examples/node-server, started as a user would start it. */
export const EXAMPLE_ORIGIN = 'http://localhost:8790';
/** The same example app (`createApp`) serving every valid fixture as an exercise. */
export const FIXTURES_ORIGIN = 'http://localhost:8791';
/** The built docs site (apps/docs/dist) behind `astro preview`. */
export const DOCS_ORIGIN = 'http://localhost:4322';
/** Compile secret of both backend servers, so tests can derive the opaque ids and keys they use. */
export const E2E_SECRET = 'astrolabe-e2e-secret-not-for-production';
/** Where screenshots go (review them by eye). */
export const SHOTS_DIR: string =
  process.env.ASTL_SHOTS_DIR ?? fileURLToPath(new URL('../../test-results/shots/', import.meta.url));
