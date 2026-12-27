/** Axes on the board: where they go, how they are pulled and set, and the graphs that formulas draw on them. */
import type { DrawingAxes, DrawingItem } from '@astl/core/drawing';
import type { DrawingPlane } from '@astl/core/graph';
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

/** New axes in the middle of the board, with the field for the formula of a graph on them. */
async function begun(setup: BoardSetup = {}): Promise<BoardHost> {
  const host = await board({ graphs: true, ...setup });
  await press(host, 'Układ współrzędnych i wykres');
  await click(host, [400, 200]);
  await formulaField(host);
  return host;
}

/** A field of a graph typed over, and left with Tab. */
async function fill(host: BoardHost, field: string, text: string): Promise<void> {
  const input = find<HTMLInputElement>(host, field) as HTMLInputElement;
  await userEvent.click(input);
  await userEvent.fill(input, text);
  await userEvent.keyboard('{Tab}');
  await settled(host);
}
/** The end of the graph in hand, on x: where it is typed, and its circle. */
const LIMITS = ['.limit:first-of-type .number', '.limit + .limit .number'] as const;
const circle = async (host: BoardHost, end: 0 | 1, name: string): Promise<void> => {
  const [kind] = all<HTMLButtonElement>(host, `[data-row="end ${end}"] button`).filter((one) =>
    one.ariaLabel?.startsWith(name),
  );
  await userEvent.click(kind as HTMLElement);
  await settled(host);
};
/** The circles drawn at the ends of graphs: full ones in the colour of their graph, empty ones in that of the paper. */
const circles = (host: BoardHost): readonly (string | null)[] =>
  all(host, 'svg.drawing circle:not(.grip)').map((one) => one.getAttribute('fill'));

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
      // The look of a panel, and that of the axes' own.
      expect(sheets()).toBe(before + 2);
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
    expect(axesOf(host)?.y?.to).toBe(4);
    await drag(host, [640, 360], [640, 399]);
    expect(axesOf(host)?.y?.from).toBe(-5);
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
  it('are drawn as their formula is typed, and the axes find them, all in one step to undo', async () => {
    const host = await begun();
    expect(host.value, 'axes without a formula are axes').toBe(
      JSON.stringify({ format: 'drawing/2', items: [AXES] }),
    );
    await keys(host, 'x', '+', '1', '0', '0');
    expect(formulas(host)).toEqual(['x+100']);
    expect(lines(host)).toEqual(['var(--pen-blue)']);
    expect(find(host, 'svg.drawing math')?.textContent).toBe('y=x+100');
    const { x, y, at } = axesOf(host) as DrawingPlane;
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
    // The parabola goes on behind the second name; the others stand clear, with nothing behind them.
    const [, name, last] = boxes('svg.drawing math') as [DOMRect, DOMRect, DOMRect];
    const [plate, ...others] = boxes('svg.drawing rect[fill-opacity]') as [DOMRect];
    expect([last.width > 0, others]).toEqual([true, []]);
    expect(plate.left).toBeLessThan(name.left);
    expect(plate.top).toBeLessThan(name.top + 3);
    expect(plate.bottom).toBeGreaterThan(name.bottom - 3);
    // Nobody measures a name. How wide it is, is a guess that holds for wide letters: with narrow ones there is room.
    expect(plate.right).toBeGreaterThan(name.right - name.width / 10);
    expect(plate.right).toBeLessThan(name.right + name.width / 2);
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
    expect(axesOf(host)?.y?.to).toBeGreaterThanOrEqual(50);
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
    expect([find(host, '.formula-input'), all(host, '.chip[data-ink]')]).toEqual([null, []]);
  });
});

describe('a graph on a part of the axes', () => {
  it('begins and ends where it is told to, each end full, empty or without a circle', async () => {
    const host = await begun();
    await keys(host, 'x');
    const kinds = (end: 0 | 1): readonly (string | null)[] =>
      all(host, `[data-row="end ${end}"] button`).map((one) => one.ariaPressed);
    // There is no end yet, so nothing to choose for it.
    expect(button(host, 'Pełne kółko: punkt należy do wykresu').ariaDisabled).toBe('true');
    expect([kinds(0), circles(host)]).toEqual([['false', 'false', 'false'], []]);
    await fill(host, LIMITS[0], '-2');
    await fill(host, LIMITS[1], '1,5');
    const graph = { latex: 'x', color: 'blue', from: -2, to: 1.5 };
    expect(axesOf(host)?.graphs).toEqual([{ ...graph, ends: ['full', 'full'] }]);
    expect([kinds(0), kinds(1)]).toEqual(Array(2).fill(['true', 'false', 'false']));
    const { left, right } = (
      find(host, 'svg.drawing path[stroke-width="2.75"]') as Element
    ).getBoundingClientRect();
    expect(right - left).toBeCloseTo(140, -1);
    await circle(host, 1, 'Puste');
    expect(circles(host)).toEqual(['var(--pen-blue)', 'var(--astl-surface)']);
    await circle(host, 0, 'Bez');
    expect(axesOf(host)?.graphs).toEqual([{ ...graph, ends: ['none', 'empty'] }]);
    expect(circles(host)).toHaveLength(1);
    // An end taken away: the graph goes on to the end of the axes.
    await fill(host, LIMITS[1], '');
    expect(axesOf(host)?.graphs).toEqual([{ latex: 'x', color: 'blue', from: -2 }]);
  });

  it('is marked where it ends before it begins, and reads units of pi', async () => {
    const host = await begun();
    await keys(host, 'x');
    await fill(host, LIMITS[0], '3');
    await fill(host, LIMITS[1], '1');
    expect(all(host, '.limit .number[aria-invalid="true"]')).toHaveLength(2);
    expect([lines(host), circles(host)]).toEqual([[], []]);
    await fill(host, LIMITS[1], 'cztery');
    expect(find<HTMLInputElement>(host, LIMITS[1])?.value, 'what is no number goes').toBe('1');
    await fill(host, LIMITS[0], '-pi/2');
    expect(axesOf(host)?.graphs?.[0]).toMatchObject({ from: expect.closeTo(-Math.PI / 2, 5), to: 1 });
    expect(all(host, '.limit .number[aria-invalid="true"]')).toHaveLength(0);
    // The axes show all of it.
    await fill(host, LIMITS[1], '9');
    expect(axesOf(host)?.x.to).toBeGreaterThanOrEqual(9);
  });

  it('has its formula beside it, or not', async () => {
    const host = await begun();
    await keys(host, 'x');
    expect(button(host, 'Wzór przy wykresie').ariaPressed).toBe('true');
    await press(host, 'Wzór przy wykresie');
    expect(axesOf(host)?.graphs).toEqual([{ latex: 'x', color: 'blue', unnamed: true }]);
    expect(find(host, 'svg.drawing math')).toBeNull();
    // Its button is called by it all the same.
    expect(button(host, 'Wykres 1: y = x').ariaPressed).toBe('true');
    await press(host, 'Wzór przy wykresie');
    expect(axesOf(host)?.graphs).toEqual([{ latex: 'x', color: 'blue' }]);
  });
});

describe('a graph through points', () => {
  const through = async (setup: BoardSetup = {}): Promise<BoardHost> => {
    const host = await begun(setup);
    await press(host, 'Z punktów');
    return host;
  };
  const points = (host: BoardHost): unknown => axesOf(host)?.graphs?.[0]?.points;
  const typedPoints = (host: BoardHost): readonly string[] =>
    all<HTMLInputElement>(host, '.point').map((one) => one.value);

  it('gets a point for each press on the axes, in their order, which are pulled then', async () => {
    const host = await through();
    expect(drawn(host), 'with none it is no graph yet').toEqual([AXES]);
    for (const at of [
      [320, 180],
      [440, 240],
      [381, 99],
    ] as const)
      await click(host, at);
    expect(points(host)).toEqual([
      [-2, 0.5],
      [-0.5, 2.5],
      [1, -1],
    ]);
    expect(typedPoints(host)).toEqual(['(−2; 0,5)', '(−0,5; 2,5)', '(1, −1)', '']);
    expect([all(host, '.grip').length, find(host, 'rect.picked')]).toEqual([3, null]);
    await drag(host, [380, 100], [360, 120]);
    expect(points(host)).toMatchObject([
      [-2, 0.5],
      [-1, 2],
      [1, -1],
    ]);
    // No further than the axes go.
    await drag(host, [440, 240], [800, 390]);
    expect(points(host)).toMatchObject([
      [-2, 0.5],
      [-1, 2],
      [4, -4],
    ]);
    await press(host, 'Cofnij');
    await press(host, 'Cofnij');
    expect([points(host), typedPoints(host).length]).toEqual([
      [
        [-2, 0.5],
        [-0.5, 2.5],
        [1, -1],
      ],
      4,
    ]);
    // A drag from where no point is moves the axes, with all of it.
    await drag(host, [300, 300], [320, 300]);
    expect([axesOf(host)?.at, axesOf(host)?.graphs?.[0]?.points?.length]).toEqual([[420, 200], 3]);
  });

  it('is typed as well: a point more, another one in its place, or none', async () => {
    const host = await through();
    const NEW = '[data-point="new"]';
    await fill(host, NEW, '(-3, 1)');
    await fill(host, NEW, '2; 1,5');
    await fill(host, NEW, '0 -2');
    expect(points(host)).toEqual([
      [-3, 1],
      [0, -2],
      [2, 1.5],
    ]);
    expect(typedPoints(host)).toEqual(['(−3, 1)', '(0, −2)', '(2; 1,5)', '']);
    await fill(host, '[data-point="1"]', '(0, -3)');
    await fill(host, '[data-point="0"]', 'tu');
    await fill(host, '[data-point="2"]', '');
    expect(points(host)).toEqual([
      [-3, 1],
      [0, -3],
    ]);
    expect(typedPoints(host)[0], 'what is no point goes').toBe('(−3, 1)');
    // The axes find what is typed, and keep still under a press.
    expect(axesOf(host)?.x).toEqual(AXIS);
    await fill(host, NEW, '(10, 3)');
    expect(axesOf(host)?.x.to).toBeGreaterThanOrEqual(10);
    expect(axesOf(host)?.fixed).toBeUndefined();
  });

  it('goes straight or in a curve, with a circle at its ends or none', async () => {
    const graph: NonNullable<DrawingAxes['graphs']>[number] = {
      latex: 'y=f(x)',
      points: [
        [-3, 1],
        [0, -2],
        [3, 1],
      ],
      color: 'blue',
    };
    const host = await board({ graphs: true, items: [{ ...AXES, graphs: [graph] }] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    await press(host, 'Wykresy i osie');
    // Corners of the line: a curve is many short ones.
    const corners = (): number | undefined =>
      find(host, 'svg.drawing path[stroke-width="2.75"]')?.getAttribute('d')?.split('L').length;
    expect([corners(), circles(host)]).toEqual([3, []]);
    await press(host, 'krzywą');
    await circle(host, 0, 'Pełne');
    await circle(host, 1, 'Puste');
    expect(axesOf(host)?.graphs).toEqual([{ ...graph, curve: true, ends: ['full', 'empty'] }]);
    expect(corners()).toBeGreaterThan(20);
    expect(circles(host)).toHaveLength(2);
    await press(host, 'odcinkami');
    expect(corners()).toBe(3);
  });

  it('has the name one gives it, or none', async () => {
    const host = await through();
    await click(host, [320, 180]);
    await click(host, [440, 240]);
    const name = (): string | undefined => find<HTMLInputElement>(host, '.named')?.value;
    expect([name(), find(host, 'svg.drawing math')?.textContent]).toEqual(['y = f(x)', 'y=f(x)']);
    await userEvent.click(find(host, '.named') as HTMLElement);
    await userEvent.fill(find(host, '.named') as HTMLInputElement, 'g');
    await settled(host);
    expect([formulas(host), button(host, 'Wykres 1: y = g').ariaPressed]).toEqual([['g'], 'true']);
    await userEvent.fill(find(host, '.named') as HTMLInputElement, '');
    await settled(host);
    expect([formulas(host), find(host, 'svg.drawing math')]).toEqual([[''], null]);
    expect(button(host, 'Wykres 1: z punktów').ariaPressed).toBe('true');
    // The letters typed are one step.
    await press(host, 'Cofnij');
    expect([formulas(host), name()]).toEqual([['y=f(x)'], 'y = f(x)']);
  });

  it('was a formula, and is one again: a formula that is none is not kept for it', async () => {
    const host = await begun();
    await keys(host, '2x+1');
    await press(host, 'Z punktów');
    expect(find<HTMLInputElement>(host, '.named')?.value).toBe('2x + 1');
    await click(host, [320, 180]);
    await press(host, 'Ze wzoru');
    expect([(await formulaField(host)).value, axesOf(host)?.graphs]).toEqual([
      '2x + 1',
      [{ latex: '2x+1', color: 'blue' }],
    ]);
    await press(host, 'Z punktów');
    await userEvent.fill(find(host, '.named') as HTMLInputElement, 'y=f(x)');
    await press(host, 'Ze wzoru');
    expect([(await formulaField(host)).value, drawn(host)]).toEqual(['', [AXES]]);
  });

  it('has 24 points at most, and says when all of it is outside the axes', async () => {
    const all24 = Array.from({ length: 24 }, (_, i) => [-4 + i / 4, 1] as const);
    const host = await board({
      graphs: true,
      items: [{ ...AXES, fixed: true, graphs: [{ latex: '', points: all24, color: 'blue' }] }],
    });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [300, 100]);
    await press(host, 'Wykresy i osie');
    expect([typedPoints(host).length, find(host, '[data-point="new"]')]).toEqual([24, null]);
    await click(host, [460, 300]);
    expect(host.reported).toEqual([]);
    await press(host, 'Dodaj wykres');
    await press(host, 'Z punktów');
    await fill(host, '[data-point="new"]', '(20, 20)');
    await fill(host, '[data-point="new"]', '(30, 20)');
    expect(find(host, '.lost span')?.textContent).toBe('Ten wykres jest poza układem.');
    await press(host, 'Dopasuj osie');
    expect([find(host, '.lost'), focused(host)]).toEqual([null, panel(host)]);
  });

  it('is set by the keyboard alone, a stop for each point and each row of buttons', async () => {
    const host = await through();
    await fill(host, '[data-point="new"]', '(1, 2)');
    await keys(host, '{Shift>}{Tab}{/Shift}', '{Shift>}{Tab}{/Shift}');
    const stops: string[] = [];
    find<HTMLElement>(host, '.dock')?.focus();
    for (let i = 0; i < 9; i++) {
      await userEvent.tab();
      const at = focused(host) as HTMLElement;
      stops.push(at.closest<HTMLElement>('[data-row]')?.dataset.row ?? (at.ariaLabel || 'name'));
    }
    expect(stops).toEqual([
      'graphs',
      'by',
      'name',
      'graph',
      'Punkt 1',
      'Nowy punkt',
      'join',
      'end 0',
      'end 1',
    ]);
  });
});

describe('a number line', () => {
  const FIVE = { from: -5, to: 5, square: 0.5 };
  const line = async (setup: BoardSetup = {}): Promise<BoardHost> => {
    const host = await board(setup);
    await press(host, 'Figury');
    await press(host, 'Oś liczbowa');
    await click(host, [400, 200]);
    return host;
  };

  it('is taken from the palette, on any board, and has intervals', async () => {
    const host = await line();
    expect(drawn(host)).toEqual([{ type: 'axes', at: [400, 200], x: FIVE }]);
    expect([host.said.at(-1), panel(host)?.ariaLabel, all(host, '.axis').length]).toEqual([
      'Dodano: oś liczbowa',
      'Oś liczbowa',
      1,
    ]);
    await press(host, 'Dodaj przedział');
    expect(focused(host)).toBe(find(host, LIMITS[0]));
    await fill(host, LIMITS[0], '-2');
    await fill(host, LIMITS[1], '3');
    await circle(host, 1, 'Puste');
    expect(axesOf(host)?.graphs).toEqual([
      { latex: '', color: 'blue', from: -2, to: 3, ends: ['full', 'empty'] },
    ]);
    expect(button(host, 'Przedział 1: [−2, 3)').ariaPressed).toBe('true');
    expect(circles(host)).toHaveLength(2);
    // Without an end it goes on along the line.
    await fill(host, LIMITS[0], '');
    expect(button(host, 'Przedział 1: (−∞, 3)').ariaPressed).toBe('true');
  });

  it('takes the ends of an interval from presses on it, and lets them be pulled, no further than each other', async () => {
    const host = await line();
    await press(host, 'Dodaj przedział');
    const interval = (): unknown => axesOf(host)?.graphs?.[0];
    await fill(host, LIMITS[0], '2');
    await circle(host, 0, 'Puste');
    await click(host, [320, 200]);
    expect(interval()).toMatchObject({ from: -2, to: 2, ends: ['full', 'empty'] });
    await click(host, [540, 200]);
    expect(interval(), 'it has both already').toMatchObject({ from: -2, to: 2 });
    await drag(host, [320, 200], [280, 210]);
    expect(interval()).toMatchObject({ from: -3, to: 2 });
    await drag(host, [280, 200], [560, 200]);
    expect(interval()).toMatchObject({ from: 2, to: 2, ends: ['full', 'empty'] });
  });

  it('has several, each over the one before, and none left without an end', async () => {
    const host = await line();
    await press(host, 'Dodaj przedział');
    await fill(host, LIMITS[0], '-4');
    await fill(host, LIMITS[1], '1');
    await press(host, 'Dodaj przedział');
    await fill(host, LIMITS[0], '0');
    const tops = all(host, 'svg.drawing path[stroke-width="2.75"]').map(
      (one) => one.getBoundingClientRect().top,
    );
    expect(tops).toHaveLength(2);
    expect(tops[0]).toBeGreaterThan(tops[1] as number);
    await press(host, 'Dodaj przedział');
    await keys(host, '{Escape}');
    expect(axesOf(host)?.graphs).toHaveLength(2);
    await press(host, 'Przedziały i oś');
    await press(host, 'Usuń ten przedział');
    expect(axesOf(host)?.graphs).toEqual([{ latex: '', color: 'red', from: 0, ends: ['full', 'none'] }]);
  });

  it('is as long as its intervals are, unless it is set, and can go without its numbers', async () => {
    const host = await line();
    await press(host, 'Dodaj przedział');
    await fill(host, LIMITS[1], '12');
    expect(axesOf(host)?.x.to).toBeGreaterThan(12);
    await userEvent.click(find(host, '.scales') as HTMLElement);
    await press(host, 'Liczby na osi');
    expect([axesOf(host)?.plain, texts(host)]).toEqual([true, '0 x']);
    await press(host, 'Liczby na osi');
    expect(axesOf(host)).not.toHaveProperty('plain');
    await type(host, 'x', 1, '6');
    expect(axesOf(host)).toMatchObject({ x: { to: 6 }, fixed: true });
    await userEvent.click(find(host, '.chip[data-ink]') as HTMLElement);
    await settled(host);
    await fill(host, LIMITS[0], '8');
    expect(find(host, '.lost span')?.textContent).toBe('Ten przedział jest poza osią.');
    await press(host, 'Dopasuj osie');
    expect(axesOf(host)?.x.to).toBeGreaterThan(12);
  });

  it('opens where one is under the press, and axes where axes are', async () => {
    const host = await line();
    await keys(host, '{Escape}');
    await press(host, 'Figury');
    await press(host, 'Oś liczbowa');
    await click(host, [300, 200]);
    expect([drawn(host).length, panel(host)?.ariaLabel]).toEqual([1, 'Oś liczbowa']);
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
    await keys(host, '{End}', '{Enter}');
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
