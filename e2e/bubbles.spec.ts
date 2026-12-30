/**
 * Speech bubbles as a student meets them on the backend example (HTML + backend), keyboard only: a screen reader says who
 * speaks, then the words as a quotation, Tab goes from what one says to what the other answers, and the fields in the
 * words are graded as in a paragraph. On a phone the two people still stand on the two sides. How a bubble looks is in
 * its browser tests (packages/player); every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  expectVerdict,
  player,
  reach,
  waitReady,
} from './support/player.js';

const exercise = (id: string) =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'practice' })}`;

/** The bubble with the focus, from 1, or 0 outside bubbles. */
const bubbleOf = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('astl-player')?.shadowRoot;
    const active = root?.activeElement ?? null;
    return [...(root?.querySelectorAll('astl-bubble') ?? [])].findIndex((b) => b.contains(active)) + 1;
  });

/** Where who speaks stands to their words, for each bubble. */
const sides = (page: Page) =>
  player(page)
    .locator('astl-bubble')
    .evaluateAll((all) =>
      all.map((bubble) => {
        const [who, words] = ['.astl-bubble-who', '.astl-bubble-words'].map((part) =>
          (bubble.querySelector(part) as Element).getBoundingClientRect(),
        ) as [DOMRect, DOMRect];
        return who.right <= words.left ? 'left' : who.left >= words.right ? 'right' : 'over the words';
      }),
    );

test('Given a dialogue with a field in what each says, When a keyboard-only student fills them in, Then who speaks is read before their words, the focus goes from one to the other, and each field is graded', async ({
  page,
}) => {
  await page.goto(exercise('gap/gap-bubbles-polish'));
  await waitReady(page);
  const bubbles = player(page).locator('astl-bubble');
  // The structure screen readers walk: who, by their picture and name, then their words as a quotation.
  await expect(bubbles.nth(0)).toMatchAriaSnapshot(`
    - img "Dziewczynka z brązowymi włosami"
    - text: "Ola says:"
    - blockquote:
      - text: Księżyc świeci własnym światłem.
      - textbox "Gap 1"
  `);
  // The picture of the same girl says nothing the second time; her name does.
  await expect(bubbles.nth(2)).toMatchAriaSnapshot(`
    - text: "Ola says:"
    - blockquote:
      - text: Słońce to gwiazda i świeci
      - emphasis: własnym
      - text: światłem.
      - textbox "Gap 3"
  `);
  expect(await sides(page)).toEqual(['left', 'right', 'left']);

  // Past the links of the page around the exercise, into the first bubble; from there on every Tab is the next one.
  await expect(async () => {
    await page.keyboard.press('Tab');
    expect(await bubbleOf(page)).toBe(1);
  }).toPass();
  await page.keyboard.type('f');
  await page.keyboard.press('Tab');
  expect(await bubbleOf(page)).toBe(2);
  await page.keyboard.type('p');
  await page.keyboard.press('Tab');
  expect(await bubbleOf(page)).toBe(3);
  await page.keyboard.type('f');
  await reach(page, 'Check 3 questions');
  await page.keyboard.press('Enter');
  const fields = player(page).locator('astl-gap');
  for (const [i, verdict] of (['correct', 'correct', 'incorrect'] as const).entries())
    await expectVerdict(page, (await fields.nth(i).getAttribute('id')) ?? '', verdict);
  await expectNoSeriousViolations(page);

  // A phone: the two still stand on the two sides, and the answers are where they were.
  await page.setViewportSize({ width: 360, height: 780 });
  expect(await sides(page)).toEqual(['left', 'right', 'left']);
  await expectNoSidewaysScroll(page);
  await expect(fields.nth(1).getByRole('textbox')).toHaveValue('p');
  await expectNoSeriousViolations(page);
});
