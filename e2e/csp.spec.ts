/**
 * The Content Security Policy recommended in the docs' security checklist: the three bundles work under it, with no
 * inline script, no inline style and no eval. Their element chunks, and the editor's TipTap chunk, load with dynamic
 * import(), which `script-src 'self'` covers: same origin, from the bundle folder.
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

/** The bundle folder, as the static server serves the repository. */
const CDN = `${STATIC_ORIGIN}/packages/astrolabe/dist/cdn/`;
/** The editor's TipTap chunk: the built-in surface, with TipTap and ProseMirror. */
const TIPTAP_CHUNK = `${CDN}chunks/surface-`;

/** An authoring page: the editor bundle and `body`, which may load more same-origin scripts. */
const editorPage = (body: string) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Strict CSP, editor</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe-editor.js"></script>
  </head>
  <body>
    ${body}
  </body>
</html>`;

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
  const { scripts } = await strictAttempt(page, 'gap/gap-basic');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await player(page).locator('astl-gap input').first().fill('Paris');
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 4 }));
  expect(scripts.every((script) => script.startsWith(`${FIXTURES_ORIGIN}/`))).toBe(true);
  expect(scripts.some((script) => script.startsWith(`${FIXTURES_ORIGIN}/chunks/gap-`))).toBe(true);
  // A view with no style and no layout never asks for them.
  expect(scripts.some((script) => script.includes('/chunks/styled-'))).toBe(false);
  expect(await violations(page)).toEqual([]);
});

/** A page with the player only, on the attempt the fixture backend makes of a fixture, served under the policy. */
async function strictAttempt(page: Page, exercise: string) {
  const backend = await (
    await page.request.get(`${FIXTURES_ORIGIN}/?exercise=${exercise}&mode=practice`)
  ).text();
  const element = /<astl-player [^>]*><\/astl-player>/.exec(backend)?.[0];
  expect(element).toBeDefined();
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>Strict CSP, backend</title>
    <script type="module" src="/astrolabe-player.js"></script></head><body>${element}</body></html>`;
  return strict(page, `${FIXTURES_ORIGIN}/strict-csp.html`, body);
}

/** What the policy says of styles. The pictures of a dataset come from an address it does not list, on purpose. */
const styleViolations = async (page: Page) =>
  (await violations(page)).filter((violation) => violation.startsWith('style-src'));

test("Given the strict CSP, When a view has authors' styles and layouts, Then they are drawn with no policy violation, and only then the module of styles is requested", async ({
  page,
}) => {
  const { scripts } = await strictAttempt(page, 'gap/gap-styled');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('h2')).toHaveCSS('color', 'rgb(47, 86, 217)');
  await expect(player(page).locator('h2')).toHaveCSS('text-align', 'center');
  await expect(player(page).locator('astl-doc')).toHaveCSS('font-family', /Georgia/);
  await expect(player(page).locator('astl-gap').first()).toHaveCSS('font-weight', '700');
  await player(page).locator('astl-gap input').first().fill('hive');
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 3 }));
  expect(scripts.filter((script) => script.includes('/chunks/styled-'))).toHaveLength(1);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a component copies its styled content into its shadow root, Then the copy keeps its style with no policy violation', async ({
  page,
}) => {
  await strictAttempt(page, 'mark-words/mark-words-styled');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('astl-mark-words .text span[style]').first()).toHaveCSS(
    'color',
    'rgb(138, 59, 18)',
  );
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When a layout has columns with a block component, Then at 320 px a student gets one column in reading order with no policy violation', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await strictAttempt(page, 'choice/choice-in-columns');
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  const [first, second] = await player(page)
    .locator('astl-columns > astl-column')
    .evaluateAll((columns) => columns.map((column) => column.getBoundingClientRect().toJSON()));
  expect(second.top).toBeGreaterThanOrEqual(first.bottom);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(await styleViolations(page)).toEqual([]);
});

test('Given a view with styles, When the module of styles cannot be fetched, Then the exercise still plays, unstyled', async ({
  page,
}) => {
  await strictAttempt(page, 'gap/gap-styled');
  await page.route('**/chunks/styled-*', (route) => route.abort());
  await page.goto(`${FIXTURES_ORIGIN}/strict-csp.html`);
  await waitReady(page);
  await expect(player(page).locator('h2')).not.toHaveCSS('color', 'rgb(47, 86, 217)');
  expect(await player(page).locator('[style]').count()).toBe(0);
  await player(page).locator('astl-gap input').first().fill('hive');
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 3 }));
  expect(await styleViolations(page)).toEqual([]);
});

test('Given the strict CSP, When an author types, inserts a gap, sets its answer and previews in astrolabe-editor.js, Then TipTap loads as its own chunk with no policy violation and no <style> element', async ({
  page,
}) => {
  const { scripts } = await strict(
    page,
    `${STATIC_ORIGIN}/strict-csp-editor.html`,
    editorPage('<astl-editor locale="en"></astl-editor>'),
  );
  await page.goto(`${STATIC_ORIGIN}/strict-csp-editor.html`);
  const editor = page.locator('astl-editor');
  const surface = editor.getByRole('textbox', { name: 'Exercise content' });
  await surface.click();
  await page.keyboard.type('A young cat is a ');
  await editor.getByRole('button', { name: 'Elements', exact: true }).click();
  await editor.getByRole('button', { name: /^Gap\b/ }).click();
  await expect(editor.locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor.locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-1');
  await editor.getByRole('textbox', { name: 'Answer', exact: true }).fill('kitten');
  await expect(surface.locator('.astl-chip')).toHaveText('kitten');
  await expect(editor.locator('astl-issues .summary')).toHaveText('No errors or warnings.');

  await editor.getByRole('button', { name: 'Preview', exact: true }).click();
  const preview = editor.locator('astl-preview astl-player');
  await preview.locator('astl-gap input').fill('kitten');
  await preview.getByRole('button', { name: LABELS.check }).click();
  await expect(preview.locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));

  expect(scripts.every((script) => script.startsWith(CDN))).toBe(true);
  expect(scripts.filter((script) => script.startsWith(TIPTAP_CHUNK))).toHaveLength(1);
  expect(scripts.some((script) => script.startsWith(`${CDN}chunks/gap-`))).toBe(true);
  expect(await page.locator('style').count()).toBe(0);
  expect(await violations(page)).toEqual([]);
});

test('Given astrolabe-editor.js with a <textarea slot="surface"> and its adapter, When an author inserts a gap and previews, Then no TipTap chunk is requested', async ({
  page,
}) => {
  // The page's own script, a same-origin file as the policy wants: it plugs the textarea in.
  await page.route(`${STATIC_ORIGIN}/editor-textarea.js`, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/javascript; charset=utf-8' },
      body: `import { createTextareaAdapter } from '/packages/astrolabe/dist/cdn/astrolabe-editor.js';
const editor = document.querySelector('astl-editor');
editor.adapter = createTextareaAdapter(editor.querySelector('textarea'));`,
    }),
  );
  const body = `<astl-editor locale="en"><textarea slot="surface" aria-label="Source">&lt;astl-doc lang="en"&gt;&lt;p&gt;A young cat is a .&lt;/p&gt;&lt;/astl-doc&gt;</textarea></astl-editor>
    <script type="module" src="/editor-textarea.js"></script>`;
  const { scripts } = await strict(page, `${STATIC_ORIGIN}/strict-csp-textarea.html`, editorPage(body));
  await page.goto(`${STATIC_ORIGIN}/strict-csp-textarea.html`);
  const editor = page.locator('astl-editor');
  const textarea = editor.locator('textarea');
  await textarea.evaluate((el: HTMLTextAreaElement) => {
    const at = el.value.indexOf('.</p>');
    el.focus();
    el.setSelectionRange(at, at);
    el.dispatchEvent(new Event('select'));
  });
  await editor.getByRole('button', { name: 'Elements', exact: true }).click();
  await editor.getByRole('button', { name: /^Gap\b/ }).click();
  await expect(editor.locator('astl-inspector h2')).toHaveText('Gap');
  await expect(editor.locator('astl-inspector h2')).toHaveAttribute('data-id', 'gap-1');
  await editor.getByRole('textbox', { name: 'Answer', exact: true }).fill('kitten');
  await expect(textarea).toHaveValue(
    '<astl-doc lang="en"><p>A young cat is a <astl-gap id="gap-1" answer="kitten"></astl-gap>.</p></astl-doc>',
  );
  await editor.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(editor.locator('astl-preview astl-player astl-gap')).toHaveCount(1);
  await page.waitForLoadState('networkidle');

  expect(scripts.every((script) => script.startsWith(`${STATIC_ORIGIN}/`))).toBe(true);
  expect(scripts.filter((script) => script.startsWith(TIPTAP_CHUNK))).toEqual([]);
  expect(scripts.some((script) => script.startsWith(`${CDN}chunks/gap-`))).toBe(true);
  await expect(editor.locator('.astl-surface')).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
});
