/**
 * examples/notebook: one page in the look of a school notebook. At 1280 px it shows squared paper, every text in the
 * bundled handwriting face, frames drawn by hand, a sticky note with its tape, marks drawn around words and a mind map
 * drawn by hand, and its gap grades. At 320 px the worked example and the note stack, the note keeps its tape, the mind
 * map is an outline and nothing scrolls sideways. Dark and high contrast at 768 px, and the Polish twin, which grades
 * with "Sprawdź". Axe finds nothing serious in any.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { STATIC_ORIGIN } from './support/env.js';
import { compileExercise, IN_BROWSER_SECRET } from './support/exercise.js';
import { repoRoot } from './support/fixtures.mjs';
import {
  expectNoSeriousViolations,
  expectVerdict,
  LABELS,
  labels,
  player,
  screenshots,
  waitReady,
} from './support/player.js';

const PATH = '/examples/notebook/';
/** The `<astl-doc>` of a page of the example. */
const sourceOf = (file: string) =>
  /<astl-doc[\s\S]*?<\/astl-doc>/.exec(
    readFileSync(join(repoRoot, 'examples/notebook', file), 'utf8'),
  )?.[0] ?? '';
// astrolabe.js compiles with its public secret and the page path as salt: the same ids as in the browser.
const english = await compileExercise(sourceOf('index.html'), IN_BROWSER_SECRET, PATH);
const polish = await compileExercise(sourceOf('pl.html'), IN_BROWSER_SECRET, `${PATH}pl.html`);
/** The player's copy of the page (in its shadow root; the source in its light DOM is never drawn). */
const page = (tab: Page) => player(tab).locator('.canvas astl-page');

/** Opens the example at `width` in `theme` (the page follows the system; `hc` is the page's own attribute). */
async function open(tab: Page, width: number, theme: 'light' | 'dark' | 'hc' = 'light', path = PATH) {
  await tab.setViewportSize({ width, height: 900 });
  await tab.emulateMedia({ colorScheme: theme === 'dark' ? 'dark' : 'light' });
  await tab.goto(STATIC_ORIGIN + path);
  if (theme === 'hc') await tab.evaluate(() => document.documentElement.setAttribute('data-theme', 'hc'));
  await waitReady(tab);
  await tab.evaluate(() => document.fonts.ready);
}

/** Nothing wider than the window: the page scrolls only down. */
async function expectNoSidewaysScroll(tab: Page, width: number) {
  expect(await tab.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

test('the English page and its Polish twin hold the same exercise: the same elements and looks, in another language', () => {
  // Text, ids (and the parents in the mind map that name them) and labels aside, every tag and attribute is the same,
  // in the same order.
  const shape = (source: string) =>
    source
      .replace(/>[^<]*</g, '><')
      .replace(/\s(id|parent|label|lang)="[^"]*"/g, '')
      .replace(/\s+/g, ' ');
  expect(shape(polish.source)).toBe(shape(english.source));
});

test('the gallery fixture gap-notebook-page is the exercise of the English page, so the visual check sees the example', () => {
  const fixture = readFileSync(
    join(repoRoot, 'packages/components/src/gap/fixtures/gap-notebook-page/source.html'),
    'utf8',
  );
  const normal = (text: string) => text.replace(/\s+/g, ' ').trim();
  expect(normal(fixture)).toBe(normal(english.source));
});

test("Given the notebook page at 1280 px, Then it shows squared paper, handwriting, frames, marks, a sketched chart and a mind map, And its gaps grade, the chart's bar drawn from its field", async ({
  page: tab,
}) => {
  await open(tab, 1280);
  await expect(page(tab)).toHaveAttribute('paper', 'squares');
  // The bundled face, loaded, is the text's first face.
  expect(await tab.evaluate(() => document.fonts.check('22px "Patrick Hand"'))).toBe(true);
  await expect(page(tab).locator('p').first()).toHaveCSS('font-family', /^"Patrick Hand"/);
  await expect(page(tab).locator('h2')).toHaveCSS('font-family', /^"Patrick Hand"/);
  await expect(page(tab).locator('astl-box[variant="sketch"]')).toHaveCount(3);
  await expect(page(tab).locator('astl-box[variant="note"]')).toHaveCount(1);
  await expect(page(tab).locator('astl-box[paper="lines"]')).toHaveCount(1);
  await expect(page(tab).locator('astl-badge')).toHaveText(['1', '2', '3', '4']);
  // The wavy lines and the circle are pencil strokes; the highlight is marked text.
  for (const shape of ['wavy', 'circle']) {
    for (const mark of await page(tab).locator(`astl-ink[shape="${shape}"]`).all())
      await expect(mark.locator('svg path').first()).toBeAttached();
  }
  await expect(page(tab).locator('astl-ink[shape="highlight"]')).toHaveAttribute('role', 'mark');
  // The mind map that sums the page up has its branches on both sides of the centre, drawn in pencil.
  const map = page(tab).locator('astl-diagram[shape="mindmap"]');
  await expect(map).toHaveAttribute('data-layout', 'sides');
  await expect(map.locator('svg.astl-diagram-lines path').first()).toBeAttached();
  // The chart is hatched by hand, its labels in the page's face; Ola's bar a question mark until it is typed.
  const chart = page(tab).locator('astl-chart');
  await expect(chart.locator('svg.astl-chart-svg path.astl-chart-hatch')).toHaveCount(2);
  await expect(chart.locator('svg.astl-chart-svg text.astl-chart-category').first()).toHaveCSS(
    'font-family',
    /^"Patrick Hand"/,
  );
  await expect(chart.locator('svg.astl-chart-svg text.astl-chart-ask')).toHaveText('?');
  await expectNoSeriousViolations(tab);

  await player(tab).getByRole('textbox').first().fill('57');
  await chart.getByRole('textbox').fill('11');
  await expect(chart.locator('svg.astl-chart-svg path.astl-chart-hatch')).toHaveCount(3);
  // Each question has its Check in practice.
  for (const check of await player(tab)
    .getByRole('button', { name: new RegExp(`^${LABELS.check}`) })
    .all())
    await check.click();
  await expectVerdict(tab, await english.resolve('your-turn'), 'correct');
  await expectVerdict(tab, await english.resolve('ola'), 'correct');
  await expect(
    chart.locator("svg.astl-chart-svg [data-verdict='correct'] rect.astl-chart-frame"),
  ).toBeAttached();
  await screenshots(tab, 'notebook');
});

test("Given the notebook page at 320 px, Then the worked example and the note stack, the note keeps its tape, the mind map is an outline, the chart's bars lie across and nothing scrolls sideways", async ({
  page: tab,
}) => {
  await open(tab, 320);
  const worked = await page(tab).locator('astl-columns astl-box[variant="sketch"]').boundingBox();
  const note = await page(tab).locator('astl-box[variant="note"]').boundingBox();
  expect(note?.y ?? 0).toBeGreaterThanOrEqual((worked?.y ?? 0) + (worked?.height ?? 0));
  // Its tape is the note's ::before: a strip with a colour.
  const tape = await page(tab)
    .locator('astl-box[variant="note"]')
    .evaluate((el) => {
      const style = getComputedStyle(el, '::before');
      return { content: style.content, background: style.backgroundColor, height: parseFloat(style.height) };
    });
  expect(tape.content).not.toBe('none');
  expect(tape.background).not.toBe('rgba(0, 0, 0, 0)');
  expect(tape.height).toBeGreaterThan(0);
  // The mind map becomes an outline under its centre.
  await expect(page(tab).locator('astl-diagram[shape="mindmap"]')).toHaveAttribute('data-layout', 'outline');
  // The chart fits its column: its three names stand under upright bars.
  await expect(page(tab).locator('astl-chart')).toHaveAttribute('data-layout', 'columns');
  await expect(page(tab).locator('astl-chart svg.astl-chart-svg path.astl-chart-hatch')).toHaveCount(2);
  await expectNoSidewaysScroll(tab, 320);
  await expectNoSeriousViolations(tab);
});

test('Given the face arrives late on a 390 px phone, When the words of a circle move to the next line with it, Then the circle is drawn on each of their lines', async ({
  page: tab,
}) => {
  // The face's files held back: the marks are drawn in a fallback face first, and the paragraph keeps its size when
  // the face comes, so only the faces' loading tells the player that the words moved.
  await tab.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await tab.setViewportSize({ width: 390, height: 900 });
  await tab.goto(`${STATIC_ORIGIN}${PATH}pl.html`);
  await waitReady(tab);
  const circle = page(tab).locator('astl-ink:not([shape])');
  await expect(circle.locator('svg.astl-ink path').first()).toBeAttached();
  await tab.waitForFunction(
    () => document.fonts.check('22px "Patrick Hand"') && document.fonts.status === 'loaded',
  );
  const lines = () =>
    circle.evaluate((el) => [...el.getClientRects()].filter((r) => r.width > 1 && r.height > 1).length);
  expect(await lines()).toBe(2);
  await expect(circle.locator('svg.astl-ink path')).toHaveCount(2);
});

for (const theme of ['dark', 'hc'] as const) {
  test(`Given the notebook page at 768 px in ${theme}, Then nothing scrolls sideways and axe finds nothing serious`, async ({
    page: tab,
  }) => {
    await open(tab, 768, theme);
    await expect(page(tab).locator('astl-box')).toHaveCount(5);
    await expectNoSidewaysScroll(tab, 768);
    await expectNoSeriousViolations(tab);
  });
}

test('Given the Polish twin at 1280 px, Then the same page shows in Polish and its gap grades with "Sprawdź"', async ({
  page: tab,
}) => {
  await open(tab, 1280, 'light', `${PATH}pl.html`);
  await expect(page(tab).locator('h2')).toHaveText('Sprytne dodawanie');
  await expect(page(tab).locator('astl-box')).toHaveCount(5);
  await player(tab).getByRole('textbox').first().fill('57');
  await player(tab)
    .getByRole('button', { name: new RegExp(`^${labels('pl').check}`) })
    .first()
    .click();
  await expectVerdict(tab, await polish.resolve('kolej'), 'correct', 'pl');
  await expectNoSeriousViolations(tab);
});
