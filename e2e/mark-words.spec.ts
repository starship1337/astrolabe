/**
 * `<astl-mark-words>` in the real bundle (astrolabe.js, HTML with answers), the way a student meets it: words marked in
 * colours with the keyboard only, one changed and one cleared, every mark announced, kept over a reload and graded word
 * by word; on a touch screen a colour and letters inside words chosen with taps. Every valid fixture of the passage is
 * also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { checkEach, expectNoSeriousViolations, player, screenshots, waitReady } from './support/player.js';

const t = (key: string, params: Record<string, string | number> = {}, locale = 'en') =>
  ui(key, params, 'astl.mark-words', locale);

const passage = (page: Page): Locator => player(page).locator('.canvas astl-mark-words');
const live = (page: Page) => player(page).locator('.live');
const colour = (page: Page, name: string): Locator => passage(page).getByRole('radio', { name });
/** The words to select, or only those marked: the text of each, in order. */
const words = (page: Page, marked = false): Locator =>
  passage(page).locator(`[role="checkbox"]${marked ? '[aria-checked="true"]' : ''}`);

test('Given nouns to mark in blue and verbs in pink, When a keyboard user marks words, changes one, clears one and reloads, Then the marks are kept and each has the verdict of its colour', async ({
  page,
}) => {
  const source = readFixture('mark-words', 'mark-words-categories').source;
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Words</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script></head>
    <body><astl-player locale="en" persist>${source}</astl-player></body></html>`;
  await page.route(`${STATIC_ORIGIN}/mark-words-persist.html`, (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body }),
  );
  await page.goto(`${STATIC_ORIGIN}/mark-words-persist.html`);
  await waitReady(page);
  const said = (word: string, category: string) =>
    expect(live(page)).toHaveText(t('ui.marked', { word, category }));

  // Two stops: the colours, with the first one chosen, then the passage.
  await page.keyboard.press('Tab');
  await expect(colour(page, 'rzeczowniki')).toBeFocused();
  await expect(colour(page, 'rzeczowniki')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(words(page).first()).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await said('kot', 'rzeczowniki');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await said('wskoczył', 'rzeczowniki');

  // The other colour: the word goes over to it, and a second press takes the mark of another word off.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('ArrowRight');
  await expect(colour(page, 'czasowniki')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(words(page).nth(2), 'back at the word used last').toBeFocused();
  await page.keyboard.press('Space');
  await said('wskoczył', 'czasowniki');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  await said('płot', 'czasowniki');
  expect(await words(page, true).allTextContents()).toEqual(['kot', 'wskoczył', 'płot']);
  await expectNoSeriousViolations(page);

  await expect
    .poll(() =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('astl:snapshot:')).length),
    )
    .toBe(1);
  await page.reload();
  await waitReady(page);
  expect(await words(page, true).allTextContents()).toEqual(['kot', 'wskoczył', 'płot']);
  await checkEach(player(page));
  expect(
    await words(page, true).evaluateAll((all) => all.map((word) => (word as HTMLElement).dataset.verdict)),
  ).toEqual(['correct', 'correct', 'incorrect']);
  // Seven words: the noun, the verb and the three of no kind are right; a noun in pink and a verb left out are not.
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 5, max: 7 }));
  await screenshots(page, 'mark-words-categories-checked');
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('Given letters to mark in several words, When a student taps each vowel, Then only those letters are marked and all are right', async ({
    page,
  }) => {
    await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/mark-words/mark-words-letters.html`);
    await waitReady(page);
    const letters = await words(page).allTextContents();
    expect(letters.join('')).toBe('rowerjabłkodrzewomydło');
    for (const [i, letter] of letters.entries()) if ('aeoy'.includes(letter)) await words(page).nth(i).tap();
    expect(await words(page, true).allTextContents()).toEqual(['o', 'e', 'a', 'o', 'e', 'o', 'y', 'o']);
    await checkEach(player(page));
    await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 22, max: 22 }));
    await expectNoSeriousViolations(page);
    await screenshots(page, 'mark-words-letters-checked');
  });

  test('Given two colours, When a student taps a colour and then words, Then the words take it, and a tap in the other colour changes one', async ({
    page,
  }) => {
    await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/mark-words/mark-words-categories.html`);
    await waitReady(page);
    const marks = () =>
      words(page, true).evaluateAll((all) =>
        all.map((word) => [word.textContent, (word as HTMLElement).dataset.line]),
      );
    await passage(page).getByText('czasowniki', { exact: true }).tap();
    await words(page).nth(1).tap();
    await words(page).nth(2).tap();
    expect(await marks()).toEqual([
      ['kot', '2'],
      ['wskoczył', '2'],
    ]);
    await passage(page).getByText('rzeczowniki', { exact: true }).tap();
    await words(page).nth(1).tap();
    expect(await marks()).toEqual([
      ['kot', '1'],
      ['wskoczył', '2'],
    ]);
  });
});
