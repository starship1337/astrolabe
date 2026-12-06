/**
 * Worked examples (`example`) as a student meets them on the backend example (HTML + backend), keyboard only: an
 * example is no stop, so Tab goes from question to question; screen readers get "Example: <answer>"; Check grades the
 * question next to an example, never the example. Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectVerdict,
  focused,
  LABELS,
  player,
  waitReady,
} from './support/player.js';

const exercise = (id: string) =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'practice' })}`;

/** The elements of `tag` the focus visits with Tab, in order, once round the page (the focus wraps at its end). */
async function stopsOf(page: Page, tag: string, steps = 24): Promise<string[]> {
  const hosts: string[] = [];
  for (let step = 0; step < steps; step++) {
    await page.keyboard.press('Tab');
    const focus = await focused(page);
    if (focus.tag !== tag || hosts.at(-1) === focus.host) continue;
    if (hosts.includes(focus.host)) break;
    hosts.push(focus.host);
  }
  return hosts;
}

/** The ids of the elements of `tag`, the examples apart. */
async function idsOf(page: Page, tag: string): Promise<{ examples: string[]; questions: string[] }> {
  const all = await player(page)
    .locator(tag)
    .evaluateAll((els) => els.map((el) => ({ id: el.id, example: el.hasAttribute('example') })));
  return {
    examples: all.filter((el) => el.example).map((el) => el.id),
    questions: all.filter((el) => !el.example).map((el) => el.id),
  };
}

for (const [fixture, tag, said] of [
  ['gap/gap-example', 'astl-gap', ['Example: cats', 'Example: Saturn', 'Example: the Sun']],
  ['select/select-example', 'astl-select', ['Example: gwiazdą']],
  [
    'long-answer/long-answer-example',
    'astl-long-answer',
    [
      'Example: Widzę Księżyc i dużo gwiazd.',
      'Example: 12 + 7 = 19',
      'Example: Kometa ma długi warkocz i leci wokół Słońca.',
    ],
  ],
] as const) {
  test(`${fixture}: Given worked examples among the questions, When a keyboard-only student presses Tab, Then the focus visits the questions alone, and screen readers read each example as an example`, async ({
    page,
  }) => {
    await page.goto(exercise(fixture));
    await waitReady(page);
    const { examples, questions } = await idsOf(page, tag);
    expect(examples).toHaveLength(said.length);
    expect(await stopsOf(page, tag)).toEqual(questions);
    for (const [index, id] of examples.entries()) {
      const example = player(page).locator(`[id="${id}"]`);
      await expect(example.locator('.astl-vh')).toHaveText(said[index] ?? '');
      await expect(example.locator('[part~="example"]')).toHaveAttribute('aria-hidden', 'true');
      await expect(example.locator('input, textarea, select, [role="combobox"]')).toHaveCount(0);
    }
    await expectNoSeriousViolations(page);
  });
}

test('Given an example and a gap to answer in one sentence, When the student types the answer and presses its Check, Then the gap is graded and the example gets no verdict', async ({
  page,
}) => {
  await page.goto(exercise('gap/gap-example'));
  await waitReady(page);
  const { examples, questions } = await idsOf(page, 'astl-gap');
  // The sentence with the boxes: "The planet with rings: Saturn. The red planet: ____."
  const red = questions[2] ?? '';
  for (let step = 0; step < 16; step++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)).host === red) break;
  }
  await page.keyboard.type('Mars');
  for (let step = 0; step < 6; step++) {
    await page.keyboard.press('Tab');
    const focus = await focused(page);
    if (focus.kind === 'button' && focus.text.includes(LABELS.check)) break;
  }
  await page.keyboard.press('Enter');
  await expectVerdict(page, red, 'correct');
  await expect(player(page).locator(`[id="${examples[1]}"] .astl-verdict`)).toHaveCount(0);
  await expect(player(page).locator(`[id="${examples[1]}"] .box`)).toHaveText(['S', 'a', 't', 'u', 'r', 'n']);
});
