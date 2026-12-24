/**
 * `<astl-word-search layout="line">` end to end on a phone, on the static page of the `word-search-line` fixture (HTML
 * with answers): a finger along the letters marks a word, also one that goes on in the next row; a finger up or down
 * over them scrolls the page, as anywhere else. Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { expectNoSidewaysScroll, player, questionChecks, waitReady } from './support/player.js';
import { swipe } from './support/touch.js';

test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });

const fixture = readFixture('word-search', 'word-search-line');
const path = `/e2e/fixtures/word-search/${fixture.name}.html`;
// Compiled as astrolabe.js compiles the page (public secret, page path as salt): the same opaque ids.
const exercise = await compileExercise(fixture.source, IN_BROWSER_SECRET, path);
/** The words by their ids in the source, in the letters of the line. */
const WORDS = { banan: 'BANAN', sliwka: 'ŚLIWKA', malina: 'MALINA' };

type Point = readonly [x: number, y: number];

const letters = (page: Page) => player(page).locator('astl-word-search .cell');
const entry = async (page: Page, word: string): Promise<Locator> =>
  player(page).locator(`astl-word-search li[data-item="${await exercise.resolve(`owoce/${word}`)}"]`);

/** The middle of every letter of a word, in the window. The words are where the page's own salt puts them. */
async function lettersOf(page: Page, word: string): Promise<Point[]> {
  const line = await letters(page).evaluateAll((all) =>
    all.map((el) => {
      const box = el.getBoundingClientRect();
      return { letter: el.textContent ?? '', at: [box.x + box.width / 2, box.y + box.height / 2] as const };
    }),
  );
  const from = line
    .map((l) => l.letter)
    .join('')
    .indexOf(word);
  expect(from, `${word} in the line`).toBeGreaterThanOrEqual(0);
  return line.slice(from, from + word.length).map((l) => l.at);
}

test('Given three words in a line of 30 letters on a phone 320 px wide, When a student drags a finger over one that goes on in the next row and taps "Check", Then it is right and the other two are still to find', async ({
  page,
}) => {
  await page.goto(`${STATIC_ORIGIN}${path}`);
  await waitReady(page);
  await expect(letters(page)).toHaveCount(30);
  await expectNoSidewaysScroll(page);

  await letters(page).first().scrollIntoViewIfNeeded();
  const words = await Promise.all(
    Object.entries(WORDS).map(async ([word, spelt]) => ({ word, along: await lettersOf(page, spelt) })),
  );
  const wrapped = words.find(({ along }) => new Set(along.map(([, y]) => Math.round(y))).size === 2);
  if (wrapped === undefined) throw new Error('no word goes on in the next row at this width');
  await swipe(page, wrapped.along);
  const marked = player(page).locator('astl-word-search .cell:has(> .band.found)');
  await expect(marked).toHaveCount(wrapped.along.length);

  await questionChecks(player(page), '(Check|Sprawdź)').first().tap();
  for (const { word } of words)
    await expect(await entry(page, word)).toHaveAttribute(
      'data-verdict',
      word === wrapped.word ? 'correct' : 'empty',
    );
});

test('Given a line of letters on a phone, When a student moves a finger up over the letters, Then the page scrolls and no letter is marked', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 420 });
  await page.goto(`${STATIC_ORIGIN}${path}`);
  await waitReady(page);
  const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
  expect(await scrolled()).toBe(0);
  const box = await letters(page).nth(12).boundingBox();
  if (box === null) throw new Error('not laid out');
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await swipe(
    page,
    [0, 30, 60, 90, 120].map((up): Point => [x, y - up]),
  );
  await expect.poll(scrolled).toBeGreaterThan(50);
  await expect(player(page).locator('astl-word-search .band')).toHaveCount(0);
});
