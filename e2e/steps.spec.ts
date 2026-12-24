/**
 * Steps as a student meets them on the backend example (HTML + backend), keyboard only: a screen reader finds them as a
 * list whose items open with their number, Tab goes from step to step in their order, and a question in a step is
 * checked there. The row they stand in on a wide screen becomes a column on a narrow one, with the answers in place.
 * Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectVerdict,
  player,
  questionChecks,
  waitReady,
} from './support/player.js';

const exercise = (id: string) =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'practice' })}`;

/** The step with the focus as "steps.step", both from 1, or '' outside steps. */
const stepOf = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('astl-player')?.shadowRoot;
    const active = root?.activeElement ?? null;
    let at = '';
    root?.querySelectorAll('astl-steps').forEach((steps, i) => {
      steps.querySelectorAll('astl-step').forEach((step, j) => {
        if (step.contains(active)) at = `${i + 1}.${j + 1}`;
      });
    });
    return at;
  });

/** Presses Tab until the focus is on or in `target`. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let press = 0; press < 12; press++) {
    if (await target.evaluate((el) => el.matches(':focus-within'))) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('not reached with Tab');
}

/** Picks the radio button `name` of a question by keyboard: Tab to its options, then the arrows. */
async function pick(page: Page, question: Locator, name: string): Promise<void> {
  await tabTo(page, question);
  await page.keyboard.press('Space');
  const wanted = question.getByRole('radio', { name });
  for (let press = 0; press < 3 && !(await wanted.isChecked()); press++)
    await page.keyboard.press('ArrowDown');
  await expect(wanted).toBeChecked();
}

test('Given steps with questions in them, When a keyboard-only student goes through them, Then they are a list read by its numbers, the focus goes in their order and a Check in a step checks its question there', async ({
  page,
}) => {
  await page.goto(exercise('choice/choice-steps-in-box'));
  await waitReady(page);
  // The structure screen readers walk: a list, each step with its number in words before what it holds.
  await expect(player(page).getByRole('list').first()).toMatchAriaSnapshot(`
    - list:
      - listitem:
        - text: "Step 1:"
        - figure "The rectangle around it"
        - paragraph: Draw a rectangle around the triangle and multiply its sides.
      - listitem:
        - text: "Step 2:"
        - paragraph: The triangle covers half of the rectangle.
        - group /What do you do with 24\\?/
  `);
  const [framed, own] = [
    player(page).locator('astl-steps').first(),
    player(page).locator('astl-steps').last(),
  ];
  await expect(framed).toHaveAttribute('data-row', '');
  // Every stop in turn: the steps in the frame, then the task's, each step after the one before it.
  const visited: string[] = [];
  for (let press = 0; press < 12 && visited.length < 3; press++) {
    await page.keyboard.press('Tab');
    const at = await stepOf(page);
    if (at !== '' && visited.at(-1) !== at) visited.push(at);
  }
  expect(visited).toEqual(['1.2', '2.1', '2.2']);

  await page.reload();
  await waitReady(page);
  const half = framed.locator('astl-choice');
  await pick(page, half, 'Divide it by 2');
  await tabTo(page, questionChecks(framed.locator('astl-step').nth(1)));
  await page.keyboard.press('Enter');
  await expectVerdict(page, (await half.getAttribute('id')) ?? '', 'correct');
  const field = own.getByRole('textbox', { name: 'Gap 1' });
  await tabTo(page, field);
  await page.keyboard.type('40');
  await pick(page, own.locator('astl-choice'), '20');
  await expectNoSeriousViolations(page);

  // A phone: the row stands down the page, each step under the one before it, the answers where they were.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(framed).not.toHaveAttribute('data-row');
  const [first, second] = await framed
    .locator('astl-step')
    .evaluateAll((all) => all.map((step) => step.getBoundingClientRect().toJSON()));
  expect(second.top).toBeGreaterThanOrEqual(first.bottom);
  await expect(half.getByRole('radio', { name: 'Divide it by 2' })).toBeChecked();
  await expect(field).toHaveValue('40');
  await expect(own.getByRole('radio', { name: '20' })).toBeChecked();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await expectNoSeriousViolations(page);
});
