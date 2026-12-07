/**
 * examples/book: a document of kind "book". At 1600 px the player shows two pages side by side and "Next" turns to the
 * next two; at 1280 px each page of a spread would be under 37.5rem, so it shows one page as an exercise does, and at
 * 390 px one page with nothing sideways. At 1920 px the pages are as wide as an exercise's and the reader switches to
 * one page by keyboard. An exercise of several pages (examples/static-html, widened, with its table of contents)
 * starts on one page and offers two; two fold the contents into their drawer while they need the room. Axe finds
 * nothing serious at any of them (the switch included); plus the screenshots.
 */
import { expect, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { expectNoSeriousViolations, LABELS, player, screenshots, waitReady } from './support/player.js';

const PATH = '/examples/book/index.html';
/** The pages the player shows (in its shadow root; the source in its light DOM is never drawn). */
const shown = (tab: Page) => player(tab).locator('.root astl-page:not([hidden])');

test('Given the book at 1600 px, Then pages 1 and 2 show side by side, "Next" turns to 3 and 4 and then to 5 alone, "Back" turns back', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 1600, height: 800 });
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

test('Given the book at 1280 px, Then a page of a spread would be under 37.5rem: one page shows, as wide as an exercise, with no switch', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 1280, height: 800 });
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  await expect(shown(tab).locator('h2')).toHaveText(['Evaporation']);
  await expect(player(tab).locator('.counter')).toHaveText('Page 1 of 5');
  expect((await player(tab).locator('.canvas').boundingBox())?.width).toBe(760);
  await expect(player(tab).getByRole('group', { name: 'Page layout' })).toHaveCount(0);
});

test('Given the book at 1920 px, Then each page is as wide as an exercise\'s; When the reader picks "One page" by keyboard, Then one page shows, the switch keeps the focus, and axe finds nothing serious', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 1920, height: 900 });
  await tab.goto(STATIC_ORIGIN + PATH);
  await waitReady(tab);
  await expect(shown(tab).locator('h2')).toHaveText(['Evaporation', 'Condensation']);
  for (const width of await shown(tab).evaluateAll((pages) =>
    pages.map((p) => p.getBoundingClientRect().width),
  )) {
    expect(Math.abs(width - 708)).toBeLessThanOrEqual(1);
  }
  const views = player(tab).getByRole('group', { name: 'Page layout' });
  const one = views.getByRole('button', { name: 'One page' });
  await expect(views.getByRole('button', { name: 'Two pages' })).toHaveAttribute('aria-pressed', 'true');
  await expectNoSeriousViolations(tab);
  await one.focus();
  await tab.keyboard.press('Enter');
  await expect(shown(tab).locator('h2')).toHaveText(['Evaporation']);
  await expect(one).toHaveAttribute('aria-pressed', 'true');
  await expect(one).toBeFocused();
  await expect(player(tab).locator('.counter')).toHaveText('Page 1 of 5');
  await expectNoSeriousViolations(tab);
});

test('Given an exercise of two pages with its table of contents at 1500 px, Then it starts on one page with the switch; When the reader picks "Two pages", Then both pages show and the contents go into their drawer, and "One page" brings them back beside the card', async ({
  page: tab,
}) => {
  await tab.setViewportSize({ width: 1500, height: 900 });
  await tab.goto(`${STATIC_ORIGIN}/examples/static-html/index.html`);
  await waitReady(tab);
  // The page's column is 760 px: the host widens it and shows the table of contents.
  await tab.addStyleTag({ content: 'main { max-inline-size: none; }' });
  await player(tab).evaluate((p) => p.setAttribute('page-nav', 'contents'));
  const views = player(tab).getByRole('group', { name: 'Page layout' });
  const two = views.getByRole('button', { name: 'Two pages' });
  const one = views.getByRole('button', { name: 'One page' });
  await expect(one).toHaveAttribute('aria-pressed', 'true');
  await expect(shown(tab).locator('h2')).toHaveText(['Animals']);
  await expect(player(tab).locator('nav.contents')).toBeVisible();

  await two.click();
  await expect(shown(tab).locator('h2')).toHaveText(['Animals', 'Numbers']);
  await expect(player(tab).locator('.contents-button')).toHaveAccessibleName('Contents Pages 1-2 of 2');
  await expect(player(tab).locator('nav.contents')).toHaveCount(0);
  expect(
    await tab.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);
  await expectNoSeriousViolations(tab);

  await one.click();
  await expect(shown(tab).locator('h2')).toHaveText(['Animals']);
  await expect(player(tab).locator('nav.contents')).toBeVisible();
});
