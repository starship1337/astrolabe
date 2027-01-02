/**
 * A test that takes an hour, through a server: the time left on the screen while the page scrolls, its last minutes, and
 * the hand-in as it runs out. Where the clock stands in each layout and how it looks is in its browser tests
 * (packages/player). The page's own clock runs ahead here; the server's does not, so the hand-in is in time for it.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { scoreText } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { expectNoSeriousViolations, expectNoSidewaysScroll, player, waitReady } from './support/player.js';

const CHUNK = '**/chunks/clock-*.js';
const MINUTE = 60_000;

async function open(page: Page, mode: string): Promise<void> {
  const { id } = readFixture('long-answer', 'long-answer-rubric');
  await page.clock.install();
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise: id, mode })}`);
  await waitReady(page);
}

const timer = (page: Page): Locator => player(page).getByRole('timer');
const result = (page: Page): Locator => player(page).locator('.result');
const gap = (page: Page): Locator => player(page).getByRole('textbox', { name: 'Gap 1' });
const live = (page: Page): Locator => player(page).locator('.root > .live');
const end = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

test('Given a test of an hour on a phone, When the student scrolls to the end of the page, Then the time left is still on the screen; When five minutes are left, Then the clock stands out and they are announced; and When the time runs out, Then the server grades what is there and the result says that the time is up', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 500 });
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST') sent.push(new URL(request.url()).pathname.split('/').at(-1) ?? '');
  });
  const asked = page.waitForResponse(CHUNK);
  await open(page, 'test-timed');
  await asked;
  await expect(timer(page)).toHaveText(/^(1:00:00|59:\d\d)$/);
  await expect(timer(page)).toHaveAccessibleName('Time left');
  await gap(page).fill('conductor');
  await end(page);
  await expect(gap(page)).not.toBeInViewport();
  await expect(timer(page)).toBeInViewport({ ratio: 1 });
  await expectNoSidewaysScroll(page);
  const clock = player(page).locator('[part~="timer"]');
  const ground = () => clock.evaluate((el) => getComputedStyle(el).backgroundColor);
  const before = await ground();

  await page.clock.fastForward(55 * MINUTE);
  await expect(timer(page)).toHaveText(/^4:\d\d$/);
  await expect(live(page)).toHaveText('5 minutes left');
  expect(await ground()).not.toBe(before);
  await expectNoSeriousViolations(page);
  expect(sent).toEqual([]);

  await page.clock.fastForward(5 * MINUTE);
  await expect(result(page)).toContainText('Time is up. Your answers have been handed in.');
  await expect(result(page).locator('.score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(result(page)).toBeFocused();
  await expect(timer(page)).toHaveCount(0);
  await expect(gap(page)).toHaveValue('conductor');
  expect(sent).toEqual(['submit']);
  await expectNoSeriousViolations(page);
});

test('Given that the module of the clock cannot be fetched, When the time of a test runs out, Then it showed over the card all the same and the answers are handed in', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.route(CHUNK, (route) => route.abort());
  await open(page, 'test-timed');
  await expect(timer(page)).toHaveText(/^(1:00:00|59:\d\d)$/);
  await gap(page).fill('conductor');
  await page.clock.fastForward(60 * MINUTE);
  await expect(result(page).locator('.score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(timer(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('Given a test without a deadline, When it is ready, Then it shows no clock and never asked for its module', async ({
  page,
}) => {
  const chunks: string[] = [];
  page.on('request', (request) => chunks.push(new URL(request.url()).pathname));
  await open(page, 'test');
  await expect(player(page).getByRole('button', { name: 'Hand in' })).toBeVisible();
  await expect(timer(page)).toHaveCount(0);
  expect(chunks.some((path) => path.includes('/chunks/'))).toBe(true);
  expect(chunks.filter((path) => path.includes('/clock-'))).toEqual([]);
});
