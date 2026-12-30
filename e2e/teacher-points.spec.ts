/**
 * Points a teacher gives open answers, through a server and what it kept: handed in they wait, then the server grades the
 * same answers again with them and the open page shows it. What the lines say in each state, where they stand and how
 * they look is in their browser tests (packages/player).
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { type AttemptPolicy, TEST_POLICY } from '../packages/core/dist/index.js';
import { E2E_SECRET, FIXTURES_ORIGIN } from './support/env.js';
import { compileExercise, type Exercise, scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { expectNoKeyData, recordExchanges } from './support/leaks.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';

const POLICY: AttemptPolicy = { ...TEST_POLICY, teacherPoints: true };
const CHUNK = '**/chunks/teacher-points-*.js';
const ANSWER = 'The wooden one, metal gets hot faster.';

async function open(page: Page): Promise<Exercise> {
  const { id, source } = readFixture('long-answer', 'long-answer-rubric');
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'test-points' })}`);
  await waitReady(page);
  return compileExercise(source, E2E_SECRET, id);
}

const result = (page: Page): Locator => player(page).locator('.result');
const line = (page: Page): Locator => player(page).locator('[part~="teacher-points"]');
const question = (page: Page): Locator => player(page).locator('astl-long-answer textarea').first();

/** The host's own part: a teacher gives points, the server grades again, and the page gives the player what came. */
const give = (page: Page, points: Record<string, number>): Promise<void> =>
  player(page).evaluate(async (el, body) => {
    const attempt = el.getAttribute('endpoint')?.split('/').at(-1);
    const response = await fetch(`/teacher/${attempt}`, { method: 'POST', body: JSON.stringify(body) });
    (el as unknown as { response: unknown }).response = await response.json();
  }, points);

test('Given a test whose open answer a teacher marks, When a keyboard-only student hands in, Then the score is of the rest and three points wait; and When the teacher gives two of them, Then the open page shows them in the score, and the answers and the focus stay', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  const asked = page.waitForResponse(CHUNK);
  const exercise = await open(page);
  // The module comes with the view: a hand-in on a connection that has gone bad since still says that points wait.
  await asked;
  await page.route(CHUNK, (route) => route.abort());
  await expect(line(page)).toHaveCount(0);

  await player(page).locator('astl-gap input').focus();
  await page.keyboard.type('conductor');
  await page.keyboard.press('Tab');
  await page.keyboard.type(ANSWER);
  await reach(page, LABELS.submit);
  await page.keyboard.press('Enter');
  await expect(result(page).locator('.score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(result(page)).toContainText('3 points wait for your teacher.');
  await expect(line(page)).toHaveText('Waiting for your teacher, up to 3 points');
  await expect(player(page).locator('[aria-invalid="true"]')).toHaveCount(0);
  await expect(result(page)).toBeFocused();
  await expectNoSeriousViolations(page);

  await give(page, { [await exercise.resolve('spoons')]: 2 });
  await expect(result(page).locator('.score')).toHaveText(scoreText({ score: 3, max: 4 }));
  await expect(result(page)).toContainText('From your teacher: 2 of 3 points');
  await expect(result(page)).not.toContainText('wait');
  await expect(line(page)).toHaveText('Your teacher gave 2 of 3 points');
  await expect(question(page)).toHaveValue(ANSWER);
  await expect(result(page)).toBeFocused();
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);

  const all = await exchanges();
  expectNoKeyData(all, exercise, POLICY);
  // Nothing but the hand-in went to the checker.
  const sent = all.filter(({ path }) => path.startsWith('/api/')).map(({ path }) => path.split('/').at(-1));
  expect(sent).toEqual(['submit']);
});

test('Given that the module of these points cannot be fetched, When a student hands in, Then the result is there without them and says that an answer goes to the teacher', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(CHUNK, (route) => route.abort());
  await open(page);
  await player(page).locator('astl-gap input').fill('conductor');
  await question(page).fill(ANSWER);
  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await expect(result(page).locator('.score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(result(page)).toContainText(ui('result.teacher.count', { count: 1 }));
  await expect(line(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});
