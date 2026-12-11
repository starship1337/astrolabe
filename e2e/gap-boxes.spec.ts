/**
 * `<astl-gap variant="boxes">` as a student meets it on the backend example (HTML + backend), keyboard only: typing
 * fills the boxes, the arrows and Backspace correct a letter, and Check grades the word as one answer; with larger
 * text on a phone the boxes narrow or break between boxes, never past the page. Every fixture is also solved by
 * keyboard in fixtures.spec.ts.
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

const exercise = `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'gap/gap-variant-boxes-polish', mode: 'practice' })}`;

/** Presses Tab until the focus is on what `wanted` accepts. */
async function tabTo(
  page: Page,
  wanted: (focus: Awaited<ReturnType<typeof focused>>) => boolean,
): Promise<void> {
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press('Tab');
    if (wanted(await focused(page))) return;
  }
  throw new Error('nothing wanted reached with Tab');
}

const isGap = (focus: Awaited<ReturnType<typeof focused>>) => focus.kind === 'gap';

/** The letters in each box of the gap at `index`. */
const letters = (page: Page, index = 0) =>
  player(page)
    .locator('astl-gap')
    .nth(index)
    .locator('.box')
    .evaluateAll((boxes) => boxes.map((box) => box.textContent?.trim() ?? ''));

test('Given a gap with seven boxes, When a keyboard-only student types "MERKUTY", moves left once, presses Backspace and types "R", Then the boxes hold "MERKURY" and Check grades the word as right', async ({
  page,
}) => {
  await page.goto(exercise);
  await waitReady(page);
  await tabTo(page, isGap);
  // The last box keeps the caret: one step left is the T.
  await page.keyboard.type('MERKUTY');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Backspace');
  await page.keyboard.type('R');
  expect(await letters(page)).toEqual(['M', 'E', 'R', 'K', 'U', 'R', 'Y']);
  // Its own Check: the answer is one word, graded right.
  await tabTo(page, (focus) => focus.kind === 'button' && focus.text.includes(LABELS.check));
  await page.keyboard.press('Enter');
  const id = await player(page).locator('astl-gap').first().getAttribute('id');
  await expectVerdict(page, id ?? '', 'correct');
  // Two words: the space after a full word is no jump, and the boxes keep a run each.
  const second = await player(page).locator('astl-gap').nth(1).getAttribute('id');
  await tabTo(page, (focus) => isGap(focus) && focus.host === second);
  await page.keyboard.type('Duży Wóz');
  expect(await letters(page, 1)).toEqual(['D', 'u', 'ż', 'y', '', '', 'W', 'ó', 'z']);
  await expectNoSeriousViolations(page);
});

for (const [width, text] of [
  [390, { size: 200 }],
  [320, { size: 200 }],
  [390, { zoom: 2 }],
] as const) {
  test(`Given a phone ${width} px wide with ${'size' in text ? `${text.size}% text` : `the page zoomed ${text.zoom}×`}, When a student types into the boxes, Then they narrow down to 24 px or break between boxes and the page never scrolls sideways`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(exercise);
    await waitReady(page);
    await page.evaluate(
      ({ size, zoom }) => {
        if (size !== undefined) document.documentElement.style.fontSize = `${size}%`;
        if (zoom !== undefined) document.body.style.zoom = String(zoom);
      },
      text as { size?: number; zoom?: number },
    );
    await tabTo(page, isGap);
    await page.keyboard.type('Merkury');
    expect(await letters(page)).toEqual(['M', 'e', 'r', 'k', 'u', 'r', 'y']);
    // The player never scrolls sideways (the example page's own links may: they are no part of it).
    await expect
      .poll(() =>
        player(page).evaluate((el) => {
          const canvas = el.shadowRoot?.querySelector('.canvas') ?? el;
          return canvas.scrollWidth - canvas.clientWidth;
        }),
      )
      .toBeLessThanOrEqual(0);
    const boxes = await player(page)
      .locator('astl-gap .box')
      .evaluateAll((all) =>
        all.map((box) => box.getBoundingClientRect()).map((r) => [r.left, r.right, r.width]),
      );
    for (const [left, right, size] of boxes) {
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(width);
      expect(size).toBeGreaterThanOrEqual(23.99);
    }
  });
}

test('Given a written multiplication in a table, When a keyboard-only student types the carry and the digits, Then the focus ring stays on each box and the columns never move', async ({
  page,
}) => {
  await page.goto(
    `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'gap/gap-scratch-carry-polish', mode: 'practice' })}`,
  );
  await waitReady(page);
  const table = player(page).locator('table').first();
  /** Where each column and box is: a field that grows on focus moves a table sized by its content. */
  const layout = () =>
    table.evaluate((t) =>
      [...t.querySelectorAll('tr:last-child > td'), ...t.querySelectorAll('astl-gap')].map((el) => {
        const box = el.shadowRoot?.querySelector('.box') ?? el;
        const r = box.getBoundingClientRect();
        return `${r.left.toFixed(1)} ${r.width.toFixed(1)}`;
      }),
    );
  /** The focused field's box against the box it marks. */
  const ring = () =>
    table.evaluate((t) => {
      const gap = [...t.querySelectorAll('astl-gap')].find((g) => g.shadowRoot?.activeElement);
      const input = gap?.shadowRoot?.querySelector('.boxes-input')?.getBoundingClientRect();
      const box = gap?.shadowRoot?.querySelector('.at .box')?.getBoundingClientRect();
      return input && box ? [input.left - box.left, input.width - box.width].map((n) => Math.round(n)) : null;
    });
  const idle = await layout();
  // The carry over the tens, then the digits of 372, each followed by a second press that replaces it.
  await tabTo(page, isGap);
  await tabTo(page, isGap);
  for (const [digit, again] of [
    ['1', '1'],
    ['3', '3'],
    ['7', '8'],
    ['2', '2'],
  ] as const) {
    await page.keyboard.type(digit);
    expect(await layout(), digit).toEqual(idle);
    expect(await ring(), digit).toEqual([0, 0]);
    await page.keyboard.type(again);
    expect(await layout(), again).toEqual(idle);
    if (digit !== '2') await tabTo(page, isGap);
  }
  await page.keyboard.press('Backspace');
  await page.keyboard.type('2');
  expect(await layout()).toEqual(idle);
  await expectNoSeriousViolations(page);
});
