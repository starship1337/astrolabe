/**
 * The scratchpads (`<astl-player scratchpad>`) as a student meets them on the backend example (HTML + backend): beside
 * the card on a wide page, over the whole window on a phone. Nobody is sent what is on the one for a whole exercise;
 * that of a task whose author gave it one (`<astl-task scratchpad>`) goes with the hand-in. Their module loads with the
 * player that has them, the board when one first opens; over a bad connection the exercise plays on, and another press
 * opens it. Their places and their buttons are in the player's own browser tests, the tools in the board's.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  LABELS,
  player,
  reach,
  waitReady,
} from './support/player.js';
import { swipe } from './support/touch.js';

const NAME = 'Scratchpad';
const FAILED = /^The scratchpad did not load\./;

/** Opens a dataset's exercise on a page as wide as the window, its player with a scratchpad. */
async function open(page: Page, id: string, mode: 'practice' | 'test'): Promise<{ scripts: string[] }> {
  const url = `${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode })}`;
  await page.route(url, async (route) => {
    const response = await route.fetch();
    const html = (await response.text())
      .replace('<astl-player ', '<astl-player scratchpad page-nav="contents" page-keys="page" ')
      .replace('max-inline-size: 760px', 'max-inline-size: none');
    await route.fulfill({ response, body: html });
  });
  const scripts: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.endsWith('.js')) scripts.push(pathname);
  });
  await page.goto(url);
  await waitReady(page);
  return { scripts };
}

const card = (page: Page): Locator => player(page).locator('.root > .canvas');
const field = (page: Page): Locator => card(page).locator('astl-page:not([hidden]) astl-gap input');
const opener = (page: Page): Locator => player(page).getByRole('button', { name: NAME, exact: true });
/** The scratchpad beside the card, and its window over the page. */
const panel = (page: Page): Locator => player(page).getByRole('region', { name: NAME });
const board = (page: Page): Locator => player(page).locator('astl-scratchpad');
const kept = (page: Page): Promise<string> =>
  player(page).evaluate(
    (el) => (el as unknown as { getSnapshot(): { scratchpad?: string } }).getSnapshot().scratchpad ?? '',
  );

test('Given an exercise of two pages, When a keyboard-only student works something out on the scratchpad beside the card and hands in, Then the pages turn only from the card, the answers go without it, and it stays as it was left', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const sent: string[] = [];
  page.on('request', (request) => sent.push(`${request.url()} ${request.postData() ?? ''}`));
  const { scripts } = await open(page, 'gap/gap-pages-two', 'test');
  expect(scripts.some((script) => script.includes('/chunks/board-'))).toBe(false);

  await field(page).focus();
  await page.keyboard.type('puppy');
  await reach(page, NAME, 'Shift+Tab');
  await page.keyboard.press('Enter');
  const sheet = panel(page).locator('.sheet');
  await expect(sheet).toBeFocused();
  expect(scripts.filter((script) => script.includes('/chunks/board-'))).toHaveLength(1);
  const [beside, before] = [await panel(page).boundingBox(), await card(page).boundingBox()];
  expect(beside?.x).toBeGreaterThanOrEqual((before?.x ?? 0) + (before?.width ?? 0));
  // T for a text, the arrow keys to where it goes: on the board they turn no page.
  await page.keyboard.press('t');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('textbox', { name: 'Text on the board' })).toBeFocused();
  await page.keyboard.type('2 + 3 = 5');
  await page.keyboard.press('Escape');
  await expect(panel(page).locator('svg.drawing text')).toHaveText('2 + 3 = 5');
  await expect(field(page)).toHaveValue('puppy');
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);

  await reach(page, LABELS.next);
  await page.keyboard.press('Enter');
  await expect(player(page).getByRole('heading', { name: 'Numbers' })).toBeFocused();
  await expect(panel(page).locator('svg.drawing text')).toHaveText('2 + 3 = 5');
  await field(page).focus();
  await page.keyboard.type('5');
  await reach(page, LABELS.submit);
  await page.keyboard.press('Enter');
  // One question has no answer: the player asks first.
  await reach(page, LABELS.confirm);
  await page.keyboard.press('Enter');
  await expect(player(page).locator('.result .score')).toBeVisible();

  const submit = sent.find((request) => request.includes('/submit '));
  expect(submit).toContain('puppy');
  expect(sent.filter((request) => /2 \+ 3|drawing\/1|scratchpad"/.test(request))).toEqual([]);
  expect(await kept(page)).toContain('2 + 3 = 5');
  await expect(panel(page).locator('svg.drawing text')).toHaveText('2 + 3 = 5');
  // Its button closes it too.
  await reach(page, NAME, 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeHidden();
  await expect(opener(page)).toBeFocused();
});

test('Given a scratchpad, When a keyboard-only student puts axes on it and types a function, Then its graph is drawn on them, and is there on the next page too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { scripts } = await open(page, 'gap/gap-pages-two', 'practice');
  await field(page).focus();
  await reach(page, NAME, 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(panel(page).locator('.sheet')).toBeFocused();
  expect(scripts.some((script) => script.includes('/chunks/graphs-'))).toBe(false);
  // G for axes, the arrow keys to where they go: with them there, the field for a formula has the focus.
  await page.keyboard.press('g');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await expect(panel(page).getByRole('textbox', { name: 'Formula of graph 1' })).toBeFocused();
  await page.keyboard.type('y=2x+1');
  const graph = panel(page).locator('svg.drawing path[stroke-width="2.75"]');
  await expect(graph).toHaveCount(1);
  expect(await kept(page)).toContain('"latex":"y=2x+1"');
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);

  await player(page).getByRole('button', { name: LABELS.next, exact: true }).click();
  await expect(player(page).getByRole('heading', { name: 'Numbers' })).toBeVisible();
  await expect(graph).toHaveCount(1);
});

test('Given a test of three numbered tasks that gives each a scratchpad, When a student works the second one out on its own and hands in, Then the server gets it by the place of its task, and it stands under the task from then on', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const submits: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/submit')) submits.push(request.postData() ?? '');
  });
  const { scripts } = await open(page, 'gap/gap-task-parts', 'test');
  await expect(player(page).getByRole('button', { name: /^Scratchpad for task \d$/ })).toHaveCount(3);
  expect(scripts.some((script) => /\/chunks\/(board|picture)-/.test(script))).toBe(false);

  await player(page).getByRole('button', { name: 'Scratchpad for task 2' }).click();
  const beside = player(page).getByRole('region', { name: 'Scratchpad for task 2' });
  await expect(beside.locator('.sheet')).toBeFocused();
  for (const key of ['t', 'ArrowRight', 'Enter']) await page.keyboard.press(key);
  await page.keyboard.type('rings: S...');
  await page.keyboard.press('Escape');
  await beside.getByRole('button', { name: 'Close the scratchpad' }).click();
  await expect(
    player(page).getByRole('button', { name: 'Scratchpad for task 2, with something on it. Open' }),
  ).toBeFocused();
  await expect(player(page).locator('.pad-picture > svg')).toHaveCount(1);
  await expectNoSeriousViolations(page);
  await expectNoSidewaysScroll(page);

  await player(page).getByRole('button', { name: LABELS.submit, exact: true }).click();
  // Its three fields have no answer, but its scratchpad has something: only the other tasks are empty.
  await expect(player(page).locator('.confirm')).toContainText('3 ');
  await player(page).getByRole('button', { name: LABELS.confirm, exact: true }).click();
  await expect(player(page).locator('.result .score')).toBeVisible();
  const { scratchpads } = JSON.parse(submits[0] ?? '{}') as { scratchpads?: Record<string, string> };
  expect(Object.keys(scratchpads ?? {})).toEqual(['1']);
  expect(scratchpads?.[1]).toContain('rings: S...');
  const task = player(page).getByRole('region', { name: /^Task 2/ });
  await expect(task.getByText('Your scratchpad')).toBeVisible();
  await expect(task.locator('astl-scratchpad svg.drawing text')).toHaveText('rings: S...');
  await expect(player(page).getByRole('button', { name: /^Scratchpad/ })).toHaveCount(0);
  await expectNoSeriousViolations(page);
});

test('Given a bad connection, When the board of the scratchpad does not come, Then the player says so and the exercise plays on, and another press opens it as soon as it is there', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let arrives = () => {};
  const late = new Promise<void>((resolve) => {
    arrives = resolve;
  });
  let asked = 0;
  await page.route('**/chunks/board-*.js', async (route) => {
    asked++;
    if (asked === 1) return route.abort();
    await late;
    return route.continue();
  });
  await open(page, 'gap/gap-pages-two', 'practice');
  await opener(page).click();
  const note = player(page).locator('.scratchpad-failed');
  await expect(note).toHaveText(FAILED);
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { announced: string[] }).announced))
    .toContainEqual(expect.stringMatching(FAILED));
  await expect(opener(page)).toHaveAttribute('aria-expanded', 'false');
  await expectNoSeriousViolations(page);
  await field(page).fill('puppy');

  await opener(page).click();
  await expect(opener(page)).toHaveAttribute('data-busy', '');
  await expect(note).toBeHidden();
  // The student goes on while it loads, and is still there when it comes.
  await player(page).getByRole('button', { name: LABELS.next, exact: true }).click();
  await opener(page).click();
  arrives();
  await expect(panel(page).locator('.sheet')).toBeFocused();
  await expect(opener(page)).not.toHaveAttribute('data-busy');
  await expect(player(page).getByRole('heading', { name: 'Numbers' })).toBeInViewport();
  expect(asked).toBe(2);
});

test('Given a player whose scratchpad cannot be fetched at all, When it loads an exercise, Then it plays with its contents and without one', async ({
  page,
}) => {
  await page.route('**/chunks/scratchpad-*.js', (route) => route.abort());
  await open(page, 'gap/gap-pages-two', 'practice');
  await expect(player(page).getByRole('navigation', { name: 'Contents' })).toBeVisible();
  await expect(opener(page)).toHaveCount(0);
  await field(page).fill('puppy');
  await player(page).getByRole('button', { name: LABELS.next, exact: true }).click();
  await expect(player(page).getByRole('heading', { name: 'Numbers' })).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });

  test('Given an answer half typed, When a student works it out on the scratchpad with a finger, Then "Done" leads back to the page as it was, and what they drew is there the next time', async ({
    page,
  }) => {
    await open(page, 'gap/gap-reference-pages', 'practice');
    // The formula fields come with their module, in the place of plain ones.
    await expect(field(page).and(page.locator('.formula-input'))).toHaveCount(2);
    await field(page).first().fill('x^2+');
    await field(page).last().scrollIntoViewIfNeeded();
    const place = () =>
      field(page)
        .last()
        .evaluate((el) => Math.round(el.getBoundingClientRect().top));
    const top = await place();
    await opener(page).tap();
    const window = player(page).getByRole('dialog', { name: NAME });
    await expect(window).toBeVisible();
    const box = await board(page).locator('.sheet').boundingBox();
    if (box === null) throw new Error('not laid out');
    await swipe(page, [
      [box.x + 60, box.y + 60],
      [box.x + 90, box.y + 120],
      [box.x + 160, box.y + 80],
      [box.x + 220, box.y + 150],
    ]);
    await expect(board(page).locator('svg.drawing path')).toHaveCount(1);
    await expectNoSeriousViolations(page);
    await window.getByRole('button', { name: 'Done' }).tap();

    await expect(window).toBeHidden();
    await expect(opener(page)).toBeFocused();
    await expect(field(page).first()).toHaveValue('x^2+');
    expect(await place()).toBe(top);
    await expectNoSidewaysScroll(page);
    await opener(page).tap();
    await expect(window).toBeVisible();
    await expect(board(page).locator('svg.drawing path')).toHaveCount(1);
  });
});
