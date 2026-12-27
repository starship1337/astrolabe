import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  type DrawingFigure,
  type DrawingPoint,
  type DrawingSolid,
  drawingBox,
  isFigure,
  readDrawing,
} from './drawing.js';
import { drawFigure, figureBox, figureLabels, figureLines, figureMeets } from './figure.js';
import type { MathNode } from './formula.js';
import { inBox, overlap } from './geometry.js';
import { DRAWINGS } from './testing/drawings.js';

type Figure = DrawingFigure | DrawingSolid;
type Drawn = Exclude<MathNode, string>;

const inks = { ink: 'I', blue: 'B', red: 'R', green: 'G', paper: 'P' };
const drawn = (item: Figure, lang = 'en', grow = 1) => drawFigure(item, inks, lang, grow) as Drawn;
const parts = (item: Figure, tag: string, lang?: string) =>
  drawn(item, lang).children.filter(
    (child): child is Drawn => typeof child !== 'string' && child.tag === tag,
  );
const wordsOf = (node: MathNode): string =>
  typeof node === 'string' ? node : node.children.map(wordsOf).join('');

const figures = (value: string): readonly Figure[] => (readDrawing(value) ?? []).filter(isFigure);
const all = Object.entries(DRAWINGS).flatMap(([name, value]) =>
  figures(value).map((figure, i) => [`${name} ${i + 1}`, figure] as const),
);

const corners: readonly DrawingPoint[] = [
  [60, 240],
  [340, 240],
  [240, 60],
];
const triangle: DrawingFigure = {
  type: 'polygon',
  points: corners,
  names: ['A', 'B', 'C'],
  angles: ['40°', '75°', '?'],
  sides: ['c', 'a', 'b'],
};
const solid = (kind: DrawingSolid['kind'], more: Partial<DrawingSolid> = {}): DrawingSolid => ({
  type: 'solid',
  kind,
  at: [40, 40],
  size: [160, 160],
  ...more,
});

/** The labels of a figure that stand on a line of it or on another label. */
const inTheWay = (item: Figure): readonly string[] => {
  const labels = figureLabels(item, 'en');
  return labels
    .filter(
      ({ box }, i) =>
        figureLines(item).some(([a, b]) => inBox(a, b, box) !== null) ||
        labels.some((other, k) => k < i && overlap(box, other.box)),
    )
    .map(({ text }) => text);
};

describe('the labels of a figure', () => {
  it.each(all)('%s: each stands clear of its lines and of the others', (_name, figure) => {
    expect(inTheWay(figure)).toEqual([]);
  });

  it('stand by what they name: the names outside, the angles inside, the sides beside', () => {
    const box = (text: string) => figureLabels(triangle, 'en').find((label) => label.text === text)?.box;
    const middle = (text: string): DrawingPoint => {
      const { x, y, width, height } = box(text) as NonNullable<ReturnType<typeof box>>;
      return [x + width / 2, y + height / 2];
    };
    expect(middle('A')[0]).toBeLessThan(60);
    expect(middle('B')[0]).toBeGreaterThan(340);
    expect(middle('C')[1]).toBeLessThan(60);
    // Below the base and in its middle.
    expect(middle('c')[1]).toBeGreaterThan(240);
    expect(middle('c')[0]).toBe(200);
    expect(middle('a')[0]).toBeGreaterThan(290);
    expect(middle('b')[0]).toBeLessThan(150);
    for (const angle of ['40°', '75°', '?']) expect(middle(angle)[1]).toBeLessThan(240);
    expect(middle('40°')[0]).toBeGreaterThan(60);
    expect(middle('?')[1]).toBeGreaterThan(60);
  });

  it('go with a figure turned over or made the other way round', () => {
    const back: DrawingFigure = {
      ...triangle,
      points: [...corners].reverse(),
      names: ['C', 'B', 'A'],
      angles: ['?', '75°', '40°'],
      sides: ['a', 'c', 'b'],
    };
    const sorted = (item: Figure) =>
      [...figureLabels(item, 'en')]
        .sort((a, b) => (a.text < b.text ? -1 : 1))
        .map(({ text, box }) => [text, Math.round(box.x), Math.round(box.y)]);
    expect(sorted(back)).toEqual(sorted(triangle));
  });

  it('stay clear of the lines of any triangle a page has room for', () => {
    const unit = fc.integer({ min: 0, max: 24 }).map((k) => k * 20);
    const point = fc.tuple(unit, unit);
    const label = fc.constantFrom('', '40°', '120°', 'α', '?', '2x');
    const side = fc.constantFrom('', 'a', '12', '5 cm', 'x + 2');
    fc.assert(
      fc.property(
        fc.tuple(point, point, point),
        fc.tuple(label, label, label),
        fc.tuple(side, side, side),
        (points, angles, sides) => {
          const [a, b, c] = points;
          const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
          const longest = Math.max(
            ...points.map((p, i) => {
              const next = points[(i + 1) % 3] as DrawingPoint;
              return Math.hypot(p[0] - next[0], p[1] - next[1]);
            }),
          );
          // Six squares high at the least, on whichever side it lies.
          fc.pre((2 * area) / longest >= 120);
          expect(inTheWay({ type: 'polygon', points, names: ['A', 'B', 'C'], angles, sides })).toEqual([]);
        },
      ),
    );
  });

  it('are as large as asked for, and clear then too', () => {
    const [once, twice] = [1, 1.5].map((grow) => figureLabels(triangle, 'en', grow));
    expect(once?.map(({ font }) => font)).toEqual([18, 18, 18, 18, 18, 18, 20, 20, 20]);
    expect(twice?.map(({ font }) => font)).toEqual([27, 27, 27, 27, 27, 27, 30, 30, 30]);
    const sizes = parts(triangle, 'text').map(({ attrs }) => attrs['font-size']);
    expect(sizes).toEqual(['18', '18', '18', '18', '18', '18', '20', '20', '20']);
  });

  it('never stand nearer to another angle than to their own, in a small figure or with large letters', () => {
    const unit = fc.integer({ min: 0, max: 24 }).map((k) => k * 20);
    const point = fc.tuple(unit, unit);
    const far = (a: DrawingPoint, b: DrawingPoint) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const middles = (item: DrawingFigure, grow: number) =>
      figureLabels(item, 'en', grow).map(
        ({ box }): DrawingPoint => [box.x + box.width / 2, box.y + box.height / 2],
      );
    fc.assert(
      fc.property(
        fc.tuple(point, point, point),
        fc.double({ min: 1, max: 2.5, noNaN: true }),
        (points, grow) => {
          const sides = points.map((p, i) => far(p, points[(i + 1) % 3] as DrawingPoint));
          const [a, b, c] = points;
          const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
          fc.pre(Math.min(...sides) >= 100 && (2 * area) / Math.max(...sides) >= 20);
          const angles = ['40°', '120°', '?'];
          middles({ type: 'polygon', points, angles }, grow).forEach((middle, i) => {
            const distances = points.map((corner) => far(middle, corner));
            expect(distances.indexOf(Math.min(...distances))).toBe(i);
          });
        },
      ),
    );
  });

  it('write a quantity slanted, a number and a unit upright, a Greek letter with serifs', () => {
    const letters = (text: string) => {
      const [label] = parts({ ...triangle, names: [text], angles: [], sides: [] }, 'text');
      return label?.children.map((part) =>
        typeof part === 'string' ? part : [wordsOf(part), part.attrs['font-family'] ?? ''],
      );
    };
    expect(letters('A')).toEqual([['A', '']]);
    expect(letters('2a')).toEqual(['2', ['a', '']]);
    expect(letters('r = 5')).toEqual([['r', ''], ' = 5']);
    expect(letters('5 m')).toEqual(['5 m']);
    expect(letters('12 cm')).toEqual(['12 cm']);
    expect(letters('2α')).toEqual(['2', ['α', 'serif']]);
  });
});

describe('the angles of a figure', () => {
  const right: DrawingFigure = {
    type: 'polygon',
    points: [
      [60, 60],
      [60, 200],
      [220, 200],
    ],
    angles: ['', '90°'],
  };
  const marks = (item: Figure, lang?: string) => parts(item, 'path', lang).at(-1)?.attrs.d;

  it('mark a right one as its language does, and write nothing there', () => {
    expect(marks(right)).toBe('M76 200L76 184L60 184');
    expect(parts(right, 'circle')).toEqual([]);
    expect(marks(right, 'pl-PL')).toBe('M84 200A24 24 0 0 0 60 176');
    expect(parts(right, 'circle', 'pl')).toHaveLength(1);
    for (const lang of ['en', 'pl']) expect(parts(right, 'text', lang)).toEqual([]);
    expect(marks({ ...right, angles: ['', '90'] })).toBe(marks(right));
    // Asked for, it is an angle as any other.
    expect(parts({ ...right, angles: ['', '90° ?'] }, 'text')).toHaveLength(1);
  });

  it('are those inside it, the large one of a dent too', () => {
    const arrow: DrawingFigure = {
      type: 'polygon',
      points: [
        [40, 40],
        [200, 140],
        [40, 240],
        [100, 140],
      ],
      angles: ['', '', '', '240°'],
    };
    // Round the outside of the dent, to the right of it: the large arc.
    expect(marks(arrow)).toMatch(/ 0 1 0 /);
    const [label] = figureLabels(arrow, 'en');
    expect(label?.box.x).toBeGreaterThan(100);
  });

  it('are the smaller ones between lines, whichever is drawn first', () => {
    const arms: readonly DrawingPoint[] = [
      [240, 240],
      [60, 240],
      [190, 140],
    ];
    const angle = (points: readonly DrawingPoint[]): DrawingFigure => ({
      type: 'polygon',
      open: true,
      points,
      angles: ['', 'α'],
    });
    expect(marks(angle([...arms].reverse()))).toBe(marks(angle(arms)));
    expect(marks(angle(arms))).toMatch(/^M.* 0 0 0 /);
  });

  it('of a sector goes from its first side round against the clock', () => {
    const sector = (end: DrawingPoint): DrawingFigure => ({
      type: 'sector',
      points: [[100, 100], [160, 100], end],
    });
    expect(parts(sector([100, 40]), 'path')[0]?.attrs.d).toBe('M100 100L160 100A60 60 0 0 0 100 40Z');
    // How far its third point is does not matter.
    expect(parts(sector([100, 0]), 'path')[0]?.attrs.d).toBe('M100 100L160 100A60 60 0 0 0 100 40Z');
    expect(parts(sector([100, 160]), 'path')[0]?.attrs.d).toBe('M100 100L160 100A60 60 0 1 0 100 160Z');
    expect(drawingBox(sector([100, 160]))).toEqual({ x: 40, y: 40, width: 120, height: 120 });
  });
});

describe('what a figure looks like', () => {
  it('is attributes alone, whatever it is and says', () => {
    const names = (node: MathNode): string[] =>
      typeof node === 'string' ? [] : [...Object.keys(node.attrs), ...node.children.flatMap(names)];
    for (const [, figure] of all) {
      const bad = names(drawn(figure, 'pl')).filter((name) => name === 'style' || name.startsWith('on'));
      expect(bad).toEqual([]);
    }
  });

  it('has a tint of its colour, light blue for ink, and no paper round what stands on it', () => {
    const [fill] = parts({ ...triangle, fill: true }, 'path');
    expect(fill?.attrs).toMatchObject({ fill: 'B', 'fill-opacity': '0.1', stroke: 'none' });
    expect(parts({ ...triangle, fill: true, color: 'red' }, 'path')[0]?.attrs.fill).toBe('R');
    const halos = (item: Figure) =>
      Object.fromEntries(parts(item, 'text').map((label) => [wordsOf(label), label.attrs.stroke]));
    expect(halos({ ...triangle, fill: true })).toMatchObject({ '40°': 'none', A: 'P', c: 'P' });
    expect(halos(triangle)).toMatchObject({ '40°': 'P', A: 'P', c: 'P' });
  });

  it('is dashed where it is asked to be, its marks and its dots never', () => {
    const paths = parts({ ...triangle, dashed: true }, 'path');
    expect(paths.map(({ attrs }) => attrs['stroke-dasharray'] !== undefined)).toEqual([true, false]);
    const dots = parts({ type: 'polygon', points: [[20, 20]], open: true, dots: true }, 'circle');
    expect(dots.map(({ attrs }) => [attrs.cx, attrs.cy])).toEqual([['20', '20']]);
  });

  it.each([
    ['cuboid', 2],
    ['prism', 1],
    ['pyramid', 2],
    ['cylinder', 1],
    ['cone', 1],
    ['sphere', 1],
  ] as const)('a %s has the edges behind it dashed', (kind, runs) => {
    const paths = parts(solid(kind), 'path');
    const behind = paths.filter(({ attrs }) => attrs['stroke-dasharray'] !== undefined);
    expect(paths).toHaveLength(2);
    expect(behind).toHaveLength(1);
    expect(behind[0]?.attrs.d?.match(/M/g)).toHaveLength(runs);
  });

  it('draws the height and the radius of a solid only where they are named', () => {
    const runs = (sides: readonly string[]) =>
      parts(solid('cone', { sides }), 'path').map(({ attrs }) => attrs.d?.match(/M/g)?.length);
    expect(runs([])).toEqual([1, 1]);
    // The radius in front, the height among the edges behind.
    expect(runs(['r'])).toEqual([1, 1, 1]);
    expect(runs(['', 'H'])).toEqual([2, 1]);
    expect(runs(['', '', 'l'])).toEqual([1, 1]);
  });

  it('names the corners of a solid from the base up', () => {
    const at = (kind: DrawingSolid['kind'], names: readonly string[]) =>
      figureLabels(solid(kind, { names }), 'en').map(({ text, box }) => [text, box.y > 120]);
    expect(at('pyramid', ['A', 'B', 'C', 'D', 'S'])).toEqual([
      ['A', true],
      ['B', true],
      ['C', true],
      ['D', true],
      ['S', false],
    ]);
    expect(at('prism', ['A', '', '', 'D'])).toEqual([
      ['A', true],
      ['D', false],
    ]);
  });
});

describe('the box of a figure', () => {
  it.each(all)('%s: holds its lines and its labels', (_name, figure) => {
    const box = figureBox(figure, 'en');
    const right = box.x + box.width;
    const bottom = box.y + box.height;
    for (const [x, y] of figureLines(figure).flat()) {
      expect(x).toBeGreaterThanOrEqual(box.x);
      expect(x).toBeLessThanOrEqual(right);
      expect(y).toBeGreaterThanOrEqual(box.y);
      expect(y).toBeLessThanOrEqual(bottom);
    }
    for (const label of figureLabels(figure, 'en')) {
      expect(label.box.x).toBeGreaterThanOrEqual(box.x);
      expect(label.box.y).toBeGreaterThanOrEqual(box.y);
      expect(label.box.x + label.box.width).toBeLessThanOrEqual(right);
      expect(label.box.y + label.box.height).toBeLessThanOrEqual(bottom);
    }
  });

  it('has room for short names before anybody places them', () => {
    const { names: _names, sides: _sides, ...bare } = triangle;
    expect(drawingBox(bare)).toEqual({ x: 60, y: 60, width: 280, height: 180 });
    expect(drawingBox(triangle)).toEqual({ x: 32, y: 32, width: 336, height: 236 });
    expect(drawingBox(solid('cone', { sides: ['r'] }))).toEqual({ x: 12, y: 12, width: 216, height: 216 });
  });
});

describe('what a point meets of a figure', () => {
  const open: DrawingFigure = { type: 'polygon', open: true, points: corners };
  const quarter: DrawingFigure = {
    type: 'sector',
    points: [
      [100, 200],
      [200, 200],
      [100, 100],
    ],
  };
  const point: DrawingFigure = { type: 'polygon', open: true, dots: true, points: [[60, 60]] };

  it.each<[string, Figure, DrawingPoint, ReturnType<typeof figureMeets>]>([
    ['a triangle, on a side', triangle, [200, 244], 'line'],
    ['a triangle, just outside a side', triangle, [200, 247], 'line'],
    ['a triangle, inside', triangle, [220, 180], 'inside'],
    ['a triangle, in the corner of its box', triangle, [70, 70], null],
    ['a triangle, on the name of a corner', triangle, [44, 254], null],
    ['an angle, on an arm', open, [200, 240], 'line'],
    ['an angle, between its arms', open, [240, 180], null],
    ['an angle, where a third side would be', open, [150, 150], null],
    ['a sector, on its arc', quarter, [170.7, 129.3], 'line'],
    ['a sector, inside', quarter, [140, 170], 'inside'],
    ['a sector, past its arc', quarter, [185, 115], null],
    ['a point', point, [64, 57], 'line'],
    ['a point, beside it', point, [80, 60], null],
    ['a cone, inside', solid('cone'), [120, 130], 'inside'],
    ['a cone, beside its tip', solid('cone'), [70, 50], null],
    ['a sphere, on its circle', solid('sphere'), [40, 120], 'line'],
    ['a sphere, in the corner of its box', solid('sphere'), [46, 46], null],
    ['a cuboid, on an edge behind', solid('cuboid'), [120, 146], 'line'],
  ])('%s', (_name, figure, at, expected) => {
    expect(figureMeets(figure, at, 8)).toBe(expected);
  });
});
