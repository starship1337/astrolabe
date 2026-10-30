// The gallery in Chromium, for the scripts that look at it (shoot.mjs takes screenshots, check-visual.mjs measures):
// its own Vite server on a free port (port 0, so it never collides with another dev server; no watcher and no HMR, so
// an edit elsewhere in the repository cannot reload a page halfway), and pages that serve the fixtures' files.
import { join } from 'node:path';
import { chromium } from 'playwright';
import { createServer } from 'vite';

const root = import.meta.dirname;
const components = join(root, '../../packages/components/src');

/** Starts the server and the browser; `open(query)` gives a page of the gallery once every player in it is set. */
export async function startGallery() {
  const server = await createServer({
    root,
    configFile: join(root, 'vite.config.ts'),
    server: { port: 0, hmr: false, watch: null },
    logLevel: 'warn',
  });
  await server.listen();
  const base = server.resolvedUrls?.local[0];
  if (!base) throw new Error('vite did not report a URL');
  // The address the fixtures name their pictures and media on, from its TypeScript module (through Vite, like the
  // gallery).
  const { FIXTURE_ASSETS } = await server.ssrLoadModule(join(components, 'testing/assets.ts'));
  const browser = await chromium.launch();
  return {
    browser,
    /** A gallery page for these query parameters (theme, width, locale, template, fixture); throws on page errors. */
    async open(query, viewport = { width: 1440, height: 1000 }) {
      const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
      // The files of the fixture folders, found by the path alone (a query, such as a video's `?part=1`, names none).
      await page.route(`${FIXTURE_ASSETS}**`, (route) =>
        route.fulfill({
          path: join(components, decodeURIComponent(new URL(route.request().url()).pathname)),
        }),
      );
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      const search = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== ''));
      await page.goto(`${base}?${search}`);
      await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 300_000 });
      if (errors.length > 0) throw new Error(`gallery errors (${search}):\n${errors.join('\n')}`);
      return page;
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}
