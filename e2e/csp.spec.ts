/**
 * The Content Security Policy recommended in the docs' security checklist: astrolabe.js (the player, the elements
 * and the engine) works under it, with no inline script, no inline style and no eval.
 */
import { expect, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { LABELS, player, waitReady } from './support/player.js';

/** The same string as in apps/docs/src/content/docs/guides/security.md. */
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";

const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Strict CSP</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script>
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

test('Given the strict CSP of the security checklist, When a student answers and presses "Check", Then astrolabe.js grades with no policy violation', async ({
  page,
}) => {
  await page.route(`${STATIC_ORIGIN}/strict-csp.html`, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': POLICY },
      body: PAGE,
    }),
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) =>
      seen.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
    );
  });
  await page.goto(`${STATIC_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').fill('grey');
  await player(page).getByRole('radio', { name: 'Eight' }).check();
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  // The player's styles apply (constructable stylesheets are not inline styles): the Check button is styled.
  await expect(player(page).getByRole('button', { name: LABELS.check })).not.toHaveCSS(
    'min-block-size',
    'auto',
  );
  expect(await page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations)).toEqual(
    [],
  );
});
