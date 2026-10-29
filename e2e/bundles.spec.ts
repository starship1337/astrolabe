/**
 * The script-tag bundles as files. A page may load an entry with a cache-busting query (astrolabe.js?v=1): chunks
 * import each other by relative URL, so they must never import an entry, or the page would run a second copy of it
 * (and its custom elements would be "already defined").
 */
import { expect, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { LABELS, player, waitReady } from './support/player.js';

/** The bundle folder, as the static server serves the repository. */
const CDN = '/packages/astrolabe/dist/cdn/';

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Versioned bundle</title>
    <script type="module" src="${CDN}astrolabe.js?v=1"></script>
  </head>
  <body>
    <astl-player locale="en">
      <astl-doc lang="en">
        <p>An elephant is <astl-gap id="g1" answer="grey"></astl-gap>.</p>
        <astl-choice id="q1">
          <astl-prompt>How many legs does a spider have?</astl-prompt>
          <astl-option id="a" correct>Eight</astl-option>
          <astl-option id="b">Six</astl-option>
        </astl-choice>
      </astl-doc>
    </astl-player>
  </body>
</html>`;

test('Given a page that loads astrolabe.js?v=1, When a student answers and presses "Check", Then the bundle runs once, its chunks come from dist/cdn/chunks/ and it grades', async ({
  page,
}) => {
  const scripts: string[] = [];
  const errors: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (url.pathname.endsWith('.js')) scripts.push(url.pathname + url.search);
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.route(`${STATIC_ORIGIN}/versioned.html`, (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: PAGE }),
  );
  await page.goto(`${STATIC_ORIGIN}/versioned.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').fill('grey');
  await player(page).getByRole('radio', { name: 'Eight' }).check();
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  // The entry once, with its query; every other script is a chunk of the same folder.
  expect(scripts.filter((script) => !script.startsWith(`${CDN}chunks/`))).toEqual([`${CDN}astrolabe.js?v=1`]);
  expect(scripts.length, 'the shared runtime chunk').toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
