/**
 * `<astl-true-false>` as a student meets it on the backend example (HTML + backend), keyboard only: Tab moves from
 * statement to statement, the arrow keys stay inside one pair, and a blank statement counts as an empty answer when
 * handing in, never as "false". Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import {
  confirmSubmit,
  expectNoSeriousViolations,
  focused,
  LABELS,
  player,
  waitReady,
} from './support/player.js';

const exercise = (mode: 'practice' | 'test') =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'true-false/true-false-basic', mode })}`;

/** Presses Tab until a radio has the focus; returns its group name and value. */
async function tabToRadio(page: Page): Promise<{ name: string; value: string }> {
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press('Tab');
    const focus = await focused(page);
    if (focus.kind === 'radio') return { name: focus.name, value: focus.value };
  }
  throw new Error('no radio reached with Tab');
}

test('Given a true/false block, When a keyboard-only student moves through it, Then Tab goes from statement to statement and the arrow keys stay in one pair', async ({
  page,
}) => {
  await page.goto(exercise('practice'));
  await waitReady(page);
  const first = await tabToRadio(page);
  expect(first.value).toBe('true');
  await page.keyboard.press('ArrowRight');
  expect(await focused(page)).toMatchObject({
    kind: 'radio',
    name: first.name,
    value: 'false',
    checked: true,
  });
  await page.keyboard.press('ArrowLeft');
  expect(await focused(page)).toMatchObject({ name: first.name, value: 'true', checked: true });
  await page.keyboard.press('Tab');
  const second = await focused(page);
  expect(second).toMatchObject({ kind: 'radio', value: 'true', checked: false });
  expect(second.name).not.toBe(first.name);
  await page.keyboard.press('Tab');
  const third = await focused(page);
  expect([third.kind, third.value]).toEqual(['radio', 'true']);
  expect(new Set([first.name, second.name, third.name]).size).toBe(3);
  // Back with Shift+Tab: the checked radio of the first pair.
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toMatchObject({ name: first.name, value: 'true', checked: true });
  await expectNoSeriousViolations(page);
});

test('Given a test with three statements, When the student marks one and hands in, Then the player counts two empty answers, not false ones, and grades all or nothing', async ({
  page,
}) => {
  await page.goto(exercise('test'));
  await waitReady(page);
  await tabToRadio(page);
  await page.keyboard.press('Space');
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press('Tab');
    const focus = await focused(page);
    if (focus.kind === 'button' && focus.text === LABELS.submit) break;
  }
  await page.keyboard.press('Enter');
  await expect(player(page).locator('.confirm p')).toHaveText(ui('confirm.empty', { count: 2 }));
  await confirmSubmit(page);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 0, max: 1 }));
  await expect(player(page).locator('.result .counts li')).toHaveText([
    ui('result.count', { verdict: ui('verdict.incorrect'), count: 1 }),
  ]);
  await expectNoSeriousViolations(page);
});

test('Given practice and a block scored all or nothing, When the student gets every statement right and checks, Then every statement is marked right, and When one turns wrong, Then only the block says so', async ({
  page,
}) => {
  await page.goto(exercise('practice'));
  await waitReady(page);
  const block = player(page).locator('astl-true-false');
  const statements = block.locator('[part~="statement"]');
  const check = async () => {
    for (let step = 0; step < 20; step++) {
      await page.keyboard.press('Tab');
      const focus = await focused(page);
      if (focus.kind === 'button' && focus.text.startsWith(LABELS.check)) break;
    }
    await page.keyboard.press('Enter');
  };
  // The key: true, false, true.
  await tabToRadio(page);
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await check();
  await expect(block.locator('.group-verdict')).toHaveAttribute('data-verdict', 'correct');
  await expect(statements).toHaveCount(3);
  for (const statement of await statements.all()) {
    await expect(statement).toHaveAttribute('data-verdict', 'correct');
    await expect(statement.locator('.astl-verdict')).toHaveText(ui('verdict.correct'));
  }
  await expectNoSeriousViolations(page);

  // The last statement turned false and checked again: all or nothing never tells which statement is wrong.
  await page.keyboard.press('Shift+Tab');
  expect(await focused(page)).toMatchObject({ kind: 'radio', value: 'true', checked: true });
  await page.keyboard.press('ArrowRight');
  await check();
  await expect(block.locator('.group-verdict')).toHaveAttribute('data-verdict', 'incorrect');
  await expect(block.locator('.group-verdict')).toHaveText(ui('verdict.incorrect'));
  await expect(block.locator('[part~="statement"][data-verdict]')).toHaveCount(0);
});
