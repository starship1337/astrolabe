/**
 * Pictures under the strict Content Security Policy of the security checklist (`img-src 'self'`), and the URL policy.
 * The picture fixtures name their images on `FIXTURE_ASSETS` (an address the default policy accepts, which never
 * resolves); the images are files of the fixture folders, so a page here serves them same-origin.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURE_ASSETS } from '../packages/components/src/testing/assets.js';
import { STATIC_ORIGIN } from './support/env.js';
import { engineFor, IN_BROWSER_SECRET, scoreText, ui } from './support/exercise.js';
import { allFixtures } from './support/fixtures.mjs';
import { LABELS, player, waitReady } from './support/player.js';

/** The same string as in apps/docs/src/content/docs/guides/security.md. */
const POLICY =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; base-uri 'none'; frame-ancestors 'self'";
const SERVED = '/packages/components/src/';

/** A picture on the asset host (media files and posters there are e2e/media.spec.ts's). */
const PICTURE = new RegExp(
  `\\ssrc="${FIXTURE_ASSETS.replaceAll('.', '\\.')}[^"]+\\.(?:svg|png|jpe?g|gif|webp|avif)"`,
);
const pictures = allFixtures().filter((f) => f.valid && PICTURE.test(f.source));

const pageWith = (source: string, scripts: readonly string[]) => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Pictures</title>
    ${scripts.map((src) => `<script type="module" src="${src}"></script>`).join('\n    ')}
  </head>
  <body>
    <astl-player locale="en">${source}</astl-player>
  </body>
</html>`;

/** Serves `body` at `path` of the static origin under the policy, and records violations. */
async function strict(page: Page, path: string, body: string): Promise<string> {
  const url = `${STATIC_ORIGIN}${path}`;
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
  return url;
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as { cspViolations: string[] }).cspViolations);

/**
 * Every picture the canvas renders, once loaded: its address, size and what the player set. Rendered ones only (with
 * a box): a flash card renders one side at a time, and the pictures of the other sides only once they are turned to;
 * a memory card's face is rendered but hidden until the student turns it, and it loads all the same.
 */
async function shown(page: Page) {
  const all = player(page).locator('.canvas').locator('img');
  const rendered = () => all.evaluateAll((list) => list.map((el) => el.getClientRects().length > 0));
  await expect.poll(async () => (await rendered()).some(Boolean)).toBe(true);
  const flags = await rendered();
  const images = (await all.all()).filter((_, i) => flags[i]);
  for (const img of images) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
  }
  return Promise.all(
    images.map((image) =>
      image.evaluate((img: HTMLImageElement) => {
        // The canvas around the picture, also from a component's shadow root (a passage shows a copy of its text).
        let canvas: Element | null = null;
        for (let at: Element | null = img; canvas === null && at !== null; ) {
          canvas = at.closest('.canvas');
          const root = at.getRootNode();
          at = root instanceof ShadowRoot ? root.host : null;
        }
        return {
          path: new URL(img.src).pathname,
          loading: img.getAttribute('loading'),
          decoding: img.getAttribute('decoding'),
          fits: img.getBoundingClientRect().width <= (canvas?.clientWidth ?? 0),
        };
      }),
    ),
  );
}

const CDN = '/packages/astrolabe/dist/cdn/astrolabe.js';

for (const fixture of pictures) {
  test(`Given the strict CSP, When ${fixture.id} plays with its pictures on the same origin, Then they load, fit and break no rule`, async ({
    page,
  }) => {
    // The page's own address for the images: absolute, so the default URL policy keeps it.
    const source = fixture.source.replaceAll(FIXTURE_ASSETS, `${STATIC_ORIGIN}${SERVED}`);
    const url = await strict(page, `/pictures/${fixture.type}/${fixture.name}.html`, pageWith(source, [CDN]));
    await page.goto(url);
    await waitReady(page);
    const images = await shown(page);
    expect(images.length).toBeGreaterThan(0);
    for (const image of images) {
      expect(image.path.startsWith(`${SERVED}${fixture.type}/fixtures/${fixture.name}/`)).toBe(true);
      expect(image).toMatchObject({ loading: 'lazy', decoding: 'async', fits: true });
    }
    // axe runs on every fixture in e2e/fixtures.spec.ts: it needs an inline script, which this policy blocks.
    // This source is part of the page: the browser itself reports each of its `style` attributes as it reads the page
    // (guides/security). What the policy says of them is all it may say.
    const reports = await violations(page);
    const styled = fixture.source.includes(' style=');
    expect(reports.filter((report) => !styled || !report.startsWith('style-src-attr'))).toEqual([]);
  });
}

test.describe('the URL policy', () => {
  const fixture = pictures.find((f) => f.id === 'gap/gap-picture');
  if (fixture === undefined) throw new Error('gap/gap-picture is missing');
  // What a host that serves its own pictures writes: paths on its origin.
  const relative = fixture.source.replaceAll(FIXTURE_ASSETS, SERVED);

  test('Given the default policy, When a source names its pictures by relative paths, Then the author gets the URL_BLOCKED errors', async ({
    page,
  }) => {
    const url = await strict(page, '/pictures/default-policy.html', pageWith(relative, [CDN]));
    await page.goto(url);
    const engine = engineFor(IN_BROWSER_SECRET);
    const errors = engine.validate(relative).issues.filter((issue) => issue.severity === 'error');
    expect(errors.map((issue) => issue.code)).toEqual(['URL_BLOCKED', 'URL_BLOCKED', 'URL_BLOCKED']);
    await expect(player(page).locator('.problem')).toHaveText(ui('error.source_invalid'));
    await expect(player(page).locator('.problem-details')).toHaveText(
      errors.map((issue) => engine.describe(issue, 'en')).join('\n'),
    );
    expect(await violations(page)).toEqual([]);
  });

  test('Given a host policy that allows its picture paths in the engine and the player, When the source plays, Then the pictures show and the exercise grades', async ({
    page,
  }) => {
    // The page's own module (a same-origin file, as the CSP wants): one policy for the in-page engine and the player.
    // It imports the bundle, so it runs right after the bundle defines the player and before the player reads the page.
    await page.route(`${STATIC_ORIGIN}/pictures/policy.js`, (route) =>
      route.fulfill({
        status: 200,
        headers: { 'content-type': 'text/javascript; charset=utf-8' },
        body: `import { createEngine, createSourceCompiler, definePlayer, IN_BROWSER_SECRET, isSafeUrl } from '${CDN}';
const urlPolicy = (url, { tag }) => isSafeUrl(url) || (tag === 'img' && /^\\/packages\\/components\\/src\\/(?:[\\w-]+\\/)*[\\w-]+(?:\\.[\\w-]+)*$/.test(url));
definePlayer({ urlPolicy, compileSource: createSourceCompiler(createEngine({ secret: IN_BROWSER_SECRET, urlPolicy })) });`,
      }),
    );
    const url = await strict(page, '/pictures/host-policy.html', pageWith(relative, ['/pictures/policy.js']));
    await page.goto(url);
    await waitReady(page);
    const images = await shown(page);
    expect(images.map((image) => image.path)).toEqual([
      `${SERVED}gap/fixtures/gap-picture/tree.svg`,
      `${SERVED}gap/fixtures/gap-picture/robin.svg`,
      `${SERVED}gap/fixtures/gap-picture/spider.svg`,
    ]);
    await expect(player(page).locator('.canvas figure figcaption')).toContainText('Many animals');
    for (const [index, answer] of ['hive', 'nest', 'web'].entries()) {
      await player(page).locator('astl-gap input').nth(index).fill(answer);
    }
    await player(page).getByRole('button', { name: LABELS.check }).click();
    await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 3, max: 3 }));
    expect(await violations(page)).toEqual([]);
  });
});

test('Given the strict CSP and astrolabe-editor.js with the host upload, When an author pastes a picture file and gives its alt text and caption, Then the uploaded picture shows in the surface and the source with no policy violation', async ({
  page,
}) => {
  const src = `${STATIC_ORIGIN}${SERVED}gap/fixtures/gap-picture/tree.svg`;
  // The host's module (same origin, as the CSP wants): the bundle defines the editor, a second call adds the upload.
  await page.route(`${STATIC_ORIGIN}/pictures/editor.js`, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/javascript; charset=utf-8' },
      body: `import { defineEditor } from '/packages/astrolabe/dist/cdn/astrolabe-editor.js';
defineEditor({ uploadAsset: async () => ({ src: ${JSON.stringify(src)}, width: 320, height: 200 }) });`,
    }),
  );
  const body = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Pictures, editor</title>
    <script type="module" src="/pictures/editor.js"></script>
  </head>
  <body>
    <astl-editor locale="en"></astl-editor>
  </body>
</html>`;
  const url = await strict(page, '/pictures/editor.html', body);
  await page.goto(url);
  const editor = page.locator('astl-editor');
  const surface = editor.getByRole('textbox', { name: 'Exercise content' });
  await surface.click();
  await page.keyboard.type('A tree in spring.');
  await surface.evaluate((el) => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(
      new File(['<svg xmlns="http://www.w3.org/2000/svg"/>'], 'tree.svg', { type: 'image/svg+xml' }),
    );
    el.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
  });
  const dialog = editor.getByRole('dialog', { name: 'Add a picture' });
  await expect(dialog.getByRole('textbox', { name: 'Picture address (URL)' })).toHaveValue(src);
  await expect(dialog.getByRole('status').filter({ hasText: 'Uploaded.' })).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Alt text' }).fill('An apple tree with a bird');
  await dialog.getByRole('textbox', { name: 'Caption (optional)' }).fill('Our tree');
  await dialog.getByRole('button', { name: 'Insert' }).click();
  await expect(dialog).toBeHidden();
  const picture = editor.locator('.astl-surface figure.astl-figure img');
  await expect(picture).toHaveAttribute('src', src);
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
    .toBe(true);
  await expect(editor.locator('.astl-surface figure .astl-picture-alt')).toHaveText(
    'Picture: An apple tree with a bird',
  );
  const value = await editor.evaluate((el) => (el as HTMLElement & { value: string }).value);
  expect(value).toContain(
    `<figure><img src="${src}" alt="An apple tree with a bird" width="320" height="200"><figcaption>Our tree</figcaption></figure>`,
  );
  expect(await violations(page)).toEqual([]);
});
