/**
 * Forced colours (Windows contrast themes): text on accent fills stays readable. Under `forced-colors: active` the
 * browser draws a Canvas backplate behind text; a label in HighlightText on a Highlight fill then vanishes (in the
 * light palette both are white). The screenshots are read pixel by pixel: inside the label's text box the fill must
 * still show, with the glyphs in another colour on it. A frame's title on a fill gives way to an outline there. Docs
 * diagrams draw in the system colours, and one that scrolls on a phone keeps its frame's edge, with no fades. A
 * select's own chevron (a gradient, which forced colours drop) gives way to the platform's arrow.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { selectChevron } from '../packages/tokens/src/testing/select.js';
import { DOCS_ORIGIN, FIXTURES_ORIGIN, STATIC_ORIGIN, TIPTAP_ORIGIN } from './support/env.js';
import { LABELS, player, waitReady } from './support/player.js';
import { decodePng, distance, type Rgb } from './support/png.js';

/**
 * How a filled control shows its label: the share of pixels in the visible text's box that are the fill colour
 * (sampled just inside the control's inline-start edge) and the share that clearly differ from it (the glyphs).
 */
async function labelOnFill(control: Locator): Promise<{ readonly fill: number; readonly glyphs: number }> {
  const box = await control.evaluate((el) => {
    const own = el.getBoundingClientRect();
    const rects: DOMRect[] = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if ((node.textContent ?? '').trim() === '') continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // Visually hidden text (a 1px clipped box) is not part of the label on screen.
      const { width, height } = (node.parentElement as Element).getBoundingClientRect();
      if (width <= 2 || height <= 2) continue;
      rects.push(...[...range.getClientRects()].filter((r) => r.width > 2 && r.height > 2));
    }
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    return {
      x: left - own.left,
      y: top - own.top,
      width: Math.max(...rects.map((r) => r.right)) - left,
      height: Math.max(...rects.map((r) => r.bottom)) - top,
      border: Number.parseFloat(getComputedStyle(el).borderInlineStartWidth) || 0,
    };
  });
  const image = decodePng(await control.screenshot({ animations: 'disabled' }));
  const fill = image.at(Math.ceil(box.border) + 2, Math.floor(image.height / 2));
  let same = 0;
  let different = 0;
  let total = 0;
  for (let y = Math.ceil(box.y); y < Math.floor(box.y + box.height); y++) {
    for (let x = Math.ceil(box.x); x < Math.floor(box.x + box.width); x++) {
      const d = distance(image.at(x, y), fill);
      if (d < 40) same++;
      else if (d > 120) different++;
      total++;
    }
  }
  return { fill: same / total, glyphs: different / total };
}

async function expectReadable(control: Locator, name: string): Promise<void> {
  await expect(control, name).toBeVisible();
  const shown = await labelOnFill(control);
  // Without the fix the backplate covers the whole text box: no fill shows there, and no glyph.
  expect(shown.fill, `${name}: the fill shows around the label`).toBeGreaterThan(0.4);
  expect(shown.glyphs, `${name}: the label differs from the fill`).toBeGreaterThan(0.02);
}

async function forced(page: Page): Promise<void> {
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' });
}

test('Given forced colours, Then the player\'s primary button ("Hand in") and current page segment show their labels', async ({
  page,
}) => {
  await forced(page);
  // A test: its "Hand in" is the primary button (practice checks each question in its row).
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap%2Fgap-pages-two&mode=test`);
  await waitReady(page);
  const primary = player(page).locator('.footer .button.primary');
  await expect(primary).toHaveText(LABELS.submit);
  await expect(primary).not.toHaveAttribute('aria-disabled', 'true');
  await expectReadable(primary, '"Hand in"');
  await expectReadable(player(page).locator('.segment[aria-current="step"]'), 'current page segment');
  // The example app's own link to the mode it is in: a label on the accent as hosts write it.
  await expectReadable(page.locator('nav a[aria-current="page"]'), 'the current mode');
});

test("Given forced colours and a book at 1920 px, Then the spine shows between its two pages and the reader's pressed view shows its label", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 900 });
  await forced(page);
  await page.goto(`${STATIC_ORIGIN}/examples/book/index.html`);
  await waitReady(page);
  await expect(player(page).locator('.root astl-page:not([hidden])')).toHaveCount(2);
  // The middle of the gap between the pages: most of its height in a colour far from the page's.
  // The player's own copy (in its canvas), not the source in its light DOM.
  const image = decodePng(
    await player(page).locator('.canvas astl-doc').screenshot({ animations: 'disabled' }),
  );
  const middle = Math.floor(image.width / 2);
  const ground = image.at(2, 2);
  let marked = 0;
  for (let y = 0; y < image.height; y++) {
    if ([-1, 0, 1].some((dx) => distance(image.at(middle + dx, y), ground) > 120)) marked++;
  }
  expect(marked / image.height).toBeGreaterThan(0.9);
  await expectReadable(player(page).locator('.view[aria-pressed="true"]'), '"Two pages"');
});

test('Given forced colours, When a student works on a board, Then a tooltip, the size of a shape, the pressed notation and "Done" show their words', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=drawing%2Fdrawing-basic&mode=practice`);
  await waitReady(page);
  const board = player(page).locator('astl-drawing');
  const button = (name: string) => board.getByRole('button', { name, exact: true });
  await button('Rectangle').hover();
  await expectReadable(board.locator('.tip'), "a tool's tooltip");
  await button('Rectangle').click();
  const sheet = await board.locator('.sheet').boundingBox();
  if (sheet === null) throw new Error('not laid out');
  await page.mouse.move(sheet.x + 41, sheet.y + 58);
  await page.mouse.down();
  await page.mouse.move(sheet.x + 279, sheet.y + 161, { steps: 12 });
  await expectReadable(board.locator('.measure'), 'the size beside the shape');
  await page.mouse.up();
  await button('Formula and calculations').click();
  await page.mouse.click(sheet.x + 60, sheet.y + 200);
  await expect(button('Maths notation')).toHaveAttribute('aria-pressed', 'true');
  await expectReadable(button('Maths notation'), 'the pressed notation');
  await button('Full window').click();
  await expectReadable(button('Done'), '"Done"');
});

/** The colour of the system's text. */
const inkOf = (page: Page): Promise<string> =>
  page.evaluate(() => {
    const probe = document.createElement('p');
    probe.style.color = 'CanvasText';
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });

test('Given forced colours, Then a figure an author drew shows its lines, its labels and its graph in the colours of the system', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap%2Fgap-figures&mode=practice`);
  await waitReady(page);
  const ink = await inkOf(page);
  const triangle = player(page).getByRole('img', { name: /^Triangle ABC\./ });
  await expect(triangle.locator('svg text').first()).toHaveCSS('fill', ink);
  await expect(triangle.locator('svg path[stroke-width]').first()).toHaveCSS('stroke', ink);
  await expect(
    player(page)
      .getByRole('img', { name: /^A graph of a plant/ })
      .locator('svg path[stroke-width="2.75"]'),
  ).toHaveCSS('stroke', ink);
});

test('Given forced colours, Then music shows its staff, its notes, its words and its chords in the colours of the system', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap%2Fgap-music&mode=practice`);
  await waitReady(page);
  const ink = await inkOf(page);
  const song = player(page).getByRole('img', { name: /^Music, treble clef, G major/ });
  for (const what of [
    song.locator('svg path').first(),
    song.locator('svg text', { hasText: 'swims' }),
    song.locator('svg text', { hasText: /^D7$/ }),
    player(page).getByRole('img', { name: '3/4' }).locator('svg path').first(),
  ])
    await expect(what).toHaveCSS('fill', ink);
});

test("Given forced colours and help with the questions, When the pointer is on a hint's button, Then its tooltip shows its words", async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap%2Fgap-help-polish&mode=practice`);
  await waitReady(page);
  await player(page).evaluate((el) => el.setAttribute('hint-position', 'top'));
  await player(page).locator('[part~="hint-button"]').first().hover();
  await expectReadable(player(page).locator('.astl-help-tip'), 'the tooltip');
});

test('Given forced colours, Then the title of a frame that stands on its edge as a pill shows, and its tag', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap%2Fgap-box-title-places&mode=practice`);
  await waitReady(page);
  const title = player(page).locator('astl-box[title-place="pill"] > astl-box-title');
  await expectReadable(title, 'the title');
  await expectReadable(title.locator('astl-box-tag'), 'its tag');
});

test("Given forced colours, Then the view the author's editor is in shows its name", async ({ page }) => {
  await forced(page);
  await page.goto(`${TIPTAP_ORIGIN}/`);
  const view = page.locator('astl-toolbar').getByRole('radio', { name: 'Visual', exact: true });
  await expect(view).toHaveAttribute('aria-checked', 'true');
  await expectReadable(view, 'the current view');
});

test("Given forced colours, When a view has an author's colours, Then the system's colours show, and the author's size and layout stay", async ({
  page,
}) => {
  const authorsBlue: Rgb = [47, 86, 217];
  const pixelsInAuthorsBlue = async (shown: Locator) => {
    const image = decodePng(await shown.screenshot({ animations: 'disabled' }));
    let count = 0;
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) if (distance(image.at(x, y), authorsBlue) < 40) count++;
    }
    return count;
  };
  await page.goto(`${FIXTURES_ORIGIN}/?exercise=gap/gap-styled&mode=practice`);
  await waitReady(page);
  const heading = player(page).locator('h2');
  await expect.poll(() => pixelsInAuthorsBlue(heading)).toBeGreaterThan(0);
  await forced(page);
  await expect.poll(() => pixelsInAuthorsBlue(heading)).toBe(0);
  await expect(heading).toHaveCSS('font-size', '32px');
  await expect(heading).toHaveCSS('text-align', 'center');
});

test("Given forced colours, Then the authoring kit's preview button shows its label", async ({ page }) => {
  await forced(page);
  await page.goto(`${DOCS_ORIGIN}/examples/authoring-kit/`);
  const button = page.locator('astl-preview button.primary');
  await expect(button).toBeEnabled();
  await expectReadable(button, 'preview button');
});

test("Given forced colours, Then the playground's selects show the platform's arrow instead of their own chevron", async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${DOCS_ORIGIN}/playground/`);
  for (const name of ['UI language', 'Theme']) {
    const select = page.locator('[data-docs-playground]').getByLabel(name);
    await expect(select, name).toHaveCSS('appearance', 'auto');
    expect(await select.evaluate(selectChevron), name).toBeNull();
  }
});

test('Given forced colours, Then a docs diagram draws its boxes, lines and labels in the system colours', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${DOCS_ORIGIN}/start/concepts/`);
  const colors = await page.getByRole('img', { name: 'How the pieces talk' }).evaluate((frame) => {
    const system = (name: string): string => {
      const probe = document.createElement('i');
      probe.style.forcedColorAdjust = 'none';
      probe.style.color = name;
      frame.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const drawn = (selector: string, property: 'fill' | 'stroke'): string => {
      const part = frame.querySelector(selector);
      return part === null ? `no ${selector}` : getComputedStyle(part)[property];
    };
    return {
      canvas: system('Canvas'),
      canvasText: system('CanvasText'),
      parts: {
        box: drawn('svg g > rect', 'fill'),
        border: drawn('svg g > rect', 'stroke'),
        text: drawn('svg g > text', 'fill'),
        line: drawn('svg path[fill="none"]', 'stroke'),
        arrow: drawn('svg marker path', 'fill'),
        label: drawn('svg > text', 'fill'),
      },
    };
  });
  expect(colors.canvas).not.toBe(colors.canvasText);
  const { canvas, canvasText } = colors;
  expect(colors.parts).toEqual({
    box: canvas,
    border: canvasText,
    text: canvasText,
    line: canvasText,
    arrow: canvasText,
    label: canvasText,
  });
});

test("Given forced colours on a phone (390 px), Then a docs diagram that scrolls shows no fades, and its frame's edge in the text colour", async ({
  page,
}) => {
  await forced(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${DOCS_ORIGIN}/guides/any-editor/`);
  const frame = page.getByRole('img', {
    name: 'The authoring kit between your editor, the engine and the player',
  });
  const shown = await frame.evaluate((frame) => {
    const probe = document.createElement('i');
    probe.style.forcedColorAdjust = 'none';
    probe.style.color = 'CanvasText';
    frame.append(probe);
    const canvasText = getComputedStyle(probe).color;
    probe.remove();
    const style = getComputedStyle(frame);
    return {
      scrolls: frame.scrollWidth > frame.clientWidth + 1,
      fades: [getComputedStyle(frame, '::before').visibility, getComputedStyle(frame, '::after').visibility],
      edge: [style.borderInlineStartColor, style.borderInlineEndColor, style.borderInlineEndWidth],
      canvasText,
    };
  });
  expect(shown.scrolls).toBe(true);
  expect(shown.fades).toEqual(['hidden', 'hidden']);
  expect(shown.edge).toEqual([shown.canvasText, shown.canvasText, '1px']);
});
