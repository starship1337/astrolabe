/**
 * Advice by score (`<astl-score-bands>`) as a student meets it on the fixture backend: what to do next, for the score
 * they have. With a keyboard alone in practice, a page and a question at a time, and in a test on a phone. The browser
 * gets the one text that is for the score, with the score, and never the others. Which check brings which text, and how
 * the box looks, is in its browser tests (packages/player).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type AttemptPolicy, PRACTICE_POLICY, TEST_POLICY } from '../packages/core/dist/index.js';
import { E2E_SECRET, FIXTURES_ORIGIN } from './support/env.js';
import { compileExercise, scoreText } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { type Exchange, expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';

/** The texts of the fixture's bands: the first page's two, then the three of the whole exercise. */
const ATLAS = 'Zajrzyj do atlasu i spróbuj jeszcze raz.';
const RIVERS = 'Stolice sąsiadów już znasz. Czas na rzeki.';
const AGAIN = 'Powtórz lekcje 1-3 i spróbuj jeszcze raz.';
const MOST = 'Nieźle, większość już umiesz.';
const WELL_DONE = 'Świetnie, możesz iść dalej!';

async function open(
  page: Page,
  mode: 'practice' | 'test',
): Promise<(policy: AttemptPolicy) => Promise<readonly Exchange[]>> {
  const { id, source } = readFixture('gap', 'gap-score-bands-polish');
  const exercise = await compileExercise(source, E2E_SECRET, id);
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode })}`);
  await waitReady(page);
  return async (policy) => {
    const all = await exchanges();
    expectNoKeyData(all, exercise, policy);
    return all;
  };
}

const advice = (page: Page): Locator => player(page).locator('[part="advice"]:visible');
const field = (page: Page, n: number): Locator => player(page).locator('astl-gap input').nth(n);

/** Which of the texts the browser has been sent so far. */
const sent = (exchanges: readonly Exchange[]): string[] =>
  [ATLAS, RIVERS, AGAIN, MOST, WELL_DONE].filter((text) =>
    exchanges.some(({ body }) => body.replace(/<[^>]*>/g, '').includes(text)),
  );

test('Given practice and only a keyboard, When a student checks a page and then the questions of the next one, Then the page says what to do for its score, and the check of the last questions brings the advice for the whole exercise', async ({
  page,
}) => {
  const requests = await open(page, 'practice');
  expect(sent(await requests(PRACTICE_POLICY))).toEqual([]);

  // Two of three on the first page: 66%.
  await page.keyboard.press('Tab');
  await field(page, 0).focus();
  await page.keyboard.type('Warszawa');
  await field(page, 1).focus();
  await page.keyboard.type('Praha');
  await field(page, 2).focus();
  await page.keyboard.type('Budapeszt');
  await reach(page, LABELS.checkPage);
  await page.keyboard.press('Enter');
  await expect(advice(page)).toHaveText(new RegExp(`${RIVERS}\\s*$`));
  await expect(advice(page)).toContainText('Advice:');
  const row = player(page).getByRole('group', { name: 'Help with this page' });
  await expect(row.locator('[part="check-summary"]')).toHaveText('2 of 3 correct');
  await expect(player(page).locator('.root > .live')).toContainText(RIVERS);
  await expect(player(page).locator('.result')).toBeHidden();
  expect(sent(await requests(PRACTICE_POLICY))).toEqual([RIVERS]);
  await expectNoSeriousViolations(page);

  await reach(page, LABELS.next);
  await page.keyboard.press('Enter');
  await reach(page, 'Hint 1 of 1');
  await page.keyboard.press('Enter');
  await field(page, 3).focus();
  await page.keyboard.type('Wisła');
  await field(page, 4).focus();
  await page.keyboard.type('Wrocław');
  await expect(player(page).locator('.result')).toBeHidden();
  // The one Check of the page's two fields gives the last questions their result.
  await reach(page, `${LABELS.check} 2 questions`);
  await page.keyboard.press('Enter');

  // Four right of five, half a point off for the hint: 70%.
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 3.5, max: 5 }));
  const whole = player(page).locator('.result [part="advice"]');
  await expect(whole).toContainText(MOST);
  await expect(whole.getByRole('listitem')).toHaveText([
    'przejrzyj zadania z błędem,',
    'przeczytaj jeszcze raz lekcję 3.',
  ]);
  await expect(player(page).locator('.root > .live')).toContainText(MOST);
  await expectNoSeriousViolations(page);
  const all = await requests(PRACTICE_POLICY);
  expect(sent(all)).toEqual([RIVERS, MOST]);
  // One check of the first page and one of the second's fields: the advice for the whole costs none of its own.
  expect(all.filter(({ path }) => path.endsWith('/check'))).toHaveLength(2);
});

test('Given a test on a phone, When a student hands it in, Then the result has the advice for the score, the page has its own, and nothing came before', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const requests = await open(page, 'test');
  await field(page, 0).fill('Kraków');
  await field(page, 1).fill('Praga');
  await player(page).getByRole('button', { name: LABELS.next }).click();
  await field(page, 3).fill('Wisła');
  await expect(advice(page)).toHaveCount(0);
  expect(sent(await requests(TEST_POLICY))).toEqual([]);

  await player(page).getByRole('button', { name: LABELS.submit, exact: true }).click();
  await player(page).getByRole('button', { name: LABELS.confirm }).click();
  // Two of five: 40%. The second page has no advice of its own, the first got one of three.
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 5 }));
  await expect(player(page).locator('.result [part="advice"]')).toContainText(AGAIN);
  await expectNoSidewaysScroll(page);
  await player(page).getByRole('button', { name: LABELS.previous }).click();
  await expect(player(page).locator('.astl-help [part="advice"]:visible')).toContainText(ATLAS);
  await expectNoSidewaysScroll(page);
  await expectNoSeriousViolations(page);
  expect(sent(await requests(TEST_POLICY))).toEqual([ATLAS, AGAIN]);
});
