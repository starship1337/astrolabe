/**
 * Pictures in what a student drags: an order's items (in a list and in a chain), categorise's cards and image-drop's
 * labels, in the real bundle (astrolabe.js, HTML with answers). A picture is one of the browser's own drag sources (an
 * `img` is draggable), so a mouse press on it could start the browser's drag of the picture, which takes the pointer
 * away from the item: the item has to drag by its picture as it does by its text. The pictures are the files of the
 * fixture folders, served on the static origin in place of the asset host the fixtures name.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { FIXTURE_ASSETS } from '../packages/components/src/testing/assets.js';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET } from './support/exercise.js';
import { readFixture } from './support/fixtures.mjs';
import { player, waitReady } from './support/player.js';

const SERVED = `${STATIC_ORIGIN}/packages/components/src/`;
const SHAPES = `${SERVED}categorise/fixtures/categorise-pictures/`;

/** Serves a page holding `source` at `path` of the static origin. */
async function open(page: Page, path: string, source: string): Promise<void> {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Pictures to drag</title>
    <script type="module" src="/packages/astrolabe/dist/cdn/astrolabe.js"></script></head>
    <body><astl-player locale="en">${source}</astl-player></body></html>`;
  await page.route(`${STATIC_ORIGIN}${path}`, (route) =>
    route.fulfill({ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' }, body }),
  );
  await page.goto(`${STATIC_ORIGIN}${path}`);
  await waitReady(page);
}

/** A fixture's source with its pictures on the static origin. */
const servedSource = (type: string, name: string) =>
  readFixture(type, name).source.replaceAll(FIXTURE_ASSETS, SERVED);

/** The middle of the picture in a button's slotted content, once it has loaded. */
async function pictureIn(button: Locator): Promise<{ x: number; y: number }> {
  const find = () =>
    button.evaluate((el) => {
      const img = (el.querySelector('slot')?.assignedElements() ?? [])
        .map((node) => (node instanceof HTMLImageElement ? node : node.querySelector('img')))
        .find((node) => node !== null);
      if (img === undefined || !img.complete || img.naturalWidth === 0) return null;
      const r = img.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
  await expect.poll(find, { message: 'the picture loads' }).not.toBeNull();
  return (await find()) as { x: number; y: number };
}

async function middleOf(target: Locator): Promise<{ x: number; y: number }> {
  const box = await target.boundingBox();
  if (box === null) throw new Error('not laid out');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/**
 * A mouse press at `from`, moves to `to` and the release there. A hand starts a drag a pixel or two a move, so the
 * first moves go a pixel at a time: the browser's drag starts after 4 px, before an item's own drag (6 px).
 */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let d = 1; d <= 8; d++) {
    await page.mouse.move(from.x + ((to.x - from.x) * d) / length, from.y + ((to.y - from.y) * d) / length);
  }
  await page.mouse.move(to.x, to.y, { steps: 10 });
  await page.mouse.up();
}

test('Given a list of shapes with pictures, When a mouse user drags the last shape by its picture onto the first, Then it moves to the top', async ({
  page,
}) => {
  await open(
    page,
    '/e2e/drag-pictures/order.html',
    `<astl-doc lang="en">
      <astl-order id="sides">
        <astl-prompt>Put the shapes in order, from the fewest sides to the most.</astl-prompt>
        <astl-item id="triangle"><img src="${SHAPES}triangle.svg" alt="" width="56" height="56"> Triangle</astl-item>
        <astl-item id="square"><img src="${SHAPES}square.svg" alt="" width="56" height="56"> Square</astl-item>
        <astl-item id="hexagon"><img src="${SHAPES}hexagon.svg" alt="" width="56" height="56"> Hexagon</astl-item>
      </astl-order>
    </astl-doc>`,
  );
  const order = player(page).locator('.canvas astl-order');
  const texts = () =>
    order.locator('button.item').evaluateAll((buttons) =>
      buttons.map((b) =>
        (b.querySelector('slot')?.assignedNodes() ?? [])
          .map((n) => n.textContent)
          .join('')
          .trim(),
      ),
    );
  const before = await texts();
  await drag(
    page,
    await pictureIn(order.locator('button.item').nth(2)),
    await middleOf(order.locator('.row').nth(0)),
  );
  expect(await texts()).toEqual([before[2], before[0], before[1]]);
  await expect(order.locator('.row[data-lifted]')).toHaveCount(0);
});

test('Given a chain of pictures, When a mouse user drags the last one to place by its picture onto the first box, Then it is in that box', async ({
  page,
}) => {
  await open(page, '/e2e/drag-pictures/chain.html', servedSource('order', 'order-chain-pictures'));
  const chain = player(page).locator('.canvas astl-order');
  const last = chain.locator('button[data-item]').last();
  const item = await last.getAttribute('data-item');
  await drag(page, await pictureIn(last), await middleOf(chain.locator('[part~="box"]').first()));
  await expect(chain.locator(`button[data-box="1"] slot[data-item="${item}"]`)).toHaveCount(1);
  await expect(chain.locator('[data-dragging], [aria-pressed="true"]')).toHaveCount(0);
});

test('Given shapes to sort with pictures, When a mouse user drags "Square" by its picture onto "Straight sides", Then the card is placed there', async ({
  page,
}) => {
  const path = '/e2e/drag-pictures/categorise.html';
  const source = servedSource('categorise', 'categorise-pictures');
  const exercise = await compileExercise(source, IN_BROWSER_SECRET, path);
  const [square, straight] = await Promise.all([
    exercise.resolve('shapes/square'),
    exercise.resolve('shapes/straight'),
  ]);
  await open(page, path, source);
  const card = player(page).locator(`.card[data-card="${square}"]`);
  const group = player(page).locator(`[data-zone="${straight}"]`);
  await drag(page, await pictureIn(card.locator('button')), await middleOf(group));
  expect(await card.evaluate((el) => el.closest<HTMLElement>('[data-zone]')?.dataset.zone)).toBe(straight);
});

test('Given animals to put on a picture, When a mouse user drags "Duck" by its picture onto the pond, Then the label is placed there', async ({
  page,
}) => {
  const path = '/e2e/drag-pictures/image-drop.html';
  const source = servedSource('image-drop', 'image-drop-pictures');
  const exercise = await compileExercise(source, IN_BROWSER_SECRET, path);
  const [duck, pond] = await Promise.all([exercise.resolve('homes/duck'), exercise.resolve('homes/pond')]);
  await open(page, path, source);
  const label = player(page).locator(`.chip[data-label="${duck}"] button`);
  const zone = player(page).locator(`.spot[data-zone="${pond}"]`);
  await drag(page, await pictureIn(label), await middleOf(zone));
  await expect(zone.locator(`slot[data-label="${duck}"]`)).toHaveCount(1);
});
