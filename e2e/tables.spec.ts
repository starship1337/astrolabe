/**
 * Tables as a student meets them on the backend example (HTML + backend), keyboard only: the gaps in a table's cells
 * are reached by Tab, row by row, each read with its row and column headers, and Check grades them as it would in a
 * paragraph, as it grades a choice standing in each row; on a phone a wide table scrolls in its own box, never the
 * page, with a fading edge where there is more to see, and the box is a stop of its own, so the arrows scroll it. Every
 * fixture is also solved by keyboard in fixtures.spec.ts.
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

test('Given a table with a header row, row headers and gaps in two cells, When a keyboard-only student fills them and checks, Then each gap grades as in a paragraph, and is read in its row and column', async ({
  page,
}) => {
  await page.goto(exercise('gap/gap-table'));
  await waitReady(page);
  // The structure screen readers walk: the caption names the table, each cell its row and column headers.
  await expect(player(page).locator('table')).toMatchAriaSnapshot(`
    - table "Rocky planets":
      - rowgroup:
        - row "Planet Moons A year lasts":
          - columnheader "Planet"
          - columnheader "Moons"
          - columnheader "A year lasts"
      - rowgroup:
        - row "Mercury 0 88 days"
        - row /Venus/:
          - rowheader "Venus"
          - cell:
            - textbox "Gap 1"
          - cell "225 days"
        - row /Earth/:
          - rowheader "Earth"
          - cell "1"
          - cell /days/:
            - textbox "Gap 2"
        - row "Mars 2 687 days"
  `);
  const gaps = player(page).locator('astl-gap');
  const [venus, earth] = await gaps.evaluateAll((els) => els.map((el) => el.id));
  await tabTo(page, (focus) => focus.kind === 'gap');
  expect((await focused(page)).host).toBe(venus);
  await page.keyboard.type('0');
  await page.keyboard.press('Tab');
  expect((await focused(page)).host).toBe(earth);
  await page.keyboard.type('360');
  await tabTo(page, (focus) => focus.kind === 'button' && focus.text.includes(LABELS.check));
  await page.keyboard.press('Enter');
  await expectVerdict(page, venus ?? '', 'correct');
  await expectVerdict(page, earth ?? '', 'incorrect');
  await expectNoSeriousViolations(page);
});

test('Given a table of three rows, each with a question and a choice in its second cell, When a keyboard-only student answers and checks, Then each choice grades as it would on a page', async ({
  page,
}) => {
  await page.goto(exercise('choice/choice-table'));
  await waitReady(page);
  const choices = player(page).locator('astl-choice');
  await expect(choices).toHaveCount(3);
  const ids = await choices.evaluateAll((els) => els.map((el) => el.id));
  // Each choice in turn: Tab to its radios, the arrows pick (the second option of the second, the first of the others).
  for (const [index, id] of ids.entries()) {
    await tabTo(page, (focus) => focus.host === id);
    if (index === 1) await page.keyboard.press('ArrowDown');
    else await page.keyboard.press('Space');
  }
  await tabTo(page, (focus) => focus.kind === 'button' && focus.text.includes(LABELS.check));
  await page.keyboard.press('Enter');
  for (const id of ids) await expectVerdict(page, id ?? '', 'correct');
  await expectNoSeriousViolations(page);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 320, height: 720 } });

  test('Given a table of seven columns at 320 px, Then the page does not scroll sideways, the table scrolls in its box with a fade at the end until its end, and the box is a stop the arrows scroll', async ({
    page,
  }) => {
    await page.goto(exercise('gap/gap-table-wide'));
    await waitReady(page);
    const box = player(page).locator('.astl-table');
    const scroller = box.locator('.astl-table-scroll');
    await expect(box).toHaveAttribute('data-more-end', '');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const widths = await scroller.evaluate((el) => [el.scrollWidth, el.clientWidth]);
    expect(widths[0]).toBeGreaterThan(widths[1] ?? 0);
    // The box, before the gaps in its cells: Tab reaches it, named "Table"; the arrows scroll it.
    await tabTo(page, (focus) => focus.data.astlTable !== undefined || focus.text.startsWith('Planet'));
    await expect(scroller).toBeFocused();
    await expect(scroller).toHaveAttribute('aria-label', 'Table');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => scroller.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    await expect(box).toHaveAttribute('data-more-start', '');
    // On to its end: no more to see there.
    for (let press = 0; press < 40 && (await box.getAttribute('data-more-end')) !== null; press++) {
      await page.keyboard.press('ArrowRight');
    }
    await expect(box).not.toHaveAttribute('data-more-end', '');
    // Tab goes on into the gaps; the focused one is scrolled into view.
    await tabTo(page, (focus) => focus.kind === 'gap');
    const input = player(page).locator('astl-gap input').first();
    const [inputBox, scrollBox] = await Promise.all([input.boundingBox(), scroller.boundingBox()]);
    expect(inputBox?.x ?? 0).toBeGreaterThanOrEqual((scrollBox?.x ?? 0) - 1);
    expect((inputBox?.x ?? 0) + (inputBox?.width ?? 0)).toBeLessThanOrEqual(
      (scrollBox?.x ?? 0) + (scrollBox?.width ?? 0) + 1,
    );
    await expectNoSeriousViolations(page);
  });
});
