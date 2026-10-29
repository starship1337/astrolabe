/**
 * The Content Security Policy recommended in the docs' security checklist: both bundles work under it, with no inline
 * script, no inline style and no eval. Their element chunks load with dynamic import(), which `script-src 'self'`
 * covers: same origin, from the bundle folder.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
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

/** Serves `body` at `url` under the policy, and records violations and script requests (path only). */
async function strict(page: Page, url: string, body: string): Promise<{ readonly scripts: string[] }> {
  await page.route(url, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': POLICY },
      body,
    }),
  );
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { cspViolations: string[] }).cspViolations = seen;
    document.addEventListener('securitypolicyviolation', (event) =>
      seen.push(`${event.effectiveDirective}: ${event.blockedURI || 'inline'}`),
    );
  });
  const scripts: string[] = [];
  page.on('request', (request) => {
    const target = new URL(request.url());
    if (target.pathname.endsWith('.js')) scripts.push(`${target.origin}${target.pathname}`);
  });
  return { scripts };
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);

test('Given the strict CSP of the security checklist, When a student answers and presses "Check", Then astrolabe.js loads its element chunks and grades with no policy violation', async ({
  page,
}) => {
  const { scripts } = await strict(page, `${STATIC_ORIGIN}/strict-csp.html`, PAGE);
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
  const cdn = `${STATIC_ORIGIN}/packages/astrolabe/dist/cdn/`;
  expect(scripts.every((script) => script.startsWith(cdn))).toBe(true);
  for (const chunk of ['chunks/runtime-', 'chunks/gap-', 'chunks/choice-']) {
    expect(
      scripts.some((script) => script.startsWith(cdn + chunk)),
      chunk,
    ).toBe(true);
  }
  expect(await violations(page)).toEqual([]);
});

test('Given the strict CSP and a backend, When a student checks an answer, Then astrolabe-player.js loads its element chunks and grades through the endpoint with no policy violation', async ({
  page,
}) => {
  // A real attempt of the fixture backend; its page carries an inline script, so this page has the player only.
  const backend = await (
    await page.request.get(`${FIXTURES_ORIGIN}/?exercise=gap/gap-basic&mode=practice`)
  ).text();
  const element = /<astl-player [^>]*><\/astl-player>/.exec(backend)?.[0];
  expect(element).toBeDefined();
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Strict CSP, backend</title>
    <script type="module" src="/astrolabe-player.js"></script></head><body>${element}</body></html>`;
  const { scripts } = await strict(page, `${FIXTURES_ORIGIN}/strict-csp.html`, body);
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').first().fill('Paris');
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 4 }));
  expect(scripts.every((script) => script.startsWith(`${FIXTURES_ORIGIN}/`))).toBe(true);
  expect(scripts.some((script) => script.startsWith(`${FIXTURES_ORIGIN}/chunks/gap-`))).toBe(true);
  expect(await violations(page)).toEqual([]);
});
