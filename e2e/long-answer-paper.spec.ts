/**
 * `<astl-long-answer>` with paper as a student meets it on the backend example (HTML + backend): the text written by
 * keyboard sits on the rules, the box grows by whole lines, and printed the page keeps the paper and the whole
 * answer. Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { expectNoSeriousViolations, focused, player, waitReady } from './support/player.js';

const exercise = `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'long-answer/long-answer-paper', mode: 'practice' })}`;

/** Each box: its paper, height in lines, whether its rules print, whether it shows all it holds. */
const boxes = (page: import('@playwright/test').Page) =>
  player(page)
    .locator('astl-long-answer textarea')
    .evaluateAll((all) =>
      (all as HTMLTextAreaElement[]).map((box) => {
        const style = getComputedStyle(box);
        const line = Number.parseFloat(style.lineHeight);
        const borders = Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
        return {
          paper: box.dataset.paper ?? 'plain',
          lines: Math.round((box.getBoundingClientRect().height - borders) / line),
          rules: style.backgroundImage !== 'none',
          prints: style.printColorAdjust === 'exact',
          whole: box.scrollHeight <= box.clientHeight,
        };
      }),
    );

test('Given ruled, squared and dotted boxes, When a keyboard-only student writes six lines into a four-line box, Then it grows to six whole lines, and printed every box keeps its paper and shows its whole answer', async ({
  page,
}) => {
  await page.goto(exercise);
  await waitReady(page);
  for (let step = 0; step < 20 && (await focused(page)).localName !== 'textarea'; step++)
    await page.keyboard.press('Tab');
  for (const line of ['One.', 'Two.', 'Three.', 'Four.', 'Five.']) {
    await page.keyboard.type(line);
    await page.keyboard.press('Enter');
  }
  await page.keyboard.type('Six.');
  expect(await boxes(page)).toEqual([
    { paper: 'lines', lines: 6, rules: true, prints: true, whole: true },
    { paper: 'squares', lines: 3, rules: true, prints: true, whole: true },
    { paper: 'dots', lines: 2, rules: true, prints: true, whole: true },
    { paper: 'lines', lines: 1, rules: true, prints: true, whole: true },
  ]);
  await expectNoSeriousViolations(page);
  await page.emulateMedia({ media: 'print' });
  expect(
    (await boxes(page)).map(({ paper, lines, rules, prints, whole }) => [paper, lines, rules, prints, whole]),
  ).toEqual([
    ['lines', 6, true, true, true],
    ['squares', 3, true, true, true],
    ['dots', 2, true, true, true],
    ['lines', 1, true, true, true],
  ]);
});
