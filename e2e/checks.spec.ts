/**
 * Checks for several questions end to end, keyboard only, in the page a static HTML author writes (practice that checks
 * one question at a time, the default). Fixture gap-three-sentences: three sentences in a row with a gap each share one
 * Check after the third, with no Check of their own; it checks all three as one check, says "2 of 3 correct", reads it
 * out and keeps the focus. Fixture gap-check-element: each Check element checks its questions, with its own text, and
 * the overall result follows once every question has one.
 */
import { expect, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET, type Play, playableCases } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  expectResult,
  expectVerdict,
  focused,
  player,
  questionChecks,
  screenshots,
  solveAndCheckEach,
  solveByKeyboard,
  waitReady,
} from './support/player.js';

const THREE = '/e2e/fixtures/gap/gap-three-sentences.html';
const ELEMENT = '/e2e/fixtures/gap/gap-check-element.html';

/** The grading case `name` of a fixture, as the page at `path` compiles it. */
async function caseOf(type: string, name: string, path: string, play: string): Promise<Play> {
  const fixture = readFixture(type, name);
  const exercise = await compileExercise(fixture.source, IN_BROWSER_SECRET, path);
  const found = (await playableCases(fixture, exercise)).find((p) => p.name === play);
  if (found === undefined) throw new Error(`no playable case "${play}" in ${type}/${name}`);
  return found;
}

test('three sentences with a gap each: one Check after the third checks all three as one check', async ({
  page,
}) => {
  const play = await caseOf('gap', 'gap-three-sentences', THREE, 'two right, one wrong');
  await page.goto(STATIC_ORIGIN + THREE);
  await waitReady(page);
  const root = player(page);
  const shared = root.locator('.astl-help[data-check="auto"]');
  await expect(shared).toHaveCount(1);
  // The only Check of the page: no field has one of its own.
  await expect(questionChecks(root)).toHaveText(['Check 3 questions']);
  // Right after the third sentence.
  const before = await shared.evaluate((row) => {
    let at = row.previousElementSibling;
    while (at !== null && at.localName !== 'p') at = at.previousElementSibling;
    return at?.textContent ?? '';
  });
  expect(before).toContain('A minute has');
  await solveByKeyboard(page, play.answers, 'Check 3 questions');
  await expect(shared.locator('.help-summary')).toHaveText('2 of 3 correct');
  await expect(root.locator('.live')).toContainText('2 of 3 correct');
  // The focus stays on the Check, so the student can change an answer and check again.
  expect((await focused(page)).text).toBe('Check 3 questions');
  for (const [id, verdict] of Object.entries(play.verdicts)) await expectVerdict(page, id, verdict);
  // One check of the attempt, and every question has a result: the overall one shows.
  await expect(root.locator('.result')).toBeVisible();
  await expectNoSeriousViolations(page);
  await screenshots(page, 'checks-three-sentences');
});

test('each Check element checks its own questions with its own text, then the overall result', async ({
  page,
}) => {
  const play = await caseOf('gap', 'gap-check-element', ELEMENT, 'one wrong in each check');
  await page.goto(STATIC_ORIGIN + ELEMENT);
  await waitReady(page);
  const root = player(page);
  await expect(questionChecks(root)).toHaveText(['Check the numbers 2 questions', 'Check 2 questions']);
  await solveAndCheckEach(page, play.answers);
  await expect(root.locator('.help-summary')).toHaveText(['1 of 2 correct', '1 of 2 correct']);
  await expectResult(page, play);
  await expectNoSeriousViolations(page);
  await screenshots(page, 'checks-elements');
});
