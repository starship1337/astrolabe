import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type DrawingItem,
  drawItem,
  drawingBox,
  drawingPictureBox,
  drawPaper,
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
  const look = { color, thick: flag };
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
        fc.record({ type: fc.constantFrom('rect', 'ellipse'), dashed: flag, ...look }, only('type')),
      )
      .map(([at, size, rest]) => ({ at, size, ...rest })),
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

describe('what a drawing looks like', () => {
  const inks = { ink: 'I', blue: 'B', red: 'R', green: 'G' };
  const drawn = (item: DrawingItem) => drawItem(item, inks) as Exclude<MathNode, string>;

  it('draws every item with attributes alone', () => {
    const [rect, diagonal, length] = items(DRAWINGS.garden) as [DrawingItem, DrawingItem, DrawingItem];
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
    const formula = drawn(items(DRAWINGS.garden)[4] as DrawingItem);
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
