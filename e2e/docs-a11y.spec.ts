/**
 * axe on every page of the docs site's sitemap, in the light and the dark theme: 0 serious or critical violations.
 * Live examples are checked once they have mounted.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Page, test } from '@playwright/test';
import { DOCS_ORIGIN } from './support/env.js';
import { repoRoot } from './support/fixtures.mjs';
import { expectNoSeriousViolations } from './support/player.js';

const sitemap = join(repoRoot, 'apps/docs/dist/sitemap-0.xml');
if (!existsSync(sitemap))
  throw new Error('Build the docs site first: pnpm docs:build (pnpm e2e does it for you).');
const paths = [...readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => new URL(match[1] ?? '/').pathname,
);

/** Every player on the page has mounted its view (or failed visibly): nothing is still loading. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('astl-player')).every(
      (player) => (player as HTMLElement & { state?: string }).state !== 'loading',
    ),
  );
}

test('the sitemap lists the docs pages', () => {
  if (paths.length < 40) throw new Error(`only ${paths.length} pages in the sitemap`);
});

for (const path of paths) {
  test(`axe: ${path} (light and dark)`, async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      await page.goto(DOCS_ORIGIN + path);
      await settled(page);
      await expectNoSeriousViolations(page);
    }
  });
}
