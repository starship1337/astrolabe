/**
 * A drawing board (`<astl-drawing>`) as a student meets it on the fixture backend: with a mouse and a keyboard on a
 * wide page, with a finger on a phone. What the hand-in sends, and the board after it. The keyboard play of every
 * fixture is in fixtures.spec.ts, each tool and gesture in the board's own browser tests.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { ui } from './support/exercise.js';
import { recordExchanges } from './support/leaks.js';
import { expectNoSeriousViolations, LABELS, player, waitReady } from './support/player.js';

type Point = readonly [x: number, y: number];

async function open(page: Page, exercise: string, mode: 'practice' | 'test'): Promise<void> {
  await page.goto(`${FIXTURES_ORIGIN}/?${new URLSearchParams({ exercise, mode })}`);
  await waitReady(page);
}

/** Where a point of the sheet is in the window: a unit of the sheet is a pixel until someone zooms. */
async function onSheet(board: Locator, [x, y]: Point): Promise<Point> {
  const box = await board.locator('.sheet').boundingBox();
  if (box === null) throw new Error('not laid out');
  return [box.x + x, box.y + y];
}

/** The items of the drawing in the answers, as the player gives them to its page. */
const drawn = (page: Page): Promise<readonly Record<string, unknown>[]> =>
  player(page).evaluate((el) => {
    const answers = (el as unknown as { getAnswers(): Record<string, string> }).getAnswers();
    const value = Object.values(answers).find((one) => one !== '') ?? '{"items":[]}';
    return (JSON.parse(value) as { items: Record<string, unknown>[] }).items;
  });

const noSidewaysScroll = async (page: Page): Promise<void> =>
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);

test('Given a test with a board, When a student draws with the mouse, works it out with the keyboard and hands in, Then the answer sent holds both, and the board only shows them', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  await open(page, 'drawing/drawing-basic', 'test');
  const board = player(page).locator('astl-drawing');
  const drag = async (from: Point, to: Point): Promise<void> => {
    await page.mouse.move(...(await onSheet(board, from)));
    await page.mouse.down();
    await page.mouse.move(...(await onSheet(board, to)), { steps: 12 });
    await page.mouse.up();
  };

  await board.getByRole('button', { name: 'Rectangle' }).click();
  await drag([41, 58], [279, 161]);
  // The letter of a tool, once the board has the focus.
  await page.keyboard.press('l');
  await expect(board.getByRole('button', { name: 'Line', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await drag([40, 160], [280, 60]);
  await page.keyboard.press('f');
  await page.mouse.click(...(await onSheet(board, [320, 74])));
  const field = board.getByRole('textbox', { name: 'Formula on the board' });
  await expect(field).toBeFocused();
  await page.keyboard.type('d^2=24^2+10^2');
  await page.keyboard.press('Enter');
  await expect(field).toHaveValue('');
  await page.keyboard.type('d=26');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(field).toBeHidden();
  const items = await drawn(page);
  expect(items).toEqual([
    { type: 'rect', at: [40, 60], size: [240, 100] },
    { type: 'line', from: [40, 160], to: [280, 60] },
    {
      type: 'formula',
      at: [320, 60],
      latex: 'd^{2}=24^{2}+10^{2}',
      size: [expect.any(Number), expect.any(Number)],
    },
    { type: 'formula', at: [320, 100], latex: 'd=26', size: [expect.any(Number), expect.any(Number)] },
  ]);
  await expect(board.locator('svg.drawing math')).toHaveCount(2);
  await expectNoSeriousViolations(page);

  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await expect(player(page).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const submit = (await exchanges()).find((exchange) => exchange.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {}).map((value) => JSON.parse(value))).toEqual([
    { format: 'drawing/1', items },
  ]);
  await expect(board.locator('svg.drawing math')).toHaveCount(2);
  expect(await board.getByRole('button').allTextContents()).toEqual(['Full window']);
  await drag([60, 200], [200, 200]);
  expect(await drawn(page)).toEqual(items);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });

  test('Given a board on a phone, When a student opens it, draws with a finger and writes a text, Then "Done" leads back to the page, which shows the drawing', async ({
    page,
  }) => {
    await open(page, 'drawing/drawing-basic', 'practice');
    const board = player(page).locator('astl-drawing');
    await noSidewaysScroll(page);
    await board.getByRole('button', { name: 'Open the board' }).tap();
    const window = board.getByRole('dialog');
    await expect(window).toBeVisible();
    // The question is over the sheet, whole.
    await expect(board.locator('astl-prompt')).toBeInViewport({ ratio: 1 });

    const touch = await page.context().newCDPSession(page);
    const finger = async (...path: readonly Point[]): Promise<void> => {
      for (const [i, point] of path.entries()) {
        const [x, y] = await onSheet(board, point);
        await touch.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : 'touchMove',
          touchPoints: [{ x, y }],
        });
      }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    };
    await finger([40, 40], [80, 90], [140, 60], [200, 120]);
    await window.getByRole('button', { name: 'Text' }).tap();
    await page.touchscreen.tap(...(await onSheet(board, [100, 194])));
    await expect(window.getByRole('textbox', { name: 'Text on the board' })).toBeFocused();
    await page.keyboard.type('24 m');
    await expectNoSeriousViolations(page);
    await window.getByRole('button', { name: 'Done' }).tap();

    await expect(window).toBeHidden();
    expect(await drawn(page)).toMatchObject([
      { type: 'pen' },
      { type: 'text', at: [100, 180], text: '24 m' },
    ]);
    await expect(board.locator('svg.drawing text')).toHaveText('24 m');
    await expect(board.getByRole('button', { name: 'Continue on the board' })).toBeFocused();
    await noSidewaysScroll(page);
    await expectNoSeriousViolations(page);
  });
});
