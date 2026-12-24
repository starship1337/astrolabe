/**
 * `<astl-categorise>` end to end on the static page of the `categorise-animals` fixture (HTML with answers): a
 * screen-reader student with a Polish UI sorts English content with the keyboard only, a mouse user drags, a phone
 * user taps a card and then a group. Every fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Page, test } from '@playwright/test';
import { placeCard } from '../packages/components/src/categorise/testing/e2e.js';
import { FIXTURES_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET, scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  focused,
  labels,
  player,
  screenshots,
  solveAndCheckEach,
  waitReady,
} from './support/player.js';

const fixture = readFixture('categorise', 'categorise-animals');
const path = `/e2e/fixtures/categorise/${fixture.name}.html`;
// Compiled as astrolabe.js compiles the page (public secret, page path as salt): the same opaque ids.
const exercise = await compileExercise(fixture.source, IN_BROWSER_SECRET, path);
const solution = exercise.engine.solution(exercise.key);
const id = (local: string) => exercise.resolve(`animals/${local}`);
const t = (key: string, params: Record<string, string | number>, locale: string) =>
  ui(key, params, 'astl.categorise', locale);

const card = (page: Page, cardId: string) => player(page).locator(`.card[data-card="${cardId}"]`);
const zoneOf = (page: Page, cardId: string) =>
  card(page, cardId).evaluate((el) => el.closest<HTMLElement>('[data-zone]')?.dataset.zone ?? null);

test('Given a screen-reader student with a Polish UI and English content, When she presses Space on "Sparrow", arrows to "Birds" and presses Enter, Then the card is placed without pointer events and "Umieszczono „Sparrow” w grupie „Birds”, 3 z 6" is announced', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const counted = window as unknown as { pointer: number };
    counted.pointer = 0;
    for (const type of ['pointerdown', 'mousedown', 'touchstart'])
      document.addEventListener(type, () => counted.pointer++, true);
  });
  await page.goto(`${STATIC_ORIGIN}${path}?locale=pl`);
  await waitReady(page);
  const [sparrow, birds] = await Promise.all([id('sparrow'), id('birds')]);

  // Two other cards go first, so Sparrow is the third of six. Cards still to sort come first in the Tab order.
  let sorted = 0;
  await page.keyboard.press('Tab');
  for (let step = 0; step < 12 && sorted < 2; step++) {
    const focus = await focused(page);
    expect(focus.kind, 'focus stays on the cards').toBe('card');
    if (focus.value === sparrow) await page.keyboard.press('Tab');
    else {
      await placeCard(page, solution[focus.value] ?? '');
      sorted++;
    }
  }
  for (let step = 0; step < 6 && (await focused(page)).value !== sparrow; step++)
    await page.keyboard.press('Shift+Tab');
  expect((await focused(page)).value).toBe(sparrow);

  const live = player(page).locator('.live');
  await page.keyboard.press('Space');
  await expect(live).toHaveText(
    'Podniesiono „Sparrow”. Wybierz grupę strzałkami i naciśnij Enter albo użyj przycisku „Połóż tutaj”.',
  );
  await expect(card(page, sparrow).locator('button')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowDown');
  await expect(player(page).locator(`[data-zone="${birds}"]`)).toHaveAttribute('data-target', '');
  await page.keyboard.press('Enter');

  const expected = 'Umieszczono „Sparrow” w grupie „Birds”, 3 z 6';
  expect(t('ui.announce.drop', { card: 'Sparrow', group: 'Birds', placed: 3, total: 6 }, 'pl')).toBe(
    expected,
  );
  await expect(live).toHaveText(expected);
  expect(await zoneOf(page, sparrow)).toBe(birds);
  expect(await page.evaluate(() => (window as unknown as { pointer: number }).pointer)).toBe(0);
  await expectNoSeriousViolations(page);

  // The rest of the pile (Shift+Tab goes back from the groups to the cards to sort), then "Sprawdź": all right.
  for (let step = 0; step < 30 && (await player(page).locator('[data-zone=""] .card').count()) > 0; step++) {
    const focus = await focused(page);
    if (focus.kind === 'card' && (await zoneOf(page, focus.value)) === '')
      await placeCard(page, solution[focus.value] ?? '');
    else await page.keyboard.press('Shift+Tab');
  }
  await solveAndCheckEach(page, {}, labels('pl').check, labels('pl').next);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }, 'pl'));
  expect(await page.evaluate(() => (window as unknown as { pointer: number }).pointer)).toBe(0);
  await expectNoSeriousViolations(page);
  await screenshots(page, 'categorise-keyboard-pl');
});

test('Given a mouse user, When she drags "Whale" onto "Mammals", Then the card is placed and announced', async ({
  page,
}) => {
  await page.goto(STATIC_ORIGIN + path);
  await waitReady(page);
  const [whale, mammals] = await Promise.all([id('whale'), id('mammals')]);
  const from = await card(page, whale).boundingBox();
  const to = await player(page).locator(`[data-zone="${mammals}"]`).boundingBox();
  if (from === null || to === null) throw new Error('not laid out');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
  await expect(player(page).locator(`[data-zone="${mammals}"]`)).toHaveAttribute('data-over', '');
  await page.mouse.up();
  expect(await zoneOf(page, whale)).toBe(mammals);
  await expect(player(page).locator('.live')).toHaveText(
    t('ui.announce.drop', { card: 'Whale', group: 'Mammals', placed: 1, total: 6 }, 'en'),
  );
  await expect(player(page).locator('[aria-pressed="true"]')).toHaveCount(0);
});

test('Given two sets with a place outside them, When a keyboard-only student puts "has a moon" in the part they share, "has oceans" in "Earth" and the other cards in their places and checks, Then each card has its verdict where it is', async ({
  page,
}) => {
  await page.goto(
    `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: 'categorise/categorise-venn', mode: 'practice' })}`,
  );
  await waitReady(page);
  // The places in the order the arrow keys go: Earth, both, Mars, outside.
  const places = ['Only Earth', 'Both', 'Only Mars', 'Outside both sets'];
  const place = (name: string) => player(page).getByRole('group', { name, exact: true });
  const right: Record<string, string> = {
    'has a moon': 'Both',
    'has oceans': 'Only Earth',
    'goes round the Sun': 'Both',
    'shines with its own light': 'Outside both sets',
    // The one mistake.
    'is called the Red Planet': 'Only Earth',
  };
  const cards = player(page).locator('astl-card');
  await expect(cards).toHaveCount(5);
  // Past the page's own links, to the first card.
  for (let press = 0; press < 6 && (await focused(page)).kind !== 'card'; press++)
    await page.keyboard.press('Tab');
  for (let placed = 1; placed <= 5; placed++) {
    // Each card put away hands the focus on to the next one to sort.
    const focus = await focused(page);
    expect(focus.kind).toBe('card');
    const name = (await player(page).locator(`astl-card[id="${focus.value}"]`).innerText()).trim();
    const to = right[name] ?? '';
    await page.keyboard.press('Space');
    for (let step = 0; step <= places.indexOf(to); step++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(player(page).locator('.live').first()).toHaveText(`Placed “${name}”: ${to}, ${placed} of 5`);
    await expect(place(to).getByRole('button', { name, exact: true })).toHaveCount(1);
  }
  await solveAndCheckEach(page, {});
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 4, max: 5 }, 'en'));
  for (const [name, at] of Object.entries(right)) {
    const verdict = name === 'is called the Red Planet' ? 'Not yet' : 'Correct';
    const shown = place(at).locator('.card', { has: page.getByRole('button', { name }) });
    await expect(shown.locator('[data-verdict]'), name).toHaveText(verdict);
  }
  await expectNoSeriousViolations(page);

  // A phone: the same places as a list under the drawing, the cards and their verdicts where they were.
  await page.setViewportSize({ width: 390, height: 844 });
  const trays = player(page).locator('.list > .zone');
  await expect(trays).toHaveCount(4);
  await expect(trays.nth(1).locator('.card')).toHaveCount(2);
  await expect(trays.nth(0).locator('.card')).toHaveCount(2);
  await expect(player(page).locator('.card [data-verdict]')).toHaveCount(5);
  await expectNoSidewaysScroll(page);
  await expectNoSeriousViolations(page);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('Given a touch user, When she taps "Trout" and then "Put here" under "Fish", Then the card is placed (no dragging needed)', async ({
    page,
  }) => {
    await page.goto(STATIC_ORIGIN + path);
    await waitReady(page);
    const [trout, fish] = await Promise.all([id('trout'), id('fish')]);
    const zones = player(page).locator('.groups > .zone');
    const lefts = new Set(
      await zones.evaluateAll((all) => all.map((z) => Math.round(z.getBoundingClientRect().left))),
    );
    expect(lefts.size, 'one column of groups').toBe(1);
    await card(page, trout).locator('button').tap();
    await expect(card(page, trout).locator('button')).toHaveAttribute('aria-pressed', 'true');
    const drop = player(page).locator(`[data-zone="${fish}"] button.drop`);
    await expect(drop).toHaveText(t('ui.drop', {}, 'en'));
    await screenshots(page, 'categorise-picked-phone');
    await drop.tap();
    expect(await zoneOf(page, trout)).toBe(fish);
    await expect(player(page).locator('button.drop')).toHaveCount(0);
    await expect(player(page).locator('.live')).toHaveText(
      t('ui.announce.drop', { card: 'Trout', group: 'Fish', placed: 1, total: 6 }, 'en'),
    );
    await expectNoSeriousViolations(page);
  });
});
