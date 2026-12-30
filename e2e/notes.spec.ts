/**
 * Margin notes as a student meets them on the backend example (HTML + backend), keyboard only: on a wide page each note
 * stands beside what it is about, Tab goes through the page in the order it is read, a question in a note is graded
 * where it stands, and a host's title follows the wider card. On a phone the same notes stand in the text, right after
 * what they are about, with the answers in place. Where a note stands to the pixel is in its browser tests
 * (packages/player); every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  expectVerdict,
  player,
  waitReady,
} from './support/player.js';

const exercise = (id: string) =>
  `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode: 'practice' })}`;

/** The host's page gives the player its whole width, with a title as wide as the card: the recipe of the docs. */
const HOST = `
  main { max-inline-size: none; }
  header { box-sizing: border-box; max-inline-size: 760px; margin-inline: auto; }
  main:has(> astl-player:state(margin-notes)) header { max-inline-size: 1164px; }
`;

/** For each note, whether it stands beside the text of its page, and how far below the top of its target it starts. */
const places = (page: Page) =>
  player(page)
    .locator('astl-note')
    .evaluateAll((all) =>
      all.map((note) => {
        const at = note.getBoundingClientRect();
        const text = (note.closest('astl-page') as Element).querySelector('p') as Element;
        const target = (note.getRootNode() as ShadowRoot).querySelector(`[aria-details~="${note.id}"]`);
        const top = (target as Element).getBoundingClientRect().top;
        return { beside: at.left >= text.getBoundingClientRect().right, below: Math.round(at.top - top) };
      }),
    );

/** The number of the note with the focus, from 1; 0 outside notes. */
const noteOf = (page: Page) =>
  page.evaluate(() => {
    const root = document.querySelector('astl-player')?.shadowRoot;
    const active = root?.activeElement ?? null;
    return [...(root?.querySelectorAll('astl-note') ?? [])].findIndex((note) => note.contains(active)) + 1;
  });

test('Given notes in the margin, one with a question, When a keyboard-only student works through the page, Then each note is read after what it is about, the focus goes in that order, and on a phone the notes stand in the text with the answers in place', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(exercise('gap/gap-notes'));
  await page.addStyleTag({ content: HOST });
  await waitReady(page);
  const notes = player(page).locator('astl-note');
  await expect(notes).toHaveCount(4);
  await expect
    .poll(async () => (await places(page)).map(({ beside }) => beside))
    .toEqual([true, true, true, true]);
  const card = await player(page).locator('.canvas').boundingBox();
  expect(card?.width).toBe(1164);
  expect((await page.locator('header').boundingBox())?.width).toBe(1164);

  // The structure screen readers walk: a note comes right after the paragraph with what it is about.
  await expect(player(page).locator('astl-page')).toMatchAriaSnapshot(`
    - heading "Treasure on the island" [level=2]
    - paragraph:
      - text: Here is a map of a small island. One square on it is
      - strong: ten steps
      - text: long.
    - note "Tip":
      - text: Tip
      - paragraph: "Write the scale down: you need it for every walk."
    - paragraph:
      - img /A map of an island/
    - note "Hint":
      - text: Hint
      - paragraph: North is at the top of the map, east on the right.
    - note:
      - paragraph:
        - text: A pirate has
        - emphasis: one
        - text: map and
        - emphasis: "no"
        - text: compass.
    - paragraph:
      - text: From the harbour to the lighthouse it is
      - textbox "Gap 1"
  `);
  await expectNoSeriousViolations(page);

  // The two fields of the walk share a Check; the question the last note is about is checked before the note's own.
  const field = (n: number) => player(page).getByRole('textbox', { name: `Gap ${n}` });
  const check = (name: string) => player(page).getByRole('button', { name: `Check ${name}` });
  const verdict = async (n: number, said: 'correct' | 'incorrect') => {
    const id = await player(page)
      .locator('astl-gap')
      .nth(n - 1)
      .getAttribute('id');
    await expectVerdict(page, id ?? '', said);
  };
  // Past the links of the page around the exercise; from there on every Tab is the next one.
  await expect(async () => {
    await page.keyboard.press('Tab');
    await expect(field(1)).toBeFocused({ timeout: 50 });
  }).toPass();
  await page.keyboard.type('40');
  await page.keyboard.press('Tab');
  await expect(field(2)).toBeFocused();
  await page.keyboard.type('south');
  await page.keyboard.press('Tab');
  await expect(check('2 questions')).toBeFocused();
  await page.keyboard.press('Enter');
  await verdict(1, 'correct');
  await verdict(2, 'incorrect');
  await page.keyboard.press('Tab');
  await expect(field(3)).toBeFocused();
  await page.keyboard.type('20');
  await page.keyboard.press('Tab');
  await expect(check('field 3')).toBeFocused();
  expect(await noteOf(page)).toBe(0);
  await page.keyboard.press('Enter');
  await verdict(3, 'correct');
  await page.keyboard.press('Tab');
  await expect(field(4)).toBeFocused();
  expect(await noteOf(page)).toBe(4);
  await page.keyboard.type('east');
  await page.keyboard.press('Tab');
  await expect(check('field 4')).toBeFocused();
  expect(await noteOf(page)).toBe(4);
  await page.keyboard.press('Enter');
  await verdict(4, 'correct');
  await expectNoSeriousViolations(page);

  // A phone: the notes are in the text, under what they are about, and nothing else changed.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(async () => (await places(page)).map(({ beside }) => beside))
    .toEqual([false, false, false, false]);
  for (const { below } of await places(page)) expect(below).toBeGreaterThan(0);
  expect((await page.locator('header').boundingBox())?.width).toBe(390);
  await expectNoSidewaysScroll(page);
  await expect(field(4)).toHaveValue('east');
  await expectNoSeriousViolations(page);
});
