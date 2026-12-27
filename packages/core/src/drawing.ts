/**
 * Drawings: what a student draws, writes and works out on a board, kept as the answer of a slot of the kind `drawing`.
 * The answer is a string of JSON, a scene and never a bitmap, so any player shows it again exactly, a server lays it
 * out without a browser and a model reads the texts and the formulas in it:
 *
 *     {"format":"drawing/1","items":[
 *       {"type":"rect","at":[40,60],"size":[240,100]},
 *       {"type":"text","at":[140,28],"text":"24 m"},
 *       {"type":"formula","at":[40,200],"latex":"24^{2}+10^{2}=c^{2}","color":"blue"}]}
 *
 * With axes on the sheet it says `drawing/2`; a drawing without them stays what every earlier reader takes:
 *
 *     {"format":"drawing/2","items":[
 *       {"type":"axes","at":[200,200],"x":{"from":-4,"to":4,"square":0.5},"y":{"from":-4,"to":4,"square":0.5},
 *        "graphs":[{"latex":"y=2x+1","color":"blue"}]}]}
 *
 * - A unit is a CSS pixel at 100%, a square of the paper is 20 units; x grows to the right and y down, from the top left
 *   corner of the sheet, in every language. Items later in the list lie on top. Numbers are kept to half a unit.
 * - What is left out has its default: ink, a thin line, not dashed, not bold, not large, maths.
 * - The paper and a picture under the drawing are the question's, not the answer's: the view has them.
 * - The version is in the value: a question stays published for years while players move on. A reader takes every
 *   version up to its own; what it does not know, or what breaks the format, reads as no answer.
 *
 * `readDrawing` and `writeDrawing` are the two ways between the string and the items; `drawItem` says what an item
 * looks like as abstract SVG, which the player builds into elements and the engine writes out (`drawingSvg`), so a
 * drawing looks the same everywhere. Axes and their graphs have a module of their own (`@astl/core/graph`): what they
 * look like takes reading formulas as functions, and few drawings need it.
 *
 * `@astl/core/drawing`, not in the main entry: only drawings need it.
 */
import type { Paper } from './content.js';
import { type FormulaNotation, type MathNode, mathNodes, readFormula } from './formula.js';

/** What `format` says in a value this module writes: the second version only for a drawing with axes on it. */
export const DRAWING_FORMAT = 'drawing/1';
export const DRAWING_FORMAT_AXES = 'drawing/2';

/** A square of the paper, in units. */
export const DRAWING_SQUARE = 20;

export const DRAWING_COLORS = ['ink', 'blue', 'red', 'green'] as const;
export type DrawingColor = (typeof DRAWING_COLORS)[number];

/** x and y, or a width and a height. */
export type DrawingPoint = readonly [number, number];

/** A line of the pen, through its points; one point is a dot. */
export interface DrawingPen {
  readonly type: 'pen';
  readonly points: readonly DrawingPoint[];
  readonly color?: DrawingColor;
  readonly thick?: boolean;
}

/** A straight line; an arrow has its head at `to`. */
export interface DrawingLine {
  readonly type: 'line' | 'arrow';
  readonly from: DrawingPoint;
  readonly to: DrawingPoint;
  readonly color?: DrawingColor;
  readonly thick?: boolean;
  readonly dashed?: boolean;
}

/** An outline in the box from `at`, its top left corner. */
export interface DrawingShape {
  readonly type: 'rect' | 'ellipse';
  readonly at: DrawingPoint;
  readonly size: DrawingPoint;
  readonly color?: DrawingColor;
  readonly thick?: boolean;
  readonly dashed?: boolean;
}

/** Text, a line for every line of `text`. */
export interface DrawingText {
  readonly type: 'text';
  readonly at: DrawingPoint;
  readonly text: string;
  /** What it took on the screen it was written on; without it the size is estimated. */
  readonly size?: DrawingPoint;
  readonly color?: DrawingColor;
  readonly large?: boolean;
  readonly bold?: boolean;
}

export interface DrawingFormula {
  readonly type: 'formula';
  readonly at: DrawingPoint;
  /** LaTeX of the subset of formula answers (`@astl/core/formula`). */
  readonly latex: string;
  /** `chemistry` for a reaction or a chemical formula (`\ce{2H2 + O2 -> 2H2O}`); absent for maths. */
  readonly notation?: FormulaNotation;
  readonly size?: DrawingPoint;
  readonly color?: DrawingColor;
  readonly large?: boolean;
}

/** One of two axes: the numbers it goes from and to, on lines of the squares, and what a square is worth on it. */
export interface DrawingAxis {
  readonly from: number;
  readonly to: number;
  readonly square: number;
  /** The three are multiples of pi, whole twelfths of it: from -2 to 2 is from -2π to 2π. */
  readonly pi?: boolean;
}

/** The graph of a function on the axes, drawn from its formula. */
export interface DrawingGraph {
  /** LaTeX, as a formula's: `y=2x+1`, or `2x+1`. */
  readonly latex: string;
  readonly color?: DrawingColor;
}

/** Axes; what a student draws on them by hand is items of its own. */
export interface DrawingAxes {
  readonly type: 'axes';
  /** Where they cross. */
  readonly at: DrawingPoint;
  readonly x: DrawingAxis;
  readonly y: DrawingAxis;
  /** The student set them: a formula typed for them no longer moves them. */
  readonly fixed?: boolean;
  readonly graphs?: readonly DrawingGraph[];
}

export type DrawingItem =
  | DrawingPen
  | DrawingLine
  | DrawingShape
  | DrawingText
  | DrawingFormula
  | DrawingAxes;

/** Coordinates and sizes stay within this many units, a thousand squares: past it a value is broken, not a drawing. */
export const MAX_DRAWING_UNITS = 20_000;

/** The longest text and formula an item holds, in UTF-16 units. */
export const MAX_DRAWING_TEXT = 2000;
export const MAX_DRAWING_FORMULA = 500;

/** The most squares an axis takes, a break and all, and the most graphs on two axes: one in each colour. */
export const MAX_AXIS_SQUARES = 24;
export const MAX_AXES_GRAPHS: number = DRAWING_COLORS.length;
/** The most axes in a drawing: a graph takes a while to draw, and an answer has room for hundreds of them. */
export const MAX_DRAWING_AXES = 10;

// --------------------------------------------------------------------------------------------------- reading

type Check = (value: unknown) => boolean;

const isUnit: Check = (v) => typeof v === 'number' && Math.abs(v) <= MAX_DRAWING_UNITS;
const isPoint: Check = (v) => Array.isArray(v) && v.length === 2 && v.every(isUnit);
const isSize: Check = (v) => isPoint(v) && (v as number[]).every((side) => side >= 0);
const isFlag: Check = (v) => typeof v === 'boolean';
const isColor: Check = (v) => (DRAWING_COLORS as readonly unknown[]).includes(v);
/** What no SVG document can hold: control characters, halves of characters and the two that are none. */
const UNFIT = /[\p{Cc}\p{Cs}\uFFFE\uFFFF]/gu;
const isText =
  (max: number, lines: boolean): Check =>
  (v) =>
    typeof v === 'string' &&
    v.trim() !== '' &&
    v.length <= max &&
    (lines ? v.replaceAll('\n', '') : v).search(UNFIT) < 0;
const isFormula: Check = isText(MAX_DRAWING_FORMULA, false);

const isGraph: Check = (v) => {
  if (typeof v !== 'object' || v === null) return false;
  const { latex, color, ...more } = v as Readonly<Record<string, unknown>>;
  return isFormula(latex) && (color === undefined || isColor(color)) && Object.keys(more).length === 0;
};

type Fields = Readonly<Record<string, Check>>;

/** What each type must have and may have; nothing else, so that a value holds nothing a drawing does not show. */
const ITEMS: Readonly<Record<string, readonly [must: Fields, may: Fields]>> = {
  pen: [{ path: (v) => typeof v === 'string' && readPath(v) !== null }, { color: isColor, thick: isFlag }],
  line: [
    { from: isPoint, to: isPoint },
    { color: isColor, thick: isFlag, dashed: isFlag },
  ],
  arrow: [
    { from: isPoint, to: isPoint },
    { color: isColor, thick: isFlag, dashed: isFlag },
  ],
  rect: [
    { at: isPoint, size: isSize },
    { color: isColor, thick: isFlag, dashed: isFlag },
  ],
  ellipse: [
    { at: isPoint, size: isSize },
    { color: isColor, thick: isFlag, dashed: isFlag },
  ],
  text: [
    { at: isPoint, text: isText(MAX_DRAWING_TEXT, true) },
    { size: isSize, color: isColor, large: isFlag, bold: isFlag },
  ],
  formula: [
    { at: isPoint, latex: isFormula },
    { notation: (v) => v === 'maths' || v === 'chemistry', size: isSize, color: isColor, large: isFlag },
  ],
  axes: [
    { at: isPoint, x: (v) => readAxis(v) !== null, y: (v) => readAxis(v) !== null },
    {
      fixed: isFlag,
      graphs: (v) => Array.isArray(v) && v.length > 0 && v.length <= MAX_AXES_GRAPHS && v.every(isGraph),
    },
  ],
};

/** The points of a pen's `path`: `M` and its start, then `l` (steps) or `L` (points), as SVG writes them. */
function readPath(path: string): DrawingPoint[] | null {
  const points: DrawingPoint[] = [];
  let at: DrawingPoint = [0, 0];
  let end = 0;
  for (const part of path.matchAll(/\s*([MLl])((?:[\s,]*-?(?:\d+(?:\.\d*)?|\.\d+))+)/gy)) {
    const command = part[1] as string;
    // The start comes first, and once.
    if ((command === 'M') !== (end === 0)) return null;
    const numbers = (part[2] as string).match(/-?(?:\d+(?:\.\d*)?|\.\d+)/g)?.map(Number) ?? [];
    if (numbers.length % 2 !== 0 || (command === 'M' && numbers.length !== 2)) return null;
    for (let i = 0; i < numbers.length; i += 2) {
      const [x, y] = [numbers[i] as number, numbers[i + 1] as number];
      at = command === 'l' ? [at[0] + x, at[1] + y] : [x, y];
      if (!isPoint(at)) return null;
      points.push(at);
    }
    end = part.index + part[0].length;
  }
  return end > 0 && end === path.length ? points : null;
}

/** A multiple of pi as an axis holds it in the value: `"-3pi/2"`. */
const PI = /^(-?)(\d{0,12})pi(?:\/(\d\d?))?$/;

function readPi(value: unknown): unknown {
  const parts = typeof value === 'string' ? PI.exec(value) : null;
  if (parts === null) return value === 0 ? 0 : null;
  const twelfths = (12 * Number(parts[2] || 1)) / Number(parts[3] ?? 1);
  return Number.isInteger(twelfths) ? ((parts[1] === '-' ? -1 : 1) * twelfths) / 12 : null;
}

/** A multiple of pi in words: `-3pi/2` for -1.5. */
export function piText(times: number): string {
  let [top, under] = [Math.round(times * 12), 12];
  if (top === 0) return '0';
  for (const by of [2, 2, 3]) if (top % by === 0 && under % by === 0) [top, under] = [top / by, under / by];
  return `${top < 0 ? '-' : ''}${Math.abs(top) === 1 ? '' : Math.abs(top)}pi${under === 1 ? '' : `/${under}`}`;
}

/** Squares of the zigzag beside the crossing, where an axis does not go through 0. */
export const AXIS_BREAK = 2;

/** Whether an axis can be drawn: its ends on lines of the squares, and no further from 0 than a number says exactly. */
export function isAxis({ from, to, square }: DrawingAxis): boolean {
  if (!(square >= 1e-6 && square <= 1e9)) return false;
  const [a, b] = [from / square, to / square];
  const whole = (value: number): boolean =>
    Math.abs(value) <= 1e6 && Math.abs(value - Math.round(value)) < 1e-5;
  const squares = Math.round(b - a);
  return (
    whole(a) && whole(b) && squares > 0 && squares + (from > 0 || to < 0 ? AXIS_BREAK : 0) <= MAX_AXIS_SQUARES
  );
}

/** An axis of the value: numbers, or multiples of pi in words. */
function readAxis(value: unknown): DrawingAxis | null {
  if (typeof value !== 'object' || value === null || Object.keys(value).length !== 3) return null;
  const { from, to, square } = value as Readonly<Record<string, unknown>>;
  const pi = typeof square === 'string';
  const ends = pi ? [from, to, square].map(readPi) : [from, to, square];
  if (!ends.every((end) => typeof end === 'number')) return null;
  const [a, b, s] = ends as [number, number, number];
  const axis = { from: a, to: b, square: s, ...(pi ? { pi } : {}) };
  return isAxis(axis) ? axis : null;
}

/** The items of a value, or null for anything that is not a drawing with something on it: that counts as unanswered. */
export function readDrawing(value: string): readonly DrawingItem[] | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null || Object.keys(parsed).length !== 2) return null;
  const { format, items } = parsed as { readonly format?: unknown; readonly items?: unknown };
  if (format !== DRAWING_FORMAT && format !== DRAWING_FORMAT_AXES) return null;
  if (!Array.isArray(items) || items.length === 0) return null;
  const read: DrawingItem[] = [];
  let axes = 0;
  for (const item of items as unknown[]) {
    if (typeof item !== 'object' || item === null) return null;
    const { type, ...fields } = item as Readonly<Record<string, unknown>>;
    const spec = typeof type === 'string' && Object.hasOwn(ITEMS, type) ? ITEMS[type] : undefined;
    if (spec === undefined) return null;
    const [must, may] = spec;
    if (!Object.entries(must).every(([name, check]) => check(fields[name]))) return null;
    const known = (name: string): boolean =>
      Object.hasOwn(must, name) || (Object.hasOwn(may, name) && (may[name] as Check)(fields[name]));
    if (!Object.keys(fields).every(known)) return null;
    if (type === 'pen') {
      const { path, ...look } = fields;
      read.push({ type, points: readPath(path as string) ?? [], ...look });
    } else if (type === 'axes') {
      // The first version has none: whoever writes them says so.
      if (format === DRAWING_FORMAT || ++axes > MAX_DRAWING_AXES) return null;
      read.push({ ...item, x: readAxis(fields.x), y: readAxis(fields.y) } as DrawingAxes);
    } else read.push(item as DrawingItem);
  }
  return read;
}

// --------------------------------------------------------------------------------------------------- writing

/** To half a unit and into the sheet, so that whatever is drawn reads back. */
const half = (v: number): number =>
  Math.max(-MAX_DRAWING_UNITS, Math.min(MAX_DRAWING_UNITS, Math.round(v * 2) / 2)) || 0;
const point = (p: DrawingPoint): DrawingPoint => [half(p[0]), half(p[1])];

/** A number as short as a path takes it: `.5` for 0.5. */
const short = (v: number): string => String(v).replace(/^(-?)0\./, '$1.');

/** The points as a path of steps: `M120 80l3-4 5 6`. Steps on the spot are left out. */
function writePath(points: readonly DrawingPoint[]): string {
  let d = '';
  let at: DrawingPoint = [0, 0];
  for (const next of points.map(point)) {
    const [x, y] = d === '' ? next : [next[0] - at[0], next[1] - at[1]];
    if (d !== '' && x === 0 && y === 0) continue;
    // The first step opens the list; between numbers a minus parts as well as a space.
    const lead = d === '' ? 'M' : !d.includes('l') ? 'l' : x < 0 ? '' : ' ';
    d += `${lead}${short(x)}${y < 0 ? '' : ' '}${short(y)}`;
    at = next;
  }
  return d;
}

/** Text a drawing can hold: tabs as spaces, nothing unfit, not too long. */
const clean = (text: string, max: number): string =>
  text
    .replaceAll('\t', '  ')
    .replace(UNFIT, (ch) => (ch === '\n' ? ch : ''))
    .slice(0, max)
    // A character of two units cut in half.
    .replace(/\p{Cs}$/u, '');
const line = (latex: string): string => clean(latex.replaceAll('\n', ' '), MAX_DRAWING_FORMULA);

/** An axis as the value holds it, without the last digits that sums of decimals leave (0.30000000000000004). */
function wireAxis({ from, to, square, pi }: DrawingAxis): Readonly<Record<string, unknown>> {
  const wire = (value: number): number | string => {
    if (!pi) return Number(value.toPrecision(12));
    const text = piText(value);
    return text === '0' ? 0 : text;
  };
  return { from: wire(from), to: wire(to), square: wire(square) };
}

/** The graphs a value can hold: those with something typed, and no more than fit. */
function wireGraphs(graphs: readonly DrawingGraph[]): readonly DrawingGraph[] | undefined {
  const wire = graphs
    .map(({ latex, color = 'ink' }) => ({ latex: line(latex), ...(color === 'ink' ? {} : { color }) }))
    .filter(isGraph)
    .slice(0, MAX_AXES_GRAPHS);
  return wire.length === 0 ? undefined : wire;
}

/** What is left out of a value, since it is what an item has anyway. */
const DEFAULTS: Readonly<Record<string, unknown>> = { color: 'ink', notation: 'maths' };

/** An item as the value holds it, its fields in the order of `ITEMS`; null when nothing of it shows. */
function wireItem(item: DrawingItem): Readonly<Record<string, unknown>> | null {
  const [must, may] = ITEMS[item.type] as readonly [Fields, Fields];
  const wire: Record<string, unknown> = { type: item.type };
  const fields = item as unknown as Readonly<Record<string, unknown>>;
  for (const name of [...Object.keys(must), ...Object.keys(may)]) {
    let value = fields[name];
    if (name === 'path') value = writePath((item as DrawingPen).points);
    else if (name === 'text') value = clean(value as string, MAX_DRAWING_TEXT);
    else if (name === 'latex') value = line(value as string);
    else if (name === 'x' || name === 'y') value = wireAxis(value as DrawingAxis);
    else if (name === 'graphs') value = value && wireGraphs(value as readonly DrawingGraph[]);
    else if (name === 'size' && value !== undefined) value = point(value as DrawingPoint).map(Math.abs);
    else if (Array.isArray(value)) value = point(value as unknown as DrawingPoint);
    if (value !== undefined && value !== false && value !== DEFAULTS[name]) wire[name] = value;
  }
  return Object.entries(must).every(([name, check]) => check(wire[name])) ? wire : null;
}

/** The answer that holds these items, `''` (unanswered) without any. It always reads back, whatever was typed. */
export function writeDrawing(items: readonly DrawingItem[]): string {
  let axes = 0;
  const wire = items
    .map(wireItem)
    .filter((item) => item !== null && (item.type !== 'axes' || ++axes <= MAX_DRAWING_AXES));
  const format = axes > 0 ? DRAWING_FORMAT_AXES : DRAWING_FORMAT;
  return wire.length === 0 ? '' : JSON.stringify({ format, items: wire });
}

// --------------------------------------------------------------------------------------------------- the look

export interface DrawingBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The width of a line, and the size of a text and of a formula. */
export const drawingStroke = (item: { readonly thick?: boolean }): number => (item.thick ? 4.5 : 2.25);
export const drawingFont = (item: { readonly type: 'text' | 'formula'; readonly large?: boolean }): number =>
  item.type === 'text' ? (item.large ? 28 : 20) : item.large ? 31 : 22;

/** A line of text is this many times its font size high. */
export const DRAWING_LINE_HEIGHT = 1.3;

/** The size of a text or a formula nobody measured: 0.6 of the font size for a character. */
function estimated(item: DrawingText | DrawingFormula): DrawingPoint {
  const font = drawingFont(item);
  if (item.type === 'text') {
    const lines = item.text.split('\n');
    return [
      Math.max(...lines.map((line) => line.length)) * font * 0.6,
      lines.length * font * DRAWING_LINE_HEIGHT,
    ];
  }
  const { shown } = readFormula(item.latex, { notation: item.notation ?? 'maths', decimalComma: true });
  return [shown.length * font * 0.6, font * 1.6];
}

/** How many squares a number stands from where the axes cross, to the right or up. */
export const axisSquares = ({ from, to, square }: DrawingAxis, value: number): number =>
  from > 0
    ? AXIS_BREAK + (value - from) / square
    : to < 0
      ? -AXIS_BREAK - (to - value) / square
      : value / square;

/** How many squares an axis takes before the crossing and after it. */
export const axisSides = (axis: DrawingAxis): readonly [before: number, after: number] => [
  Math.round(Math.max(0, -axisSquares(axis, axis.from))),
  Math.round(Math.max(0, axisSquares(axis, axis.to))),
];

/** Room past the end of an axis for its arrowhead and its letter. */
export const AXIS_ROOM = 30;

/** The axes with that room, and beside an axis that ends at the crossing with room for its numbers. */
function axesBox({ at, x, y }: DrawingAxes): DrawingBox {
  const G = DRAWING_SQUARE;
  const [left, right] = axisSides(x).map((squares) => Math.max(squares * G + AXIS_ROOM, 52)) as [
    number,
    number,
  ];
  const [below, above] = axisSides(y);
  const top = above * G + AXIS_ROOM;
  return {
    x: at[0] - left,
    y: at[1] - top,
    width: left + right,
    height: top + Math.max(below * G + 10, 26),
  };
}

/** The box an item takes, its line's width aside. */
export function drawingBox(item: DrawingItem): DrawingBox {
  if (item.type === 'axes') return axesBox(item);
  if ('at' in item) {
    const [width, height] = item.size ?? estimated(item as DrawingText | DrawingFormula);
    return { x: item.at[0], y: item.at[1], width, height };
  }
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of item.type === 'pen' ? item.points : [item.from, item.to]) {
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x);
    bottom = Math.max(bottom, y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** The squares of the sheet these boxes are on, and one more around them: what shows of a drawing in a text. */
export function drawingPatch(boxes: readonly DrawingBox[]): DrawingBox {
  const G = DRAWING_SQUARE;
  const [x, y] = (['x', 'y'] as const).map(
    (side) => (Math.floor(Math.min(...boxes.map((box) => box[side])) / G) - 1) * G,
  ) as [number, number];
  const end = (side: 'x' | 'y', size: 'width' | 'height'): number =>
    (Math.ceil(Math.max(...boxes.map((box) => box[side] + box[size])) / G) + 1) * G;
  return { x, y, width: end('x', 'width') - x, height: end('y', 'height') - y };
}

/** Where a picture under a drawing lies: a square from the corner, at its own size or as large as 35 squares by 28. */
export function drawingPictureBox(width: number, height: number): DrawingBox {
  const scale = Math.min(1, (35 * DRAWING_SQUARE) / width, (28 * DRAWING_SQUARE) / height);
  return { x: DRAWING_SQUARE, y: DRAWING_SQUARE, width: width * scale, height: height * scale };
}

const n = (v: number): string => String(Math.round(v * 10) / 10);

/** A smooth line through points: Catmull-Rom segments as cubic curves. */
function smooth(points: readonly DrawingPoint[]): string {
  const [first] = points;
  if (first === undefined) return '';
  // A dot: a line of no length shows with its round ends only once it has one.
  if (points.length === 1) return `M${n(first[0])} ${n(first[1])}h.01`;
  let d = `M${n(first[0])} ${n(first[1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i] as DrawingPoint;
    const p2 = points[i + 1] as DrawingPoint;
    const p0 = points[i - 1] ?? p1;
    const p3 = points[i + 2] ?? p2;
    d +=
      `C${n(p1[0] + (p2[0] - p0[0]) / 6)} ${n(p1[1] + (p2[1] - p0[1]) / 6)}` +
      ` ${n(p2[0] - (p3[0] - p1[0]) / 6)} ${n(p2[1] - (p3[1] - p1[1]) / 6)} ${n(p2[0])} ${n(p2[1])}`;
  }
  return d;
}

/** An arrow's head: two strokes back from its point. */
function headPath({ from, to, thick }: DrawingLine): string {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const long = thick ? 19 : 13;
  const side = (turn: number): string =>
    `${n(to[0] - long * Math.cos(angle + turn))} ${n(to[1] - long * Math.sin(angle + turn))}`;
  return `M${side(0.44)}L${n(to[0])} ${n(to[1])}L${side(-0.44)}`;
}

type Attributes = Readonly<Record<string, string>>;

const node = (tag: string, attrs: Attributes, children: readonly MathNode[] = []): MathNode => ({
  tag,
  attrs,
  children,
});

/** Spaces a student lines words up with: runs of them would show as one. */
const kept = (line: string): string => line.replace(/^ | (?= )/g, '\u00A0');

/** A formula as an abstract SVG element, MathML in its box. */
export function drawFormula(item: DrawingFormula, ink: string, font: number = drawingFont(item)): MathNode {
  const { x, y, width, height } = drawingBox(item);
  const formula = readFormula(item.latex, { notation: item.notation ?? 'maths', decimalComma: true });
  return node(
    'foreignObject',
    {
      x: n(x),
      y: n(y),
      width: n(width),
      height: n(height),
      'font-size': n(font),
      color: ink,
      // The box was measured with the student's font: with a wider one the formula shows past it.
      overflow: 'visible',
    },
    [mathNodes(formula.tree)],
  );
}

/**
 * What an item looks like, as one abstract SVG element (with MathML in a formula's): `inks` says what each colour is.
 * Everything is an attribute, nothing a `style`, so a strict CSP draws it. Axes are drawn by `drawAxes`
 * (`@astl/core/graph`).
 */
export function drawItem(
  item: Exclude<DrawingItem, DrawingAxes>,
  inks: Readonly<Record<DrawingColor, string>>,
): MathNode {
  const ink = inks[item.color ?? 'ink'];
  if (item.type === 'text') {
    const font = drawingFont(item);
    const lines = item.text.split('\n');
    return node(
      'text',
      { 'font-size': n(font), 'font-weight': item.bold ? '850' : '600', fill: ink },
      lines.map((line, i) =>
        node('tspan', { x: n(item.at[0]), y: n(item.at[1] + font + i * font * DRAWING_LINE_HEIGHT) }, [
          kept(line),
        ]),
      ),
    );
  }
  if (item.type === 'formula') return drawFormula(item, ink);
  const width = drawingStroke(item);
  const line: Attributes = {
    fill: 'none',
    stroke: ink,
    'stroke-width': String(width),
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  };
  if (item.type === 'pen') return node('path', { d: smooth(item.points), ...line });
  const dashes: Attributes = item.dashed ? { 'stroke-dasharray': `${n(2.6 * width)} ${n(2.8 * width)}` } : {};
  switch (item.type) {
    case 'line':
    case 'arrow': {
      const d = `M${n(item.from[0])} ${n(item.from[1])}L${n(item.to[0])} ${n(item.to[1])}`;
      if (item.type === 'line') return node('path', { d, ...line, ...dashes });
      // The head is never dashed: its strokes are as short as a dash.
      return node('g', line, [node('path', { d, ...dashes }), node('path', { d: headPath(item) })]);
    }
    case 'rect':
      return node('rect', {
        x: n(item.at[0]),
        y: n(item.at[1]),
        width: n(item.size[0]),
        height: n(item.size[1]),
        ...line,
        ...dashes,
      });
    case 'ellipse':
      return node('ellipse', {
        cx: n(item.at[0] + item.size[0] / 2),
        cy: n(item.at[1] + item.size[1] / 2),
        rx: n(item.size[0] / 2),
        ry: n(item.size[1] / 2),
        ...line,
        ...dashes,
      });
  }
}

/** The paper of a sheet as one abstract SVG element, or null for plain paper: lines stand two squares apart. */
export function drawPaper(paper: Paper, width: number, height: number, rule: string): MathNode | null {
  if (paper === 'plain') return null;
  const G = DRAWING_SQUARE;
  let d = '';
  if (paper === 'dots') {
    // Every dot is a dash of no length with round ends, on a corner of the squares.
    for (let y = G; y < height; y += G) d += `M${G} ${y}H${n(width)}`;
    return node('path', {
      d,
      fill: 'none',
      stroke: rule,
      'stroke-width': '3',
      'stroke-linecap': 'round',
      'stroke-dasharray': `0 ${G}`,
    });
  }
  const step = paper === 'lines' ? 2 * G : G;
  for (let y = step; y < height; y += step) d += `M0 ${y}H${n(width)}`;
  if (paper === 'squares') for (let x = G; x < width; x += G) d += `M${x} 0V${n(height)}`;
  return node('path', {
    d,
    fill: 'none',
    stroke: rule,
    'stroke-width': '1',
    'shape-rendering': 'crispEdges',
  });
}
