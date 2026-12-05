/**
 * The table of contents through astrolabe.js (`page-nav="contents"`): the static page's player loads its module as a
 * chunk of its own, and only once it shows the contents; at 1280 px the list sits beside the card, at 390 px a button
 * with the counter opens it in a drawer. Axe finds nothing serious, nothing scrolls sideways.
 */
import { expect, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { expectNoSeriousViolations, player, waitReady } from './support/player.js';

const PATH = '/examples/static-html/index.html';

test('Given the static page, When the host sets page-nav="contents", Then astrolabe.js loads the table of contents as a chunk of its own, the list sits beside the card at 1280 px and opens from a button in a drawer at 390 px', async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/chunks/')) chunks.push(path);
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(STATIC_ORIGIN + PATH);
  await waitReady(page);
  const contentsChunk = (path: string) => /\/chunks\/contents-[\w-]+\.js$/.test(path);
  expect(chunks.filter(contentsChunk), 'no contents chunk for the page bar').toEqual([]);

  // The page's column is 760 px: wide enough for the list beside the card once the host widens it.
  await page.addStyleTag({ content: 'main { max-inline-size: 1100px; }' });
  await player(page).evaluate((p) => p.setAttribute('page-nav', 'contents'));
  const rows = player(page).locator('.contents-item');
  await expect(rows).toHaveCount(2);
  expect(chunks.filter(contentsChunk)).toHaveLength(1);
  await expect(rows.first()).toHaveAccessibleName('1 Animals, practice, not answered');
  await expect(player(page).locator('.header')).toHaveCount(0);
  const [list, card] = await Promise.all([
    player(page).locator('nav.contents').boundingBox(),
    player(page).locator('.canvas').boundingBox(),
  ]);
  expect((list?.x ?? 0) + (list?.width ?? 0)).toBeLessThanOrEqual(card?.x ?? 0);
  await expectNoSeriousViolations(page);

  await rows.nth(1).click();
  await expect(player(page).locator('astl-page:not([hidden]) > h2')).toHaveText('Numbers');

  await page.setViewportSize({ width: 390, height: 844 });
  const button = player(page).locator('.contents-button');
  await expect(button).toHaveAccessibleName('Contents Page 2 of 2');
  await button.click();
  const drawer = player(page).locator('dialog.contents-drawer');
  await expect(drawer).toBeVisible();
  await expectNoSeriousViolations(page);
  await rows.first().click();
  await expect(drawer).toBeHidden();
  await expect(player(page).locator('astl-page:not([hidden]) > h2')).toHaveText('Animals');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);
});
