/**
 * The author page, as this host set it up and as an author uses it: the toolbar and the page heads it laid out, its
 * buttons at the toolbar's ends, its stylesheet on the editor's parts, the sticky header and toolbar, and a draft that
 * is written, saved, opened again after a reload and played.
 */
import type { AstlEditor } from '@astl/astrolabe/editor';
import type { Page } from '@playwright/test';
import { pageActions, toolbarLayout } from '../src/editor-options.ts';
import { expect, test } from './fixtures.ts';
import { caretAtEnd, editor, hostParts, probeParts, sideways, waitEditor, waitPlayer } from './support.ts';

/** The toolbar's buttons this host's layout draws, by their names: the view switch is two, featured inserts none. */
const BUTTONS = toolbarLayout
  .flat()
  .flatMap((item) => (item === 'views' ? ['view-visual', 'view-source'] : item === 'featured' ? [] : [item]));

const sourceOf = (page: Page) => editor(page).evaluate((element: AstlEditor) => element.value);

test.beforeEach(async ({ page }) => {
  await page.goto('/author');
  await waitEditor(page);
});

test("the toolbar draws this host's items, in its order, and nothing else", async ({ page }) => {
  // Every button of the toolbar in order, by its part `button-<name>`.
  const drawn = await editor(page).evaluate((element: AstlEditor) =>
    [...(element.toolbar?.shadowRoot?.querySelectorAll('[part]') ?? [])].flatMap((button) =>
      [...button.part].flatMap((part) => (part.startsWith('button-') ? [part.slice('button-'.length)] : [])),
    ),
  );
  expect(drawn).toEqual(BUTTONS);
  // The page reaches each by the name the editor exports, `toolbar-button-<name>`: one button each, in that order.
  const reached = await probeParts(
    page,
    'astl-editor',
    BUTTONS.map((name) => `toolbar-button-${name}`),
  );
  const indexes = BUTTONS.map((name) => reached[`toolbar-button-${name}`] ?? []);
  expect(indexes.map((found) => found.length)).toEqual(BUTTONS.map(() => 1));
  expect(indexes.flat()).toEqual(indexes.flat().toSorted((a, b) => a - b));
});

test("each page's head has this host's actions, in its order", async ({ page }) => {
  // Two pages without titles: every action this host keeps shows.
  await editor(page).evaluate((element: AstlEditor) => {
    element.value =
      '<astl-doc lang="en"><astl-page id="one"><p>First.</p></astl-page><astl-page id="two"><p>Second.</p></astl-page></astl-doc>';
  });
  const heads = editor(page).locator('.astl-page-head');
  await expect(heads).toHaveCount(2);
  for (const head of await heads.all()) {
    const actions = await head
      .locator('[data-action]')
      .evaluateAll((buttons) =>
        buttons
          .filter((button) => button.checkVisibility())
          .map((button) => button.getAttribute('data-action')),
      );
    expect(actions).toEqual(pageActions);
  }
});

test("this host's buttons sit at the toolbar's ends, each a tab stop of its own", async ({ page }) => {
  const tryIt = page.getByRole('button', { name: 'Try it', exact: true });
  const save = page.getByRole('button', { name: 'Save', exact: true });
  await page.getByRole('link', { name: 'Write', exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(tryIt).toBeFocused();
  // The toolbar's own tab stop, between them.
  await page.keyboard.press('Tab');
  const inToolbar = await page.evaluate(() => {
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
    const root = focused?.getRootNode();
    return root instanceof ShadowRoot && root.host.localName === 'astl-toolbar';
  });
  expect(inToolbar).toBe(true);
  await page.keyboard.press('Tab');
  await expect(save).toBeFocused();
});

test("every part of the editor this host's stylesheet styles is there, and its style applies", async ({
  page,
}) => {
  const checks = await hostParts(page, 'astl-editor');
  expect(checks.length).toBeGreaterThan(0);
  expect(checks.filter((check) => check.status !== 'applies')).toEqual([]);
});

test('from 48rem the header and the toolbar stay in view while the page scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  const boxes = await page.evaluate(() => {
    const header = document.querySelector('.site-header')?.getBoundingClientRect();
    const toolbar = document.querySelector('astl-editor')?.toolbar?.getBoundingClientRect();
    return { header: [header?.top, header?.bottom], toolbar: toolbar?.top };
  });
  expect(boxes.header[0]).toBe(0);
  expect(Math.round(boxes.toolbar ?? -1)).toBe(Math.round(boxes.header[1] ?? 0));
  expect(await sideways(page)).toBe(0);
});

test('an author inserts a gap and answers it, saves, reloads, and the draft is still there and plays', async ({
  page,
}) => {
  await caretAtEnd(page, 'Moving air is called');
  await editor(page).getByRole('button', { name: 'Elements', exact: true }).click();
  await editor(page)
    .getByRole('button', { name: /^Gap\b/ })
    .click();
  await editor(page).getByRole('textbox', { name: 'Answer', exact: true }).fill('breeze');
  await expect.poll(() => sourceOf(page)).toContain('answer="breeze"');

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.draft-status')).toContainText('Saved “Air”');
  await expect(page).toHaveURL(/\/author\?draft=draft-\d+$/);
  const id = new URL(page.url()).searchParams.get('draft');

  await page.reload();
  await waitEditor(page);
  await expect.poll(() => sourceOf(page)).toContain('answer="breeze"');

  await page.goto(`/learn/${id}`);
  await waitPlayer(page);
  await page.getByRole('textbox').nth(0).fill('wind');
  await page.getByRole('textbox').nth(1).fill('breeze');
  await page
    .getByRole('button', { name: /^Check\b/ })
    .first()
    .click();
  await expect(page.getByText('2 of 2 correct')).toBeVisible();
});
