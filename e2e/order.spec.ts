/**
 * `<astl-order>` in the real bundle (astrolabe.js, HTML with answers), the way a student meets it: keyboard-only solves
 * of the list and of a right-to-left row with every move announced, a reload that keeps a partly ordered list, two
 * taps (mouse and touch) instead of dragging, dragging with a mouse and with a finger on the grip, and axe while an
 * item is picked up. Every valid order fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  focused,
  LABELS,
  labels,
  player,
  screenshots,
  waitReady,
} from './support/player.js';

const pagePath = (name: string) => `/e2e/fixtures/order/${name}.html`;
const t = (key: string, params: Record<string, string | number> = {}, locale = 'en') =>
  ui(key, params, 'astl.order', locale);

/** Item texts of a fixture's lists in source order: the correct orders. */
function correctOrders(name: string): string[][] {
  const source = readFixture('order', name).source;
  return [...source.matchAll(/<astl-order[\s\S]*?<\/astl-order>/g)].map((list) =>
    [...list[0].matchAll(/<astl-item id="[^"]+">([\s\S]*?)<\/astl-item>/g)].map((m) =>
      (m[1] ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    ),
  );
}

const list = (page: Page, index = 0): Locator => player(page).locator('.canvas astl-order').nth(index);

/** What a list shows: item texts by position, the focused position and its arrow keys. */
function state(order: Locator) {
  return order.evaluate((el) => {
    const root = el.shadowRoot as ShadowRoot;
    const buttons = [...root.querySelectorAll<HTMLButtonElement>('button.item')];
    const horizontal = el.getAttribute('variant') === 'horizontal';
    const rtl = getComputedStyle(el).direction === 'rtl';
    return {
      texts: buttons.map((b) =>
        (b.querySelector('slot')?.assignedNodes() ?? [])
          .map((n) => n.textContent)
          .join('')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
      focus: buttons.indexOf(root.activeElement as HTMLButtonElement),
      lifted: [...root.querySelectorAll('.row[data-lifted]')].length,
      back: horizontal ? (rtl ? 'ArrowRight' : 'ArrowLeft') : 'ArrowUp',
      forward: horizontal ? (rtl ? 'ArrowLeft' : 'ArrowRight') : 'ArrowDown',
    };
  });
}

/** Puts the focused list into `target` order with the keyboard (focus moves, Space, arrows, Space). */
async function arrange(page: Page, order: Locator, target: readonly string[]): Promise<void> {
  for (const [k, text] of target.entries()) {
    const now = await state(order);
    const from = now.texts.indexOf(text);
    if (from === k) continue;
    for (let at = now.focus; at < from; at++) await page.keyboard.press(now.forward);
    for (let at = now.focus; at > from; at--) await page.keyboard.press(now.back);
    await page.keyboard.press('Space');
    for (let at = from; at > k; at--) await page.keyboard.press(now.back);
    await page.keyboard.press('Space');
  }
  expect((await state(order)).texts).toEqual(target);
}

const live = (page: Page) => player(page).locator('.live');

/** Tabs on to the button with this label and presses Enter. */
async function press(page: Page, label: string): Promise<void> {
  for (let step = 0; step < 6; step++) {
    await page.keyboard.press('Tab');
    if ((await focused(page)).text === label) {
      await page.keyboard.press('Enter');
      return;
    }
  }
  throw new Error(`"${label}" never got the focus`);
}

test('Given the bread list, When a keyboard user picks up a step, moves it and puts it down, Then every move is announced and the arranged list grades correct', async ({
  page,
}) => {
  await page.goto(STATIC_ORIGIN + pagePath('order-basic'));
  await waitReady(page);
  const [correct = []] = correctOrders('order-basic');
  const order = list(page);
  await page.keyboard.press('Tab');
  expect((await focused(page)).kind, 'one tab stop for the list').toBe('order');
  const shown = (await state(order)).texts;
  expect(shown, 'never in the correct order').not.toEqual(correct);
  // The first place that is wrong: fetch the item that belongs there.
  const k = shown.findIndex((text, i) => text !== correct[i]);
  const item = correct[k] ?? '';
  const from = shown.indexOf(item);
  for (let i = 0; i < from; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(live(page)).toHaveText(t('ui.pickedUp', { item, position: from + 1, count: 5 }));
  expect((await state(order)).lifted).toBe(1);
  await expectNoSeriousViolations(page);
  for (let at = from; at > k; at--) {
    await page.keyboard.press('ArrowUp');
    await expect(live(page)).toHaveText(t('ui.moved', { item, position: at, count: 5 }));
  }
  await page.keyboard.press('Space');
  await expect(live(page)).toHaveText(t('ui.dropped', { item, position: k + 1, count: 5 }));
  expect((await state(order)).focus, 'focus stays on the item').toBe(k);
  await arrange(page, order, correct);
  await press(page, LABELS.check);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(order.locator('.items > .row[data-verdict="correct"]')).toHaveCount(5);
  await expectNoSeriousViolations(page);
  await screenshots(page, 'order-basic-solved');
});

test('Given Arabic lists and a Polish UI, When a keyboard user moves a word in the row, Then ArrowLeft goes forward, Escape puts it back and both lists grade correct', async ({
  page,
}) => {
  const pl = labels('pl');
  await page.goto(`${STATIC_ORIGIN}${pagePath('order-rtl-arabic')}?locale=pl`);
  await waitReady(page);
  const [steps = [], words = []] = correctOrders('order-rtl-arabic');
  const row = list(page, 1);
  await expect(row.locator('.hint')).toHaveText(t('ui.hint', { count: 5 }, 'pl'));
  await expect(row.locator('.hints')).toHaveAttribute('lang', 'pl');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  expect(await row.evaluate((el) => getComputedStyle(el).direction)).toBe('rtl');
  const first = (await state(row)).texts[0] ?? '';
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await expect(live(page)).toHaveText(t('ui.moved', { item: first, position: 2, count: 5 }, 'pl'));
  expect((await state(row)).texts[1]).toBe(first);
  await page.keyboard.press('Escape');
  await expect(live(page)).toHaveText(t('ui.cancelled', { item: first, position: 1, count: 5 }, 'pl'));
  expect((await state(row)).texts[0]).toBe(first);
  // The first item sits at the inline start: the right edge in RTL.
  const boxes = await row
    .locator('.items > .row')
    .evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().right));
  expect((boxes[0] ?? 0) > (boxes[1] ?? 0)).toBe(true);
  await arrange(page, row, words);
  await page.keyboard.press('Shift+Tab');
  await arrange(page, list(page, 0), steps);
  await press(page, pl.check);
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 2, max: 2 }, 'pl'));
  await expectNoSeriousViolations(page);
  await screenshots(page, 'order-rtl-arabic-solved');
});

test('Given a page that keeps progress, When a student reloads a partly ordered list, Then the same order comes back and grades the same', async ({
  page,
}) => {
  const source = readFixture('order', 'order-basic').source;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Order persist</title>
    <script type="module" src="/packages/cdn/dist/astrolabe.js"></script></head>
    <body><astl-player locale="en" persist>${source}</astl-player></body></html>`;
  await page.route(`${STATIC_ORIGIN}/order-persist.html`, (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body: html }),
  );
  await page.goto(`${STATIC_ORIGIN}/order-persist.html`);
  await waitReady(page);
  const order = list(page);
  const before = (await state(order)).texts;
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  const moved = (await state(order)).texts;
  expect(moved).toEqual([before[1], before[0], ...before.slice(2)]);
  // Snapshots are written after a short pause.
  await expect
    .poll(() =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('astl:snapshot:')).length),
    )
    .toBe(1);
  await page.reload();
  await waitReady(page);
  expect((await state(list(page))).texts, 'the partly ordered list is back').toEqual(moved);
  expect(await player(page).evaluate((p) => (p as unknown as { state: string }).state)).toBe('active');
  await player(page).getByRole('button', { name: LABELS.check }).click();
  await expect(player(page).locator('.result .score')).toBeVisible();
  const verdicts = await list(page)
    .locator('.items > .row')
    .evaluateAll((rows) => rows.map((r) => (r as HTMLElement).dataset.verdict ?? null));
  expect(verdicts.every((v) => v === 'correct' || v === 'incorrect')).toBe(true);
});

test('Given the bread list, When a mouse user clicks one step and then another, Then the first takes the place of the second, without dragging', async ({
  page,
}) => {
  await page.goto(STATIC_ORIGIN + pagePath('order-basic'));
  await waitReady(page);
  const order = list(page);
  const before = (await state(order)).texts;
  const buttons = order.locator('button.item');
  await buttons.nth(0).click();
  await expect(order.locator('.moving')).toHaveText(t('ui.moving'));
  await expect(order.locator('.moving')).toBeVisible();
  await expect(order.locator('.hint')).not.toBeVisible();
  await buttons.nth(3).click();
  expect((await state(order)).texts).toEqual([before[1], before[2], before[3], before[0], before[4]]);
  await expect(live(page)).toHaveText(t('ui.moved', { item: before[0] ?? '', position: 4, count: 5 }));
});

test('Given the bread list, When a mouse user drags a step onto another, Then it moves there and the drop is announced', async ({
  page,
}) => {
  await page.goto(STATIC_ORIGIN + pagePath('order-basic'));
  await waitReady(page);
  const order = list(page);
  const before = (await state(order)).texts;
  const buttons = order.locator('button.item');
  await buttons.nth(4).dragTo(buttons.nth(1));
  expect((await state(order)).texts).toEqual([before[0], before[4], before[1], before[2], before[3]]);
  await expect(live(page)).toHaveText(t('ui.moved', { item: before[4] ?? '', position: 2, count: 5 }));
  expect((await state(order)).lifted, 'put down').toBe(0);
});

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('Given the word row, When a student taps a word and then another, Then the word moves there', async ({
    page,
  }) => {
    await page.goto(STATIC_ORIGIN + pagePath('order-sentence-words'));
    await waitReady(page);
    const order = list(page);
    const before = (await state(order)).texts;
    const buttons = order.locator('button.item');
    await buttons.nth(5).tap();
    await buttons.nth(0).tap();
    expect((await state(order)).texts).toEqual([before[5], ...before.slice(0, 5), ...before.slice(6)]);
    await screenshots(page, 'order-sentence-touch');
  });

  test('Given the bread list, When a student drags a step by its grip, Then it moves and the page does not scroll', async ({
    page,
  }) => {
    await page.goto(STATIC_ORIGIN + pagePath('order-basic'));
    await waitReady(page);
    const order = list(page);
    const before = (await state(order)).texts;
    const grip = await order.locator('.grip').nth(0).boundingBox();
    const target = await order.locator('button.item').nth(2).boundingBox();
    if (grip === null || target === null) throw new Error('no boxes');
    const session = await page.context().newCDPSession(page);
    const point = (x: number, y: number) => [{ x, y, id: 1 }];
    const x = grip.x + grip.width / 2;
    const y = grip.y + grip.height / 2;
    const scroll = await page.evaluate(() => window.scrollY);
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(x, y) });
    const endY = target.y + target.height / 2;
    for (let i = 1; i <= 8; i++) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: point(x, y + ((endY - y) * i) / 8),
      });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    const after = await state(order);
    // It moved down (how far depends on the heights of the items it passed); the others keep their order.
    const landed = after.texts.indexOf(before[0] ?? '');
    expect(landed).toBeGreaterThan(0);
    expect(after.texts.filter((text) => text !== before[0])).toEqual(before.slice(1));
    expect([after.lifted, await page.evaluate(() => window.scrollY)]).toEqual([0, scroll]);
    await expect(live(page)).toHaveText(
      t('ui.moved', { item: before[0] ?? '', position: landed + 1, count: 5 }),
    );
  });
});
