/**
 * The tap right after a swipe: a student moves something with a finger, lifts it while it still moves and taps "Check".
 * Chromium on a touch screen takes such a swipe for a scroll that goes on, also where nothing may scroll, and spends
 * the tap on stopping it, unless the element takes the finger's moves from it (`ownTouch` and `PickAndPlace` of
 * `@astl/player/interaction`). It does on Android and on Linux, not on macOS, where these tests pass either way. The
 * same on a drawing board is in drawing.spec.ts and scratchpad.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { player, questionChecks, waitReady } from './support/player.js';
import { swipe } from './support/touch.js';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

const middle = async (part: Locator): Promise<readonly [number, number]> => {
  const box = await part.boundingBox();
  if (box === null) throw new Error('not laid out');
  return [box.x + box.width / 2, box.y + box.height / 2];
};
/** From the middle of a part, 60 px on in one direction in three moves. */
const from = async (part: Locator, dx: number, dy: number): Promise<(readonly [number, number])[]> => {
  const [x, y] = await middle(part);
  return [0, 20, 40, 60].map((px) => [x + dx * px, y + dy * px]);
};

for (const { does, fixture, path } of [
  {
    does: 'marks letters of a word search',
    fixture: 'word-search/word-search-animals',
    path: (page: Page) => from(player(page).locator('astl-word-search .cell').first(), 1, 0),
  },
  {
    does: 'marks letters of a line of them',
    fixture: 'word-search/word-search-line',
    path: (page: Page) => from(player(page).locator('astl-word-search .cell').first(), 1, 0),
  },
  {
    does: 'moves an item of a list by its grip',
    fixture: 'order/order-basic',
    path: (page: Page) => from(player(page).locator('astl-order .grip').first(), 0, 1),
  },
  {
    does: 'moves a word in a row of words',
    fixture: 'order/order-sentence-words',
    path: (page: Page) => from(player(page).locator('astl-order button.item').first(), 1, 0),
  },
  {
    does: 'moves a marker over a timeline',
    fixture: 'timeline/timeline-marks',
    path: (page: Page) => from(player(page).locator('astl-timeline .handle').first(), 0, -1),
  },
]) {
  test(`Given a student who ${does} with a quick finger, When they tap "Check" at once, Then the tap counts`, async ({
    page,
  }) => {
    await page.goto(`${STATIC_ORIGIN}/e2e/fixtures/${fixture}.html`);
    await waitReady(page);
    const check = questionChecks(player(page), '(Check|Sprawdź)').first();
    await check.scrollIntoViewIfNeeded();
    await swipe(page, await path(page));
    await check.tap();
    await expect(player(page).locator('.result')).toBeVisible();
  });
}
