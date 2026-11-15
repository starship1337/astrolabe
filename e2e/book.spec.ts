/**
 * examples/book: a document of kind "book". At 1280 px the player shows two pages side by side and "Next" turns to the
 * next two; at 390 px it shows one page at a time and nothing scrolls sideways. Axe finds nothing serious at either;
 * plus the screenshots.
 */
import { expect, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { expectNoSeriousViolations, LABELS, player, screenshots, waitReady } from './support/player.js';

const PATH = '/examples/book/index.html';
/** The pages the player shows (in its shadow root; the source in its light DOM is never drawn). */
const shown = (tab: Page) => player(tab).locator('.root astl-page:not([hidden])');

test('Given the book at 1280 px, Then pages 1 and 2 show side by side, "Next" turns to 3 and 4 and then to 5 alone, "Back" turns back', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  await expect(shown(tab).locator('h2')).toHaveText(['Evaporation', 'Condensation']);
  const [left, right] = await Promise.all([shown(tab).nth(0).boundingBox(), shown(tab).nth(1).boundingBox()]);
  expect(right?.y).toBe(left?.y);
  expect(right?.x ?? 0).toBeGreaterThan((left?.x ?? 0) + (left?.width ?? 0));
  await expect(player(tab).locator('.counter')).toHaveText('Pages 1-2 of 5');
  await expectNoSeriousViolations(tab);

  await player(tab).getByRole('button', { name: LABELS.next }).click();
  await expect(shown(tab).locator('h2')).toHaveText(['Precipitation', 'Collection']);
  await expect(player(tab).locator('.counter')).toHaveText('Pages 3-4 of 5');
  await player(tab).getByRole('button', { name: LABELS.next }).click();
  await expect(shown(tab).locator('h2')).toHaveText(['Check yourself']);
  await expect(player(tab).locator('.counter')).toHaveText('Page 5 of 5');
  await player(tab).getByRole('button', { name: LABELS.previous }).click();
  await expect(shown(tab).locator('h2')).toHaveText(['Precipitation', 'Collection']);
  // The turn slides the spread in (240 ms): the screenshots show it once it has ended.
  await tab.waitForFunction(
    () => document.querySelector('astl-player')?.shadowRoot?.getAnimations().length === 0,
  );
  await screenshots(tab, 'book');
});

test('Given the book at 390 px, Then one page shows at a time, nothing scrolls sideways and axe finds nothing serious', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 390, height: 844 });
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  await expect(shown(tab).locator('h2')).toHaveText(['Evaporation']);
  await expect(player(tab).locator('.counter')).toHaveText('Page 1 of 5');
  expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expectNoSeriousViolations(tab);
  await player(tab).getByRole('button', { name: LABELS.next }).click();
  await expect(shown(tab).locator('h2')).toHaveText(['Condensation']);
});
