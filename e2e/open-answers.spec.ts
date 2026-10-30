/**
 * Open answers against the fixture backend (the test-only open-answer component; a real long answer comes later):
 * written by keyboard, sent with the hand-in, never graded, and the result's line for the teacher.
 */
import { expect, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { recordExchanges } from './support/leaks.js';
import { LABELS, player, waitReady } from './support/player.js';

const page = (exercise: string, mode: 'practice' | 'test') =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise, mode })}`;

test('Given a test with a gap and an open answer, When a student writes a long answer by keyboard and hands in, Then the answer is sent, the score covers the gap and a line counts the answers for the teacher', async ({
  page: tab,
}) => {
  const exchanges = recordExchanges(tab, FIXTURES_ORIGIN);
  await tab.goto(page('open-answer/open-answer-mixed-polish', 'test'));
  await waitReady(tab);
  const essay = 'Lubię park nad rzeką. '.repeat(70).trim();
  await player(tab).locator('astl-gap input').focus();
  await tab.keyboard.type('Warszawa');
  await tab.keyboard.press('Tab');
  await tab.keyboard.insertText(essay);
  await player(tab).getByRole('button', { name: LABELS.submit }).click();
  // Nothing graded is left empty: no confirmation, the answers go straight in.
  await expect(player(tab).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.count', { count: 1 }));
  const submit = (await exchanges()).find((e) => e.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {}).sort()).toEqual([essay, 'Warszawa'].sort());
});

test('Given an exercise with only an open answer, When a student hands it in, Then the result says the answers went to the teacher, with no score', async ({
  page: tab,
}) => {
  await tab.goto(page('open-answer/open-answer-basic', 'test'));
  await waitReady(tab);
  await player(tab).locator('test-open-answer textarea').focus();
  await tab.keyboard.type('I collect stones.');
  await player(tab).getByRole('button', { name: LABELS.submit }).click();
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  await expect(player(tab).locator('.result .score')).toHaveCount(0);
  await expect(player(tab).locator('test-open-answer textarea')).toHaveJSProperty('readOnly', true);
});
