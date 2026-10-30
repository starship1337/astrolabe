/**
 * Open answers against the fixture backend (the built-in long answer): what the hand-in sends. The keyboard play of
 * every long-answer fixture, the results and the read-only box after a hand-in are in fixtures.spec.ts and the
 * component matrix; this checks the request itself, which those do not.
 */
import { expect, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { recordExchanges } from './support/leaks.js';
import { LABELS, player, waitReady } from './support/player.js';

const page = (exercise: string, mode: 'practice' | 'test') =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise, mode })}`;

test('Given a test with a gap and a long answer, When a student writes a long answer by keyboard and hands in, Then the answer is sent, the score covers the gap and a line counts the answers for the teacher', async ({
  page: tab,
}) => {
  const exchanges = recordExchanges(tab, FIXTURES_ORIGIN);
  await tab.goto(page('long-answer/long-answer-mixed-polish', 'test'));
  await waitReady(tab);
  const essay = 'Lubię park nad rzeką. '.repeat(70).trim();
  await player(tab).locator('astl-gap input').focus();
  await tab.keyboard.type('Wisła');
  await tab.keyboard.press('Tab');
  await tab.keyboard.insertText(essay);
  await player(tab).getByRole('button', { name: LABELS.submit }).click();
  // Nothing graded is left empty: no confirmation, the answers go straight in.
  await expect(player(tab).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(player(tab).locator('.result .teacher')).toHaveText(ui('result.teacher.count', { count: 1 }));
  const submit = (await exchanges()).find((e) => e.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {}).sort()).toEqual([essay, 'Wisła'].sort());
});
