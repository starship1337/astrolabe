import { fileURLToPath } from 'node:url';

/**
 * Added to every port below, so several checkouts (e.g. git worktrees) can run `pnpm e2e` at the same time:
 * `ASTL_E2E_PORT_OFFSET=100 pnpm e2e`.
 */
const offset = Number(process.env.ASTL_E2E_PORT_OFFSET ?? 0);
const origin = (port: number) => `http://localhost:${port + offset}`;

/** Static server for the repository root, with one generated page per fixture under /e2e/fixtures/. */
export const STATIC_ORIGIN: string = origin(4317);
/** examples/node-server, started as a user would start it. */
export const EXAMPLE_ORIGIN: string = origin(8790);
/** The same example app (`createApp`) serving every valid fixture as an exercise. */
export const FIXTURES_ORIGIN: string = origin(8791);
/** The built docs site (apps/docs/dist) behind `astro preview`. */
export const DOCS_ORIGIN: string = origin(4322);
/** examples/tiptap-editor, built for production and served by `vite preview`. */
export const TIPTAP_ORIGIN: string = origin(4323);
/** Compile secret of both backend servers, so tests can derive the opaque ids and keys they use. */
export const E2E_SECRET = 'astrolabe-e2e-secret-not-for-production';
/** Where screenshots go (review them by eye). */
export const SHOTS_DIR: string =
  process.env.ASTL_SHOTS_DIR ?? fileURLToPath(new URL('../../test-results/shots/', import.meta.url));
