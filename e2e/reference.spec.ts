/**
 * Reference sheets as a student meets them on the backend example (HTML + backend), keyboard only: a tab of the table
 * of contents beside the card at 1280 px, a drawer over the page at 390 px, "Enlarge" in both senses of a way back.
 * An answer half typed stays as it was, the arrow keys turn no page from the panel, and Escape gives the focus back. Their
 * module is a chunk of its own that only a view with sheets loads. Axe finds nothing serious, nothing scrolls sideways.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  player,
  reach,
  waitReady,
} from './support/player.js';

const FORMULAS = 'Short multiplication formulas';
const QUADRATIC = 'Quadratic function';

/** Opens a dataset's exercise with its table of contents, in a column wide enough for it beside the card. */
async function open(page: Page, id: string): Promise<void> {
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'practice' })}`);
  await waitReady(page);
  await page.addStyleTag({ content: 'main { max-inline-size: 1100px; }' });
  await player(page).evaluate((p) => {
    p.setAttribute('page-nav', 'contents');
    p.setAttribute('page-keys', 'page');
  });
}

test('Given two sheets beside the card, When a keyboard-only student reads one between two answers, Then it stays open, no page turns, and "List" and Escape lead back', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, 'gap/gap-reference-pages');
  const heading = player(page).locator('.root > .canvas astl-page:not([hidden]) > h2');
  const answer = player(page).locator('.root > .canvas astl-page:not([hidden]) astl-gap input').first();
  const sheet = (name: string) => player(page).getByRole('region', { name });
  const title = (name: string) => player(page).getByRole('heading', { name });

  await expect(player(page).getByRole('tab', { name: 'Contents' })).toHaveAttribute('aria-selected', 'true');
  await reach(page, 'Contents');
  await page.keyboard.press('ArrowRight');
  await expect(player(page).getByRole('tab', { name: 'Reference' })).toBeFocused();
  await expect(player(page).getByRole('tab', { name: 'Reference' })).toHaveAttribute('aria-selected', 'true');
  await expectNoSeriousViolations(page);

  await reach(page, FORMULAS);
  await page.keyboard.press('Enter');
  await expect(title(FORMULAS)).toBeFocused();
  await expect(sheet(FORMULAS)).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(heading).toHaveText('Expand the brackets');
  await expectNoSeriousViolations(page);

  await answer.focus();
  await page.keyboard.type('x^2+');
  await expect(sheet(FORMULAS)).toBeVisible();
  await reach(page, 'List', 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(player(page).getByRole('button', { name: FORMULAS })).toBeFocused();

  await reach(page, QUADRATIC);
  await page.keyboard.press('Enter');
  await expect(title(QUADRATIC)).toBeFocused();
  await reach(page, 'Enlarge');
  await page.keyboard.press('Enter');
  const dialog = player(page).getByRole('dialog', { name: QUADRATIC });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('table', { name: 'How many roots' })).toBeVisible();
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(player(page).getByRole('button', { name: 'Enlarge' })).toBeFocused();
  await expect(sheet(QUADRATIC)).toBeVisible();
  await expect(answer).toHaveValue('x^2+');
  await expect(heading).toHaveText('Expand the brackets');
});

test('Given a phone, When a keyboard-only student opens a sheet with half an answer typed, Then it lies over the page, and Escape goes back to the button with the page and the answer as they were', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, 'gap/gap-reference-wide-polish');
  const card = player(page).locator('.root > .canvas');
  const answer = card.locator('astl-gap input').first();
  await answer.focus();
  await page.keyboard.type('Na2');
  const top = await page.evaluate(() => scrollY);

  await reach(page, 'Reference', 'Shift+Tab');
  await page.keyboard.press('Enter');
  const drawer = player(page).locator('dialog.contents-drawer');
  await expect(drawer).toBeVisible();
  // The only sheet opens at once.
  const title = player(page).getByRole('heading', { name: /^Układ okresowy/ });
  await expect(title).toBeFocused();
  await expect(drawer.getByRole('table')).toBeVisible();
  // Wider than the phone: its box is a stop of the keyboard from the frame after it shows.
  await expect(drawer.locator('.astl-table-scroll')).toHaveAttribute('tabindex', '0');
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(player(page).getByRole('button', { name: 'Reference' })).toBeFocused();
  await expect(answer).toHaveValue('Na2');
  expect(await page.evaluate(() => scrollY)).toBe(top);
});

test("Given a slow network, When the sheets' module comes after the exercise is drawn, Then a table wider than the phone is a stop of the keyboard and shows that it goes on", async ({
  page,
}) => {
  await page.route('**/chunks/reference-*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    await route.continue();
  });
  await page.setViewportSize({ width: 390, height: 700 });
  await open(page, 'gap/gap-reference-wide-polish');
  await reach(page, 'Reference');
  await page.keyboard.press('Enter');
  const table = player(page).locator('dialog.contents-drawer .astl-table');
  await expect(table).toBeVisible();
  await expect(table.locator('.astl-table-scroll')).toHaveAttribute('tabindex', '0');
  await expect(table).toHaveAttribute('data-more-end');
});

test('Given a sheet taller than the room under the head of the page, When a student scrolls it to its end with the wheel or the keys, Then its last line is on the screen; enlarged, it ends without the page behind it moving', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await open(page, 'gap/gap-reference-pages');
  await player(page).getByRole('tab', { name: 'Reference' }).click();
  await player(page).getByRole('button', { name: QUADRATIC }).click();
  const sheet = player(page).getByRole('region', { name: QUADRATIC });
  const top = () => page.evaluate(() => scrollY);
  /** The page at its top for good: a scroll that the wheel or a key set going may take it down once more. */
  const toTop = () =>
    expect(async () => {
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(100);
      expect(await top()).toBe(0);
    }).toPass();
  /** How far under the edge of the screen the sheet ends, and how much of it is still to scroll. */
  const hidden = () =>
    sheet.evaluate((el) => [
      Math.max(0, Math.round(el.getBoundingClientRect().bottom - innerHeight)),
      Math.round(el.scrollHeight - el.clientHeight - el.scrollTop),
    ]);
  const [under, left] = await hidden();
  expect(under).toBeGreaterThan(0);
  expect(left).toBeGreaterThan(0);
  const wheel = async () => {
    await sheet.hover({ position: { x: 40, y: 40 } });
    for (let turn = 0; turn < 20; turn++) await page.mouse.wheel(0, 120);
  };
  await wheel();
  await expect.poll(hidden).toEqual([0, 0]);

  await toTop();
  await sheet.evaluate((el) => {
    el.scrollTop = 0;
  });
  await sheet.focus();
  for (let press = 0; press < 6; press++) await page.keyboard.press('PageDown');
  await expect.poll(hidden).toEqual([0, 0]);

  await toTop();
  await player(page).getByRole('button', { name: 'Enlarge' }).click();
  await wheel();
  await expect.poll(async () => (await hidden())[1]).toBe(0);
  expect(await top()).toBe(0);
});

test('Given a view with sheets and one without, When each loads, Then only the first asks for the module of sheets', async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/\/chunks\/reference-[\w-]+\.js$/.test(path)) chunks.push(path);
  });
  await open(page, 'gap/gap-table');
  await expect(player(page).getByRole('button', { name: 'Reference' })).toHaveCount(0);
  expect(chunks).toEqual([]);
  await open(page, 'gap/gap-reference-pages');
  await expect(player(page).getByRole('tab', { name: 'Reference' })).toBeVisible();
  expect(chunks).toHaveLength(1);
});
