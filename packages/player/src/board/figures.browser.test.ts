/** Figures on the board: the palette they are taken from, how they are drawn and held, and the labels they get. */
import type { DrawingFigure, DrawingItem } from '@astl/core/drawing';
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
  finger,
  focused,
  keys,
  mountBoard,
  onSheet,
  Pointer,
  press,
  settled,
  touch,
} from '../testing/board.js';
import { expectNoSeriousViolations, expectReadableText, expectTargetSizes } from '../testing/invariants.js';

beforeAll(() => boardWindow());
beforeEach(() => boardWindow());
afterEach(() => {
  document.body.replaceChildren();
  document.body.removeAttribute('style');
  vi.restoreAllMocks();
});

const TRIANGLE: DrawingFigure = {
  type: 'polygon',
  points: [
    [100, 300],
    [300, 300],
    [220, 160],
  ],
  names: ['A', 'B', 'C'],
};
const CONE: DrawingItem = { type: 'solid', kind: 'cone', at: [500, 120], size: [120, 160] };

const palette = (host: BoardHost): HTMLElement | null => find(host, '.kinds');
const panel = (host: BoardHost): HTMLElement | null => find(host, '.dock.figure');
const texts = (host: BoardHost): readonly string[] =>
  all(host, 'svg.drawing text').map((one) => one.textContent);
const fields = (host: BoardHost): readonly HTMLInputElement[] => all<HTMLInputElement>(host, '.label');
const field = (host: BoardHost, name: string): HTMLInputElement =>
  fields(host).find((one) => one.ariaLabel === name) as HTMLInputElement;
const boxOf = (one: Element | null): DOMRect => (one as Element).getBoundingClientRect();

/** The board with a figure in hand, taken from the palette. */
async function holding(name: string, setup: BoardSetup = {}): Promise<BoardHost> {
  const host = await mountBoard(setup);
  await take(host, name);
  return host;
}
async function take(host: BoardHost, name: string): Promise<void> {
  await press(host, 'Figury');
  await press(host, name);
}
/** The board with this figure picked and its labels open. */
async function opened(item: DrawingItem, setup: BoardSetup = {}): Promise<BoardHost> {
  const host = await mountBoard({ items: [item], ...setup });
  await vi.waitFor(() => expect(find(host, 'svg.drawing > g')).not.toBeNull());
  await onSheet(host);
  await keys(host, '{Control>}a{/Control}', '{Enter}');
  return host;
}
/** Types a label over the one that is there, as a student would: a click on its field, and the keys. */
async function type(host: BoardHost, name: string, text: string): Promise<void> {
  await userEvent.click(field(host, name));
  await userEvent.keyboard(text === '' ? '{Backspace}' : text);
  await settled(host);
}

describe('the palette', () => {
  it('has every figure in its group, the one last taken pressed and with the focus', async () => {
    const host = await mountBoard();
    const opener = button(host, 'Figury');
    expect([palette(host), opener.ariaExpanded]).toEqual([null, 'false']);
    await press(host, 'Figury');
    expect([opener.ariaExpanded, opener.ariaPressed]).toEqual(['true', 'true']);
    expect(all(host, '.kinds .name').map((one) => one.textContent)).toEqual([
      'Płaskie',
      'Linie i kąty',
      'Bryły',
    ]);
    expect(
      all<HTMLButtonElement>(host, '.tile').map((one) => one.textContent.replaceAll('\u00AD', '')),
    ).toEqual([
      ...['Trójkąt', 'Prostokątny', 'Równoległobok', 'Trapez', 'Wielokąt', 'Wycinek koła'],
      ...['Punkt', 'Odcinek', 'Kąt', 'Łamana', 'Oś liczbowa'],
      ...['Prostopadłościan', 'Graniastosłup', 'Ostrosłup', 'Walec', 'Stożek', 'Kula'],
    ]);
    expect(focused(host)).toBe(button(host, 'Trójkąt'));
    expect(all(host, '.tile[aria-pressed="true"]')).toEqual([focused(host)]);
    await press(host, 'Stożek');
    expect([palette(host), focused(host), find(host, '.sheet')?.dataset.tool]).toEqual([
      null,
      find(host, '.sheet'),
      'figures',
    ]);
    await press(host, 'Figury');
    expect(focused(host)).toBe(button(host, 'Stożek'));
    expect(host.said, 'a tile says all there is to say').toEqual([]);
  });

  it('closes by its button, Escape and a press beside it, which draws nothing; a drag beside it draws', async () => {
    const host = await mountBoard();
    await press(host, 'Figury');
    await press(host, 'Figury');
    expect(palette(host)).toBeNull();
    await press(host, 'Figury');
    await keys(host, '{Escape}');
    expect([palette(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
    await press(host, 'Figury');
    await click(host, [40, 200]);
    expect([palette(host), host.value]).toEqual([null, '']);
    await press(host, 'Figury');
    await drag(host, [20, 260], [80, 200]);
    expect([palette(host), drawn(host).length]).toEqual([null, 1]);
  });

  it('is gone through by the arrow keys, up and down too', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, 'f');
    expect([host.said, focused(host)]).toEqual([['Figury'], button(host, 'Trójkąt')]);
    const way: string[] = [];
    for (const key of ['Right', 'Down', 'Down', 'Down', 'Left', 'Up', 'End', 'Up', 'Home']) {
      await keys(
        host,
        key.length > 4 || key === 'Left' || key === 'Up' || key === 'Down' ? `{Arrow${key}}` : `{${key}}`,
      );
      way.push((focused(host) as HTMLElement).textContent.replaceAll('\u00AD', ''));
    }
    expect(way).toEqual([
      'Prostokątny',
      'Odcinek',
      'Graniastosłup',
      'Graniastosłup',
      'Prostopadłościan',
      'Punkt',
      'Kula',
      'Oś liczbowa',
      'Trójkąt',
    ]);
    await keys(host, '{ArrowDown}', '{Enter}');
    expect([palette(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
    expect(find(host, '[aria-live], .astl-vh')?.textContent ?? '').not.toContain('undefined');
  });

  it('goes with a letter of another tool, and with the whole window', async () => {
    // As wide as leaves the button of the whole window beside it, in a wide face too.
    const host = await mountBoard({ width: 1100 });
    await press(host, 'Figury');
    await keys(host, 'l');
    expect([palette(host), button(host, 'Linia').ariaPressed]).toEqual([null, 'true']);
    await press(host, 'Figury');
    await press(host, 'Cały ekran');
    expect(palette(host)).toBeNull();
    await press(host, 'Figury');
    expect(palette(host)).not.toBeNull();
    await press(host, 'Gotowe');
    expect(palette(host)).toBeNull();
  });

  it('is in sight as a whole on a board lower than it is, over what comes after the board', async () => {
    const host = await mountBoard({ width: 692, rows: 6 });
    const board = boxOf(find(host, '.board'));
    await press(host, 'Figury');
    const box = boxOf(palette(host));
    expect([box.bottom > board.bottom, box.bottom <= window.innerHeight]).toEqual([true, true]);
    // Every tile is where a pointer finds it.
    for (const tile of all(host, '.tile')) {
      const { x, y, width, height } = tile.getBoundingClientRect();
      const top = (host.renderRoot as ShadowRoot).elementFromPoint(x + width / 2, y + height / 2);
      expect(tile.contains(top), tile.textContent).toBe(true);
    }
    // The board clips its corners again.
    await keys(host, '{Escape}');
    expect(getComputedStyle(find(host, '.board') as HTMLElement).overflow).toBe('clip');
  });

  it('scrolls in a place that is lower, and stays in it', async () => {
    const host = await mountBoard({ fills: 420, width: 700 });
    await press(host, 'Figury');
    const box = palette(host) as HTMLElement;
    expect(boxOf(box).bottom).toBeLessThanOrEqual(boxOf(find(host, '.board')).bottom);
    expect(box.scrollHeight).toBeGreaterThan(box.clientHeight);
    await keys(host, '{End}');
    expect(boxOf(focused(host)).bottom).toBeLessThanOrEqual(boxOf(box).bottom + 1);
  });

  it('is one of the shapes where these are folded, on a phone too, in three columns', async () => {
    await boardWindow(390, 760);
    const host = await mountBoard({ width: 358 });
    await press(host, 'Otwórz tablicę');
    await press(host, 'Linie i figury');
    await press(host, 'Figury');
    expect(find(host, '[data-row="shapes"]')).toBeNull();
    const columns = new Set(all(host, '.tile').map((one) => Math.round(boxOf(one).left)));
    expect(columns.size).toBe(3);
    expect(boxOf(palette(host)).bottom).toBeLessThanOrEqual(boxOf(find(host, '[data-row="phone"]')).top);
    await press(host, 'Wielokąt');
    await finger(host, [100, 300], [260, 160]);
    expect(drawn(host)).toMatchObject([{ type: 'polygon', names: ['A', 'B', 'C', 'D', 'E'] }]);
  });

  it('comes with a module of its own, once', async () => {
    const host = await mountBoard();
    const sheets = (): number => (host.renderRoot as ShadowRoot).adoptedStyleSheets.length;
    const before = sheets();
    await press(host, 'Figury');
    const after = sheets();
    expect(after).toBeGreaterThan(before);
    await press(host, 'Kula');
    await click(host, [300, 200]);
    expect(sheets()).toBe(after);
  });
});

describe('drawing a figure', () => {
  const flat = (points: DrawingFigure['points'], more: Partial<DrawingFigure> = {}): DrawingFigure => ({
    type: 'polygon',
    points,
    ...more,
  });
  const ABCD = { names: ['A', 'B', 'C', 'D'], fill: true };

  it.each<[name: string, item: unknown]>([
    ['Trójkąt', { ...TRIANGLE, fill: true }],
    [
      'Trójkąt prostokątny',
      flat(
        [
          [100, 300],
          [300, 300],
          [100, 160],
        ],
        { names: ['A', 'B', 'C'], angles: ['90°'], fill: true },
      ),
    ],
    [
      'Równoległobok',
      flat(
        [
          [100, 300],
          [240, 300],
          [300, 160],
          [160, 160],
        ],
        ABCD,
      ),
    ],
    [
      'Trapez',
      flat(
        [
          [100, 300],
          [300, 300],
          [240, 160],
          [160, 160],
        ],
        ABCD,
      ),
    ],
    [
      'Wielokąt',
      {
        type: 'polygon',
        points: [
          [138, 300],
          [262, 300],
          [300, 213.5],
          [200, 160],
          [100, 213.5],
        ],
        names: ['A', 'B', 'C', 'D', 'E'],
        fill: true,
      },
    ],
    [
      'Wycinek koła',
      {
        type: 'sector',
        points: [
          [100, 300],
          [300, 300],
          [243, 160],
        ],
        fill: true,
      },
    ],
    [
      'Odcinek',
      flat(
        [
          [100, 300],
          [300, 160],
        ],
        { open: true, dots: true, names: ['A', 'B'] },
      ),
    ],
    [
      'Kąt',
      flat(
        [
          [300, 300],
          [100, 300],
          [250, 160],
        ],
        { open: true, angles: ['', 'α'] },
      ),
    ],
    [
      'Łamana',
      flat(
        [
          [100, 300],
          [160, 160],
          [220, 272],
          [300, 188],
        ],
        { open: true, dots: true, names: ['A', 'B', 'C', 'D'] },
      ),
    ],
    ['Prostopadłościan', { type: 'solid', kind: 'cuboid', at: [100, 160], size: [200, 140], fill: true }],
    ['Graniastosłup', { type: 'solid', kind: 'prism', at: [100, 160], size: [200, 140], fill: true }],
    ['Ostrosłup', { type: 'solid', kind: 'pyramid', at: [100, 160], size: [200, 140], fill: true }],
    ['Walec', { type: 'solid', kind: 'cylinder', at: [100, 160], size: [200, 140], fill: true }],
    ['Stożek', { type: 'solid', kind: 'cone', at: [100, 160], size: [200, 140], fill: true }],
    ['Kula', { type: 'solid', kind: 'sphere', at: [100, 160], size: [200, 140], fill: true }],
  ])(
    '%s goes from corner to corner, on the squares, and is picked with its labels open',
    async (name, item) => {
      const host = await holding(name);
      await drag(host, [103, 297], [297, 163]);
      expect(drawn(host)).toEqual([item]);
      expect(host.said).toEqual([`Dodano: ${name.toLocaleLowerCase('pl')}`]);
      expect([panel(host)?.ariaLabel, focused(host)]).toEqual(['Podpisy', fields(host)[0]]);
      expect(button(host, 'Zaznacz i przesuń').ariaPressed, 'the next press picks').toBe('true');
      await press(host, 'Cofnij');
      expect([host.value, panel(host)]).toEqual(['', null]);
    },
  );

  it('is of its usual size where a press puts it, on a line of the squares, and whole on the sheet', async () => {
    const host = await holding('Trójkąt');
    await click(host, [400, 200]);
    expect(drawn(host)[0]).toMatchObject({
      points: [
        [300, 280],
        [500, 280],
        [420, 140],
      ],
    });
    await keys(host, '{Escape}');
    await take(host, 'Trójkąt');
    // The labels stay on the sheet too.
    await click(host, [10, 10]);
    const [left, , top] = (drawn(host)[1] as DrawingFigure).points;
    expect([left?.[0], top?.[1]]).toEqual([40, 40]);
  });

  it('a point goes where the press is', async () => {
    const host = await holding('Punkt');
    await click(host, [203, 196]);
    expect(drawn(host)).toEqual([
      { type: 'polygon', points: [[200, 200]], open: true, dots: true, names: ['A'] },
    ]);
    expect(texts(host)).toEqual(['A']);
  });

  it('takes the next letters that no other figure has', async () => {
    const host = await holding('Odcinek', { items: [{ ...TRIANGLE, names: ['A', 'C', 'X'] }] });
    await drag(host, [500, 200], [640, 200]);
    expect(drawn(host).at(-1)).toMatchObject({ names: ['B', 'D'] });
  });

  it('is as wide as high with Shift, off the squares with Alt, and nothing with no height', async () => {
    const host = await holding('Prostopadłościan');
    await drag(host, [100, 300], [180, 240], 'Shift');
    await keys(host, '{Escape}');
    await take(host, 'Kula');
    await drag(host, [303, 297], [377, 221], 'Alt');
    await keys(host, '{Escape}');
    await take(host, 'Kula');
    await drag(host, [500, 300], [600, 300]);
    expect(drawn(host)).toMatchObject([
      { at: [100, 220], size: [80, 80] },
      { at: [303, 221], size: [74, 76] },
      // A drag along a line has no height: the figure has its usual size.
      { kind: 'sphere', size: [140, 140] },
    ]);
  });

  it('keeps room for its labels: the sheet stays as large as it was under the pointer', async () => {
    const host = await holding('Trójkąt');
    const view = (): string | null => find(host, 'svg.drawing')?.getAttribute('viewBox') ?? null;
    const before = view();
    const hand = new Pointer(host);
    await hand.down(300, 260);
    await hand.to([301, 259], [600, 100], [899, 2]);
    expect(view()).toBe(before);
    await hand.up();
    expect(drawn(host)).toMatchObject([
      {
        points: [
          [300, 260],
          [860, 260],
          [636, 40],
        ],
      },
    ]);
    // So does a corner that is pulled.
    await keys(host, '{Escape}');
    await drag(host, [636, 40], [2, 2]);
    expect((drawn(host)[0] as DrawingFigure).points[2]).toEqual([40, 40]);
  });

  it('is drawn in the look in hand, filled with its tint until told not to be', async () => {
    const host = await holding('Trapez');
    const tint = (): string | null | undefined => find(host, 'svg.drawing > g path')?.getAttribute('fill');
    expect(button(host, 'Wypełnienie').ariaPressed).toBe('true');
    await press(host, 'Czerwony');
    await press(host, 'Linia przerywana');
    await drag(host, [100, 300], [300, 160]);
    expect(drawn(host)).toMatchObject([{ color: 'red', dashed: true, fill: true }]);
    expect(tint()).toContain('var(--pen-red)');
    await press(host, 'Wypełnienie');
    expect(drawn(host)[0]).not.toHaveProperty('fill');
    await keys(host, '{Escape}');
    await take(host, 'Kula');
    expect(button(host, 'Wypełnienie').ariaPressed).toBe('false');
    await click(host, [500, 200]);
    expect(drawn(host).at(-1)).toEqual({
      type: 'solid',
      kind: 'sphere',
      color: 'red',
      at: [440, 140],
      size: [140, 140],
    });
    // The hidden lines of a solid are dashed as they are: nobody sets that.
    expect(() => button(host, 'Linia przerywana')).toThrow();
  });

  it('a rectangle and an ellipse can be filled too, and are not unless told', async () => {
    const host = await mountBoard();
    await press(host, 'Prostokąt');
    await drag(host, [100, 100], [200, 160]);
    await press(host, 'Wypełnienie');
    await drag(host, [300, 100], [400, 160]);
    await press(host, 'Koło i elipsa');
    await drag(host, [500, 100], [600, 160]);
    expect(drawn(host).map((item) => 'fill' in item && item.fill)).toEqual([false, true, true]);
  });

  it('by a finger opens its labels without the keyboard of the screen', async () => {
    const host = await holding('Trójkąt');
    await finger(host, [100, 300], [300, 160]);
    expect(drawn(host)).toEqual([{ ...TRIANGLE, fill: true }]);
    expect(focused(host)).toBe(panel(host));
  });

  it('one left on the way there is none', async () => {
    const host = await holding('Trójkąt');
    const hand = new Pointer(host);
    await hand.down(100, 300);
    await hand.to([101, 300], [300, 160]);
    expect(texts(host), 'drawn as it goes, with its letters').toEqual(['A', 'B', 'C']);
    await keys(host, '{Escape}');
    expect(texts(host)).toEqual([]);
    await hand.up();
    expect(host.value).toBe('');
  });
});

describe('a figure on the sheet', () => {
  it('is held by its corners, without a frame, and its labels go with them', async () => {
    const host = await mountBoard({ items: [{ ...TRIANGLE, angles: ['40°'] }] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [200, 300]);
    expect([all(host, '.grip').length, find(host, 'rect.picked')]).toEqual([3, null]);
    const at = (): number =>
      boxOf(all(host, 'svg.drawing text').find((one) => one.textContent === 'C') as Element).top;
    const before = at();
    await drag(host, [220, 160], [220, 80]);
    expect(drawn(host)).toEqual([
      {
        ...TRIANGLE,
        angles: ['40°'],
        points: [
          [100, 300],
          [300, 300],
          [220, 80],
        ],
      },
    ]);
    expect(before - at()).toBeCloseTo(80, -1);
    await press(host, 'Cofnij');
    expect(drawn(host)).toEqual([{ ...TRIANGLE, angles: ['40°'] }]);
  });

  it('is picked by a press on its lines or inside it, but for what has a line there', async () => {
    const LINE: DrawingItem = { type: 'line', from: [160, 270], to: [240, 270] };
    const host = await mountBoard({ items: [LINE, { ...TRIANGLE, fill: true }] });
    const grips = async (at: readonly [number, number]): Promise<number> => {
      await click(host, [600, 350]);
      await click(host, at);
      return all(host, '.grip').length;
    };
    await press(host, 'Zaznacz i przesuń');
    expect([await grips([200, 302]), await grips([210, 230]), await grips([200, 271])]).toEqual([3, 3, 2]);
    // Its corners are in a box: beside its lines, that is no part of it.
    expect(await grips([110, 180])).toBe(0);
  });

  it('keeps a side straight with Shift, and a sector its radius', async () => {
    const SECTOR: DrawingFigure = {
      type: 'sector',
      points: [
        [400, 300],
        [500, 300],
        [400, 200],
      ],
    };
    const host = await mountBoard({ items: [TRIANGLE, SECTOR] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [200, 300]);
    // From the corner before it: level.
    await drag(host, [300, 300], [360, 312], 'Shift');
    expect((drawn(host)[0] as DrawingFigure).points[1]).toEqual([360, 300]);
    await click(host, [500, 299]);
    await drag(host, [400, 200], [300, 300]);
    expect((drawn(host)[1] as DrawingFigure).points).toEqual([
      [400, 300],
      [500, 300],
      [300, 300],
    ]);
    // A wider one is as wide at both of its ends.
    await drag(host, [500, 300], [560, 300]);
    expect((drawn(host)[1] as DrawingFigure).points).toEqual([
      [400, 300],
      [560, 300],
      [240, 300],
    ]);
  });

  it('moves by whole squares, its labels no further than the sheet', async () => {
    const host = await mountBoard({ items: [TRIANGLE] });
    await press(host, 'Zaznacz i przesuń');
    await drag(host, [200, 300], [207, 208]);
    expect((drawn(host)[0] as DrawingFigure).points[0]).toEqual([100, 200]);
    await drag(host, [200, 200], [20, 200]);
    expect((drawn(host)[0] as DrawingFigure).points[0]).toEqual([40, 200]);
  });

  it('is copied, rubbed out by its lines and deleted as anything else', async () => {
    const host = await mountBoard({ items: [TRIANGLE] });
    await press(host, 'Zaznacz i przesuń');
    await click(host, [200, 300]);
    await press(host, 'Powiel');
    expect(drawn(host)).toMatchObject([TRIANGLE, { names: ['A', 'B', 'C'] }]);
    await press(host, 'Usuń');
    expect(drawn(host)).toEqual([TRIANGLE]);
    await press(host, 'Gumka');
    await drag(host, [200, 240], [210, 260]);
    expect(drawn(host), 'nothing is rubbed inside it').toEqual([TRIANGLE]);
    await drag(host, [200, 280], [200, 320]);
    expect(host.value).toBe('');
  });

  it('is only looked at once nothing changes any more', async () => {
    const host = await mountBoard({ items: [{ ...TRIANGLE, angles: ['', '75°'] }, CONE], locked: true });
    await vi.waitFor(() => expect(texts(host).toSorted()).toEqual(['75°', 'A', 'B', 'C']));
    await click(host, [200, 300]);
    expect([panel(host), all(host, '.grip')]).toEqual([null, []]);
  });
});

describe('the labels of a figure', () => {
  it('open by their button, a second press or Enter, and close by Done, Escape, Enter or a press beside', async () => {
    const host = await mountBoard({ items: [TRIANGLE] });
    const closed = (): void => {
      expect([panel(host), focused(host), all(host, '.grip').length]).toEqual([
        null,
        find(host, '.sheet'),
        3,
      ]);
    };
    await press(host, 'Zaznacz i przesuń');
    await click(host, [200, 300]);
    await press(host, 'Podpisy');
    expect(focused(host)).toBe(field(host, 'Wierzchołek 1'));
    await press(host, 'Gotowe');
    closed();
    await keys(host, '{Enter}');
    expect(focused(host)).toBe(field(host, 'Wierzchołek 1'));
    await keys(host, '{Enter}');
    closed();
    await click(host, [600, 380]);
    await click(host, [150, 300]);
    await click(host, [150, 300]);
    expect(panel(host)).not.toBeNull();
    await keys(host, '{Escape}');
    closed();
    await press(host, 'Podpisy');
    await click(host, [600, 380]);
    expect([panel(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
    expect(host.reported).toEqual([]);
  });

  it('are drawn as they are typed, one step to undo for each, and an empty field draws nothing', async () => {
    const host = await opened(TRIANGLE);
    await type(host, 'Wierzchołek 2', 'P');
    await type(host, 'Kąt P', '75');
    await type(host, 'Bok AP', 'a = 6');
    expect(drawn(host)).toEqual([
      { ...TRIANGLE, names: ['A', 'P', 'C'], angles: ['', '75°'], sides: ['a = 6'] },
    ]);
    expect(texts(host)).toEqual(expect.arrayContaining(['A', 'P', 'C', '75°', 'a = 6']));
    await type(host, 'Wierzchołek 3', '');
    expect(drawn(host)[0]).toMatchObject({ names: ['A', 'P'] });
    expect(texts(host)).not.toContain('C');
    for (const names of [
      ['A', 'P', 'C'],
      ['A', 'P', 'C'],
      ['A', 'P', 'C'],
      ['A', 'B', 'C'],
    ]) {
      await press(host, 'Cofnij');
      expect(drawn(host)[0]).toMatchObject({ names });
    }
    expect([drawn(host), panel(host)]).toEqual([[TRIANGLE], expect.anything()]);
  });

  it('a number alone is an angle in degrees, however its field is left; other words stay as they are', async () => {
    const host = await opened(TRIANGLE);
    const angles = (): unknown => (drawn(host)[0] as DrawingFigure).angles;
    await type(host, 'Kąt A', '40');
    expect(angles(), 'not before it is typed').toEqual(['40']);
    await keys(host, '{Tab}');
    expect(angles()).toEqual(['40°']);
    await type(host, 'Kąt B', '22,5');
    await keys(host, '{Enter}');
    expect(angles()).toEqual(['40°', '22,5°']);
    await keys(host, '{Enter}');
    await type(host, 'Kąt C', '7');
    await keys(host, '{Escape}');
    expect(angles()).toEqual(['40°', '22,5°', '7°']);
    await keys(host, '{Enter}');
    await type(host, 'Kąt A', '2x');
    await type(host, 'Kąt B', '?');
    await type(host, 'Bok AB', '6');
    await press(host, 'Gotowe');
    expect(drawn(host)[0]).toMatchObject({ angles: ['2x', '?', '7°'], sides: ['6'] });
  });

  it('get the signs many keyboards have no key for, where one types', async () => {
    const host = await opened(TRIANGLE);
    await type(host, 'Kąt C', '2');
    await press(host, 'Alfa');
    expect([focused(host), drawn(host)]).toEqual([
      field(host, 'Kąt C'),
      [{ ...TRIANGLE, angles: ['', '', '2α'] }],
    ]);
    await userEvent.click(field(host, 'Bok BC'));
    await press(host, 'Pierwiastek');
    await keys(host, '3');
    expect(drawn(host)[0]).toMatchObject({ sides: ['', '√3'] });
  });

  it('have a field for each thing there is to name', async () => {
    const SECTOR: DrawingItem = {
      type: 'sector',
      points: [
        [400, 300],
        [500, 300],
        [400, 200],
      ],
    };
    const open = (points: DrawingFigure['points'], dots = false): DrawingItem => ({
      type: 'polygon',
      points,
      open: true,
      ...(dots ? { dots } : {}),
    });
    const [a, b, c, d] = [
      [100, 300],
      [200, 200],
      [300, 300],
      [400, 200],
    ] as const;
    const said = new Map<string, readonly string[]>();
    for (const [name, item] of Object.entries<DrawingItem>({
      point: open([a], true),
      segment: open([a, b], true),
      angle: open([a, b, c]),
      broken: open([a, b, c, d], true),
      sector: SECTOR,
      cuboid: { type: 'solid', kind: 'cuboid', at: [100, 100], size: [200, 140] },
      cylinder: { type: 'solid', kind: 'cylinder', at: [100, 100], size: [100, 140] },
    })) {
      const host = await opened(item);
      said.set(
        name,
        all(host, '.of').flatMap((group) => {
          const inputs = [...group.querySelectorAll<HTMLInputElement>('.label')];
          if (inputs.length === 0) return [];
          return [`${group.ariaLabel ?? '-'}: ${inputs.map((one) => one.ariaLabel).join(', ')}`];
        }),
      );
      host.remove();
    }
    expect(Object.fromEntries(said)).toEqual({
      point: ['-: Nazwa'],
      segment: ['Punkty: Punkt 1, Punkt 2', '-: Długość'],
      angle: ['Punkty: Punkt 1, Punkt 2, Punkt 3', '-: Kąt', 'Ramiona: Ramię AB, Ramię BC'],
      broken: [
        'Punkty: Punkt 1, Punkt 2, Punkt 3, Punkt 4',
        'Kąty: Kąt B, Kąt C',
        'Boki: Bok AB, Bok BC, Bok CD',
      ],
      sector: ['Punkty: Punkt 1, Punkt 2, Punkt 3', '-: Kąt', 'Wymiary: Bok AB, Łuk BC, Bok CA'],
      cuboid: [
        `Wierzchołki: ${Array.from({ length: 8 }, (_, i) => `Wierzchołek ${i + 1}`).join(', ')}`,
        'Wymiary: długość, szerokość, wysokość',
      ],
      cylinder: ['Wymiary: promień, wysokość'],
    });
  });

  it('go with corners more or fewer: a regular figure stays so, and a new corner gets a letter', async () => {
    const host = await holding('Wielokąt');
    await click(host, [400, 200]);
    const points = (): DrawingFigure['points'] => (drawn(host)[0] as DrawingFigure).points;
    await press(host, 'Dodaj wierzchołek');
    expect(find(host, '.stepper .name')?.textContent).toBe('6');
    expect(drawn(host)[0]).toMatchObject({ names: ['A', 'B', 'C', 'D', 'E', 'F'] });
    const sides = points().map(([x, y], i, every) => {
      const [nx, ny] = every[(i + 1) % every.length] as readonly [number, number];
      return Math.hypot(nx - x, ny - y);
    });
    // The five corners were in a box a little wider than high: so are the six.
    expect(Math.max(...sides) / Math.min(...sides)).toBeLessThan(1.05);
    for (let i = 0; i < 6; i++) await press(host, 'Dodaj wierzchołek');
    expect([points().length, button(host, 'Dodaj wierzchołek').ariaDisabled]).toEqual([12, 'true']);
    for (let i = 0; i < 9; i++) await press(host, 'Usuń ostatni wierzchołek');
    expect([points().length, button(host, 'Usuń ostatni wierzchołek').ariaDisabled]).toEqual([3, 'true']);
    expect(drawn(host)[0]).toMatchObject({ names: ['A', 'B', 'C'] });
  });

  it('a figure that is not regular keeps its corners, and a broken line goes on', async () => {
    const host = await opened(TRIANGLE);
    await press(host, 'Dodaj wierzchołek');
    const { points } = drawn(host)[0] as DrawingFigure;
    expect(points.slice(0, 3)).toEqual(TRIANGLE.points);
    // Out of the side it stands in.
    const [x, y] = points[3] as readonly [number, number];
    expect(x + y).toBeLessThan(390);
    host.remove();
    const line = await opened({
      type: 'polygon',
      open: true,
      dots: true,
      points: [
        [100, 300],
        [160, 200],
        [220, 260],
      ],
    });
    await press(line, 'Dodaj punkt');
    expect((drawn(line)[0] as DrawingFigure).points[3]).toEqual([280, 160]);
    await press(line, 'Usuń ostatni punkt');
    await press(line, 'Usuń ostatni punkt');
    expect(button(line, 'Usuń ostatni punkt').ariaDisabled).toBe('true');
  });

  it('stay in reach while the figure is moved, pulled and restyled', async () => {
    const host = await opened(TRIANGLE);
    await drag(host, [220, 160], [220, 100]);
    await drag(host, [200, 300], [240, 300]);
    await press(host, 'Niebieski');
    expect(drawn(host)).toEqual([
      {
        ...TRIANGLE,
        color: 'blue',
        points: [
          [140, 300],
          [340, 300],
          [260, 100],
        ],
      },
    ]);
    expect(panel(host)).not.toBeNull();
    await press(host, 'Usuń');
    expect([panel(host), host.value]).toEqual([null, '']);
  });
});

describe('by the keyboard alone', () => {
  it('a figure is taken, put, labelled, and pulled by its corners', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, 'f', '{Enter}', '{ArrowRight}', ...Array(10).fill('{ArrowDown}'), ' ');
    expect(host.said.at(-1)).toBe('Początek. Strzałki prowadzą dalej, spacja kończy.');
    await keys(host, ...Array(2).fill('{Shift>}{ArrowRight}{/Shift}'), ...Array(5).fill('{ArrowUp}'));
    expect(texts(host)).toEqual(['A', 'B', 'C']);
    await keys(host, ' ');
    const points = (): DrawingFigure['points'] => (drawn(host)[0] as DrawingFigure).points;
    expect(points()).toEqual([
      [80, 280],
      [280, 280],
      [200, 180],
    ]);
    expect([host.said.at(-1), focused(host)]).toEqual(['Dodano: trójkąt', field(host, 'Wierzchołek 1')]);
    await keys(host, 'K', '{Escape}');
    host.said.length = 0;
    await keys(host, ' ', ' ', ' ', '{ArrowUp}', '{ArrowUp}');
    expect(host.said).toEqual(['Punkt 1 z 3', 'Punkt 2 z 3', 'Punkt 3 z 3', 'Kratka 10, 8', 'Kratka 10, 7']);
    expect(all(host, '.grip[data-held]')).toHaveLength(1);
    expect(points()[2]).toEqual([200, 140]);
    await keys(host, '{Control>}z{/Control}');
    expect(points()[2], 'presses in a row are one step').toEqual([200, 180]);
    expect(drawn(host)[0]).toMatchObject({ names: ['K', 'B', 'C'] });
  });

  it('after the last corner the arrows move the whole of it again, and Escape lets go', async () => {
    const host = await mountBoard({ items: [TRIANGLE] });
    await vi.waitFor(() => expect(texts(host)).toHaveLength(3));
    await onSheet(host);
    await keys(host, '{Control>}a{/Control}', ' ', ' ', ' ', ' ');
    expect(host.said.at(-1)).toBe('Cały element');
    await keys(host, '{ArrowRight}');
    expect((drawn(host)[0] as DrawingFigure).points[0]).toEqual([120, 300]);
    await keys(host, ' ', '{Escape}');
    expect([all(host, '.grip'), find(host, 'dialog')]).toEqual([[], null]);
  });

  it('twice in one place puts one of its usual size, and a point goes at once', async () => {
    const host = await mountBoard();
    await onSheet(host);
    await keys(host, 'f', '{End}', '{Enter}', ...Array(3).fill('{Shift>}{ArrowDown}{/Shift}'), ' ', ' ');
    expect(drawn(host)).toMatchObject([{ kind: 'sphere', size: [140, 140] }]);
    await keys(host, '{Escape}', '{Escape}', 'f', '{Home}', '{ArrowDown}', '{Enter}', ' ');
    expect(drawn(host).at(-1)).toMatchObject({ type: 'polygon', points: [expect.anything()], names: ['A'] });
  });

  it('its labels are gone through with Tab, one stop for each row of buttons', async () => {
    const host = await opened(TRIANGLE);
    const stops: string[] = [];
    for (let i = 0; i < 11; i++) {
      await userEvent.tab();
      const at = focused(host) as HTMLElement;
      stops.push(at.closest<HTMLElement>('[data-row]')?.dataset.row ?? (at.ariaLabel as string));
    }
    expect(stops).toEqual([
      'Wierzchołek 2',
      'Wierzchołek 3',
      'Kąt A',
      'Kąt B',
      'Kąt C',
      'Bok AB',
      'Bok BC',
      'Bok CA',
      'signs',
      'corners',
      'panel',
    ]);
    await keys(host, '{Enter}');
    expect([panel(host), focused(host)]).toEqual([null, find(host, '.sheet')]);
  });
});

describe('for everyone', () => {
  it('has no fault axe finds, targets as large as a finger and letters one can read', async () => {
    const host = await mountBoard({ items: [TRIANGLE, CONE] });
    await press(host, 'Figury');
    await expectNoSeriousViolations(host);
    expectTargetSizes(host);
    expectReadableText(host);
    await press(host, 'Trójkąt');
    await click(host, [700, 300]);
    await expectNoSeriousViolations(host);
    expectTargetSizes(host);
    expectReadableText(host);
  });

  it.each([
    [390, 760],
    [320, 640],
  ])('on a phone of %i by %i px has its labels in reach, over what is drawn', async (width, height) => {
    await boardWindow(width, height);
    const host = await mountBoard({ width: width - 32 });
    await press(host, 'Otwórz tablicę');
    await press(host, 'Linie i figury');
    await press(host, 'Figury');
    await expectNoSeriousViolations(host);
    expectTargetSizes(host);
    await press(host, 'Trójkąt');
    await touch(host, 'touchStart', [160, 160]);
    await touch(host, 'touchEnd');
    const [dock, view] = [boxOf(panel(host)), boxOf(find(host, '.view'))];
    expect([dock.bottom, dock.top >= view.bottom - 1]).toEqual([window.innerHeight, true]);
    for (const one of fields(host)) {
      const { left, right } = boxOf(one);
      expect([left >= 0, right <= width]).toEqual([true, true]);
    }
    // All of the figure is over the panel.
    const drawing = all(host, 'svg.drawing text').map((one) => boxOf(one).bottom);
    expect(Math.max(...drawing)).toBeLessThan(dock.top);
    await expectNoSeriousViolations(host);
    expectTargetSizes(host);
  });

  it('reads from the right where the page does, the sheet as ever', async () => {
    const host = await mountBoard({ dir: 'rtl', lang: 'en' });
    await press(host, 'Figures');
    const [first, second] = all(host, '.tile').map((one) => boxOf(one).left) as [number, number];
    expect(first).toBeGreaterThan(second);
    await press(host, 'Triangle');
    await click(host, [400, 200]);
    const [a, b] = fields(host).map((one) => boxOf(one).left) as [number, number];
    expect(a).toBeGreaterThan(b);
    const [left, right] = all(host, 'svg.drawing text').map((one) => boxOf(one).left) as [number, number];
    expect(left).toBeLessThan(right);
    // Numbers and signs are written from the left on any page, a minus before its number.
    const written = [...fields(host), ...all(host, '.signs > .tool')];
    expect(new Set(written.map((one) => getComputedStyle(one).direction))).toEqual(new Set(['ltr']));
  });
});
