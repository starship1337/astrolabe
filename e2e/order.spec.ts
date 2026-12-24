/**
 * `<astl-order>` in the real bundle (astrolabe.js, HTML with answers), the way a student meets it: a keyboard-only solve
 * of the list with every move announced, a reload that keeps a partly ordered list, two taps (mouse and touch) instead
 * of dragging, dragging with a mouse and with a finger on the grip, and axe while an item is picked up; numbers typed
 * beside the items, graded as the same items moved, one typed twice kept over a reload; a chain filled with two taps
 * an item. Every valid order fixture is also solved by keyboard in fixtures.spec.ts.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { scoreText, ui } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import {
  checkEach,
  expectNoSeriousViolations,
  focused,
  player,
  screenshots,
  solveAndCheckEach,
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

/** Serves a page that plays `source` at `path` of the static origin, and opens it. */
async function open(page: Page, path: string, source: string, attributes = ''): Promise<void> {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Order</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script></head>
    <body><astl-player locale="en"${attributes}>${source}</astl-player></body></html>`;
  await page.route(`${STATIC_ORIGIN}${path}`, (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body }),
  );
  await page.goto(`${STATIC_ORIGIN}${path}`);
  await waitReady(page);
}

/** Of each item, in the order it stands in: its text, the number in its box (none in a list) and its verdict. */
const marked = (order: Locator) =>
  order.locator('[part~="item"]').evaluateAll((rows) =>
    rows.map((row) => ({
      text: (row.querySelector('slot')?.assignedNodes() ?? [])
        .map((n) => n.textContent)
        .join('')
        .replace(/\s+/g, ' ')
        .trim(),
      number: row.querySelector('input')?.value ?? null,
      verdict: (row as HTMLElement).dataset.verdict ?? null,
    })),
  );

/** Waits until the page has kept the attempt: snapshots are written after a short pause. */
const kept = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('astl:snapshot:')).length),
    )
    .toBe(1);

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
  await solveAndCheckEach(page, {});
  await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 1, max: 1 }));
  await expect(order.locator('.items > .row[data-verdict="correct"]')).toHaveCount(5);
  await expectNoSeriousViolations(page);
  await screenshots(page, 'order-basic-solved');
});

test('Given a page that keeps progress, When a student reloads a partly ordered list, Then the same order comes back and grades the same', async ({
  page,
}) => {
  await open(page, '/order-persist.html', readFixture('order', 'order-basic').source, ' persist');
  const order = list(page);
  const before = (await state(order)).texts;
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  const moved = (await state(order)).texts;
  expect(moved).toEqual([before[1], before[0], ...before.slice(2)]);
  await kept(page);
  await page.reload();
  await waitReady(page);
  expect((await state(list(page))).texts, 'the partly ordered list is back').toEqual(moved);
  expect(await player(page).evaluate((p) => (p as unknown as { state: string }).state)).toBe('active');
  await checkEach(player(page));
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

test('Given four paragraphs to number, When a keyboard user types 2, 1, 4 and 3 beside them, Then each has the verdict it gets in a list moved into that order', async ({
  page,
}) => {
  const { source } = readFixture('order', 'order-numbers-paragraphs');
  await page.goto(STATIC_ORIGIN + pagePath('order-numbers-paragraphs'));
  await waitReady(page);
  const numbers = list(page);
  for (const number of ['2', '1', '4', '3']) {
    await page.keyboard.press('Tab');
    await page.keyboard.type(number);
  }
  await checkEach(player(page));
  const typed = await marked(numbers);
  expect(typed.map(({ number }) => number)).toEqual(['2', '1', '4', '3']);
  const [correct = []] = correctOrders('order-numbers-paragraphs');
  expect(typed.map(({ verdict }) => verdict)).toEqual(
    typed.map(({ text, number }) => (correct[Number(number) - 1] === text ? 'correct' : 'incorrect')),
  );
  await expectNoSeriousViolations(page);
  await screenshots(page, 'order-numbers-checked');

  // The same paragraphs as a list, moved into the order the numbers say.
  await open(page, '/order-moved.html', source.replace(' variant="numbers"', ''));
  const byNumber = typed.toSorted((a, b) => Number(a.number) - Number(b.number));
  await page.keyboard.press('Tab');
  await arrange(
    page,
    list(page),
    byNumber.map(({ text }) => text),
  );
  await checkEach(player(page));
  expect((await marked(list(page))).map(({ text, verdict }) => [text, verdict])).toEqual(
    byNumber.map(({ text, verdict }) => [text, verdict]),
  );
});

test('Given a page that keeps progress, When a student types 1 twice and reloads, Then both boxes still say 1 with a note, and neither counts as an answer', async ({
  page,
}) => {
  await open(page, '/order-numbers.html', readFixture('order', 'order-numbers-polish').source, ' persist');
  const note = list(page).locator('[part~="note"]');
  for (const number of ['1', '1', '3', '4']) {
    await page.keyboard.press('Tab');
    await page.keyboard.type(number);
  }
  const twice = t('ui.numbers.repeated', { count: 1, numbers: '1' });
  await expect(note).toHaveText(twice);
  await expect(live(page)).toHaveText(twice);
  await kept(page);
  await page.reload();
  await waitReady(page);
  expect((await marked(list(page))).map(({ number }) => number)).toEqual(['1', '1', '3', '4']);
  await expect(note).toHaveText(twice);
  await checkEach(player(page));
  const [correct = []] = correctOrders('order-numbers-polish');
  const checked = await marked(list(page));
  const right = checked.filter(({ text, number }, k) => k > 1 && correct[Number(number) - 1] === text);
  expect(checked.map(({ verdict }) => verdict)).toEqual([
    'empty',
    'empty',
    ...checked.slice(2).map((item) => (right.includes(item) ? 'correct' : 'incorrect')),
  ]);
  await expect(player(page).locator('.result .score')).toHaveText(
    scoreText({ score: right.length / 4, max: 1 }),
  );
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

  test('Given a food chain, When a student taps each word and then its box, two of them the wrong way round, Then arrows join the boxes, each is marked and the right chain is shown', async ({
    page,
  }) => {
    await page.goto(STATIC_ORIGIN + pagePath('order-chain-polish'));
    await waitReady(page);
    const chain = list(page);
    const [correct = []] = correctOrders('order-chain-polish');
    expect(correct).toHaveLength(5);
    const filled = [...correct.slice(0, 3), ...correct.slice(3).reverse()];
    for (const [k, word] of filled.entries()) {
      const left = await chain
        .locator('button[data-item]')
        .evaluateAll((chips) =>
          chips.map((chip) => chip.querySelector('slot')?.assignedNodes()[0]?.textContent),
        );
      await chain.locator('button[data-item]').nth(left.indexOf(word)).tap();
      await chain.locator('[part~="box"]').nth(k).tap();
    }
    await expect(live(page)).toHaveText(
      t('ui.chain.put', { item: filled[4] ?? '', n: 5, placed: 5, total: 5 }),
    );
    const boxes = chain.locator('button[data-box]');
    expect(await boxes.evaluateAll((all) => all.map((box) => box.getAttribute('aria-label')))).toEqual(
      filled.map((item, k) => t('ui.chain.holds', { n: k + 1, item })),
    );
    await expect(chain.locator('[part~="arrow"]')).toHaveCount(4);
    await checkEach(player(page));
    expect(
      await chain
        .locator('[part~="box"]')
        .evaluateAll((all) => all.map((box) => (box as HTMLElement).dataset.verdict)),
    ).toEqual(['correct', 'correct', 'correct', 'incorrect', 'incorrect']);
    await expect(player(page).locator('.result .score')).toHaveText(scoreText({ score: 3 / 5, max: 1 }));
    await expectNoSeriousViolations(page);
    await screenshots(page, 'order-chain-checked');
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
