/**
 * A drawing board (`<astl-drawing>`) as a student meets it on the fixture backend: with a mouse and a keyboard on a
 * wide page, with a finger on a phone. What the hand-in sends, and the board after it. The keyboard play of every
 * fixture is in fixtures.spec.ts, each tool and gesture in the board's own browser tests.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURES_ORIGIN } from './support/env.js';
import { ui } from './support/exercise.js';
import { recordExchanges } from './support/leaks.js';
import {
  expectNoSeriousViolations,
  expectNoSidewaysScroll,
  LABELS,
  player,
  waitReady,
} from './support/player.js';
import { swipe } from './support/touch.js';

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

test('Given a board that draws graphs, When a student types a formula whose graph is far away, Then the axes show where it crosses them, and the answer sent holds the formula and the axes', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  await open(page, 'drawing/drawing-graphs', 'test');
  const board = player(page).locator('astl-drawing');
  await board.getByRole('button', { name: 'Axes and graph' }).click();
  await page.mouse.click(...(await onSheet(board, [240, 200])));
  await expect(board.getByRole('textbox', { name: 'Formula of graph 1' })).toBeFocused();
  await page.keyboard.type('y=x+4444');
  // The scale a teacher would take on paper, on the button of the axes.
  await expect(board.getByRole('button', { name: 'Axes 1 square = 500' })).toBeVisible();
  await expect(board.locator('svg.drawing path[stroke-width="2.75"]')).toHaveCount(1);
  await expectNoSeriousViolations(page);
  await page.keyboard.press('Enter');
  await expect(board.getByRole('button', { name: 'Graphs and axes' })).toBeVisible();
  const items = await drawn(page);
  expect(items).toMatchObject([{ type: 'axes', graphs: [{ latex: 'y=x+4444', color: 'blue' }] }]);

  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await expect(player(page).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const submit = (await exchanges()).find((exchange) => exchange.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {}).map((value) => JSON.parse(value))).toEqual([
    { format: 'drawing/2', items },
  ]);
  await expect(board.locator('svg.drawing path[stroke-width="2.75"]')).toHaveCount(1);
});

test('Given a test with a board, When a student takes a triangle, labels it and moves a corner of it with the keyboard, Then the answer sent holds the figure with its labels, and the board only shows it', async ({
  page,
}) => {
  const exchanges = recordExchanges(page, FIXTURES_ORIGIN);
  await open(page, 'drawing/drawing-basic', 'test');
  const board = player(page).locator('astl-drawing');
  await board.getByRole('button', { name: 'Figures' }).click();
  await expect(board.getByRole('button', { name: 'Triangle', exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);
  await board.getByRole('button', { name: 'Triangle', exact: true }).click();
  await page.mouse.move(...(await onSheet(board, [101, 78])));
  await page.mouse.down();
  await page.mouse.move(...(await onSheet(board, [298, 219])), { steps: 12 });
  await page.mouse.up();
  await expect(board.getByRole('textbox', { name: 'Corner 1' })).toBeFocused();
  await board.getByRole('textbox', { name: 'Angle A' }).fill('40');
  await board.getByRole('textbox', { name: 'Side BC' }).fill('a');
  await expect(board.locator('svg.drawing text')).toHaveText(['40°', 'a', 'A', 'B', 'C']);
  await expectNoSeriousViolations(page);
  await page.keyboard.press('Enter');
  await expect(board.getByRole('button', { name: 'Labels' })).toBeVisible();
  // Space takes its first corner, and the arrow keys move that one alone.
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  const items = await drawn(page);
  expect(items).toEqual([
    {
      type: 'polygon',
      points: [
        [100, 180],
        [300, 220],
        [220, 80],
      ],
      names: ['A', 'B', 'C'],
      angles: ['40°'],
      sides: ['', 'a'],
      fill: true,
    },
  ]);

  await player(page).getByRole('button', { name: LABELS.submit }).click();
  await expect(player(page).locator('.result .teacher')).toHaveText(ui('result.teacher.sent'));
  const submit = (await exchanges()).find((exchange) => exchange.path.endsWith('/submit'));
  expect(Object.values(submit?.answers ?? {}).map((value) => JSON.parse(value))).toEqual([
    { format: 'drawing/3', items },
  ]);
  await expect(board.locator('svg.drawing text')).toHaveText(['40°', 'a', 'A', 'B', 'C']);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true });

  test('Given a board on a phone, When a student opens it, draws with a finger and writes a text, Then "Done" leads back to the page, which shows the drawing', async ({
    page,
  }) => {
    await open(page, 'drawing/drawing-basic', 'practice');
    const board = player(page).locator('astl-drawing');
    await expectNoSidewaysScroll(page);
    await board.getByRole('button', { name: 'Open the board' }).tap();
    const window = board.getByRole('dialog');
    await expect(window).toBeVisible();
    // The question is over the sheet, whole.
    await expect(board.locator('astl-prompt')).toBeInViewport({ ratio: 1 });

    const line: readonly Point[] = [
      [40, 40],
      [80, 90],
      [140, 60],
      [200, 120],
    ];
    await swipe(page, await Promise.all(line.map((point) => onSheet(board, point))));
    // The first tap after a quick line counts (`ownTouch`; see swipe.spec.ts).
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
    await expectNoSidewaysScroll(page);
    await expectNoSeriousViolations(page);
  });
});
