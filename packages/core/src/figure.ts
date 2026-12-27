/**
 * The figures and the solids of a drawing (`@astl/core/drawing`): their lines, the marks of their angles, the edges
 * behind a solid, and where their labels stand. Nobody places a label: it looks for a place by what it names, clear of
 * the figure's lines and of the labels before it, and goes with the figure when that is changed. Pure functions.
 *
 * `@astl/core/figure`, not in the main entry: a board loads it with its first figure, and the engine draws with it.
 */
import {
  type DrawingBox,
  type DrawingColor,
  type DrawingFigure,
  type DrawingPoint,
  type DrawingSolid,
  type DrawingSolidKind,
  drawingBounds,
  drawingDashes,
  drawingStroke,
  drawingTint,
  sectorArc,
  turned,
} from './drawing.js';
import type { MathNode } from './formula.js';
import { between, inBox, overlap } from './geometry.js';

type Line = readonly [DrawingPoint, DrawingPoint];

/** A label that stands at a corner; `ways` go from there along the lines that meet in it. */
interface Corner {
  readonly at: DrawingPoint;
  readonly ways: readonly DrawingPoint[];
  readonly text: string;
}

/** A label that stands beside a line, on the side `out` points to if it can. */
interface Side {
  readonly line: Line;
  readonly out: DrawingPoint;
  readonly text: string;
  /** What a figure has only where it is named: the height of a cone, dashed, and the radius of its base. */
  readonly own?: 'line' | 'behind';
}

/** An angle at a corner: where it begins and how far it turns, in radians against the clock. */
interface Angle {
  readonly at: DrawingPoint;
  readonly from: number;
  readonly turn: number;
  /** How long the shorter of its sides is. */
  readonly reach: number;
  readonly text: string;
}

/** What a figure is made of. */
interface Shape {
  /** The path round it, for its tint, and about the same in points, for what stands in it. */
  readonly outline: string;
  readonly hull: readonly DrawingPoint[];
  /** What is drawn, and what is drawn dashed, as paths. */
  readonly front: string;
  readonly behind: string;
  /** All of its lines in short straight parts: what its labels keep clear of. */
  readonly lines: readonly Line[];
  readonly corners: readonly Corner[];
  readonly angles: readonly Angle[];
  readonly sides: readonly Side[];
  readonly dots: readonly DrawingPoint[];
}

const n = (v: number): string => String(Math.round(v * 10) / 10);
const to = ([x, y]: DrawingPoint): string => `${n(x)} ${n(y)}`;
const unit = ([x, y]: DrawingPoint): DrawingPoint => {
  const length = Math.hypot(x, y) || 1;
  return [x / length, y / length];
};
const way = (a: DrawingPoint, b: DrawingPoint): DrawingPoint => unit([b[0] - a[0], b[1] - a[1]]);
const far = (a: DrawingPoint, b: DrawingPoint): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** The angle of a way, against the clock from the right. */
const angleOf = ([x, y]: DrawingPoint): number => Math.atan2(-y, x);
const pathOf = (points: readonly DrawingPoint[], closed = false): string =>
  points.map((point, i) => `${i === 0 ? 'M' : 'L'}${to(point)}`).join('') + (closed ? 'Z' : '');
const linesOf = (points: readonly DrawingPoint[]): readonly Line[] =>
  points.slice(1).map((b, i): Line => [points[i] as DrawingPoint, b]);

const TURN = 2 * Math.PI;

// ----------------------------------------------------------------------------------------------------- flat figures

/** The points of an arc, close enough for what keeps clear of it. */
const arcOf = (
  centre: DrawingPoint,
  [rx, ry]: DrawingPoint,
  from: number,
  turn: number,
): readonly DrawingPoint[] =>
  Array.from({ length: 13 }, (_, i): DrawingPoint => {
    const angle = from + (turn * i) / 12;
    return [centre[0] + rx * Math.cos(angle), centre[1] - ry * Math.sin(angle)];
  });

function sectorShape(item: DrawingFigure): Shape {
  const { points, names = [], angles = [], sides = [] } = item;
  const [centre, start] = points as readonly [DrawingPoint, DrawingPoint];
  const { radius, from, turn } = sectorArc(item);
  const end = turned(centre, from + turn, radius);
  const arc = `A${n(radius)} ${n(radius)} 0 ${turn > Math.PI ? 1 : 0} 0 ${to(end)}`;
  const outline = `M${to(centre)}L${to(start)}${arc}Z`;
  const round = arcOf(centre, [radius, radius], from, turn);
  const out = (angle: number): DrawingPoint => turned([0, 0], angle, 1);
  const half = from + turn / 2;
  const middle = turned(centre, half, radius);
  // The line beside which the arc has its label: across the way out of it.
  const across = out(half + Math.PI / 2);
  return {
    outline,
    hull: [centre, ...round],
    front: outline,
    behind: '',
    lines: [[centre, start], ...linesOf(round), [end, centre]],
    corners: [
      { at: centre, ways: [way(centre, start), way(centre, end)], text: names[0] ?? '' },
      { at: start, ways: [way(start, centre), out(from + Math.PI / 2)], text: names[1] ?? '' },
      { at: end, ways: [way(end, centre), out(from + turn - Math.PI / 2)], text: names[2] ?? '' },
    ],
    angles: [{ at: centre, from, turn, reach: radius, text: angles[0] ?? '' }],
    sides: [
      { line: [centre, start], out: out(from - Math.PI / 2), text: sides[0] ?? '' },
      {
        line: [middle, [middle[0] + across[0], middle[1] + across[1]]],
        out: out(half),
        text: sides[1] ?? '',
      },
      { line: [end, centre], out: out(from + turn + Math.PI / 2), text: sides[2] ?? '' },
    ],
    dots: [],
  };
}

function polygonShape(item: DrawingFigure): Shape {
  const { points, open = false, names = [], angles = [], sides = [], dots = false } = item;
  const count = points.length;
  const at = (i: number): DrawingPoint => points[(i + count) % count] as DrawingPoint;
  const area = points.reduce((sum, p, i) => sum + p[0] * at(i + 1)[1] - at(i + 1)[0] * p[1], 0);
  // Which side of a line from a corner to the next is out of the figure; over an open one, where nothing is.
  const around = area < 0 ? -1 : 1;
  const outline = pathOf(points, !open);
  return {
    outline: open ? '' : outline,
    hull: open ? [] : points,
    // A point is its dot alone.
    front: count > 1 ? outline : '',
    behind: '',
    lines: linesOf(open ? points : [...points, at(0)]),
    corners: points.map((point, i) => ({
      at: point,
      ways: [
        ...(open && i === 0 ? [] : [way(point, at(i - 1))]),
        ...(open && i === count - 1 ? [] : [way(point, at(i + 1))]),
      ],
      text: names[i] ?? '',
    })),
    angles: points.flatMap((point, i): readonly Angle[] => {
      if (open && (i === 0 || i === count - 1)) return [];
      const [before, after] = [at(i - 1), at(i + 1)];
      const [a, b] = [angleOf(way(point, after)), angleOf(way(point, before))];
      // Inside a figure that goes with the clock on the sheet, from the side after a corner back to the one before it.
      const inner = open ? (b - a + 2 * TURN) % TURN <= Math.PI : around < 0;
      const [from, until] = inner ? [a, b] : [b, a];
      return [
        {
          at: point,
          from,
          turn: (until - from + 2 * TURN) % TURN,
          reach: Math.min(far(point, before), far(point, after)),
          text: angles[i] ?? '',
        },
      ];
    }),
    sides: points.slice(open ? 1 : 0).map((_, i) => {
      const [from, until] = [at(i), at(i + 1)];
      const [x, y] = way(from, until);
      const out: DrawingPoint = [y * around, -x * around];
      const up: DrawingPoint = out[1] > 0.01 ? [-out[0], -out[1]] : out;
      // The two arms of an angle have theirs outside it, a segment and a broken line over it.
      const beside = open && count !== 3 ? up : open && area === 0 ? up : out;
      return { line: [from, until] as const, out: beside, text: sides[i] ?? '' };
    }),
    dots: dots ? points : [],
  };
}

// ----------------------------------------------------------------------------------------------------------- solids

/** A solid with flat faces, its corners in a box of one by one: the base first, the front of it to the left. */
interface Faces {
  readonly corners: readonly DrawingPoint[];
  readonly front: readonly (readonly number[])[];
  readonly behind: readonly (readonly number[])[];
  readonly outline: readonly number[];
  /** The corners between which it is measured; a height from the top to the middle of the base is a line of its own. */
  readonly sides: readonly (readonly [number, number])[];
}

const FACES: Readonly<Record<'cuboid' | 'prism' | 'pyramid', Faces>> = {
  cuboid: {
    corners: [
      [0, 1],
      [0.7, 1],
      [1, 0.7],
      [0.3, 0.7],
      [0, 0.3],
      [0.7, 0.3],
      [1, 0],
      [0.3, 0],
    ],
    front: [
      [0, 1, 2, 6, 7, 4, 0],
      [4, 5, 6],
      [5, 1],
    ],
    behind: [
      [0, 3, 2],
      [3, 7],
    ],
    outline: [0, 1, 2, 6, 7, 4],
    sides: [
      [0, 1],
      [1, 2],
      [0, 4],
    ],
  },
  prism: {
    corners: [
      [0, 0.88],
      [0.64, 1],
      [1, 0.69],
      [0, 0.19],
      [0.64, 0.31],
      [1, 0],
    ],
    front: [
      [0, 1, 2, 5, 3, 0],
      [3, 4, 5],
      [4, 1],
    ],
    behind: [[0, 2]],
    outline: [0, 1, 2, 5, 3],
    sides: [
      [0, 1],
      [1, 2],
      [0, 3],
    ],
  },
  pyramid: {
    corners: [
      [0, 0.82],
      [0.66, 1],
      [1, 0.66],
      [0.34, 0.48],
      [0.5, 0],
      // The middle of the base: no corner, but where the height ends.
      [0.5, 0.74],
    ],
    front: [
      [0, 1, 2, 4, 0],
      [4, 1],
    ],
    behind: [
      [0, 3, 2],
      [3, 4],
    ],
    outline: [0, 1, 2, 4],
    sides: [
      [0, 1],
      [1, 2],
      [4, 5],
    ],
  },
};

function facesShape({ kind, at, size, names = [], sides = [] }: DrawingSolid): Shape {
  const { corners, front, behind, outline, sides: measures } = FACES[kind as keyof typeof FACES];
  const placed = corners.map(([x, y]): DrawingPoint => [at[0] + x * size[0], at[1] + y * size[1]]);
  const point = (i: number): DrawingPoint => placed[i] as DrawingPoint;
  const edges = [...front, ...behind].flatMap((run) => linesOf(run.map(point)));
  const centre: DrawingPoint = [at[0] + size[0] / 2, at[1] + size[1] / 2];
  const count = kind === 'pyramid' ? 5 : corners.length;
  return {
    outline: pathOf(outline.map(point), true),
    hull: outline.map(point),
    front: front.map((run) => pathOf(run.map(point))).join(''),
    behind: behind.map((run) => pathOf(run.map(point))).join(''),
    lines: edges,
    corners: placed.slice(0, count).map((corner, i) => ({
      at: corner,
      ways: edges.flatMap(([a, b]) => (a === corner ? [way(a, b)] : b === corner ? [way(b, a)] : [])),
      text: names[i] ?? '',
    })),
    angles: [],
    sides: measures.map(([a, b], i) => {
      const line: Line = [point(a), point(b)];
      const height = kind === 'pyramid' && i === 2;
      const out = height ? ([-1, 0] as const) : way(centre, between(...line));
      return { line, out, text: sides[i] ?? '', ...(height ? { own: 'behind' as const } : {}) };
    }),
    dots: [],
  };
}

/** How high the base of a round solid is drawn, for how wide it is. */
const FLAT = 0.28;

function roundShape({ kind, at: [x, y], size: [width, height], sides = [] }: DrawingSolid): Shape {
  const [a = '', b = '', c = ''] = sides;
  const none = { corners: [], angles: [], dots: [] };
  if (kind === 'sphere') {
    const radius = Math.min(width, height) / 2;
    const centre: DrawingPoint = [x + width / 2, y + height / 2];
    const [left, right] = [centre[0] - radius, centre[0] + radius];
    const flat = radius * FLAT;
    const arc = (sweep: 0 | 1): string =>
      `M${n(left)} ${n(centre[1])}A${n(radius)} ${n(flat)} 0 0 ${sweep} ${n(right)} ${n(centre[1])}`;
    const half = `a${n(radius)} ${n(radius)} 0 1 0`;
    const outline = `M${n(left)} ${n(centre[1])}${half} ${n(2 * radius)} 0${half} ${n(-2 * radius)} 0Z`;
    return {
      ...none,
      outline,
      hull: arcOf(centre, [radius, radius], 0, TURN),
      front: outline + arc(0),
      behind: arc(1),
      lines: [
        ...linesOf(arcOf(centre, [radius, radius], 0, Math.PI)),
        ...linesOf(arcOf(centre, [radius, radius], Math.PI, Math.PI)),
        ...linesOf(arcOf(centre, [radius, flat], 0, Math.PI)),
        ...linesOf(arcOf(centre, [radius, flat], Math.PI, Math.PI)),
      ],
      sides: [{ line: [centre, [right, centre[1]]], out: [0, -1], text: a, own: 'line' }],
    };
  }
  const rx = width / 2;
  const ry = Math.min(rx * FLAT, height / 4);
  const [left, middle, right] = [x, x + rx, x + width];
  const [top, bottom] = [kind === 'cone' ? y : y + ry, y + height - ry];
  const base: DrawingPoint = [middle, bottom];
  const arc = (level: number, sweep: 0 | 1): string =>
    `A${n(rx)} ${n(ry)} 0 0 ${sweep} ${n(right)} ${n(level)}`;
  const around = linesOf(arcOf(base, [rx, ry], 0, Math.PI)).concat(
    linesOf(arcOf(base, [rx, ry], Math.PI, Math.PI)),
  );
  const behind = `M${n(left)} ${n(bottom)}${arc(bottom, 1)}`;
  const radius: Side = { line: [base, [right, bottom]], out: [0, -1], text: a, own: 'line' };
  if (kind === 'cone') {
    const tip: DrawingPoint = [middle, top];
    const outline = `M${to(tip)}L${n(left)} ${n(bottom)}${arc(bottom, 0)}Z`;
    return {
      ...none,
      outline,
      hull: [tip, ...arcOf(base, [rx, ry], Math.PI, Math.PI)],
      front: outline,
      behind,
      lines: [[tip, [left, bottom]], [tip, [right, bottom]], ...around],
      sides: [
        radius,
        { line: [tip, base], out: [-1, 0], text: b, own: 'behind' },
        { line: [tip, [right, bottom]], out: [1, 0], text: c },
      ],
    };
  }
  const lid = `M${n(left)} ${n(top)}`;
  return {
    ...none,
    outline: `${lid}${arc(top, 1)}V${n(bottom)}A${n(rx)} ${n(ry)} 0 0 1 ${n(left)} ${n(bottom)}Z`,
    hull: [...arcOf([middle, top], [rx, ry], 0, Math.PI), ...arcOf(base, [rx, ry], Math.PI, Math.PI)],
    front: `${lid}${arc(top, 1)}${lid}${arc(top, 0)}${lid}V${n(bottom)}${arc(bottom, 0)}V${n(top)}`,
    behind,
    lines: [
      ...linesOf(arcOf([middle, top], [rx, ry], 0, Math.PI)),
      ...linesOf(arcOf([middle, top], [rx, ry], Math.PI, Math.PI)),
      [
        [left, top],
        [left, bottom],
      ],
      [
        [right, top],
        [right, bottom],
      ],
      ...around,
    ],
    sides: [
      radius,
      {
        line: [
          [right, top],
          [right, bottom],
        ],
        out: [1, 0],
        text: b,
      },
    ],
  };
}

const ROUND: readonly DrawingSolidKind[] = ['cylinder', 'cone', 'sphere'];

function shapeOf(item: DrawingFigure | DrawingSolid): Shape {
  if (item.type !== 'solid') return item.type === 'sector' ? sectorShape(item) : polygonShape(item);
  return ROUND.includes(item.kind) ? roundShape(item) : facesShape(item);
}

// ----------------------------------------------------------------------------------------------------------- labels

/** The size of a name; an angle and a side have a smaller one. */
const [NAME, VALUE] = [20, 18] as const;
/** How far a label stands from what it names, and the least it keeps from any other line. */
const [BESIDE, CLEAR] = [5, 1.5] as const;

/** A label in its place: the letters stand in the middle of the box. */
export interface FigureLabel {
  readonly text: string;
  readonly font: number;
  readonly box: DrawingBox;
}

/** About how wide a label is, in heights of its letters: nobody measures it. */
const widthOf = (text: string): number =>
  [...text].reduce(
    (width, char) =>
      width +
      (/[\s.,:;'’|!ijl°()[\]]/.test(char)
        ? 0.34
        : /[mwMW]/.test(char)
          ? 0.9
          : /\p{Lu}/u.test(char)
            ? 0.7
            : 0.58),
    0,
  );

const RIGHT = /^90 ?°?$/;

/** Labels and the marks of angles in their places. */
interface Laid {
  readonly labels: readonly FigureLabel[];
  /** The arcs of the angles, and the dots in the right ones. */
  readonly marks: string;
  readonly points: readonly DrawingPoint[];
}

/** `lang`: a right angle has the mark of its language, an arc with a dot in Polish and a square elsewhere. */
function lay({ lines: own, corners, angles, sides }: Shape, lang: string, grow: number, dots: boolean): Laid {
  const lines = [...own, ...sides.flatMap((side) => (side.text !== '' && side.own ? [side.line] : []))];
  const labels: FigureLabel[] = [];
  let marks = '';
  const points: DrawingPoint[] = [];

  const sizeOf = (text: string, font: number): DrawingPoint => [widthOf(text) * font, font];
  /** How far the middle of a box is from its edge, that way. */
  const support = ([width, height]: DrawingPoint, [x, y]: DrawingPoint): number =>
    (Math.abs(x) * width + Math.abs(y) * height) / 2;
  const boxAt = ([x, y]: DrawingPoint, [width, height]: DrawingPoint, room = 0): DrawingBox => ({
    x: x - width / 2 - room,
    y: y - height / 2 - room,
    width: width + 2 * room,
    height: height + 2 * room,
  });
  /** Stands a label in the first of its spots that is free, or in the one with the least in its way: which one. */
  const settle = (text: string, font: number, spots: readonly DrawingPoint[]): number => {
    const size = sizeOf(text, font);
    let [best, least] = [spots[0] as DrawingPoint, Infinity];
    spots.forEach((spot, i) => {
      if (least < 100) return;
      const box = boxAt(spot, size, CLEAR * grow);
      const met =
        lines.filter(([a, b]) => inBox(a, b, box) !== null).length +
        labels.filter((label) => overlap(box, label.box)).length;
      if (100 * met + i < least) [best, least] = [spot, 100 * met + i];
    });
    labels.push({ text, font, box: boxAt(best, size) });
    return spots.indexOf(best);
  };

  for (const angle of angles) {
    const { at, from, turn, reach, text } = angle;
    if (text === '' || turn === 0) continue;
    const half = from + turn / 2;
    const out = turned([0, 0], half, 1);
    if (RIGHT.test(text)) {
      const side = Math.min(16 * grow, reach / 3);
      const [a, b] = [from, from + turn].map((angle) => turned([0, 0], angle, side)) as [
        DrawingPoint,
        DrawingPoint,
      ];
      const corner = ([x, y]: DrawingPoint): DrawingPoint => [at[0] + x, at[1] + y];
      if (lang.toLowerCase().split('-')[0] === 'pl') {
        const radius = side * 1.5;
        const [start, end] = [from, from + turn].map((angle) => turned(at, angle, radius)) as [
          DrawingPoint,
          DrawingPoint,
        ];
        marks += `M${to(start)}A${n(radius)} ${n(radius)} 0 ${turn > Math.PI ? 1 : 0} 0 ${to(end)}`;
        points.push(turned(at, half, radius * 0.55));
      } else marks += pathOf([corner(a), corner([a[0] + b[0], a[1] + b[1]]), corner(b)]);
      lines.push([corner(a), corner(b)]);
      continue;
    }
    const size = sizeOf(text, VALUE * grow);
    // Between two sides that close on it, a label stands where there is room for it, and the arc goes out to it.
    const narrow =
      turn >= Math.PI
        ? 0
        : Math.max(
            ...[from, from + turn].map((angle) => {
              const [x, y] = turned([0, 0], angle, 1);
              return CLEAR * 2 * grow + support(size, [y, x]);
            }),
          ) / Math.sin(turn / 2);
    const own = support(size, out);
    const arc = Math.max(20, Math.min(38, 0.24 * reach, 26 / turn + 8)) * grow;
    const place = Math.max(narrow, arc + own + 4 * grow);
    // As near to another corner, it would be read as the angle there.
    const inside = [0, 4, 8, 14, 20, 28]
      .map((more) => turned(at, half, place + more * grow))
      .filter((spot) =>
        angles.every((other) => other === angle || far(spot, at) < 0.8 * far(spot, other.at)),
      );
    // Without room between the sides it stands out of the figure, by its corner and beside the name there.
    const outside = [2, -2, 3, -3, 1, -1, 0].map((turns) => {
      const back = half + Math.PI + (turns * Math.PI) / 8;
      return turned(at, back, BESIDE * grow + support(size, turned([0, 0], back, 1)));
    });
    const isInside = settle(text, VALUE * grow, [...inside, ...outside]) < inside.length;
    const radius = Math.max(
      8,
      isInside ? Math.min(Math.max(arc, place - own - 4 * grow), reach * 0.75) : Math.min(arc, reach * 0.4),
    );
    const [start, end] = [from, from + turn].map((angle) => turned(at, angle, radius)) as [
      DrawingPoint,
      DrawingPoint,
    ];
    marks += `M${to(start)}A${n(radius)} ${n(radius)} 0 ${turn > Math.PI ? 1 : 0} 0 ${to(end)}`;
    lines.push(...linesOf(arcOf(at, [radius, radius], from, turn)));
  }

  for (const { line, out, text } of sides) {
    if (text === '') continue;
    const [x, y] = way(...line);
    // Across the line, to the side it should stand on.
    const across: DrawingPoint = out[0] * y - out[1] * x < 0 ? [-y, x] : [y, -x];
    const size = sizeOf(text, VALUE * grow);
    const spots = [0, 6, 12, 20].flatMap((more) =>
      [1, -1].flatMap((side) =>
        [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74].map((part): DrawingPoint => {
          const [px, py] = between(...line, part);
          const by = side * (BESIDE * grow + support(size, across) + more * grow);
          return [px + across[0] * by, py + across[1] * by];
        }),
      ),
    );
    settle(text, VALUE * grow, spots);
  }

  for (const { at, ways, text } of corners) {
    if (text === '') continue;
    const sum = ways.reduce<DrawingPoint>(([x, y], [dx, dy]) => [x - dx, y - dy], [0, 0]);
    // A point on its own has its name over it to the right; one on a straight line beside it.
    const [first] = ways;
    const level = Math.hypot(...sum) < 0.1;
    const away = !level ? angleOf(unit(sum)) : first === undefined ? 0.9 : angleOf(first) + Math.PI / 2;
    const size = sizeOf(text, NAME * grow);
    const spots = [0, 7, 14].flatMap((more) =>
      [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8].map((turns) => {
        const angle = away + (turns * Math.PI) / 8;
        const by = (BESIDE + (dots ? 3 : 0) + more) * grow + support(size, turned([0, 0], angle, 1));
        return turned(at, angle, by);
      }),
    );
    settle(text, NAME * grow, spots);
  }
  return { labels, marks, points };
}

/** Where the labels of a figure stand, those with something to say; `grow` as for `drawFigure`. */
export const figureLabels = (
  item: DrawingFigure | DrawingSolid,
  lang: string,
  grow = 1,
): readonly FigureLabel[] => lay(shapeOf(item), lang, grow, 'dots' in item && item.dots === true).labels;

/** The lines of a figure in short straight parts, without the marks of its angles. */
export const figureLines = (item: DrawingFigure | DrawingSolid): readonly Line[] => shapeOf(item).lines;

/** Whether a point, `reach` units wide, is on a line or a dot of a figure, inside it, or off it. */
export function figureMeets(
  item: DrawingFigure | DrawingSolid,
  [x, y]: DrawingPoint,
  reach: number,
): 'line' | 'inside' | null {
  const { lines, dots, hull } = shapeOf(item);
  const near = { x: x - reach, y: y - reach, width: 2 * reach, height: 2 * reach };
  const on = [...lines, ...dots.map((dot): Line => [dot, dot])].some(([a, b]) => inBox(a, b, near) !== null);
  return on ? 'line' : isWithin([x, y], hull) ? 'inside' : null;
}

// ----------------------------------------------------------------------------------------------------------- the look

const element = (
  tag: string,
  attrs: Readonly<Record<string, string>>,
  children: readonly MathNode[] = [],
): MathNode => ({ tag, attrs, children });

/** Whether a point lies inside a line round it: a way out of there crosses it an odd number of times. */
const isWithin = ([x, y]: DrawingPoint, hull: readonly DrawingPoint[]): boolean =>
  hull.filter(([bx, by], i) => {
    const [ax, ay] = hull.at(i - 1) as DrawingPoint;
    return ay > y !== by > y && x < ax + ((bx - ax) * (y - ay)) / (by - ay);
  }).length %
    2 ===
  1;

/**
 * A letter on its own is a point or a quantity and stands slanted, as a formula writes it: A, 2a, r = 5. Numbers, words
 * and units, a letter after a number and a space (5 m), stand upright. A Greek one has serifs: without them the α of
 * many fonts is an a.
 */
function lettersOf(text: string): readonly MathNode[] {
  const parts = text.split(/((?<!\p{L}|\d )[\p{Script=Latin}\p{Script=Greek}](?!\p{L}))/u);
  return parts
    .map((part, i): MathNode => {
      if (i % 2 === 0) return part;
      const greek = /\p{Script=Greek}/u.test(part) ? { 'font-family': 'serif' } : {};
      return element('tspan', { 'font-style': 'italic', ...greek }, [part]);
    })
    .filter((part) => part !== '');
}

/**
 * A figure or a solid as one abstract SVG element, everything in it an attribute. `inks` says what each colour is,
 * `paper` the one behind the letters, which keeps them clear of the squares; `lang` which mark a right angle has. A
 * picture that shows smaller than it is drawn has its labels `grow` times as large.
 */
export function drawFigure(
  item: DrawingFigure | DrawingSolid,
  inks: Readonly<Record<DrawingColor | 'paper', string>>,
  lang: string,
  grow = 1,
): MathNode {
  const shape = shapeOf(item);
  const dashed = 'dashed' in item && item.dashed === true;
  const { labels, marks, points } = lay(shape, lang, grow, shape.dots.length > 0);
  const ink = inks[item.color ?? 'ink'];
  const width = drawingStroke(item);
  const thin = Math.max(1.4, width * 0.62);
  const named = shape.sides.filter(({ text, own }) => text !== '' && own !== undefined);
  const own = (kind: 'line' | 'behind'): string =>
    named
      .filter((side) => side.own === kind)
      .map(({ line }) => pathOf(line))
      .join('');
  const [behind, inside] = [shape.behind + own('behind'), own('line') + marks];
  const dot = (at: DrawingPoint, radius: number): MathNode =>
    element('circle', { cx: n(at[0]), cy: n(at[1]), r: n(radius), fill: ink, stroke: 'none' });
  return element(
    'g',
    {
      fill: 'none',
      stroke: ink,
      'stroke-width': n(width),
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    },
    [
      ...(item.fill && shape.outline !== ''
        ? [element('path', { d: shape.outline, stroke: 'none', ...drawingTint(item, inks) })]
        : []),
      ...(behind === ''
        ? []
        : [element('path', { d: behind, 'stroke-width': n(thin), ...drawingDashes(thin * 1.3) })]),
      ...(shape.front === ''
        ? []
        : [element('path', { d: shape.front, ...(dashed ? drawingDashes(width) : {}) })]),
      ...(inside === '' ? [] : [element('path', { d: inside, 'stroke-width': n(thin) })]),
      ...points.map((point) => dot(point, 2.2 * grow)),
      ...shape.dots.map((point) => dot(point, width + 2.25)),
      ...labels.map(({ text, font, box }) => {
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        // On a tint the paper's colour round the letters would be a spot.
        const clear = item.fill && isWithin([x, y], shape.hull);
        const round = { stroke: inks.paper, 'stroke-width': '4', 'paint-order': 'stroke' };
        return element(
          'text',
          {
            x: n(x),
            y: n(y + font * 0.35),
            'text-anchor': 'middle',
            'font-size': n(font),
            'font-weight': '600',
            fill: ink,
            ...(clear ? { stroke: 'none' } : round),
          },
          lettersOf(text),
        );
      }),
    ],
  );
}

/** The box a figure takes with its labels, its line's width aside. */
export function figureBox(item: DrawingFigure | DrawingSolid, lang: string, grow = 1): DrawingBox {
  const { names: _names, sides: _sides, ...bare } = item;
  const shape = shapeOf(item);
  const ends = [...shape.lines.flat(), ...shape.corners.map(({ at }) => at)];
  const boxes = [
    ...ends.map(([x, y]) => ({ x, y, width: 0, height: 0 })),
    ...lay(shape, lang, grow, 'dots' in bare && bare.dots === true).labels.map(({ box }) => box),
  ];
  return drawingBounds(boxes);
}
