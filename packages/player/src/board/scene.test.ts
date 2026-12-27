import type {
  DrawingAxes,
  DrawingBox,
  DrawingFigure,
  DrawingItem,
  DrawingPoint,
  DrawingSolid,
} from '@astl/core/drawing';
import { figureMeets } from '@astl/core/figure';
import { describe, expect, it } from 'vitest';
import {
  backOn,
  bodyOf,
  boxAround,
  boxBetween,
  distance,
  endsOf,
  evenCorner,
  gripsOf,
  heldOf,
  itemAt,
  itemsIn,
  keepOn,
  labelRoom,
  meets,
  moveItem,
  onSheet,
  overlap,
  sheetInPlace,
  sheetInWindow,
  sheetOnPage,
  simplify,
  snap,
  squaresOf,
  straightEnd,
  stretchItem,
} from './scene.js';

const rect: DrawingItem = { type: 'rect', at: [40, 40], size: [100, 60] };
const ellipse: DrawingItem = { type: 'ellipse', at: [40, 40], size: [100, 60] };
const long: DrawingItem = { type: 'ellipse', at: [0, 0], size: [600, 80] };
const line: DrawingItem = { type: 'line', from: [0, 0], to: [100, 100], dashed: true };
const arrow: DrawingItem = { type: 'arrow', from: [20, 200], to: [120, 200], color: 'red' };
const pen: DrawingItem = {
  type: 'pen',
  points: [
    [200, 20],
    [220, 40],
    [240, 20],
  ],
};
const dot: DrawingItem = { type: 'pen', points: [[300, 300]] };
const text: DrawingItem = { type: 'text', at: [300, 40], text: '24 m', size: [48, 26] };
const formula: DrawingItem = { type: 'formula', at: [300, 100], latex: 'c=26', size: [60, 28] };
const five = { from: -5, to: 5, square: 1 };
/** From 670 to 930, down from 170 to 410: 100 units each way, room for an arrow and a letter past two of the ends. */
const axes: DrawingAxes = { type: 'axes', at: [800, 300], x: five, y: five };
const triangle: DrawingFigure = {
  type: 'polygon',
  points: [
    [100, 300],
    [300, 300],
    [220, 160],
  ],
  names: ['A', 'B', 'C'],
};
/** A quarter of a circle of 100 units, from the right of its centre up. */
const sector: DrawingFigure = {
  type: 'sector',
  points: [
    [400, 300],
    [500, 300],
    [400, 200],
  ],
};
const segment: DrawingFigure = {
  type: 'polygon',
  open: true,
  points: [
    [100, 400],
    [200, 400],
  ],
};
const cone: DrawingSolid = { type: 'solid', kind: 'cone', at: [600, 100], size: [120, 160] };

describe('simplify', () => {
  /** How far the points left out lie from the line that stays. */
  const off = (all: readonly DrawingPoint[], kept: readonly DrawingPoint[]): number =>
    Math.max(...all.map((p) => Math.min(...kept.map((q, i) => distance(p, kept[i - 1] ?? q, q)))));

  const wave = Array.from({ length: 400 }, (_, i): DrawingPoint => [i, 40 + 20 * Math.sin(i / 20)]);

  it('keeps the ends of a straight stroke, and nothing between', () => {
    const straight = Array.from({ length: 50 }, (_, i): DrawingPoint => [i * 2, i]);
    expect(simplify(straight)).toEqual([
      [0, 0],
      [98, 49],
    ]);
  });

  it('keeps a curve to 0.6 of a unit with a few of its points', () => {
    const kept = simplify(wave);
    expect(off(wave, kept)).toBeLessThanOrEqual(0.6);
    expect(kept.length).toBeLessThan(60);
    expect([kept[0], kept.at(-1)]).toEqual([wave[0], wave.at(-1)]);
  });

  it('keeps a dot and a stroke of two points', () => {
    expect(simplify([[5, 5]])).toEqual([[5, 5]]);
    expect(
      simplify([
        [5, 5],
        [5, 5],
      ]),
    ).toEqual([
      [5, 5],
      [5, 5],
    ]);
  });

  it('keeps a closed loop, whose ends meet', () => {
    const loop = Array.from({ length: 61 }, (_, i): DrawingPoint => {
      const a = (i / 60) * 2 * Math.PI;
      return [100 + 40 * Math.cos(a), 100 + 40 * Math.sin(a)];
    });
    const kept = simplify(loop);
    expect(kept.length).toBeGreaterThan(8);
    expect(off(loop, kept)).toBeLessThanOrEqual(0.6);
  });
});

describe('meets', () => {
  const cases: readonly (readonly [string, DrawingItem, DrawingPoint, 'line' | 'inside' | null])[] = [
    ['a line, on it', line, [50, 55], 'line'],
    ['a line, beside it', line, [50, 70], null],
    ['a line, past its end', line, [110, 110], null],
    ['an arrow, on it', arrow, [70, 205], 'line'],
    ['a stroke of the pen, on it', pen, [210, 34], 'line'],
    ['a stroke of the pen, between its ends', pen, [220, 20], null],
    ['a dot', dot, [304, 296], 'line'],
    ['a dot, beside it', dot, [320, 300], null],
    ['a rectangle, on a side', rect, [44, 70], 'line'],
    ['a rectangle, just outside', rect, [36, 70], 'line'],
    ['a rectangle, inside', rect, [90, 70], 'inside'],
    ['a rectangle, off it', rect, [20, 70], null],
    ['an ellipse, on it', ellipse, [90, 40], 'line'],
    ['an ellipse, inside', ellipse, [110, 80], 'inside'],
    ['an ellipse, in its middle', ellipse, [90, 70], 'inside'],
    ['an ellipse, in the corner of its box', ellipse, [44, 44], null],
    ['a long ellipse, at its end', long, [606, 40], 'line'],
    ['a long ellipse, past its end', long, [620, 40], null],
    ['a long ellipse, inside its end', long, [580, 40], 'inside'],
    ['a long ellipse, over its middle', long, [300, -6], 'line'],
    ['a text, anywhere on it', text, [324, 53], 'line'],
    ['a text, at its edge', text, [297, 53], 'line'],
    ['a text, beside it', text, [290, 53], null],
    ['a formula, anywhere on it', formula, [330, 114], 'line'],
    // Axes have no line of their own: what is drawn on them is met first, and an eraser leaves them.
    ['axes, on one of them', axes, [850, 300], 'inside'],
    ['axes, between them', axes, [730, 240], 'inside'],
    ['axes, at the edge of their box', axes, [664, 300], 'inside'],
    ['axes, off them', axes, [660, 300], null],
  ];
  it.each(cases)('%s', (_, item, p, expected) => {
    expect(meets(item, p, 8)).toBe(expected);
  });
});

describe('itemAt', () => {
  const small: DrawingItem = { type: 'rect', at: [60, 50], size: [40, 40] };

  it('takes the topmost line, whatever shape it lies in', () => {
    expect(itemAt([rect, line], [60, 60], 8)).toBe(line);
    expect(itemAt([line, rect], [60, 60], 8)).toBe(line);
    const over: DrawingItem = { type: 'line', from: [0, 60], to: [200, 60] };
    expect(itemAt([line, over], [60, 60], 8)).toBe(over);
  });

  it('takes the smallest shape a point is inside, whichever lies on top', () => {
    expect(itemAt([rect, small], [80, 70], 4)).toBe(small);
    expect(itemAt([small, rect], [80, 70], 4)).toBe(small);
  });

  it('takes what is drawn on axes before the axes', () => {
    const over: DrawingItem = { type: 'line', from: [700, 400], to: [900, 200] };
    const ring: DrawingItem = { type: 'ellipse', at: [840, 220], size: [40, 40] };
    expect(itemAt([over, axes], [800, 300], 8)).toBe(over);
    expect(itemAt([ring, axes], [860, 240], 4)).toBe(ring);
    expect(itemAt([over, ring, axes], [730, 240], 8)).toBe(axes);
  });

  it('takes a figure as what draws it says: before that has come there is none to meet', () => {
    expect(itemAt([triangle], [200, 300], 8)).toBeNull();
    expect(itemAt([triangle], [200, 300], 8, figureMeets)).toBe(triangle);
    expect(meets(triangle, [210, 260], 8, figureMeets)).toBe('inside');
    expect(meets(triangle, [110, 180], 8, figureMeets), 'in its box, beside its sides').toBeNull();
    // The room of the labels makes a figure no larger than what it lies in.
    const around: DrawingItem = { type: 'rect', at: [90, 150], size: [220, 160] };
    expect(itemAt([triangle, around], [210, 260], 4, figureMeets)).toBe(triangle);
  });

  it('takes nothing off every item', () => {
    expect(itemAt([rect, line, text], [500, 500], 8)).toBeNull();
    expect(itemAt([], [0, 0], 8)).toBeNull();
  });
});

describe('boxes', () => {
  it('holds every item in the box around them', () => {
    expect(boxAround([rect, line, pen])).toEqual({ x: 0, y: 0, width: 240, height: 100 });
    expect(boxAround([])).toBeNull();
  });

  it('is the same between two corners whichever comes first', () => {
    const box = { x: 10, y: 20, width: 30, height: 40 };
    expect(boxBetween([10, 20], [40, 60])).toEqual(box);
    expect(boxBetween([40, 20], [10, 60])).toEqual(box);
  });

  it('tells what shares any of the sheet from what only touches', () => {
    const box = { x: 100, y: 100, width: 100, height: 60 };
    for (const [x, y, shares] of [
      [150, 120, true],
      [190, 150, true],
      [200, 120, false],
      [120, 160, false],
      [0, 0, false],
    ] as const) {
      const other = { x, y, width: 40, height: 40 };
      expect([overlap(box, other), overlap(other, box)], `${x}, ${y}`).toEqual([shares, shares]);
    }
  });

  it('frames only what lies wholly in it', () => {
    const frame = { x: 0, y: 0, width: 260, height: 101 };
    expect(itemsIn([rect, line, pen, text], frame)).toEqual([rect, line, pen]);
    expect(itemsIn([rect, line, pen, text], { ...frame, width: 239 })).toEqual([rect, line]);
  });

  it('is that of its points where the labels of a figure do not count, which need room of their own', () => {
    const box = { x: 100, y: 160, width: 200, height: 140 };
    expect(bodyOf(triangle)).toEqual(box);
    expect(itemsIn([triangle], box)).toEqual([triangle]);
    expect(bodyOf({ ...cone, sides: ['r = 3'] })).toEqual({ x: 600, y: 100, width: 120, height: 160 });
    const { names: _, ...bare } = triangle;
    // Two whole squares for letters of 28 units, so that corners stay on the squares.
    expect([triangle, bare, cone, { ...cone, sides: ['r'] }, rect].map(labelRoom)).toEqual([40, 0, 0, 40, 0]);
  });
});

describe('moving and stretching', () => {
  it('moves every type, and keeps its look', () => {
    expect(moveItem(line, 20, -20)).toEqual({ type: 'line', from: [20, -20], to: [120, 80], dashed: true });
    expect(moveItem(rect, 5, 10)).toEqual({ type: 'rect', at: [45, 50], size: [100, 60] });
    expect(moveItem(pen, 1, 1)).toEqual({
      type: 'pen',
      points: [
        [201, 21],
        [221, 41],
        [241, 21],
      ],
    });
    expect(moveItem(text, 0, 20)).toEqual({ type: 'text', at: [300, 60], text: '24 m', size: [48, 26] });
    expect(moveItem(triangle, 20, -20)).toEqual({
      ...triangle,
      points: [
        [120, 280],
        [320, 280],
        [240, 140],
      ],
    });
    expect(moveItem(cone, 20, 0)).toEqual({ ...cone, at: [620, 100] });
  });

  it('keeps a moved selection on the sheet, which grows only down', () => {
    const box = { x: 40, y: 40, width: 100, height: 60 };
    expect(keepOn(box, -100, -100, 600)).toEqual([-40, -40]);
    expect(keepOn(box, 1000, 5000, 600)).toEqual([460, 5000]);
    expect(keepOn(box, 20, 20, 600)).toEqual([20, 20]);
  });

  it('lets what lies past an edge stay there or come back', () => {
    const past = { x: 580, y: -10, width: 100, height: 60 };
    expect(keepOn(past, 40, -20, 600)).toEqual([0, 0]);
    expect(keepOn(past, -100, 30, 600)).toEqual([-100, 30]);
  });

  it('brings back onto the sheet, by whole squares, what is past its edges', () => {
    const box = { x: 70, y: 50, width: 260, height: 240 };
    expect(backOn(box, 600)).toEqual([0, 0]);
    expect(backOn({ ...box, x: -30, y: -10 }, 600)).toEqual([40, 20]);
    expect(backOn({ ...box, x: 345 }, 600)).toEqual([-20, 0]);
    // Wider than the sheet, it begins where the sheet does.
    expect(backOn({ ...box, x: 70, width: 700 }, 600)).toEqual([-60, 0]);
    // The sheet grows down: nothing is below it.
    expect(backOn({ ...box, y: 5000 }, 600)).toEqual([0, 0]);
  });

  it('pulls axes by their ends, but for one that is where they cross', () => {
    expect(endsOf(axes)).toEqual([
      { axis: 'x', end: 'from', at: [700, 300] },
      { axis: 'x', end: 'to', at: [900, 300] },
      { axis: 'y', end: 'from', at: [800, 400] },
      { axis: 'y', end: 'to', at: [800, 200] },
    ]);
    const years: DrawingAxes = {
      ...axes,
      x: { from: 1990, to: 2025, square: 5 },
      y: { from: 0, to: 60, square: 10 },
    };
    // Two squares of break before 1990, seven after it.
    expect(endsOf(years)).toEqual([
      { axis: 'x', end: 'to', at: [980, 300] },
      { axis: 'y', end: 'to', at: [800, 180] },
    ]);
    expect(gripsOf(years)).toEqual([
      [980, 300],
      [800, 180],
    ]);
    expect(moveItem(years, -20, 40)).toEqual({ ...years, at: [780, 340] });
    const { y: _, ...level } = axes;
    expect(gripsOf(level), 'a number line').toEqual([
      [700, 300],
      [900, 300],
    ]);
  });

  it('stretches a line by its ends', () => {
    expect(gripsOf(arrow)).toEqual([
      [20, 200],
      [120, 200],
    ]);
    expect(stretchItem(arrow, 0, [0, 0])).toEqual({
      type: 'arrow',
      from: [0, 0],
      to: [120, 200],
      color: 'red',
    });
    expect(stretchItem(arrow, 1, [0, 0])).toEqual({
      type: 'arrow',
      from: [20, 200],
      to: [0, 0],
      color: 'red',
    });
  });

  it('stretches a shape by a corner, the opposite one in place, over it too', () => {
    expect(gripsOf(rect)).toEqual([
      [40, 40],
      [140, 40],
      [40, 100],
      [140, 100],
    ]);
    expect(stretchItem(rect, 3, [200, 200])).toEqual({ type: 'rect', at: [40, 40], size: [160, 160] });
    expect(stretchItem(rect, 0, [0, 0])).toEqual({ type: 'rect', at: [0, 0], size: [140, 100] });
    expect(stretchItem(rect, 1, [100, 0])).toEqual({ type: 'rect', at: [40, 0], size: [60, 100] });
    expect(stretchItem(rect, 0, [200, 140])).toEqual({ type: 'rect', at: [140, 100], size: [60, 40] });
  });

  it('stretches a figure by each of its points, and a solid by the corners of its box', () => {
    expect(gripsOf(triangle)).toEqual(triangle.points);
    expect(stretchItem(triangle, 2, [200, 100])).toEqual({
      ...triangle,
      points: [
        [100, 300],
        [300, 300],
        [200, 100],
      ],
    });
    expect(gripsOf(cone)).toEqual(gripsOf({ type: 'rect', at: cone.at, size: cone.size }));
    expect(stretchItem(cone, 0, [560, 60])).toEqual({ ...cone, at: [560, 60], size: [160, 200] });
  });

  it('keeps both ends of a sector’s arc as far from its centre', () => {
    const near = (points: readonly DrawingPoint[]): readonly DrawingPoint[] =>
      points.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);
    // Its last point only says how far it turns: wherever it is, the grip is on the arc.
    const loose: DrawingFigure = { ...sector, points: sector.points.with(2, [400, 60]) };
    expect(near(gripsOf(loose))).toEqual(sector.points);
    const pulled = (index: number, to: DrawingPoint): readonly DrawingPoint[] =>
      near((stretchItem(sector, index, to) as DrawingFigure).points);
    expect(pulled(2, [380, 300])).toEqual([
      [400, 300],
      [500, 300],
      [300, 300],
    ]);
    expect(pulled(1, [560, 300])).toEqual([
      [400, 300],
      [560, 300],
      [400, 140],
    ]);
  });

  it('keeps a direction from the end that stays: the corner opposite, the point before, the centre', () => {
    expect([0, 1].map((i) => heldOf(line, i))).toEqual([line.type === 'line' && line.to, [0, 0]]);
    expect([0, 3].map((i) => heldOf(rect, i))).toEqual([
      [140, 100],
      [40, 40],
    ]);
    expect([0, 1, 2].map((i) => heldOf(triangle, i))).toEqual([2, 0, 1].map((i) => triangle.points[i]));
    expect([0, 1].map((i) => heldOf(segment, i))).toEqual([segment.points[1], segment.points[0]]);
    expect([0, 1, 2].map((i) => heldOf(sector, i))).toEqual([1, 0, 0].map((i) => sector.points[i]));
  });

  it('stretches nothing else', () => {
    const point: DrawingItem = { type: 'polygon', open: true, dots: true, points: [[60, 60]] };
    expect(gripsOf(point), 'a point is moved').toEqual([]);
    for (const item of [pen, text, formula]) {
      expect(gripsOf(item)).toEqual([]);
      expect(stretchItem(item, 0, [0, 0])).toBe(item);
    }
    expect(stretchItem(axes, 0, [0, 0]), 'graphs.ts pulls these').toBe(axes);
  });
});

describe('where points go', () => {
  it('snaps to the corners of the squares, and stays on the sheet', () => {
    expect(snap([31, 9])).toEqual([40, 0]);
    expect(onSheet([-5, 900], 600, 440)).toEqual([0, 440]);
    expect(onSheet([605, 20], 600, 440)).toEqual([600, 20]);
    // Room for labels on every side but the lower one, where the sheet grows.
    expect(onSheet([605, 20], 600, 440, 40)).toEqual([560, 40]);
    expect(onSheet([5, 900], 600, 440, 40)).toEqual([40, 440]);
  });

  it('keeps a line to every 15 degrees', () => {
    const [x, y] = straightEnd([100, 100], [200, 130], false);
    expect(Math.atan2(y - 100, x - 100)).toBeCloseTo(Math.PI / 12, 10);
    expect(straightEnd([100, 100], [203, 104], false)[1]).toBe(100);
  });

  it('ends a level, upright or diagonal line on a corner of the squares', () => {
    const near = ([x, y]: DrawingPoint): DrawingPoint => [
      Math.round(x * 1e6) / 1e6,
      Math.round(y * 1e6) / 1e6,
    ];
    expect(near(straightEnd([100, 100], [193, 104], true))).toEqual([200, 100]);
    expect(near(straightEnd([100, 100], [96, 31], true))).toEqual([100, 40]);
    expect(near(straightEnd([100, 100], [171, 176], true))).toEqual([180, 180]);
  });

  it('makes a square of the farther way, wherever the corner is', () => {
    expect(evenCorner([100, 100], [150, 120], false)).toEqual([150, 150]);
    expect(evenCorner([100, 100], [90, 30], false)).toEqual([30, 30]);
    expect(evenCorner([100, 100], [153, 120], true)).toEqual([160, 160]);
  });

  it('says a length in squares, to a tenth', () => {
    expect([squaresOf(60), squaresOf(-50), squaresOf(33)]).toEqual([3, 2.5, 1.7]);
  });
});

describe('the sheet', () => {
  const picture: DrawingBox = { x: 20, y: 20, width: 700, height: 300 };

  it('is as wide as its place and as high as its rows', () => {
    expect(sheetOnPage(640, 14, [], null)).toEqual({ width: 640, height: 280, scale: 1 });
    expect(sheetOnPage(640, 14, [rect], null)).toEqual({ width: 640, height: 280, scale: 1 });
  });

  it('grows down by whole squares, four of them free under the drawing', () => {
    const low: DrawingItem = { type: 'rect', at: [40, 200], size: [20, 35] };
    expect(sheetOnPage(640, 14, [low], null).height).toBe(320);
  });

  it('shrinks what is wider than the place, and nothing that goes just to its edge', () => {
    const wide: DrawingItem = { type: 'line', from: [0, 100], to: [780, 100] };
    expect(sheetOnPage(400, 14, [wide], null)).toEqual({ width: 800, height: 280, scale: 0.5 });
    expect(sheetOnPage(780, 14, [wide], null)).toEqual({ width: 780, height: 280, scale: 1 });
  });

  it('holds the picture under the drawing', () => {
    expect(sheetOnPage(740, 10, [], picture)).toEqual({ width: 740, height: 340, scale: 1 });
    expect(sheetOnPage(370, 10, [], picture)).toEqual({ width: 740, height: 340, scale: 0.5 });
  });

  it('is never of no size, before its place is known', () => {
    expect(sheetOnPage(0, 14, [], null)).toEqual({ width: 1, height: 280, scale: 1 });
  });

  it('fills the place it scrolls in, and grows down past it by whole squares', () => {
    expect(sheetInPlace([568, 433], [rect], null)).toEqual({ width: 568, height: 433, scale: 1 });
    const low: DrawingItem = { type: 'rect', at: [40, 400], size: [20, 35] };
    expect(sheetInPlace([568, 433], [low], null)).toEqual({ width: 568, height: 520, scale: 1 });
  });

  it('shrinks what is wider than that place, and fills it still', () => {
    const wide: DrawingItem = { type: 'line', from: [0, 100], to: [780, 100] };
    expect(sheetInPlace([400, 500], [wide], null)).toEqual({ width: 800, height: 1000, scale: 0.5 });
    expect(sheetInPlace([370, 100], [], picture)).toEqual({ width: 740, height: 340, scale: 0.5 });
    expect(sheetInPlace([0, 0], [], null)).toEqual({ width: 1, height: 0, scale: 1 });
  });

  it('fills the window at every zoom, and goes on past it with the drawing', () => {
    expect(sheetInWindow([1200, 700], 1, [rect], null)).toEqual({ width: 1200, height: 700, scale: 1 });
    expect(sheetInWindow([1200, 700], 0.5, [rect], null)).toEqual({ width: 2400, height: 1400, scale: 0.5 });
    expect(sheetInWindow([120, 160], 1, [rect], null)).toMatchObject({ width: 160, scale: 1 });
  });

  it('goes on under what is on it by what the tools on its corners take, at every zoom', () => {
    const under = (zoom: number): number => {
      const { height, scale } = sheetInWindow([120, 40], zoom, [rect], null);
      return Math.round((height - 100) * scale);
    };
    expect([0.5, 0.8, 1, 1.5, 2].map(under)).toEqual([132, 132, 132, 132, 160]);
  });

  it('is as large zoomed in as at full size: there is all of it to go over', () => {
    expect(sheetInWindow([1200, 700], 2, [rect], null)).toEqual({ width: 1200, height: 700, scale: 2 });
  });
});
