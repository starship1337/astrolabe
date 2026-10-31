/**
 * Forced colours (Windows contrast themes): text on accent fills stays readable. Under `forced-colors: active` the
 * browser draws a Canvas backplate behind text; a label in HighlightText on a Highlight fill then vanishes (in the
 * light palette both are white). The screenshots are read pixel by pixel: inside the label's text box the fill must
 * still show, with the glyphs in another colour on it. Docs diagrams draw in the system colours.
 */
import { inflateSync } from 'node:zlib';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { DOCS_ORIGIN, STATIC_ORIGIN } from './support/env.js';
import { LABELS, player, waitReady } from './support/player.js';

type Rgb = readonly [number, number, number];

/** The pixels of a PNG screenshot: 8-bit RGB or RGBA, not interlaced (what Chromium writes). */
function decodePng(png: Buffer): {
  readonly width: number;
  readonly height: number;
  at(x: number, y: number): Rgb;
} {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const [depth, colour, , , interlace] = [png[24], png[25], png[26], png[27], png[28]];
  if (depth !== 8 || (colour !== 2 && colour !== 6) || interlace !== 0)
    throw new Error('unexpected PNG format');
  const channels = colour === 6 ? 4 : 3;
  const chunks: Buffer[] = [];
  for (let at = 8; at < png.length; ) {
    const length = png.readUInt32BE(at);
    if (png.toString('latin1', at + 4, at + 8) === 'IDAT') chunks.push(png.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(chunks));
  const stride = width * channels;
  const pixels = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x] ?? 0;
      const left = x >= channels ? (pixels[y * stride + x - channels] ?? 0) : 0;
      const up = y > 0 ? (pixels[(y - 1) * stride + x] ?? 0) : 0;
      const corner = x >= channels && y > 0 ? (pixels[(y - 1) * stride + x - channels] ?? 0) : 0;
      const paeth = () => {
        const p = left + up - corner;
        const [a, b, c] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        return a <= b && a <= c ? left : b <= c ? up : corner;
      };
      const predicted =
        filter === 1
          ? left
          : filter === 2
            ? up
            : filter === 3
              ? (left + up) >> 1
              : filter === 4
                ? paeth()
                : 0;
      pixels[y * stride + x] = (value + predicted) & 0xff;
    }
  }
  return {
    width,
    height,
    at: (x, y) => {
      const i = y * stride + x * channels;
      return [pixels[i] ?? 0, pixels[i + 1] ?? 0, pixels[i + 2] ?? 0];
    },
  };
}

const distance = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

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

test('Given forced colours, Then the player\'s "Check" button and current page segment show their labels', async ({
  page,
}) => {
  await forced(page);
  await page.goto(`${STATIC_ORIGIN}/examples/static-html/index.html`);
  await waitReady(page);
  const check = player(page).locator('.footer .button.primary');
  await expect(check).toHaveText(LABELS.check);
  await expect(check).not.toHaveAttribute('aria-disabled', 'true');
  await expectReadable(check, '"Check"');
  await expectReadable(player(page).locator('.segment[aria-current="step"]'), 'current page segment');
});

test("Given forced colours, Then the authoring kit's preview button shows its label", async ({ page }) => {
  await forced(page);
  await page.goto(`${DOCS_ORIGIN}/examples/authoring-kit/`);
  const button = page.locator('astl-preview button.primary');
  await expect(button).toBeEnabled();
  await expectReadable(button, 'preview button');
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
