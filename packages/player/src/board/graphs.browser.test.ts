/** Axes on the board: where they go, how they are pulled and set, and the graphs that formulas draw on them. */
import type { DrawingAxes, DrawingItem } from '@astl/core/drawing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  all,
  type BoardHost,
  type BoardSetup,
  boardWindow,
  button,
  click,
  drag,
  drawn,
  find,
  focused,
  formulaField,
  keyboard,
  keys,
  mountBoard,
  onSheet,
  Pointer,
  press,
  settled,
} from '../testing/board.js';

beforeAll(() => boardWindow());
beforeEach(() => boardWindow());
afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

const AXIS = { from: -4, to: 4, square: 0.5 };
/** 160 units each way from where they cross. */
const AXES: DrawingAxes = { type: 'axes', at: [400, 200], x: AXIS, y: AXIS };
const TEXT: DrawingItem = { type: 'text', at: [700, 40], text: '24 m', size: [47, 26] };

const board = (setup: BoardSetup = {}): Promise<BoardHost> =>
  mountBoard({ tools: ['draw', 'text', 'formula', 'axes'], ...setup });
/** The axes of the drawing as reported. */
const axesOf = (host: BoardHost): DrawingAxes | undefined =>
  drawn(host).find((item): item is DrawingAxes => item.type === 'axes');
const formulas = (host: BoardHost): readonly string[] =>
  (axesOf(host)?.graphs ?? []).map(({ latex }) => latex);
/** The numbers on the sheet, and the letters of the axes. */
const texts = (host: BoardHost): string =>
  all(host, 'svg.drawing text')
    .map((one) => one.textContent)
    .join(' ');
/** The graphs drawn, by their colour. */
const lines = (host: BoardHost): readonly string[] =>
  all(host, 'svg.drawing path[stroke-width="2.75"]').map((one) => one.getAttribute('stroke') ?? '');
const panel = (host: BoardHost): HTMLElement | null => find(host, '.dock.axes');
const boxOf = (host: BoardHost, selector: string): DOMRect =>
  (find(host, selector) as Element).getBoundingClientRect();
const row = (host: BoardHost, name: string): HTMLElement => find(host, `[data-row="${name}"]`) as HTMLElement;

/** The board with axes picked and their panel open. */
async function opened(setup: BoardSetup = {}): Promise<BoardHost> {
  const host = await board({ items: [AXES], ...setup });
  await press(host, 'Zaznacz i przesuń');
  await click(host, [300, 100]);
  await userEvent.click(find(host, '.words') as HTMLElement);
  await settled(host);
  return host;
}

/** An end of an axis typed, and left as a student leaves a field: with Tab. */
async function type(host: BoardHost, axis: 'x' | 'y', end: 0 | 1, text: string): Promise<void> {
  const field = all<HTMLInputElement>(host, '.number')[(axis === 'x' ? 0 : 2) + end];
  await userEvent.click(field as HTMLInputElement);
  await userEvent.fill(field as HTMLInputElement, text);
  await userEvent.keyboard('{Tab}');
  await settled(host);
}
const ends = (host: BoardHost): readonly string[] =>
  all<HTMLInputElement>(host, '.number').map((field) => field.value);

describe('new axes', () => {
  it('cross where the press was, on the squares, and are picked: the next press moves them', async () => {
    const host = await board();
    await press(host, 'Układ współrzędnych');
    await click(host, [407, 193]);
    expect(drawn(host)).toEqual([AXES]);
    expect(texts(host)).toBe('−4 −3 −2 −1 1 2 3 4 −4 −3 −2 −1 1 2 3 4 0 x y');
    expect(host.said).toEqual(['Dodano: układ współrzędnych']);
    expect(button(host, 'Zaznacz i przesuń').ariaPressed).toBe('true');
    expect([all(host, '.picked').length, panel(host), focused(host)]).toEqual([
      1,
      null,
      find(host, '.sheet'),
    ]);
    // What they show is on the button that sets them.
    expect(find(host, '[data-row="look"] .words')?.textContent?.trim()).toBe('Osie: 1 kratka = 0,5');
    await press(host, 'Cofnij');
    expect(host.value).toBe('');
  });

  it('are smaller where the sheet is narrow', async () => {
    const host = await board({ fills: 500, width: 400 });
    await press(host, 'Układ współrzędnych');
    await click(host, [200, 200]);
    const five = { from: -5, to: 5, square: 1 };
    expect(drawn(host)).toEqual([{ type: 'axes', at: [200, 200], x: five, y: five }]);
  });

  it('stay whole on the sheet, however near its edge the press was', async () => {
    const host = await board();
    for (const [at, crossing] of [
      [
        [20, 20],
        [200, 200],
      ],
      [
        [890, 390],
        [700, 400],
      ],
    ] as const) {
      await press(host, 'Układ współrzędnych');
      await click(host, at);
      expect(drawn(host).at(-1)).toMatchObject({ at: crossing });
    }
  });

  it('are not set on axes that are there: those open', async () => {
    const host = await board({ items: [AXES] });
    await press(host, 'Układ współrzędnych');
    await click(host, [300, 100]);
    expect([host.reported, panel(host)?.ariaLabel]).toEqual([[], 'Układ współrzędnych']);
  });

  it('are ten at most, as many as an answer takes: the board says that it is full', async () => {
    const host = await board({ items: Array(10).fill(AXES) });
    await press(host, 'Układ współrzędnych');
    await click(host, [780, 200]);
    expect([host.reported, find(host, '.notice')?.textContent]).toEqual([
      [],
      'Na tablicy nie ma już miejsca. Usuń coś, czego nie potrzebujesz.',
    ]);
    expect(host.said).toEqual([find(host, '.notice')?.textContent]);
  });

  it('load what draws them once, with the first of them', async () => {
    const host = await board();
    const sheets = (): number => (host.renderRoot as ShadowRoot).adoptedStyleSheets.length;
    const before = sheets();
    for (const at of [
      [200, 200],
      [660, 200],
    ] as const) {
      await press(host, 'Układ współrzędnych');
      await click(host, at);
      expect(sheets()).toBe(before + 1);
    }
  });
});

describe('axes on the sheet', () => {
  it('go from square to square on any paper, with what is picked with them', async () => {
    const host = await board({ paper: 'plain', items: [AXES, { ...TEXT, at: [703, 47] }] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    await click(host, [720, 60], 'Shift');
    await drag(host, [300, 100], [333, 127]);
    expect(drawn(host)).toMatchObject([{ at: [440, 220] }, { at: [743, 67] }]);
    // Beside them, a free hand keeps to nothing.
    await click(host, [850, 380]);
    await drag(host, [750, 80], [761, 91]);
    expect(drawn(host)[1]).toMatchObject({ at: [754, 78] });
  });

  it('are pulled by their ends, by whole squares, as one step; then they are the student’s', async () => {
    const host = await board({ items: [AXES, TEXT] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    expect(all(host, '.grip')).toHaveLength(4);
    const hand = new Pointer(host);
    await hand.down(560, 200);
    await hand.to([561, 200], [521, 210]);
    expect(texts(host), 'as they are pulled, once').toBe('−4 −3 −2 −1 1 2 3 −4 −3 −2 −1 1 2 3 4 0 x y 24 m');
    await hand.to([483, 230]);
    await hand.up();
    expect(drawn(host)).toEqual([{ ...AXES, x: { ...AXIS, to: 2 }, fixed: true }, TEXT]);
    await drag(host, [400, 360], [390, 302]);
    expect(axesOf(host)?.y).toEqual({ ...AXIS, from: -2.5 });
    await press(host, 'Cofnij');
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([AXES, TEXT]);
  });

  it('are pulled no further than the sheet, nor past where they cross', async () => {
    const host = await board({ items: [{ ...AXES, at: [640, 200] }] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [560, 100]);
    await drag(host, [800, 200], [895, 200]);
    expect(axesOf(host)?.x.to).toBe(5.5);
    await drag(host, [860, 200], [500, 200]);
    expect(axesOf(host)?.x.to).toBe(0.5);
    // Up, the sheet ends too; down, it grows.
    await drag(host, [640, 40], [640, 0]);
    expect(axesOf(host)?.y.to).toBe(4);
    await drag(host, [640, 360], [640, 399]);
    expect(axesOf(host)?.y.from).toBe(-5);
  });

  it('keep the lines drawn on them to the squares, on plain paper too', async () => {
    const host = await board({ paper: 'plain', items: [AXES] });
    await press(host, 'Linia');
    await drag(host, [303, 297], [497, 103]);
    await drag(host, [703, 297], [797, 103]);
    expect(drawn(host).slice(1)).toEqual([
      { type: 'line', from: [300, 300], to: [500, 100] },
      { type: 'line', from: [703, 297], to: [797, 103] },
    ]);
  });

  it('are left by an eraser that takes what is drawn on them, and go when they are deleted', async () => {
    const line: DrawingItem = { type: 'line', from: [300, 300], to: [500, 100] };
    const host = await board({ items: [AXES, line] });
    await press(host, 'Gumka');
    await drag(host, [300, 100], [500, 300]);
    expect(drawn(host)).toEqual([AXES]);
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    // They have no colour, and no line that could be thick.
    expect(
      all(host, '[data-row="look"] .tool').map((one) => one.ariaLabel ?? one.textContent.trim()),
    ).toEqual(['Osie: 1 kratka = 0,5', 'Powiel', 'Usuń']);
    await press(host, 'Powiel');
    expect(drawn(host)).toEqual([AXES, { ...AXES, at: [420, 220] }]);
    await keys(host, '{Delete}', '{Control>}a{/Control}', '{Delete}');
    expect(host.value).toBe('');
  });

  it('write decimals as the content’s language does, whatever the page speaks', async () => {
    const small = { ...AXES, x: { from: 0, to: 1, square: 0.1 } };
    for (const [content, tenths] of [
      ['pl', '0,2 0,4 0,6 0,8 1'],
      ['en', '0.2 0.4 0.6 0.8 1'],
    ] as const) {
      const host = await board({ lang: 'pl', content, items: [small] });
      expect(texts(host).startsWith(tenths), content).toBe(true);
      host.remove();
    }
  });

  it('are only looked at once nothing changes any more', async () => {
    const host = await board({ locked: true, graphs: true, items: [{ ...AXES, graphs: [{ latex: 'x' }] }] });
    expect([texts(host).endsWith('0 x y'), lines(host).length]).toEqual([true, 1]);
    await click(host, [300, 100]);
    await click(host, [300, 100]);
    expect([panel(host), all(host, '.picked, .grip')]).toEqual([null, []]);
  });
});

describe('the panel of the axes', () => {
  it('opens by their button, a second press on them or Enter, and closes by Escape or a press beside', async () => {
    const host = await board({ items: [AXES] });
    const closed = (): void => {
      expect([panel(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
      expect(all(host, '.picked'), 'they are still picked').toHaveLength(1);
    };
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    await press(host, 'Osie: 1 kratka = 0,5');
    expect(focused(host)).toBe(panel(host));
    expect(find(host, '[data-row="look"] .words'), 'one place to set them').toBeNull();
    await keys(host, '{Escape}');
    closed();
    await keys(host, '{Enter}');
    expect(focused(host)).toBe(panel(host));
    await press(host, 'Gotowe');
    closed();
    await click(host, [500, 300]);
    await click(host, [500, 300]);
    expect(focused(host)).toBe(panel(host));
    await click(host, [40, 380]);
    expect([panel(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
    expect([drawn(host), host.reported]).toEqual([[AXES], []]);
  });

  it('is named, and tells what each part of it is for', async () => {
    const host = await opened();
    expect(panel(host)?.ariaLabel).toBe('Układ współrzędnych');
    expect(all(host, '.axis').map((one) => one.ariaLabel)).toEqual(['Oś x', 'Oś y']);
    expect(all<HTMLInputElement>(host, '.number').map((one) => one.labels?.[0]?.textContent?.trim())).toEqual(
      ['od', 'do', 'od', 'do'],
    );
    expect(row(host, 'square y').ariaLabel).toBe('Oś y, jedna kratka =');
  });

  it('sets where an axis begins and ends, their corner in its place', async () => {
    const host = await opened();
    expect(ends(host)).toEqual(['−4', '4', '−4', '4']);
    await type(host, 'x', 0, '-1');
    // Six squares fewer on the left: what they cross at moves by as many.
    expect(axesOf(host)).toEqual({ ...AXES, at: [280, 200], x: { ...AXIS, from: -1 }, fixed: true });
    await type(host, 'y', 1, '100');
    expect(axesOf(host)?.y).toEqual({ from: -10, to: 100, square: 10 });
    expect(ends(host)).toEqual(['−1', '4', '−10', '100']);
    // What is no number goes, and leaves the axes as they are.
    await type(host, 'x', 1, 'cztery');
    expect(ends(host)[1]).toBe('4');
    await type(host, 'x', 1, '1,4');
    expect(axesOf(host)?.x).toEqual({ from: -1, to: 1.4, square: 0.2 });
  });

  it('takes both ends as they were typed, in any order', async () => {
    const host = await opened();
    // From 10 to 4 there is no axis: both ends are marked, and nothing changes yet.
    await type(host, 'x', 0, '10');
    expect(all(host, '.number[aria-invalid="true"]')).toHaveLength(2);
    expect([ends(host).slice(0, 2), axesOf(host)?.x]).toEqual([['10', '4'], AXIS]);
    await type(host, 'x', 1, '20');
    expect(all(host, '.number[aria-invalid="true"]')).toHaveLength(0);
    expect(axesOf(host)?.x).toEqual({ from: 10, to: 20, square: 1 });
    // From -6000 an axis to 20 ends at 500; from -8 it ends at 20 after all.
    await type(host, 'x', 0, '-6000');
    expect(axesOf(host)?.x).toEqual({ from: -6000, to: 500, square: 500 });
    await type(host, 'x', 0, '-8');
    expect(axesOf(host)?.x).toEqual({ from: -8, to: 20, square: 2 });
  });

  it('counts in units of pi, by a button or a number typed in them', async () => {
    const host = await opened();
    await press(host, 'Jednostki π');
    expect(button(host, 'Jednostki π').ariaPressed).toBe('true');
    expect(ends(host).slice(0, 2)).toEqual(['−4π/3', '4π/3']);
    expect(texts(host)).toMatch(/^−π −π\/2 π\/2 π /);
    await press(host, 'Jednostki π');
    expect(ends(host).slice(0, 2)).toEqual(['−4', '4']);
    await type(host, 'x', 1, '2pi');
    await type(host, 'x', 0, '0');
    expect(axesOf(host)?.x).toMatchObject({ from: 0, to: 2, pi: true });
    expect(button(host, 'Jednostki π').ariaPressed).toBe('true');
  });

  it('makes a square worth more or less, and says what it is worth now', async () => {
    const host = await opened();
    const step = async (axis: string, by: number): Promise<void> => {
      await userEvent.click(row(host, `square ${axis}`).querySelectorAll('button')[by] as HTMLElement);
      await settled(host);
    };
    await step('x', 1);
    expect(axesOf(host)?.x).toEqual({ from: -8, to: 8, square: 1 });
    expect(host.said).toEqual(['Oś x: 1 kratka = 1']);
    await step('y', 0);
    expect(axesOf(host)?.y).toEqual({ from: -1.6, to: 1.6, square: 0.2 });
    expect(row(host, 'square y').querySelector('.name')?.textContent).toBe('0,2');
  });

  it('goes on after a step undone, with the axes as they were', async () => {
    const host = await opened();
    await press(host, 'Jednostki π');
    await type(host, 'y', 1, '10');
    await press(host, 'Cofnij');
    expect(axesOf(host)?.y).toEqual(AXIS);
    expect([ends(host)[3], button(host, 'Jednostki π').ariaPressed]).toEqual(['4', 'true']);
    // In the panel too, but for a field, where the browser undoes what is typed.
    button(host, 'Jednostki π').focus();
    await keys(host, '{Control>}z{/Control}');
    expect([axesOf(host), panel(host) === null]).toEqual([AXES, false]);
    // Axes that were not there yet take it with them.
    host.value = '';
    await settled(host);
    expect(panel(host)).toBeNull();
  });

  it('lets the axes be pulled and moved while it is open', async () => {
    const host = await opened();
    await drag(host, [560, 200], [600, 200]);
    expect(ends(host)[1]).toBe('5');
    await drag(host, [300, 100], [340, 120]);
    expect(axesOf(host)?.at).toEqual([440, 220]);
    expect(panel(host)).not.toBeNull();
  });

  it('stays in sight on a phone, over the axes', async () => {
    await boardWindow(390, 760);
    const host = await board({ width: 340, graphs: true });
    await press(host, 'Otwórz tablicę');
    await press(host, 'Układ współrzędnych i wykres');
    await click(host, [195, 200]);
    await formulaField(host);
    await keys(host, '2x+1');
    expect(axesOf(host)).toMatchObject({ x: { from: -5, to: 5 }, graphs: [{ latex: '2x+1' }] });
    await press(host, 'Osie 1 kratka = 1');
    const { left, right, bottom } = boxOf(host, '.dock');
    expect([left >= 0, right <= 390, bottom <= 760]).toEqual([true, true, true]);
    expect(boxOf(host, '.picked').top).toBeLessThan(boxOf(host, '.dock').top);
  });

  it('scrolls to the field typed in where the keyboard of a small phone leaves it no room', async () => {
    await boardWindow(320, 568);
    const host = await board({ width: 300, graphs: true });
    await press(host, 'Otwórz tablicę');
    await press(host, 'Układ współrzędnych i wykres');
    await click(host, [150, 200]);
    await formulaField(host);
    await press(host, 'Osie 1 kratka = 1');
    const last = all(host, '.number').at(-1) as HTMLElement;
    await userEvent.click(last);
    await keyboard(host, 0, 260);
    const [bar, dock, field] = [boxOf(host, '.bar.top'), boxOf(host, '.dock'), last.getBoundingClientRect()];
    expect(dock.top).toBeGreaterThanOrEqual(bar.bottom);
    expect(field.top).toBeGreaterThan(dock.top);
    expect(field.bottom).toBeLessThan(260);
  });
});

describe('graphs', () => {
  const begun = async (setup: BoardSetup = {}): Promise<BoardHost> => {
    const host = await board({ graphs: true, ...setup });
    await press(host, 'Układ współrzędnych i wykres');
    await click(host, [400, 200]);
    await formulaField(host);
    return host;
  };

  it('are drawn as their formula is typed, and the axes find them, all in one step to undo', async () => {
    const host = await begun();
    expect(host.value, 'axes without a formula are axes').toBe(
      JSON.stringify({ format: 'drawing/2', items: [AXES] }),
    );
    await keys(host, 'x', '+', '1', '0', '0');
    expect(formulas(host)).toEqual(['x+100']);
    expect(lines(host)).toEqual(['var(--pen-blue)']);
    expect(find(host, 'svg.drawing math')?.textContent).toBe('y=x+100');
    const { x, y, at } = axesOf(host) as DrawingAxes;
    expect([x.from <= -100, x.to >= 0, y.to >= 100]).toEqual([true, true, true]);
    // The corner of the axes stays where it was, as far as the sheet has room for them.
    expect(at[1]).toBeGreaterThanOrEqual(200);
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([AXES]);
    expect((focused(host) as HTMLInputElement).value, 'the field goes with it').toBe('');
    await press(host, 'Ponów');
    expect((focused(host) as HTMLInputElement).value).toBe('x + 100');
  });

  it('open from their button while the field for a formula is on its way: the board keeps the focus', async () => {
    const host = await board({ graphs: true, items: [AXES] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    // The button goes as the panel comes, and with it the focus it had.
    await userEvent.click(button(host, 'Wykresy i osie'));
    expect(await formulaField(host)).toBe(focused(host));
    expect(panel(host)).not.toBeNull();
  });

  it('go on in the colours that are left, four at most, each with its button', async () => {
    const host = await begun();
    await keys(host, 'x');
    for (const latex of ['2x', '3x', '4x']) {
      await press(host, 'Dodaj wykres');
      await formulaField(host);
      await keys(host, latex);
    }
    expect(formulas(host)).toEqual(['x', '2x', '3x', '4x']);
    const inks = ['blue', 'red', 'green', 'ink'].map((color) => `var(--pen-${color})`);
    expect(lines(host)).toEqual(inks);
    expect(() => button(host, 'Dodaj wykres')).toThrow();
    const chips = all<HTMLButtonElement>(host, '.chip[data-ink]');
    expect(chips.map((one) => [one.ariaLabel, one.ariaPressed])).toEqual([
      ['Wykres 1: y = x', 'false'],
      ['Wykres 2: y = 2x', 'false'],
      ['Wykres 3: y = 3x', 'false'],
      ['Wykres 4: y = 4x', 'true'],
    ]);
    await userEvent.click(chips[1] as HTMLElement);
    expect((await formulaField(host)).value).toBe('2x');
    await press(host, 'Usuń ten wykres');
    expect(formulas(host)).toEqual(['x', '3x', '4x']);
    // Its colour is free again.
    await press(host, 'Dodaj wykres');
    await formulaField(host);
    await keys(host, '5');
    expect(axesOf(host)?.graphs?.at(-1)).toEqual({ latex: '5', color: 'red' });
  });

  it('have their names on the colour of the paper: a line that goes on behind one fades there', async () => {
    const graphs = ['y=x^{2}-4', 'y=||x|-2|', 'y=-\\frac{1}{2}x+1'].map((latex) => ({ latex }));
    const host = await board({ items: [{ ...AXES, graphs }] });
    const boxes = (selector: string) => all(host, selector).map((one) => one.getBoundingClientRect());
    const names = boxes('svg.drawing math');
    const plates = boxes('svg.drawing rect[fill-opacity]');
    expect([names.length, plates.length]).toEqual([3, 3]);
    names.forEach((name, k) => {
      const plate = plates[k] as DOMRect;
      expect(plate.left).toBeLessThan(name.left);
      expect(plate.top).toBeLessThan(name.top + 3);
      expect(plate.bottom).toBeGreaterThan(name.bottom - 3);
      // Nobody measures a name. How wide it is, is a guess that holds for wide letters: with narrow ones there is room.
      expect(plate.right).toBeGreaterThan(name.right - name.width / 10);
      expect(plate.right).toBeLessThan(name.right + name.width / 2);
    });
  });

  it('outside axes the student has set stay outside, say so, and offer to fit them', async () => {
    const host = await begun({ items: [] });
    await keys(host, 'x');
    await press(host, 'Osie 1 kratka = 0,5');
    await type(host, 'x', 1, '3');
    await userEvent.click(find(host, '.chip[data-ink]') as HTMLElement);
    await formulaField(host);
    host.said.length = 0;
    await keys(host, '{End}', '+50');
    expect(axesOf(host)).toMatchObject({ x: { from: -4, to: 3 }, fixed: true });
    expect([lines(host), find(host, '.lost span')?.textContent]).toEqual([
      expect.anything(),
      'Ten wykres jest poza układem.',
    ]);
    expect(host.said).toEqual(['Ten wykres jest poza układem.']);
    await press(host, 'Dopasuj osie');
    expect(find(host, '.lost')).toBeNull();
    expect(axesOf(host)?.fixed, 'and the axes are the formula’s again').toBeUndefined();
    expect(axesOf(host)?.y.to).toBeGreaterThanOrEqual(50);
    expect(focused(host)?.className).toBe('formula-input');
  });

  it('no longer move axes that something is drawn on', async () => {
    const point: DrawingItem = { type: 'ellipse', at: [430, 130], size: [10, 10] };
    const host = await board({ graphs: true, items: [{ ...AXES, graphs: [{ latex: 'x' }] }, point] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    await press(host, 'Wykresy i osie');
    await formulaField(host);
    await keys(host, '{End}', '+50');
    expect(axesOf(host)).toMatchObject({ x: AXIS, y: AXIS });
    expect(find(host, '.lost')).not.toBeNull();
  });

  it('a formula without one says so once nobody types, and not before', async () => {
    const host = await begun();
    await keys(host, '2x+');
    expect([find(host, '.none'), lines(host)]).toEqual([null, []]);
    await vi.waitFor(() => expect(find(host, '.none')).not.toBeNull(), { timeout: 3000 });
    expect(host.said.at(-1)).toBe(
      'Z tego wzoru nie powstanie wykres. Wpisz na przykład y\u00A0=\u00A02x\u00A0+\u00A01.',
    );
    await keys(host, '1');
    expect([find(host, '.none'), lines(host).length]).toEqual([null, 1]);
    // It is part of the answer all the same: what was typed is kept.
    await keys(host, '=');
    expect(formulas(host)).toEqual(['2x+1=']);
  });

  it('one left without a formula is none, and leaves no step to undo', async () => {
    const host = await begun();
    await keys(host, 'x');
    await press(host, 'Dodaj wykres');
    await formulaField(host);
    const { value } = host;
    await keys(host, '{Escape}');
    expect([panel(host), host.value]).toEqual([null, value]);
    await press(host, 'Wykresy i osie');
    expect(all(host, '.chip[data-ink]')).toHaveLength(1);
    await keys(host, '{Enter}');
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([AXES]);
  });

  it('are drawn from what is typed for the teacher too, and only there where formulas draw nothing', async () => {
    const host = await board({ items: [{ ...AXES, graphs: [{ latex: 'x^{2}', color: 'red' }] }] });
    // An answer with a graph shows it on any board: an author may have turned the setting off since.
    expect(lines(host)).toEqual(['var(--pen-red)']);
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 300]);
    await press(host, 'Osie: 1 kratka = 0,5');
    expect([find(host, '.formula-input'), all(host, '.chip')]).toEqual([null, []]);
  });
});

describe('by the keyboard alone', () => {
  it('axes are set, get a graph, are moved, opened again and deleted', async () => {
    const host = await board({ graphs: true });
    await onSheet(host);
    await keys(host, 'u');
    expect(host.said.at(-1)).toBe('Układ współrzędnych i wykres');
    await keys(host, '{ArrowRight}', ...Array(6).fill('{Shift>}{ArrowRight}{/Shift}'), ' ');
    const input = await formulaField(host);
    await keys(host, 'x', '{Enter}');
    expect([input.isConnected, focused(host)]).toEqual([false, find(host, '.sheet')]);
    const { at } = axesOf(host) as DrawingAxes;
    await keys(host, '{ArrowDown}', '{ArrowDown}');
    expect(axesOf(host)?.at).toEqual([at[0], at[1] + 40]);
    await keys(host, '{Control>}z{/Control}');
    expect(axesOf(host)?.at, 'presses in a row are one step').toEqual(at);
    // A step undone lets go of everything: Enter picks what is under the cursor, and once more opens it.
    await keys(host, '{Enter}', '{Enter}');
    await formulaField(host);
    await keys(host, '{Escape}', '{Delete}');
    expect([host.value, host.said.at(-1)]).toEqual(['', 'Usunięto']);
  });

  it('the panel is gone through with Tab, one stop for each row of buttons', async () => {
    const host = await opened();
    const stops: string[] = [];
    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      const at = focused(host) as HTMLElement;
      stops.push(at.closest<HTMLElement>('[data-row]')?.dataset.row ?? at.className);
    }
    expect(stops).toEqual(['number', 'number', 'pi', 'square x', 'number', 'number', 'square y', 'axes']);
    await keys(host, '{Enter}');
    expect(panel(host)).toBeNull();
  });
});

it('a press leaves no ring of the focus on the sheet or the panel, the keyboard shows one', async () => {
  const ring = (host: BoardHost): boolean | undefined => focused(host)?.matches(':focus-visible');
  const host = await board({ graphs: true });
  await press(host, 'Układ współrzędnych i wykres');
  await click(host, [400, 200]);
  await formulaField(host);
  await keys(host, 'x');
  await click(host, [40, 380]);
  expect([focused(host), ring(host)]).toEqual([find(host, '.sheet'), false]);
  await click(host, [300, 100]);
  await press(host, 'Wykresy i osie');
  await formulaField(host);
  await press(host, 'Osie 1 kratka = 0,5');
  expect([focused(host)?.classList.contains('scales'), ring(host)]).toEqual([true, false]);
  await keys(host, '{Escape}', '{ArrowDown}');
  expect([focused(host), ring(host)]).toEqual([find(host, '.sheet'), true]);
});
