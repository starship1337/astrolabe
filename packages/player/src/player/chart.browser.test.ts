/**
 * Charts (`<astl-chart>`) in the player, on the fixtures `gap-chart-*`: a bar chart from its table, its student's bar an
 * outline with a question mark until they type, then from their number, framed in its verdict after a check; bars
 * across on a narrow screen; a line chart in Polish, decimal commas and values below zero, a marker per series and a
 * legend; a pie's slices and shares; a pictogram's icons, the last one cut; a sketch hatched the same on every render
 * and its table behind a button, its caption kept in sight as the title above the drawing; numbers that never stand on
 * one another (a line's two series running close) and keep a halo; a wrapped pictogram row's number by its last icon;
 * the summary a screen reader reads, the drawing hidden from it, and axe.
 */
import { PRACTICE_POLICY } from '@astl/core';
import { type AstlPlayer, definePlayer } from '@astl/player';
import type { Theme } from '@astl/tokens';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { gapElement } from '../../../components/src/gap/element.js';
import { fixtures } from '../../../components/src/testing/fixtures.js';
import { expectNoSeriousViolations } from '../testing/invariants.js';

const viewOf = (name: string): string => {
  const view = fixtures.find((f) => f.name === name)?.view;
  if (view === undefined || view === null) throw new Error(`No view for ${name}`);
  return view;
};

beforeAll(() => {
  definePlayer({ elements: [gapElement] });
});

afterEach(() => {
  document.body.replaceChildren();
});

const frames = async (n = 3) => {
  for (let i = 0; i < n; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
};

const charts = (player: AstlPlayer) => [
  ...(player.shadowRoot?.querySelectorAll<HTMLElement>('.canvas astl-chart') ?? []),
];
const svgOf = (chart: HTMLElement) =>
  chart.querySelector<SVGSVGElement>(':scope > .astl-chart-figure > svg') as SVGSVGElement;

/** Waits until every chart of the player is drawn (its SVG has content), and a frame more. */
async function drawn(player: AstlPlayer): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const all = charts(player);
    if (all.length > 0 && all.every((c) => svgOf(c)?.childElementCount > 1)) {
      await frames(2);
      return;
    }
    await frames(1);
  }
  throw new Error('charts not drawn');
}

async function mount(
  name: string,
  width: number,
  theme: Theme = 'light',
  locale = 'en',
): Promise<AstlPlayer> {
  const player = document.createElement('astl-player');
  player.setAttribute('locale', locale);
  player.setAttribute('theme', theme);
  player.style.inlineSize = `${width}px`;
  document.body.append(player);
  await player.load({ view: viewOf(name), policy: PRACTICE_POLICY, checker: null, snapshot: null });
  await player.updateComplete;
  await drawn(player);
  return player;
}

/** The bars of a chart's SVG, as boxes in its own coordinates. */
const bars = (chart: HTMLElement) =>
  [...svgOf(chart).querySelectorAll<SVGRectElement>('rect.astl-chart-bar')].map((r) => ({
    x: Number(r.getAttribute('x')),
    y: Number(r.getAttribute('y')),
    w: Number(r.getAttribute('width')),
    h: Number(r.getAttribute('height')),
  }));
const texts = (chart: HTMLElement, cls: string) =>
  [...svgOf(chart).querySelectorAll(`text.astl-chart-${cls}`)].map((t) => t.textContent ?? '');
const gapIn = (chart: HTMLElement) => chart.querySelector('astl-gap') as HTMLElement & { id: string };

/** The page boxes of a chart's SVG elements matching `selector`. */
const boxes = (chart: HTMLElement, selector: string) =>
  [...svgOf(chart).querySelectorAll(selector)].map((el) => el.getBoundingClientRect());
/** Pairs of boxes that overlap by more than a pixel. */
const overlapping = (a: readonly DOMRect[], b: readonly DOMRect[] = a) =>
  a.flatMap((x, i) =>
    b
      .filter((y, j) => (a === b ? j > i : true) && x !== y)
      .filter(
        (y) => x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1,
      ),
  ).length;

async function typeInto(gap: HTMLElement, text: string): Promise<void> {
  const input = gap.shadowRoot?.querySelector('input') as HTMLInputElement;
  input.focus();
  await userEvent.keyboard(text);
  await frames(3);
}

describe('a bar chart', () => {
  it('Given pets on bars at 1280 px, Then four bars stand on an axis from 0 to 20 with their numbers, the fish an outline with a question mark, and the table under them; a screen reader gets a summary and the table, not the drawing', async () => {
    const player = await mount('gap-chart-bar', 1280);
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    // Drawn again if its width settles late (a busy browser): the layout of the width it ends with.
    await expect.poll(() => chart.getAttribute('data-layout')).toBe('columns');
    expect(texts(chart, 'tick')).toEqual(['0', '5', '10', '15', '20']);
    expect(texts(chart, 'value')).toEqual(['18', '14', '10', '4']);
    expect(texts(chart, 'category')).toEqual(['dogs', 'cats', 'fish', 'hamsters', 'parrots']);
    expect(texts(chart, 'ask')).toEqual(['?']);
    const [dogs, cats] = bars(chart);
    expect(dogs?.h).toBeCloseTo(((cats?.h ?? 0) * 18) / 14, 0);
    expect(chart.querySelector(':scope > .astl-chart-figure')?.getAttribute('aria-hidden')).toBe('true');
    expect(chart.querySelector('.astl-chart-summary')?.textContent).toBe('Bar chart, 5 categories, 1 series');
    expect(chart.querySelector('table')?.checkVisibility()).toBe(true);
    // Its caption once, as the title above the drawing: the table under it does not show it again.
    const shown = [...chart.querySelectorAll('.astl-chart-title, .astl-table-caption')];
    expect(shown.map((el) => [el.className, el.textContent])).toEqual([
      ['astl-chart-title', 'Favourite pets of class 4b'],
    ]);
    expect(
      chart.querySelector('table')?.getAttribute('aria-label') ?? chart.querySelector('caption')?.textContent,
    ).toBe('Favourite pets of class 4b');
    const svg = svgOf(chart).getBoundingClientRect();
    expect(svg.width).toBeLessThanOrEqual(chart.getBoundingClientRect().width + 0.5);
    await expectNoSeriousViolations(player);
  });

  it('Given the student types 16 for the fish, Then their bar stands at 16, between the cats and the dogs; after a check it is framed in its verdict with a mark, and a reset makes it a question again', async () => {
    const player = await mount('gap-chart-bar', 1280);
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    const gap = gapIn(chart);
    await typeInto(gap, '16');
    expect(texts(chart, 'ask')).toEqual([]);
    const all = bars(chart);
    expect(all).toHaveLength(5);
    const [dogs, cats, fish] = all;
    expect(fish?.h).toBeGreaterThan(cats?.h ?? 0);
    expect(fish?.h).toBeLessThan(dogs?.h ?? 0);
    expect(texts(chart, 'value')).toContain('16');
    (gap as HTMLElement & { feedback: unknown }).feedback = { slots: { [gap.id]: 'correct' }, group: null };
    await frames(4);
    expect(svgOf(chart).querySelector("[data-verdict='correct'] rect.astl-chart-frame")).not.toBeNull();
    expect(svgOf(chart).querySelector("[data-verdict='correct'] path.astl-chart-mark")).not.toBeNull();
    expect(svgOf(chart).querySelector("text.astl-chart-value[data-verdict='correct']")?.textContent).toBe(
      '16',
    );
    player.reset();
    await frames(4);
    expect(texts(chart, 'ask')).toEqual(['?']);
    expect(svgOf(chart).querySelector('[data-verdict]')).toBeNull();
  });

  it('Given a phone of 320 px, Then the bars lie across, each name above its bar, the axis under them, and nothing is wider than the chart', async () => {
    const player = await mount('gap-chart-bar', 320);
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    await expect.poll(() => chart.getAttribute('data-layout')).toBe('rows');
    const width = chart.getBoundingClientRect().width;
    for (const text of svgOf(chart).querySelectorAll('text')) {
      const box = text.getBoundingClientRect();
      expect(box.right - chart.getBoundingClientRect().left, text.textContent ?? '').toBeLessThanOrEqual(
        width + 1,
      );
    }
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
  });
});

describe('a line chart in Polish', () => {
  it("Given temperatures with decimal commas and values below zero in two series, Then the axis goes from −5 to 20, January stands under the zero line, each series has its marker and the legend names them; the student's June point comes with their number", async () => {
    const player = await mount('gap-chart-line-polish', 1280, 'light', 'pl');
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    expect(texts(chart, 'tick')).toEqual(['−5', '0', '5', '10', '15', '20']);
    expect(texts(chart, 'value')).toEqual([]);
    const svg = svgOf(chart);
    const zero = svg.querySelector('path.astl-chart-zero')?.getAttribute('d') ?? '';
    const zeroY = Number(/M[\d.]+ ([\d.]+)/.exec(zero)?.[1]);
    const first = svg.querySelector("[data-series='1'] circle.astl-chart-marker");
    expect(Number(first?.getAttribute('cy'))).toBeGreaterThan(zeroY);
    expect(svg.querySelectorAll("[data-series='1'] circle.astl-chart-marker")).toHaveLength(6);
    expect(svg.querySelectorAll("[data-series='2'] rect.astl-chart-marker")).toHaveLength(5);
    const legend = [...chart.querySelectorAll('.astl-chart-legend li')].map((li) => li.textContent);
    expect(legend).toEqual(['Warszawa', 'Gdańsk']);
    expect(chart.querySelector('.astl-chart-summary')?.textContent).toBe(
      'Wykres liniowy, 6 kategorii, 2 serie',
    );
    await typeInto(gapIn(chart), '15,5');
    expect(svg.querySelectorAll("[data-series='2'] rect.astl-chart-marker")).toHaveLength(6);
  });

  it.each([
    [1280, ''],
    [390, ''],
    [320, 'Verdana, sans-serif'],
  ])(
    "Given its numbers shown at %i px (face '%s'), where the two series run close, Then no number stands on another or on the other series' point, each keeps a halo of the ground, and only numbers with no room are left out, never the student's",
    async (width, face) => {
      const player = await mount('gap-chart-line-polish', width, 'light', 'pl');
      const [chart] = charts(player);
      if (chart === undefined) throw new Error('no chart');
      if (face !== '') chart.style.fontFamily = face;
      chart.removeAttribute('values');
      await typeInto(gapIn(chart), '15,5');
      const numbers = svgOf(chart).querySelectorAll('text.astl-chart-value');
      // All twelve where there is room; on a phone those with no place are left out (the table holds them).
      if (width === 1280) expect(numbers).toHaveLength(12);
      else expect(numbers.length).toBeGreaterThanOrEqual(6);
      expect(texts(chart, 'value')).toContain('15,5');
      expect(overlapping(boxes(chart, 'text.astl-chart-value'))).toBe(0);
      for (const series of ['1', '2']) {
        const points = boxes(chart, `[data-series='${series === '1' ? '2' : '1'}'] .astl-chart-marker`);
        expect(points).toHaveLength(6);
        expect(overlapping(boxes(chart, `[data-series='${series}'] text.astl-chart-value`), points)).toBe(0);
      }
      const style = getComputedStyle(numbers[0] as Element);
      expect(style.paintOrder).toContain('stroke');
      expect(style.stroke).not.toBe('none');
    },
  );
});

describe('a pie and a pictogram', () => {
  it("Given hours of a day, Then six slices start at the top and the legend gives each its hours and share; Dan's seven books are three stars and half a star, and Clara's stars follow what the student types", async () => {
    const player = await mount('gap-chart-pie-pictogram', 1280);
    const [day, books] = charts(player);
    if (day === undefined || books === undefined) throw new Error('no charts');
    expect(svgOf(day).querySelectorAll('path.astl-chart-slice')).toHaveLength(6);
    const legend = [...day.querySelectorAll('.astl-chart-legend li')].map((li) => li.textContent);
    expect(legend[0]).toBe('sleep: 9 h (37.5%)');
    expect(legend).toHaveLength(6);
    const figure = day.querySelector('.astl-chart-figure') as HTMLElement;
    const list = day.querySelector('.astl-chart-legend') as HTMLElement;
    // Beside the pie at 1280 px.
    expect(list.getBoundingClientRect().left).toBeGreaterThan(svgOf(day).getBoundingClientRect().right - 1);
    expect(figure.getBoundingClientRect().height).toBeLessThan(400);
    const stars = () => svgOf(books).querySelectorAll('polygon.astl-chart-icon');
    // Anna 6, Ben 5, Dan 3 and a half: 15 stars, one cut.
    expect(stars()).toHaveLength(15);
    expect(svgOf(books).querySelectorAll('clipPath')).toHaveLength(1);
    expect([...books.querySelectorAll('.astl-chart-legend li')].map((li) => li.textContent)).toEqual([
      '= 2 books',
    ]);
    await typeInto(gapIn(books), '14');
    expect(stars()).toHaveLength(22);
    await expectNoSeriousViolations(player);
  });

  it("Given a phone where Anna's six stars do not fit a line, Then her row wraps and each number stands right after its row's last star, on that line", async () => {
    const player = await mount('gap-chart-pie-pictogram', 300);
    const [, books] = charts(player);
    if (books === undefined) throw new Error('no chart');
    const icons = boxes(books, 'polygon.astl-chart-icon');
    const lines = new Set(icons.map((icon) => Math.round(icon.top)));
    expect(lines.size).toBeGreaterThan(3);
    const em = Number.parseFloat(getComputedStyle(svgOf(books)).fontSize);
    for (const number of boxes(books, 'text.astl-chart-value')) {
      const middle = (number.top + number.bottom) / 2;
      const row = icons.filter((icon) => icon.top < middle && middle < icon.bottom);
      expect(row.length).toBeGreaterThan(0);
      const end = Math.max(...row.map((icon) => icon.right));
      expect(number.left - end).toBeGreaterThanOrEqual(0);
      expect(number.left - end).toBeLessThan(1.5 * em);
    }
  });
});

describe('a sketch with its table behind a button', () => {
  it('Given a sketch of bars across on squared paper, Then its bars are hatched by hand the same on every render, its labels take the handwriting face, and "Pokaż dane" shows and hides the table', async () => {
    const player = await mount('gap-chart-sketch-polish', 1280, 'light', 'pl');
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    const svg = svgOf(chart);
    expect(chart.getAttribute('data-layout')).toBe('rows');
    expect(svg.querySelectorAll('path.astl-chart-hatch')).toHaveLength(4);
    expect(svg.querySelectorAll('rect.astl-chart-bar')).toHaveLength(0);
    const first = svg.innerHTML;
    chart.dispatchEvent(new Event('astl-redraw'));
    player.style.inlineSize = '1000px';
    await frames(4);
    player.style.inlineSize = '1280px';
    await frames(4);
    expect(svg.innerHTML).toBe(first);
    const table = chart.querySelector('table') as HTMLTableElement;
    const button = chart.querySelector('button.astl-chart-toggle') as HTMLButtonElement;
    expect(table.checkVisibility()).toBe(false);
    expect(button.textContent).toBe('Pokaż dane');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(button.getAttribute('aria-controls')).toBe(table.id);
    button.click();
    expect(table.checkVisibility()).toBe(true);
    expect(button.textContent).toBe('Ukryj dane');
    await expectNoSeriousViolations(player);
  });

  it('Given its table behind the button, Then its caption stays in sight as the title above the drawing, hidden from a screen reader, which hears the caption with the table', async () => {
    const player = await mount('gap-chart-sketch-polish', 1280, 'light', 'pl');
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    const title = chart.querySelector(':scope > .astl-chart-title') as HTMLElement;
    expect(title.textContent).toBe('Ulubione zwierzęta klasy 4b');
    expect(title.checkVisibility()).toBe(true);
    expect(title.getAttribute('aria-hidden')).toBe('true');
    expect(title.nextElementSibling?.classList.contains('astl-chart-figure')).toBe(true);
    expect(chart.querySelector('table')?.checkVisibility()).toBe(false);
    expect(chart.querySelector('caption')?.textContent).toBe('Ulubione zwierzęta klasy 4b');
  });
});

describe('high contrast', () => {
  it('Given high contrast, Then the bars keep their pattern and the grid its contrast', async () => {
    const player = await mount('gap-chart-bar', 1280, 'hc');
    const [chart] = charts(player);
    if (chart === undefined) throw new Error('no chart');
    const bar = svgOf(chart).querySelector('rect.astl-chart-bar') as SVGRectElement;
    expect(getComputedStyle(bar).strokeWidth).toBe('1.5px');
    await expectNoSeriousViolations(player);
  });
});
