import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  DRAWING_SOLIDS,
  type DrawingAxes,
  type DrawingItem,
  drawItem,
  drawingBox,
  drawingPictureBox,
  drawnBox,
  drawPaper,
  isFigure,
  piText,
  readDrawing,
  writeDrawing,
} from './drawing.js';
import type { MathNode } from './formula.js';
import { BROKEN, DRAWINGS, LOOSE } from './testing/drawings.js';

const items = (value: string): readonly DrawingItem[] => readDrawing(value) ?? [];

/** What a board may put on a sheet, and more: whatever a hand, a paste or a script brings. */
const anyItem: fc.Arbitrary<DrawingItem> = (() => {
  const unit = fc.oneof(fc.double({ min: -500, max: 2000, noNaN: true }), fc.double({ noNaN: true }));
  const point = fc.tuple(unit, unit);
  const color = fc.constantFrom('ink', 'blue', 'red', 'green');
  const flag = fc.boolean();
  const text = fc.oneof(
    fc.string({ unit: 'binary', maxLength: 40 }),
    fc.constantFrom('24 m', 'a\tb', '\n', 'ą🌳'),
  );
  const only = <K extends string>(...requiredKeys: K[]) => ({ requiredKeys });
  // On lines of the squares, and anywhere.
  const axis = fc.oneof(
    fc
      .record({
        first: fc.integer({ min: -1e5, max: 1e5 }),
        count: fc.integer({ min: 1, max: 24 }),
        square: fc.constantFrom(0.001, 0.2, 0.5, 1, 5000),
      })
      .map(({ first, count, square }) => ({ from: first * square, to: (first + count) * square, square })),
    fc
      .record({
        first: fc.integer({ min: -30, max: 30 }),
        count: fc.integer({ min: 1, max: 24 }),
        square: fc.constantFrom(1 / 12, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 1, 2),
      })
      .map(({ first, count, square }) => ({
        from: first * square,
        to: (first + count) * square,
        square,
        pi: true,
      })),
    fc.record({ from: unit, to: unit, square: unit, pi: flag }, only('from', 'to', 'square')),
  );
  const look = { color, thick: flag };
  const number = fc.oneof(
    unit,
    fc.integer({ min: -30, max: 30 }).map((k) => (k * Math.PI) / 12),
  );
  const graph = fc.record(
    {
      latex: text,
      color,
      points: fc.array(fc.tuple(number, number), { maxLength: 30 }),
      curve: flag,
      from: number,
      to: number,
      ends: fc.tuple(fc.constantFrom('full', 'empty', 'none'), fc.constantFrom('full', 'empty', 'none')),
      unnamed: flag,
    },
    only('latex'),
  );
  const labels = fc.array(fc.oneof(text, fc.constantFrom('', 'A', '90°')), { maxLength: 14 });
  const figure = { names: labels, sides: labels, fill: flag, ...look };
  return fc.oneof(
    fc
      .tuple(fc.array(point, { minLength: 1, maxLength: 8 }), fc.record(look, { requiredKeys: [] }))
      .map(([points, rest]) => ({ type: 'pen', points, ...rest })),
    fc
      .tuple(
        point,
        point,
        fc.record({ type: fc.constantFrom('line', 'arrow'), dashed: flag, ...look }, only('type')),
      )
      .map(([from, to, rest]) => ({ from, to, ...rest })),
    fc
      .tuple(
        point,
        point,
        fc.record(
          { type: fc.constantFrom('rect', 'ellipse'), fill: flag, dashed: flag, ...look },
          only('type'),
        ),
      )
      .map(([at, size, rest]) => ({ at, size, ...rest })),
    fc
      .tuple(
        fc.array(point, { maxLength: 14 }),
        fc.record(
          {
            type: fc.constantFrom('polygon', 'sector'),
            angles: labels,
            open: flag,
            dots: flag,
            dashed: flag,
            ...figure,
          },
          only('type'),
        ),
      )
      .map(([points, rest]) => ({ points, ...rest })),
    fc
      .tuple(point, point, fc.record({ kind: fc.constantFrom(...DRAWING_SOLIDS), ...figure }, only('kind')))
      .map(([at, size, rest]) => ({ type: 'solid', at, size, ...rest })),
    fc
      .tuple(point, text, fc.record({ size: point, color, large: flag, bold: flag }, { requiredKeys: [] }))
      .map(([at, words, rest]) => ({ type: 'text', at, text: words, ...rest })),
    fc
      .tuple(
        point,
        text,
        fc.record(
          { size: point, color, large: flag, notation: fc.constantFrom('maths', 'chemistry') },
          { requiredKeys: [] },
        ),
      )
      .map(([at, latex, rest]) => ({ type: 'formula', at, latex, ...rest })),
    fc
      .tuple(
        point,
        axis,
        fc.record(
          { y: axis, fixed: flag, plain: flag, graphs: fc.array(graph, { maxLength: 6 }) },
          { requiredKeys: [] },
        ),
      )
      .map(([at, x, rest]) => ({ type: 'axes', at, x, ...rest })),
  ) as fc.Arbitrary<DrawingItem>;
})();

describe('a drawing as an answer', () => {
  it.each(Object.entries(DRAWINGS))('%s reads and writes back as it was', (_name, value) => {
    expect(readDrawing(value)).not.toBeNull();
    expect(writeDrawing(items(value))).toBe(value);
  });

  it.each(LOOSE)('takes %s', (_name, given, written) => {
    expect(writeDrawing(items(given))).toBe(written);
  });

  it.each(BROKEN)('%s is no answer', (_name, value) => {
    expect(readDrawing(value)).toBeNull();
  });

  it('is empty without anything on the sheet', () => {
    expect(writeDrawing([])).toBe('');
    // Nothing of these shows: a text of spaces, a formula of control characters.
    expect(
      writeDrawing([
        { type: 'text', at: [0, 0], text: ' \n' },
        { type: 'formula', at: [0, 0], latex: '\u0007' },
      ]),
    ).toBe('');
  });

  it('keeps what is typed or pasted in a form every reader takes', () => {
    const text = (words: string) => items(writeDrawing([{ type: 'text', at: [0, 0], text: words }]))[0];
    expect(text('a\tb\u0000c\r\nd')).toMatchObject({ text: 'a  bc\nd' });
    expect(text('🌳'.repeat(1001))).toMatchObject({ text: '🌳'.repeat(1000) });
    expect(text(`x${'🌳'.repeat(1000)}`)).toMatchObject({ text: `x${'🌳'.repeat(999)}` });
    expect(items(writeDrawing([{ type: 'formula', at: [0, 0], latex: 'x=1\ny=2' }]))[0]).toMatchObject({
      latex: 'x=1 y=2',
    });
  });

  it('reads back whatever is written, and the same again', () => {
    fc.assert(
      fc.property(fc.array(anyItem, { maxLength: 6 }), (list) => {
        const value = writeDrawing(list);
        if (value === '') return;
        expect(readDrawing(value)).not.toBeNull();
        expect(writeDrawing(items(value))).toBe(value);
      }),
    );
  });

  it('never throws, whatever a client sends', () => {
    fc.assert(
      fc.property(
        fc.oneof(
          fc.string(),
          fc.json(),
          fc.jsonValue().map((v) => JSON.stringify(v)),
        ),
        (value) => {
          expect(readDrawing(value)).toBeNull();
        },
      ),
    );
  });
});

describe('axes in a value', () => {
  const axes = (value: string) => items(value).find((item) => item.type === 'axes') as DrawingAxes;

  it('says the second version only where there are some, and the third where one has more', () => {
    const format = (value: string) => (JSON.parse(value) as { format: string }).format;
    expect(Object.values(DRAWINGS).map(format)).toEqual([
      ...Array(4).fill('drawing/1'),
      ...Array(3).fill('drawing/2'),
      ...Array(8).fill('drawing/3'),
    ]);
    const without = items(DRAWINGS.lines).filter(({ type }) => type !== 'axes');
    expect(format(writeDrawing(without))).toBe('drawing/1');
    const lines = axes(DRAWINGS.lines);
    const of = (change: Partial<DrawingAxes>) => format(writeDrawing([{ ...lines, ...change }]));
    // Off again, whatever made it the third is gone from the value.
    expect(of({ plain: false, graphs: [{ latex: 'x', unnamed: false, ends: ['full', 'full'] }] })).toBe(
      'drawing/2',
    );
    expect(of({ plain: true })).toBe('drawing/3');
    expect(of({ graphs: [{ latex: 'x', from: 0 }] })).toBe('drawing/3');
  });

  it('reads units of pi as multiples of it', () => {
    expect(axes(DRAWINGS.wave).x).toEqual({ from: -4 / 3, to: 4 / 3, square: 1 / 6, pi: true });
    expect(axes(DRAWINGS.wave).y).toEqual({ from: -2, to: 2, square: 0.5 });
    expect([0, 1, -1, 2, 0.5, -1.5, 1 / 12, 5 / 12, 8 / 12, -40].map(piText)).toEqual([
      '0',
      'pi',
      '-pi',
      '2pi',
      'pi/2',
      '-3pi/2',
      'pi/12',
      '5pi/12',
      '2pi/3',
      '-40pi',
    ]);
  });

  it('leaves out graphs with nothing typed, and what no sheet shows', () => {
    const lines = axes(DRAWINGS.lines);
    const typed = (graphs: DrawingAxes['graphs'] & object) =>
      axes(writeDrawing([{ ...lines, graphs }])).graphs?.map(({ latex }) => latex);
    expect(typed([{ latex: '' }, { latex: 'y=x' }, { latex: '\u0007' }])).toEqual(['y=x']);
    expect(typed([{ latex: ' ' }])).toBeUndefined();
    expect(typed('abcdef'.split('').map((latex) => ({ latex })))).toEqual(['a', 'b', 'c', 'd']);
    expect(writeDrawing([{ ...lines, x: { from: 0, to: 0.3, square: 0.2 } }])).toBe('');
  });

  it('are ten at most, whoever writes it', () => {
    const lines = axes(DRAWINGS.lines);
    const value = writeDrawing(Array(12).fill(lines));
    expect(items(value)).toHaveLength(10);
    const { format, items: ten } = JSON.parse(value) as { format: string; items: unknown[] };
    expect(readDrawing(JSON.stringify({ format, items: [...ten, ten[0]] }))).toBeNull();
  });
});

describe('the box of what is drawn', () => {
  it('has the head of an arrow and the round of a line through few points in it', () => {
    const [from, to] = [
      [100, 100],
      [200, 100],
    ] as const;
    expect(drawnBox({ type: 'line', from, to })).toEqual({ x: 100, y: 100, width: 100, height: 0 });
    const thin = drawnBox({ type: 'arrow', from, to });
    const thick = drawnBox({ type: 'arrow', from, to, thick: true });
    expect([thin.x, thin.width, Math.round(thin.y), Math.round(thin.height)]).toEqual([100, 100, 94, 11]);
    expect([thick.x, thick.width, Math.round(thick.y), Math.round(thick.height)]).toEqual([100, 100, 92, 16]);
    // Down one side of a cup, across its bottom and up the other: the line goes on past the corners.
    const cup = [
      [0, 0],
      [0, 60],
      [60, 60],
      [60, 0],
    ] as const;
    expect(drawnBox({ type: 'pen', points: cup })).toEqual({ x: -10, y: 0, width: 80, height: 70 });
    expect(drawnBox({ type: 'pen', points: [[5, 7]] })).toEqual({ x: 5, y: 7, width: 0, height: 0 });
  });
});

describe('what a drawing looks like', () => {
  const inks = { ink: 'I', blue: 'B', red: 'R', green: 'G' };
  type Shape = Parameters<typeof drawItem>[0];
  const drawn = (item: Shape) => drawItem(item, inks) as Exclude<MathNode, string>;

  it('draws every item with attributes alone', () => {
    const [rect, diagonal, length] = items(DRAWINGS.garden) as [Shape, Shape, Shape];
    const line = {
      fill: 'none',
      'stroke-width': '2.25',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    };
    expect(drawn(rect)).toEqual({
      tag: 'rect',
      attrs: { x: '40', y: '60', width: '240', height: '100', stroke: 'I', ...line },
      children: [],
    });
    expect(drawn(diagonal)).toEqual({
      tag: 'path',
      attrs: { d: 'M40 160L280 60', stroke: 'R', 'stroke-dasharray': '5.9 6.3', ...line },
      children: [],
    });
    expect(drawn(length)).toEqual({
      tag: 'text',
      attrs: { 'font-size': '20', 'font-weight': '600', fill: 'I' },
      children: [{ tag: 'tspan', attrs: { x: '140', y: '48' }, children: ['24 m'] }],
    });
    fc.assert(
      fc.property(anyItem, (item) => {
        // Axes: graph.test.ts. Figures and solids: figure.test.ts.
        if (item.type === 'axes' || isFigure(item)) return;
        const names = (node: MathNode): string[] =>
          typeof node === 'string' ? [] : [...Object.keys(node.attrs), ...node.children.flatMap(names)];
        expect(names(drawn(item)).filter((name) => name === 'style' || name.startsWith('on'))).toEqual([]);
      }),
    );
  });

  it('points an arrow at its end, its head never dashed', () => {
    const arrow = drawn({ type: 'arrow', from: [0, 0], to: [100, 0], dashed: true });
    expect(arrow.children).toEqual([
      { tag: 'path', attrs: { d: 'M0 0L100 0', 'stroke-dasharray': '5.9 6.3' }, children: [] },
      { tag: 'path', attrs: { d: 'M88.2 -5.5L100 0L88.2 5.5' }, children: [] },
    ]);
  });

  it('draws a stroke through its points, and one point as a dot', () => {
    const d = (points: readonly (readonly [number, number])[]) => drawn({ type: 'pen', points }).attrs.d;
    expect(d([[64, 18]])).toBe('M64 18h.01');
    const path = d([
      [0, 0],
      [30, 0],
      [30, 30],
    ]);
    expect(path).toMatch(/^M0 0C.* 30 0C.* 30 30$/);
  });

  it('keeps the spaces that line words up', () => {
    const { children } = drawn({ type: 'text', at: [0, 0], text: '  a   b\nc' });
    expect(children.map((line) => (typeof line === 'string' ? line : line.children[0]))).toEqual([
      '\u00A0 a\u00A0\u00A0 b',
      'c',
    ]);
  });

  it('draws a formula as MathML in its box', () => {
    const formula = drawn(items(DRAWINGS.garden)[4] as Shape);
    expect(formula.tag).toBe('foreignObject');
    expect(formula.attrs).toMatchObject({ x: '40', y: '200', width: '142.5', height: '28', color: 'I' });
    expect(formula.children).toHaveLength(1);
    expect((formula.children[0] as { tag: string }).tag).toBe('math');
  });

  it('measures boxes, and guesses a text nobody measured', () => {
    expect(items(DRAWINGS.garden).map(drawingBox)).toEqual([
      { x: 40, y: 60, width: 240, height: 100 },
      { x: 40, y: 60, width: 240, height: 100 },
      { x: 140, y: 28, width: 48, height: 26 },
      { x: 292, y: 97, width: 48, height: 26 },
      { x: 40, y: 200, width: 142.5, height: 28 },
      { x: 40, y: 240, width: 58, height: 28 },
    ]);
    expect(drawingBox({ type: 'text', at: [10, 10], text: '24 m\n10 m' })).toEqual({
      x: 10,
      y: 10,
      width: 48,
      height: 52,
    });
    expect(drawingBox({ type: 'pen', points: [[5, 5]] })).toEqual({ x: 5, y: 5, width: 0, height: 0 });
  });

  it('measures axes with their arrowheads, letters and numbers', () => {
    const box = (value: string) => drawingBox(items(value)[0] as DrawingItem);
    // Four squares to the left and twelve to the right; four down and twelve up.
    expect(box(DRAWINGS.lines)).toEqual({ x: 10, y: 10, width: 380, height: 360 });
    // Breaks: nothing of the axes to the left of the crossing and below it but the numbers.
    expect(box(DRAWINGS.people)).toEqual({ x: 28, y: -10, width: 262, height: 296 });
  });

  it('lays a picture a square from the corner, never larger than the sheet of a page', () => {
    expect(drawingPictureBox(300, 200)).toEqual({ x: 20, y: 20, width: 300, height: 200 });
    expect(drawingPictureBox(1400, 700)).toEqual({ x: 20, y: 20, width: 700, height: 350 });
    expect(drawingPictureBox(600, 1120)).toEqual({ x: 20, y: 20, width: 300, height: 560 });
  });

  it('rules the paper on the squares things snap to', () => {
    const d = (paper: 'squares' | 'lines' | 'dots') =>
      (drawPaper(paper, 60, 90, 'grey') as Exclude<MathNode, string>).attrs.d;
    expect(drawPaper('plain', 60, 90, 'grey')).toBeNull();
    expect(d('squares')).toBe('M0 20H60M0 40H60M0 60H60M0 80H60M20 0V90M40 0V90');
    expect(d('lines')).toBe('M0 40H60M0 80H60');
    expect(d('dots')).toBe('M20 20H60M20 40H60M20 60H60M20 80H60');
  });
});

describe('the reference on drawings', () => {
  const page = new URL('../../../apps/docs/src/content/docs/reference/drawings.md', import.meta.url);
  const values = [...readFileSync(page, 'utf8').matchAll(/^```json\n(.*?)^```$/gms)].map(([, json]) =>
    JSON.parse(json as string),
  );

  it.each(['drawing/1', 'drawing/2', 'drawing/3'])(
    'has a value of %s that says no later version than it needs',
    (format) => {
      const [value, ...others] = values.filter((one) => one.format === format);
      expect(others).toEqual([]);
      const read = items(JSON.stringify(value));
      expect(read).toHaveLength(value.items.length);
      expect(JSON.parse(writeDrawing(read)).format).toBe(format);
    },
  );
});
