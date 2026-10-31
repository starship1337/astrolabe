/**
 * <astl-select> end to end, keyboard only, in the page a static HTML author writes (fixture select-twelve: a search
 * list with 12 options and a dropdown): typing filters the search list and the live region says how many options are
 * left, arrows and Enter pick, type-ahead and Enter answer the dropdown's list, and the same answers grade the same
 * when the search list is turned into a dropdown. Fixture select-buttons: the arrow keys pick a button, and the
 * attempt grades as the same source with dropdowns does.
 */
import { expect, type Page, test } from '@playwright/test';
import { typeAhead } from '../packages/components/src/testing/e2e.js';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET, playableCases, scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  expectResult,
  focused,
  LABELS,
  player,
  screenshots,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

const fixture = readFixture('select', 'select-twelve');
const PATH = '/e2e/fixtures/select/select-twelve.html';
/** The same page with the search list as a dropdown (served by a route below). */
const DROPDOWN_PATH = '/e2e/fixtures/select/select-twelve-dropdown.html';
const dropdownSource = fixture.source.replace('variant="search"', 'variant="dropdown"');

/** Tabs until a select has the focus. */
async function tabToSelect(page: Page): Promise<void> {
  for (let i = 0; i < 10; i++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)).kind === 'select') return;
  }
  throw new Error('no select got the focus');
}

/** Serves `twinPath`: the page at `path` with the fixture's `source` replaced by `twin`. */
async function serveTwin(
  page: Page,
  path: string,
  twinPath: string,
  source: string,
  twin: string,
): Promise<void> {
  const original = await (await page.request.get(STATIC_ORIGIN + path)).text();
  await page.route(STATIC_ORIGIN + twinPath, (route) =>
    route.fulfill({
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
      body: original.replace(source, twin),
    }),
  );
}

/** Tabs to "Check" and presses it; returns the score line and the verdict of the first select. */
async function check(
  page: Page,
): Promise<{ readonly score: string | null; readonly verdict: string | null }> {
  for (let i = 0; i < 20 && (await focused(page)).text !== LABELS.check; i++)
    await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const score = player(page).locator('.result .score');
  await expect(score).toBeVisible();
  return {
    score: await score.textContent(),
    verdict: await player(page).locator('astl-select .astl-verdict').first().getAttribute('data-verdict'),
  };
}

test('Given <astl-select id="s1" variant="search"> with 12 options, When the student types "mam", Then only matching options remain, the count is announced, and arrows and Enter pick', async ({
  page,
}) => {
  await page.goto(STATIC_ORIGIN + PATH);
  await waitReady(page);
  await tabToSelect(page);
  const search = player(page).locator('astl-select[variant="search"] input');
  await expect(search).toBeFocused();
  await expect(search).toHaveAttribute('role', 'combobox');
  await expect(search).toHaveAttribute('aria-label', ui('ui.label', { n: 1 }, 'astl.select'));
  await page.keyboard.type('mam');
  const options = player(page).locator('astl-select[variant="search"] [role="option"]');
  await expect(options).toHaveText(['mammal']);
  await expect(search).toHaveAttribute('aria-expanded', 'true');
  await expect(player(page).locator('.live')).toHaveText(ui('ui.results', { count: 1 }, 'astl.select'));
  await page.keyboard.press('ArrowDown');
  await expect(search).toHaveAttribute(
    'aria-activedescendant',
    (await options.first().getAttribute('id')) ?? '',
  );
  await page.keyboard.press('Enter');
  await expect(search).toHaveValue('mammal');
  await expect(search).toHaveAttribute('aria-expanded', 'false');

  // The dropdown: a list in the components' style, answered by type-ahead and Enter.
  await tabToSelect(page);
  const dropdown = player(page).locator('astl-select:not([variant]) [role="combobox"]');
  await expect(dropdown).toBeFocused();
  await typeAhead(page, 'arachnid');
  await page.keyboard.press('Enter');
  await expect(dropdown).toHaveText('arachnid');
  for (let i = 0; i < 5 && (await focused(page)).text !== LABELS.check; i++) await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }));
  await expectNoSeriousViolations(page);
  await screenshots(page, 'select-twelve-checked');
});

test('Given the same exercise with variant="dropdown", Then every grading case a student can enter grades identically in both variants', async ({
  page,
}) => {
  await serveTwin(page, PATH, DROPDOWN_PATH, fixture.source, dropdownSource);
  const search = await compileExercise(fixture.source, IN_BROWSER_SECRET, PATH);
  const dropdown = await compileExercise(dropdownSource, IN_BROWSER_SECRET, DROPDOWN_PATH);
  const searchPlays = await playableCases(fixture, search);
  const dropdownPlays = await playableCases({ ...fixture, source: dropdownSource }, dropdown);
  expect(dropdownPlays.map((p) => p.name)).toEqual(searchPlays.map((p) => p.name));
  for (const [i, play] of searchPlays.entries()) {
    const twin = dropdownPlays[i];
    if (twin === undefined) throw new Error(`no dropdown twin for ${play.name}`);
    // The engine grades both alike (by element, the opaque ids differ with the page path).
    expect({ score: twin.result.score, counts: twin.result.counts }, play.name).toEqual({
      score: play.result.score,
      counts: play.result.counts,
    });
    for (const [path, plays] of [
      [PATH, play],
      [DROPDOWN_PATH, twin],
    ] as const) {
      await page.goto(STATIC_ORIGIN + path);
      await waitReady(page);
      await solveByKeyboard(page, plays.answers, LABELS.check);
      await expectResult(page, plays);
    }
  }
});

test('Given Polish content, When the student types "zolw" in the search list, Then "żółw" is found and picked', async ({
  page,
}) => {
  await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/select/select-polish.html?locale=pl`);
  await waitReady(page);
  await tabToSelect(page);
  await page.keyboard.type('zolw');
  const select = player(page).locator('astl-select[variant="search"]');
  await expect(select.locator('[role="option"]')).toHaveText(['żółw']);
  await expect(player(page).locator('.live')).toHaveText(ui('ui.results', { count: 1 }, 'astl.select', 'pl'));
  await page.keyboard.press('Tab');
  await expect(select.locator('input')).toHaveValue('żółw');
  await expectNoSeriousViolations(page);
});

test('Given "The cat sat on the [mat / hat]" in the buttons variant, When a keyboard student presses Tab, then ArrowRight, Then "hat" is picked, and the attempt grades the same as the dropdown variant of the same source', async ({
  page,
}) => {
  const buttons = readFixture('select', 'select-buttons');
  const path = '/e2e/fixtures/select/select-buttons.html';
  const twinPath = '/e2e/fixtures/select/select-buttons-dropdown.html';
  const twin = buttons.source.replaceAll('variant="buttons"', 'variant="dropdown"');
  await serveTwin(page, path, twinPath, buttons.source, twin);

  await page.goto(STATIC_ORIGIN + path);
  await waitReady(page);
  await tabToSelect(page);
  // The mounted select (the player's light DOM keeps the inert source copy).
  const cat = player(page).locator('[role="radiogroup"]').first();
  const radios = cat.locator('input[type="radio"]');
  await expect(cat).toHaveAttribute('aria-label', ui('ui.label', { n: 1 }, 'astl.select'));
  await expect(radios.first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(radios.nth(1)).toBeFocused();
  await expect(radios.nth(1)).toBeChecked();
  await expect(cat.locator('label:has(input:checked)')).toHaveText('hat');
  await expectNoSeriousViolations(page);
  const picked = await check(page);
  expect(picked).toEqual({ score: scoreText({ score: 0, max: 2 }), verdict: 'incorrect' });
  await screenshots(page, 'select-buttons-checked');

  await page.goto(STATIC_ORIGIN + twinPath);
  await waitReady(page);
  await tabToSelect(page);
  await typeAhead(page, 'hat');
  await page.keyboard.press('Enter');
  await expect(player(page).locator('astl-select [role="combobox"]').first()).toHaveText('hat');
  expect(await check(page)).toEqual(picked);
});
